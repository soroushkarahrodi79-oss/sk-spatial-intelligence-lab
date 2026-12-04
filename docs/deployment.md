# Hugging Face deployment

## Destination and sync behavior

- GitHub source: `soroushkarahrodi79-oss/sk-spatial-intelligence-lab`
- Hugging Face destination: `soroushkararodi/sk-spatial-intelligence-lab`
- Destination type: Space
- SDK: Static HTML (`space/README.md` retains `sdk: static` and `app_file: index.html`)
- Action: `huggingface/hub-sync` v0.3.0, pinned to the verified release commit
- CLI: `hf` 2.3.0 pinned by the workflow
- Trigger: `workflow_dispatch` only

The deploy workflow uploads only `README.md`, `index.html`, and `style.css` from `space/`. The action excludes `.gitattributes` by design. `delete_removed: false` prevents it deleting any destination file. The preflight downloads the current public destination, checks Static SDK metadata and file hashes, records additions/replacements/unchanged files and would-be mirror deletions, and fails on unexpected destination paths or `.gitattributes` drift. Changes are written to the workflow artifact before the protected deploy job.

The official action mirrors files and can delete destination files when `delete_removed` is enabled. Keep the deletion guard and allowlist in place. Review the [current baseline inventory](pre-deployment-inventory.md) and inspect each run's `space-deployment-plan` artifact.

## First deployment procedure

1. Create the fine-grained Hugging Face write token described in [security and credentials](security-and-credentials.md), then save it as the GitHub **repository secret** `HF_TOKEN`.
2. The `huggingface-production` environment is already configured with the repository owner as a required reviewer, `main` as its only allowed branch, and administrator bypass disabled. The owner must approve the deployment job before it can run.
3. Run **Actions → Deploy Hugging Face Space → Run workflow** with mode `plan`. Download and review the `space-deployment-plan` artifact. It must show the expected path-level comparison and no unapproved deletion.
4. Start a new manual run with mode `deploy` and `approve_inventory` set to `true`. The preflight runs again. Review the plan job artifact and approve the pending `huggingface-production` deployment.
5. After sync, inspect the Space's Files and App views. Confirm its SDK is still Static, the bilingual switch works, project links open, and the policy/status text is accurate.

The `approve_inventory` input is an explicit dispatch acknowledgement; the protected GitHub environment adds a separate reviewer gate. If the first run should only create a preview, leave mode at `plan`. Pushes to GitHub never deploy to production.

## Troubleshooting a deployment waiting for approval

A successful `plan` job **does not publish** the Space. For a manual `deploy` dispatch with `approve_inventory=true`, the `deploy` job waits at the protected `huggingface-production` environment until an authorized reviewer approves it. Open the workflow run in **Actions**, choose **Review deployments**, select `huggingface-production` and **Approve and deploy** after reviewing the plan artifact. Do not cancel a run simply because this gate is waiting.

If approval is unavailable, inspect **Settings → Environments → huggingface-production** and check whether **Prevent self-review** is enabled. GitHub does not allow the triggering actor to approve their own run when that setting is enabled; arrange an authorized separate reviewer rather than silently bypassing the production gate. Approval policy is intentionally not changed by a content update.

On 2026-11-14, [run #12](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/43594504857) and [run #13](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/43594914764) passed `plan` but their `deploy` jobs were cancelled before executing `hub-sync`. At the time of that inspection the last confirmed successful `hub-sync` was [run #10](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/40313484685) on 2026-10-26; see the 2026-11-17 record below. Merging GitHub documentation or `space/` content alone never republishes Hugging Face.

On 2026-11-17, [run #14](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/44061219558) passed `plan` (its `deploy` job was skipped) and [run #15](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/44061302536) passed `plan` and `deploy`, both at commit `89ca0df`. This is the last confirmed successful production sync; the Space listing reports its last update at 2026-11-17T10:08Z. Hugging Face commit hash: [X]. On 2026-12-04 the Hugging Face listing for the owner's account reported this Space as **private**; anonymous public access was not verified and must not be claimed until it is. Visibility, permissions and configuration were not changed. On 2026-12-04 a manual `plan` run ([run #16](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/47445468939), commit `5f5e9d1`) failed at the read-only destination comparison with `GET https://huggingface.co/api/spaces/soroushkararodi/sk-spatial-intelligence-lab returned HTTP 401`: the preflight reads the destination without credentials, so it cannot run while the Space is private. No `deploy` run was started. Unblocking is an owner decision (visibility of the Space, or a reviewed change to the preflight); neither was made here. Merging GitHub documentation or `space/` content alone still never republishes Hugging Face: later `main` commits (PRs #29 to #35) are not in the Space.

## Change and deletion policy

The workflow is configured so the synchronization action cannot delete destination files. Preflight still reports the paths a mirroring configuration would remove. It accepts `.gitattributes` as a specifically preserved, unmanaged file only when its content matches the verified snapshot. Any other destination-only path stops the run until the inventory and safeguards are reviewed in a code change. Do not enable `delete_removed: true` as a routine setting.

## References

- [Hugging Face GitHub Actions guide](https://huggingface.co/docs/hub/repositories-github-actions)
- [hub-sync v0.3.0 release](https://github.com/huggingface/hub-sync/releases/tag/v0.3.0)
- [hub-sync v0.3.0 action inputs and deletion behavior](https://github.com/huggingface/hub-sync/blob/v0.3.0/action.yml)
- [Rollback and recovery](rollback.md)
