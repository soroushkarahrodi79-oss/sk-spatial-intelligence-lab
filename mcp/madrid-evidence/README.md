# Madrid Evidence MCP v0.5.1

A **read-only, local, stdio** [MCP](https://modelcontextprotocol.io) server with five tools over six query shapes that
[Madrid Urban Evidence Lens](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens)
already resolves in `js/evidence-registry.js`. It has no LLM, network access, API key or write path, and it
does not reimplement Lens's spatial or provenance logic: it loads Lens's own modules and forwards to
`registry.query`.

| Tool | Lens shape | Input | Returns |
|---|---|---|---|
| `ambito_at_point` | `AMBITO_AT_POINT` | `lon`, `lat` (WGS84) | the official planning ámbito containing the point, or Lens's abstention |
| `ambito_snapshot_at_point` | `AMBITO_AT_POINT` → `AMBITO_PHASES` + `AMBITO_EDITION_DIFF` | `lon`, `lat` | the three Lens answers, separately and unmodified. The ámbito code from the first is the only code passed to the other two; if the point resolves no ámbito, `queriedCode` is `null` and nothing else is queried |
| `source_provenance` | `SOURCE_PROVENANCE` | `sourceId` | provenance, freshness and interpretation ceiling of a registered source, or Lens's abstention |
| `licences_in_lens` (v0.3) | `LICENCES_IN_LENS` | `lon`, `lat`, `radiusM` (> 0, ≤ 3000), optional `families`, `window` | Lens's per-family counts of **granted** licences located inside the circle, with window, coverage, ceiling and `applied`; `value.records` is omitted (`recordsOmitted: true`); v0.4 adds `registerComposition` (see below) |
| `ambito_building_licences` (v0.5.1) | `AMBITO_BUILDING_LICENCES` | one exact, case-sensitive official ámbito `code` | Lens's count of granted building-family licences whose official address points fall inside the ámbito, the subset within 10 m of its boundary, or Lens's abstention |

**`licences_in_lens` — what it is and is not.** Counts are for the *circle* (address points), never for an ámbito, barrio or district. There is no cross-family total (the three families are never summed) and the server adds no count of its own: `perFamily` is Lens's. The register is granted-only, so there is no approval/rejection rate, and a granted licence is not evidence that anything was built. Only licences Lens could locate are counted; `coverage` reports the unlocated rows, which are not zeros. Without `window`, Lens applies the 12 months ending at the register's latest grant date (not at today's date) and discloses the exact dates.

**v0.4 changes to `licences_in_lens`** (the system evaluated in v0.3 is commit `df797a4`; `eval-v03.mjs verify` intentionally fails on any later HEAD because the locked `server.mjs` and `lens-adapter.mjs` changed). (1) The tool description now tells the consumer not to present or offer a cross-family sum, not even as own calculation or approximation, nor if the user asks. (2) The response carries `registerComposition`, a sibling of `result` (never part of Lens's evidence): the distinct licence `tipo` names per family observed among the located records of the pinned artifact, computed once at start-up. Its scope is `ALL_LOCATED_RECORDS`: all dates and families present in that artifact, not filtered by circle or window, with no counts, shares or records. Unlocated rows are not part of it; a listed type does not show that a given result contains it, and an unlisted type does not show absence from the complete source register.

*Who rejects what.* The MCP schema rejects (the call never reaches Lens): `radiusM` ≤ 0 or > 3000, a missing `radiusM`, an empty or unknown `families` entry, a `window` without both `from` and `to` or not shaped `YYYY-MM-DD`, and unknown fields. Lens returns an abstention for: a window that matches the shape but is not a real calendar date, e.g. `2025-02-30` (`AMBIGUOUS_SCOPE`), and a window entirely outside the register's coverage (`OUTSIDE_TEMPORAL_COVERAGE`). A window partly outside is clamped and reported with `clamped: true`. The MCP does no calendar logic of its own. **The 3000 m cap is a limit of this MCP tool**, not of the source or of Lens's algorithm (Lens accepts any radius > 0; its own interface offers 100–5000 m).

The v0.3 agent cases are in `eval/cases-v0.3.json`. One exploratory pass of ten cases with one model is reported in [`eval/results-v0.3/informe-v0.3.es.md`](eval/results-v0.3/informe-v0.3.es.md).

**Scope of `ambito_building_licences`.** Use the exact official code from `ambito_at_point` or `ambito_snapshot_at_point`. Lens uses the January 2026 planning edition for the spatial overlay. The building-family register spans grant dates from 2023-01-13 to 2026-09-30 (`licence_period`). The count describes administrative co-location of address points. Parcel location, construction progress and dwelling counts fall outside that scope. The tool returns aggregate counts only, and the interpretation ceiling rules out rates, densities, rankings, sums across ámbitos and combining the result with `licences_in_lens`, which uses a circle and a 12-month default window.

- `COUNTED` reports a count from the pinned artifact. `ZERO_MATCHES` means zero among the located licences for an ámbito with a published state in the matching edition, when the artifact covers that published group.
- Lens abstains with `OUTSIDE_SOURCE_UNIVERSE` for an unknown or non-exact code that passes input validation, `NO_EVIDENCE_FOR_SCOPE` for a missing published state or unavailable or incomplete evidence, and `OUTSIDE_TEMPORAL_COVERAGE` for an incompatible edition. These outcomes supply no count. Missing or altered pinned files prevent startup.
- `unresolved_geolocation_municipal` reports records without a usable location separately at municipal scope. Their allocation to any ámbito is unknown.
- `within_10m_of_boundary` counts only address points already inside the ámbito and within 10 m of its boundary. It measures inward proximity. It supplies neither a positional error estimate nor a confidence interval or a bound on the count.

`ambito_at_point`, `source_provenance` and `ambito_building_licences` respond with `{ shape, input, result, reading }`; `ambito_snapshot_at_point` with `{ composition, input, queriedCode, ambitoAtPoint, ambitoPhases, ambitoEditionDiff, notQueried, reading }`. An edition difference classifies two published snapshots (here 2025-07-01 and 2026-01-01); it is not progress or a recommendation. `result` is Lens's evidence object or abstention
**verbatim** (explicit `null`s preserved).

`reading` keeps two lists apart, both with SHA-256 computed by SK Lab (Lens's `source_registry.json` itself declares a hash for only some sources):

- `reading.verifiedAtStartup.files` lists all twelve pinned files loaded and verified at startup. Every response includes this inventory. Use `reading.supports[<shape>]` to identify which of those files support a specific result.
- `reading.supports[<shape>]`: for each Lens result returned, only the files its resolver consults, each with the hash verified at startup. For example `AMBITO_AT_POINT` is backed by the geometry and the registry but not by the state artifact; `SOURCE_PROVENANCE` by the registry alone among the data files.

## Pinned Lens checkout

With Node.js 22 or later, use a separate Lens checkout at the commit recorded in the active pin file. For v0.5.1 that is `3a78b015be182aba0a691730d9bcc94257cf1830`.
The server uses [`lens-pin-v0.5.1.json`](lens-pin-v0.5.1.json) and checks the SHA-256 of all twelve listed files at
startup. It refuses to start if a pinned file is missing or has a different hash, or if Git reports another
commit. Clients cannot supply file paths, SQL or code. [`lens-pin.json`](lens-pin.json) and
[`lens-pin-licences.json`](lens-pin-licences.json) identify the earlier Lens inputs for the sealed evaluations.
Inputs use strict schemas (finite coordinates in range, `sourceId` containing only letters, digits, underscores,
periods or hyphens, and no extra fields).

```bash
git clone https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens ../lens-pinned-3a78b01
git -C ../lens-pinned-3a78b01 checkout --detach 3a78b015be182aba0a691730d9bcc94257cf1830
npm ci
```

## Run and connect

```bash
MADRID_LENS_ROOT=../lens-pinned-3a78b01 npm run mcp:madrid-evidence
```

Register it in an MCP client (Claude Code example):

```bash
claude mcp add madrid-evidence --env MADRID_LENS_ROOT=/abs/path/to/lens-pinned-3a78b01 -- node /abs/path/to/sk-spatial-intelligence-lab/mcp/madrid-evidence/server.mjs
```

Or set the command and environment in the client's JSON config (`{"command": "node", "args": ["/abs/path/.../mcp/madrid-evidence/server.mjs"], "env": {"MADRID_LENS_ROOT": "/abs/path/to/lens-pinned-3a78b01"}}`).

## Test

```bash
MADRID_LENS_ROOT=../lens-pinned-3a78b01 npm run test:madrid-mcp
MADRID_LENS_ROOT=../lens-pinned-3a78b01 npm run test:madrid-licences
MADRID_LENS_ROOT=../lens-pinned-3a78b01 npm run test:madrid-ambito-licences
```

These integration suites start the real server and compare its responses with direct queries of Lens's registry. The new suite checks the announced version, parity across all ámbito codes in the pin, zero and abstention cases, input rejection, and startup refusal if the co-location artifact is altered. All three commands require `MADRID_LENS_ROOT`. The PR workflow (`validate.yml`) runs them as separate steps against the pinned Lens commit.

Exploratory agent-behaviour studies are indexed in [`eval/`](eval/README.md), including the original sealed 30-case study, the v0.3 licences pass, the [v0.3/v0.4 comparison](../../docs/madrid-evidence-mcp-v04cmp-cierre.es.md) and [Stage 2](eval/results-stage2/informe-stage2.es.md) (merged PR #17, provisional MODIFY on a single v0.4 arm). These studies document earlier versions. The v0.5.1 integration tests check the implementation against Lens. Scientific validation and safety remain open.

## Limits

- Draft engineering prototype; **not scientifically validated**. Answers are exactly as good as Lens's committed
  artifacts and carry Lens's interpretation ceiling (the geometry has no declared reference date and is not a
  legal or planning determination).
- At startup the pinned bytes are hashed, the JS modules are loaded from a private temporary copy of exactly those
  bytes (not from the checkout), re-hashed after loading, and the copy is deleted. A mismatch blocks startup. This
  shows the code and data match the pinned files; it does not prove Lens's results are correct, and a process
  running as the same OS user could still tamper with the temporary copy during the few milliseconds of loading.
- A `NO_EVIDENCE_FOR_SCOPE` abstention for a point is a known absence in the published ámbito layer. It does not say why no ámbito is there, which zoning or land class applies at the point, or which ámbito is nearest; the server has no proximity query. (Added after a six-question agent pilot in which the agent, given this abstention, explained it with an unsourced zoning claim stated as fact.)
- The runtime is local and limited to the five tools above (six Lens shapes). GeoParquet/DuckDB and hosted deployment are outside its scope.

## Maintenance pin v0.5.1

The POST-309C update refreshes the single active v0.5.1 pin to Lens
`3a78b015be182aba0a691730d9bcc94257cf1830` and its twelve SHA-256 fingerprints after the planning-geometry correction in PR #309.
The pin also captures the intervening `source_registry.json` and building-licence artifact updates at that exact Lens commit.
`lens-pin-v0.5.json`, `lens-pin.json`, `lens-pin-licences.json`, and every sealed evaluation remain unchanged.
The server remains local, read-only and manual; it does not fetch or update Lens at runtime.

### Owner upgrade after this PR is integrated

Claude Desktop currently has no `madrid-evidence` server entry in its macOS configuration. The
owner's Claude Code user configuration instead points to the older runtime `sk-lab-mcp-2bf9dad`
(MCP v0.5.0, Lens `7dd641361ff4a13634c01cee30fc30b0422837a2`); a separate older v0.4 process may
also be running. Do not treat this PR's isolated tests as an update to either configuration.

After this PR is merged, create a detached runtime clone at the final merge commit SHA and a detached
Lens clone at the pin above, install runtime dependencies, and run the integration checks before
changing the Claude Code user entry:

```bash
SK_SHA='<final SK Lab merge SHA>'
LENS_SHA='3a78b015be182aba0a691730d9bcc94257cf1830'
RUNTIME="$HOME/Workspace/runtime/sk-lab-mcp-${SK_SHA:0:7}"
LENS="$HOME/Workspace/lens-pinned-${LENS_SHA:0:7}"
git clone https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab "$RUNTIME"
git -C "$RUNTIME" checkout --detach "$SK_SHA"
git clone https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens "$LENS"
git -C "$LENS" checkout --detach "$LENS_SHA"
(cd "$RUNTIME" && npm ci --ignore-scripts --omit=dev)
MADRID_LENS_ROOT="$LENS" node "$RUNTIME/mcp/madrid-evidence/server.mjs" </dev/null
```

Then use Claude Code's `mcp remove madrid-evidence` and `mcp add` with `--scope user`, setting
`MADRID_LENS_ROOT` to `$LENS` and the command/argument to the detached `$RUNTIME` and its `server.mjs`.
Inspect `mcp get madrid-evidence`, then start a fresh Claude Code session. This user-config change is
an owner-run activation step, not part of this PR.

### Rollback

Restore the prior runtime commit `2bf9dad53568b5551fc5cd71675018e64d1b8335` with Lens
`7dd641361ff4a13634c01cee30fc30b0422837a2`, set the user entry's runtime and `MADRID_LENS_ROOT`
back to those detached clones, inspect `mcp get madrid-evidence`, and start a fresh session. Retain the
new detached clones until rollback is confirmed.

### Pin drift check

No scheduled job or automatic pin updater is warranted for this local read-only MCP. Before each
maintenance PR, fetch Lens `main`, compare its HEAD with the recorded pin, and compare the twelve
allowlisted file hashes; report changed paths and refresh the pin only in a reviewed PR. The existing
CI then checks out the explicit pinned commit and verifies the hashes at startup. This keeps detection
manual and reviewable without new credentials, services, or automatic changes.
