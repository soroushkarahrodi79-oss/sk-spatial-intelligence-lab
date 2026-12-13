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
  // This file already runs inside `node --test`, which sets NODE_TEST_CONTEXT. A child that
  // inherits it does not act as a test runner and exits 0 without running the suite, so the
  // guard would pass or fail for the wrong reason. Remove it so the child is a fresh runner.
  const env = { ...process.env, MADRID_LENS_ROOT: "" };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ["--test", "tests/madrid-evidence-mcp.test.mjs"], {
    cwd: ROOT,
    env,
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
