# ADR 0009: Spatial Investigation Studio is an inspection client of the MCP, not a second Lens

- **Status:** Accepted by the owner on 2026-12-04, with the conditions in "Acceptance" below
- **Date:** 2026-12-04

## Context

Madrid Urban Evidence Lens (separate repository) already offers questions, a dossier and an export. Studio v0.2 used three of the five MCP tools, did not check the MCP version, and had no way to keep a result outside the browser. The risk of growing it by accretion is that it becomes a second, weaker Lens.

## Decision

1. **Role.** Studio is a local client for inspecting what the Madrid Evidence MCP returns, with each value traceable to the raw response. Lens remains the canonical product. Studio adds no analysis, no geocoding, no model, no persistence and no backend.
2. **Compatibility guard.** Studio starts only against a server named `madrid-evidence` with version `0.5.x`, all five tools present and read-only. Otherwise it blocks and says what it found. The guard is a version-range check, not a guarantee of identical behaviour.
3. **Fifth tool as a chained guided question only.** `ambito_building_licences` is reachable through the guided question "licencias de edificación dentro del ámbito del punto", which first calls `ambito_snapshot_at_point` and passes the ámbito code exactly as the MCP returned it (`queriedCode`), never normalised or typed by the user. Free text such as "licencias del ámbito" still abstains (`AMBIGUOUS_INTENT`) because the router cannot know whether the user means the query circle or the whole ámbito.
4. **Scopes are never merged.** The circle count (all families, query window) and the ámbito count (building family, whole ámbito, concession period declared by the response) are shown as different quantities and are not summed or compared. The 10 m flag is inward proximity, not an error bound.
5. **Export `sk-studio-record/1`.** A JSON file with two layers: `calls` (Studio's call records: for calls that ended OK, the MCP tool result's `structuredContent` as parsed by the MCP client, plus arguments, status and time written by Studio; the rest of the protocol message is not kept) and the interface layers (`displayed`, `studioReading`) that Studio derived. Pointers state which base they use (`pointer` into Studio's call record; `mcpPointer` into that `structuredContent`). The export carries a notice that it is not scientific validation.
6. **Compact reading.** A card above the detail shows the answer, what is not answered (abstention code and message verbatim, with a Studio gloss marked as not Lens text), temporal coverage and the critical limits, each value with an origin button. It selects items of the detail; it does not rewrite them.
7. **Out of scope:** sessions, dossiers, new AI models, geocoding, remote backend, new GIS computation, redesigns. The sealed MCP evaluations, server, pins and `package-lock.json` are not touched.

## Acceptance

Accepted by the owner (Soroush) on 2026-12-04 after CI of commit cb6ef5d passed, on these conditions:

1. Studio is a local inspection client of the MCP; Lens is the canonical platform.
2. The server stays bound to 127.0.0.1 and refuses unexpected Host headers, foreign Origins and non-JSON POSTs on its API (`localGuard` in `studio/server.mjs`). No authentication, dependency or infrastructure is added. This protects against a web page in the user's own browser; it is not access control against other local processes.
3. The export documentation and notices describe exactly what is kept: `structuredContent` for accepted calls, not the full protocol message.
4. The test on the owner's Mac is recorded in the PR with its real outcome; where it was not run it stays PENDING HUMAN.
5. PR #36 is integrated first; README and CHANGELOG are reconciled afterwards, keeping the canonical status record.

## Consequences

- Studio can be run against v0.5 runtimes only. A v0.6 server needs a deliberate change to `SUPPORTED_SERVER_RANGE`.
- Studio now has an interface layer (gloss, reading) that is not Lens text. The export keeps it separate so a reader can discard it.
- Tested on the owner's Mac on 2026-12-04 in an isolated clone (MCP 0.5.0 READY, pinned Lens 7dd6413 with 12/12 hashes, automated suites and browser checks passing; details in the PR #37 description). The visual check in the owner's own browser is still the owner's. Usage with real people is untested; see `docs/studio-v0.3-evaluacion-de-uso.es.md` for a proposal.
- Nothing here validates the evidence itself.
