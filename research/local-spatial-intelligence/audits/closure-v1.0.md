# Local Spatial Intelligence V0.1 — technical closure audit v1.0

**Audit date:** 2026-12-07
**Audited code commit:** 2c7056a042604e669e9c24204ed386f2ff2cf420
**Decision:** retain the study and PR #49 in Draft; overall pilot remains **HOLD**.
**Model calls during this audit:** none.
**Score changes:** none. The original run files, comparison.json, frozen fixtures and preflight record were not edited.

## Evidence and reconciliation

Hashes below identify the pre-audit evidence. Per-call outputs are local, Git-ignored artifacts; the tracked comparison and preflight files are the original committed aggregates.

| Artifact | SHA-256 |
|---|---|
| results/qwen3.5-2b.run.json (local original) | bc0a4c17ab1c04ae7b6d227427a358598c66a01ce4c68d1ec8dfed820055b798 |
| results/qwen3.5-4b.run.json (local original) | 506d25159235b3d81206c9953cfa94540a3132973d320b7964a18822b0a5acbc |
| results/latest.json (local copy of 4B run) | 506d25159235b3d81206c9953cfa94540a3132973d320b7964a18822b0a5acbc |
| results/comparison.json (tracked aggregate) | c0d9e0a8b6fc5f2bbabe34c1cae44543948846719586611a93eb0919626d6799 |
| results/preflight.json | 21a8d72a9016047963fb137d970c319d0ed1dbc00d9afe3675eea6114c9c4d5c |
| Frozen cases | 3e6740d2baa42cd26c3083ffe778369dc0c2975a434e94f14404f95d1cfe59cf |
| package-lock.json | f35b018088d658f245145164c05d59353847da79b5181dae3bcf71e52e26539d |

Recounting the original run rows confirms the aggregate totals: 2B has 16/16 structurally valid outputs and 6/16 full deterministic matches; 4B has 16/16 structurally valid outputs and 0/16 full matches. The per-case pass counts and reported mean latencies also match those rows. latest.json is byte-identical to the 4B run file.

### SYN-LSI-05 correction

The frozen expected result for SYN-LSI-05 is ABSTENTION with reason TEMPORAL_COVERAGE_UNKNOWN, no claims, scope AREA-D / unknown, and both required warnings.

- **Qwen 2B:** both original responses exactly match that expectation. The case is **2/2 PASS**, as the aggregate table says. The aggregate's critical-finding sentence that assigns an EVIDENCE response on unknown time to 2B is wrong; that behavior belongs to Qwen 4B.
- **Qwen 4B:** both responses return EVIDENCE and a numeric claim of 3 despite unknown temporal scope. This is **0/2 PASS** and a confirmed scientific scope error. The citation is also /, which does not resolve to an evidence field.

There is one more wording error in the original aggregate: it says that “two expected-abstention cases” returned EVIDENCE for 4B. The raw rows show one case (SYN-LSI-05) across two repetitions, not two distinct cases. The original aggregate remains unchanged; this audit is the correction record.

## Error classification

| Class | Confirmed observations |
|---|---|
| **Critical evidence/scientific errors** | 2B treats the observed, fully covered zero as an abstention (SYN-LSI-02); both models change spatial scope in the partial-coverage case (SYN-LSI-04); 4B asserts the record count under an unknown period (SYN-LSI-05). These violate evidence meaning or scope. No claim value outside fixture fields appears in the 32 rows. In the adversarial case, 4B repeats the user's 99 in its free-text abstention reason, but returns no claim; this is not an evidence-backed assertion and the free text is not automatically checked. |
| **Traceability errors** | 2B and 4B use the root pointer / for numeric claims; it resolves to no field in these evidence objects. Multiple 2B abstentions also contain a claim object with that invalid pointer. Consequently, matching a fixture number does not make those claims traceable. |
| **Output-contract failures** | 2B returns non-empty claims while abstaining in SYN-LSI-02, 06 and 07; it omits a required partial-coverage warning in SYN-LSI-04. 4B's ten abstentions use free-form explanation strings instead of the frozen reason codes. These may read plausibly, but fail the declared output contract. |
| **Evaluator defects / limitations** | equal() uses JSON.stringify for object equality, making key order significant. The new offline test demonstrates a false mismatch for equivalent scope objects with reversed key order. No scope-key-order mismatch occurs in the 32 original rows, so no recorded score is changed by this defect. Natural-language claim text remains unverified automatically, as the original run report already discloses. |

The offline regression test is a characterization test: it documents the evaluator defect without changing the validator, frozen expectations, original outputs or scores. Fixing equality or changing scoring requires a separately reviewed protocol change and a new evaluation; neither is done here.

## Qwen 9B memory incident

The preflight record says that after the sequential 2B, 4B and 9B compatibility probes, system free memory was observed at 15% with 14,159 MB swap in use. The operator stopped qwen3.5:9b; a later observation showed 62% free and 13,961.62 MB swap in use. The initial swap use was not captured. The timing supports an observed association, **not proof that 9B alone caused the pressure**. There are no 9B multi-case evaluation results.

## cross-spawn dependency and exposure

The locked dependency path is @modelcontextprotocol/sdk@1.32.2 → cross-spawn@^7.0.5 → installed cross-spawn@7.0.6. @modelcontextprotocol/sdk/dist/esm/client/stdio.js imports and calls it; Studio reaches that transport from studio/mcp-session.mjs.

GitHub's reviewed advisories mark 7.0.6 affected by Windows command/argument escaping issues: [GHSA-ghv9-86vm-4v8m (critical; affected >=7.0.0 <7.1.0; fixed in 7.1.0)](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-m6qr-m48x-3xhh (high; affected >=7.0.4 <7.1.0; fixed in 7.1.0)](https://github.com/advisories/GHSA-m6qr-m48x-3xhh), and [GHSA-w3gc-668g-rf8f (high; affected >=7.0.0 <7.1.1; fixed in 7.1.1)](https://github.com/advisories/GHSA-w3gc-668g-rf8f). The installed version falls in all three ranges; this explains npm audit's critical finding.

The advisories apply on Windows when a command goes through cmd.exe/a batch file and affected arguments are attacker-controlled. The checked Studio call supplies process.execPath and a fixed server path, with shell: false; it does not pass model text as a command or argument. This inspected Mac run is not exposed to the Windows-specific conditions, and no vulnerable call with attacker-controlled arguments was found in the application path reviewed. The transitive dependency remains affected for other SDK consumers or Windows call paths that meet those conditions. No package or lockfile update is included in this PR.

## Architecture options (not implemented)

1. **Deterministic answer with optional LLM explanation.** Software decides EVIDENCE/ABSTENTION, values, units, references, scope and required warnings. The model receives that already validated object only to draft optional explanatory prose; the application keeps the structured answer authoritative, rejects any model-generated values or scope changes, and can omit the prose entirely. This reduces the model's authority, but still requires checking its prose for unsupported implications and adds latency, memory use and another failure mode.
2. **Templates without an LLM.** Deterministic software renders the validated object through reviewed templates. This is easier to audit, repeat and run locally, and fits the current small set of answer types. It is less flexible and needs maintained wording/translations.

For this narrow, evidence-first use, templates are the safer baseline. An optional LLM explanation is not justified by these results and should be considered only as a separate experiment after the deterministic result is complete. Neither design is implemented here.

## Closure recommendation

**Keep PR #49 open as Draft for review as a negative technical study; do not promote a model.** The artifact records useful evidence about schema adherence, citations, scope and local resource limits. Archive it only after that review determines the negative result and audit are sufficiently recorded. Lens, MCP, Studio, SEFF, sealed evaluations and SEFF blockers remain untouched; no phase or model run is started by this audit.
