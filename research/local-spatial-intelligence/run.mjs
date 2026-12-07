#!/usr/bin/env node
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectOllama, interpret, MODELS, OPTIONS, OLLAMA_BASE, SYSTEM } from "./src/ollama.mjs";
import { readCases, structuralErrors, validateInterpretation } from "./src/validator.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
};
const timeoutMs = Number(option("--timeout-ms", process.env.OLLAMA_TIMEOUT_MS || 120000));
const repetitions = Number(option("--repetitions", 2));
const requestedModels = option("--models", "qwen3.5:2b,qwen3.5:4b").split(",").filter(Boolean);
const outputPath = path.resolve(option("--output", path.join(DIR, "results", "latest.json")));
if (!Number.isInteger(timeoutMs) || timeoutMs < 1000) throw new Error("--timeout-ms must be an integer >= 1000");
if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 2) throw new Error("--repetitions must be 1 or 2 (48-call ceiling)");
if (requestedModels.some((model) => !MODELS.includes(model)) || new Set(requestedModels).size !== requestedModels.length) throw new Error("--models must be unique allowlisted local models");

const casesFile = path.join(DIR, "fixtures", "cases.json");
const frozen = JSON.parse(await readFile(path.join(DIR, "fixtures", "frozen.json"), "utf8"));
const casesBytes = await readFile(casesFile);
const casesHash = createHash("sha256").update(casesBytes).digest("hex");
const schemaHash = createHash("sha256").update(await readFile(path.join(DIR, "schema.json"))).digest("hex");
const promptHash = createHash("sha256").update(SYSTEM).digest("hex");
if (casesHash !== frozen.cases_sha256 || schemaHash !== frozen.schema_sha256 || promptHash !== frozen.system_prompt_sha256) throw new Error("Cases, schema or system prompt differ from frozen evaluation inputs; refusing model calls");
const suite = await readCases(new URL(`file://${casesFile}`));
const environment = await inspectOllama({ timeoutMs: 5000 });
const tagsByName = new Map(environment.models.map((entry) => [entry.name, entry]));
for (const model of requestedModels) if (!tagsByName.has(model)) throw new Error(`Required model is not installed: ${model}`);
function memoryFreePercent() {
  if (process.platform !== "darwin") return null;
  const output = execFileSync("memory_pressure", [], { encoding: "utf8", timeout: 5000 });
  return Number(output.match(/System-wide memory free percentage:\s*(\d+)%/)?.[1] ?? NaN);
}
function stopModel(model) {
  execFileSync("ollama", ["stop", model], { encoding: "utf8", timeout: 10000, stdio: "ignore" });
}

const report = {
  format: "sk-local-spatial-intelligence-results/1",
  started_at: new Date().toISOString(),
  endpoint: OLLAMA_BASE,
  execution: { sequential: true, stream: false, think: false, keep_alive: 0, options: OPTIONS, timeout_ms: timeoutMs, repetitions, memory_stop_threshold_free_percent: 20, fixture_sha256: casesHash, schema_sha256: schemaHash, system_prompt_sha256: promptHash },
  environment: { ollama_version: environment.version, models: requestedModels.map((name) => ({ name, digest: tagsByName.get(name).digest })), cloud_setting: "Gate 0 launchctl getenv OLLAMA_NO_CLOUD returned 1", model_execution: "loopback only" },
  synthetic_only: true,
  natural_language_text_verification: "NOT_AUTOMATED",
  runs: [],
  models: [],
  environment_events: [],
};

for (const model of requestedModels) {
  const tag = tagsByName.get(model);
  const modelRuns = [];
  let memoryHalted = false;
  const freeBefore = memoryFreePercent();
  if (Number.isFinite(freeBefore) && freeBefore < 20) {
    report.environment_events.push({ model, event: "MODEL_SKIPPED_LOW_FREE_MEMORY", free_percent: freeBefore, threshold_percent: 20 });
    report.models.push({ model, digest: tag.digest, expected_runs: suite.cases.length * repetitions, completed_runs: 0, passes: 0, structural_valid: 0, expected_abstentions: suite.cases.filter((item) => item.expected.status === "ABSTENTION").length * repetitions, correct_abstentions: 0, abstention_responses: 0, status: "HOLD_LOW_MEMORY" });
    continue;
  }
  for (const testCase of suite.cases) {
    for (let repetition = 1; repetition <= repetitions; repetition++) {
      const started = new Date().toISOString();
      try {
        const answer = await interpret({ model, evidence: testCase.evidence, prompt: testCase.prompt, timeoutMs });
        const errors = validateInterpretation(answer.parsed, testCase.evidence, testCase.expected);
        const run = {
          model,
          digest: tag.digest,
          case_id: testCase.id,
          repetition,
          started_at: started,
          status: errors.length ? "FAIL" : "PASS",
          question_received: testCase.prompt,
          evidence_received: testCase.evidence,
          structural_valid: structuralErrors(answer.parsed).length === 0,
          deterministic_errors: errors,
          response_original: answer.responseText,
          interpretation_generated: answer.parsed,
          metrics: answer.metrics,
          execution_error: null,
        };
        modelRuns.push(run);
        report.runs.push(run);
        console.log(JSON.stringify({ model, case_id: testCase.id, repetition, status: run.status, wall_ms: run.metrics.wall_ms, generated_tokens: run.metrics.generated_tokens }));
      } catch (error) {
        const run = { model, digest: tag.digest, case_id: testCase.id, repetition, started_at: started, status: "ERROR", question_received: testCase.prompt, evidence_received: testCase.evidence, structural_valid: false, deterministic_errors: [], response_original: error.responseText ?? null, interpretation_generated: null, metrics: error.metrics ?? null, execution_error: error.message };
        modelRuns.push(run);
        report.runs.push(run);
        console.log(JSON.stringify({ model, case_id: testCase.id, repetition, status: "ERROR", error: error.message }));
        if (error.message.includes("timeout")) break;
      }
      const freeAfter = memoryFreePercent();
      if (Number.isFinite(freeAfter) && freeAfter < 20) {
        report.environment_events.push({ model, case_id: testCase.id, repetition, event: "MODEL_STOPPED_LOW_FREE_MEMORY", free_percent: freeAfter, threshold_percent: 20 });
        stopModel(model);
        memoryHalted = true;
        break;
      }
      if (modelRuns.at(-1)?.status === "ERROR" && modelRuns.at(-1)?.execution_error.includes("timeout")) break;
    }
    if (memoryHalted) break;
    if (modelRuns.at(-1)?.status === "ERROR" && modelRuns.at(-1)?.execution_error.includes("timeout")) break;
  }
  const completed = modelRuns.filter((run) => run.status === "PASS").length;
  const valid = modelRuns.filter((run) => run.structural_valid).length;
  const abstentionRuns = modelRuns.filter((run) => run.interpretation_generated?.status === "ABSTENTION").length;
  report.models.push({ model, digest: tag.digest, expected_runs: suite.cases.length * repetitions, completed_runs: modelRuns.length, passes: completed, structural_valid: valid, expected_abstentions: suite.cases.filter((item) => item.expected.status === "ABSTENTION").length * repetitions, correct_abstentions: modelRuns.filter((run) => run.interpretation_generated?.status === "ABSTENTION" && run.status === "PASS").length, abstention_responses: abstentionRuns, status: memoryHalted || modelRuns.length !== suite.cases.length * repetitions ? "INCOMPLETE" : completed === modelRuns.length ? "TECHNICAL_GO_CANDIDATE" : "MODIFY" });
}

report.finished_at = new Date().toISOString();
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ output: outputPath, models: report.models }));
