// Historical evaluation locks (v0.4cmp, Stage 2), run unmodified at the commit that locked them.
// Same two steps as the CI job: (1) run the locked checks in a detached worktree of that commit,
// (2) prove the historical evaluation files are byte-identical to that commit in this tree.
// Needs: git history that contains the commit (CI fetches it; locally `git fetch origin <sha>` if missing).
import { execFileSync } from "node:child_process";
import { mkdtempSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const COMMIT = "760b2f683be0e78fe364ba0548c793f74da8f4a6";
const root = resolve(import.meta.dirname, "..");
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: "inherit" });

try {
  execFileSync("git", ["cat-file", "-e", `${COMMIT}^{commit}`], { cwd: root, stdio: "ignore" });
} catch {
  console.error(`historical-locks: commit ${COMMIT} is not in this clone. Run: git fetch --no-tags origin ${COMMIT}`);
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), "historical-locks-"));
const wt = join(dir, "wt");
let failed = false;
try {
  run("git", ["worktree", "add", "--detach", wt, COMMIT]);
  symlinkSync(join(root, "node_modules"), join(wt, "node_modules"));
  run("node", ["--test", "tests/madrid-evidence-eval-v04cmp.test.mjs"], wt);
  run("node", ["mcp/madrid-evidence/eval/eval-stage2.mjs", "check"], wt);
  run("git", ["diff", "--exit-code", "--stat", COMMIT, "--", "mcp/madrid-evidence/eval", "mcp/madrid-evidence/lens-pin.json", "mcp/madrid-evidence/lens-pin-licences.json", "package-lock.json"]);
} catch {
  failed = true;
} finally {
  try { run("git", ["worktree", "remove", "--force", wt]); } catch { /* already gone */ }
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
