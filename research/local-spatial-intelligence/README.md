# Local Spatial Intelligence V0.1

Isolated, synthetic-only technical pilot for a local Ollama interpretation adapter. Evidence remains input data; generated text is stored in a separate result field. The model cannot access Madrid Evidence MCP, execute tools or commands, or write files. Only this fixed runner writes its JSON result, and every request goes to `http://127.0.0.1:11434`.

This work is **not SEFF**: it does not change or read SEFF cases, annotations, locks, ethics or reviewer gates; it does not start the SEFF human pilot or Phase 3. It does not modify the Madrid Evidence MCP contract or Spatial Investigation Studio. The 8 cases here are new synthetic development fixtures, not a scientific benchmark.

## Gate 0 and setup

Gate 0 records Ollama version, the installed model digests, loopback binding, `think=false` and strict JSON output compatibility in [`results/preflight.json`](results/preflight.json). Model calls are sequential and use `temperature=0`, `num_ctx=4096`, `num_predict=350`, non-streaming output, and `keep_alive=0` so each call releases its model. The observed comparison and decision are in [`results/comparison.json`](results/comparison.json).

Requires the repository's existing Node.js 22+ runtime and an Ollama server already bound to loopback. No package was added. Check or set the timeout in milliseconds (default 120000):

```sh
npm run run:local-si -- --repetitions 2 --timeout-ms 120000
```

The default comparison is 2B and 4B. Select the 9B explicitly with `--models qwen3.5:9b` only for a separately approved run after checking memory; this pilot stopped it at Gate 0. The runner refuses to run unless the installed models match its allowlist and the frozen case, schema and system-prompt digests match `fixtures/frozen.json`. To run one repetition for a diagnostic, use `--repetitions 1`. Model calls never overlap. On macOS, the runner stops a model if system free memory drops below 20%. It captures each model response and separates it from the supplied question/evidence.

## Offline checks

```sh
npm run test:local-si
```

These tests need no Ollama. The normal CI does not download models, start Ollama, or depend on this Mac.

## Result interpretation

The deterministic validator checks strict structure, referenced evidence fields, exact values and units, unchanged spatial/temporal scope, warnings, expected abstentions, and the frozen expected result. A valid JSON response is not by itself a correct answer. Natural-language claim wording is marked `NOT_AUTOMATED`; it has not been judged by another model.

`results/latest.json` is the current run artifact and includes response text, per-call load/prompt/generation/total latency, token counts, throughput, model digests, validation outcomes and errors. Individual run artifacts are local and ignored by Git; the committed `results/comparison.json` preserves the aggregate results. A run at temperature zero is not claimed to be absolutely reproducible.

Technical decision labels in this exploratory pilot are not production or scientific-acceptance decisions. A model can be considered a **technical GO candidate** only if it completes all 16 runs, has 100% strict-valid responses, no deterministic errors, and correct abstention on every required case without an unresolved memory incident. Missing model runs yield HOLD for that comparison. These thresholds apply only to this small synthetic suite.
