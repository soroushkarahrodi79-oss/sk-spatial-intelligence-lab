// Guard: the Lens suites must fail explicitly when MADRID_LENS_ROOT is absent.
// Omitted tests are never counted as passed: this test runs the Madrid Evidence
// MCP suite without the variable and requires a non-zero exit that names it.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Lens suites fail explicitly without MADRID_LENS_ROOT", () => {
  const result = spawnSync(process.execPath, ["--test", "tests/madrid-evidence-mcp.test.mjs"], {
    cwd: ROOT,
    env: { ...process.env, MADRID_LENS_ROOT: "" },
    encoding: "utf8",
    timeout: 120_000,
  });
  assert.notEqual(result.status, 0, "expected the Lens suite to fail without MADRID_LENS_ROOT");
  assert.match(
    `${result.stdout ?? ""}\n${result.stderr ?? ""}`,
    /MADRID_LENS_ROOT is not set/,
    "expected the failure to name MADRID_LENS_ROOT",
  );
});
