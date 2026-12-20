# SK Spatial Intelligence Lab

**Reproducible Geospatial Research & Trustworthy Spatial AI.**

Reproducible geospatial evidence systems connecting GIS analysis, source provenance and responsible AI, with explicit limits on what the data can support.

[![Validate](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/workflows/validate.yml/badge.svg)](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/workflows/validate.yml)
[![Hugging Face Space](https://img.shields.io/badge/%F0%9F%A4%97%20Hugging%20Face-Space-blue)](https://huggingface.co/spaces/soroushkararodi/sk-spatial-intelligence-lab)
![Version](https://img.shields.io/badge/version-0.1.0-informational)
![Node](https://img.shields.io/badge/node-%E2%89%A522-339933)

[**Hugging Face Space**](https://huggingface.co/spaces/soroushkararodi/sk-spatial-intelligence-lab) (visibility: see the status ledger) · [Roadmap](docs/architecture-roadmap.md) · [Case Study 01](docs/case-studies/01-mahou-calderon.md) · [Changelog](CHANGELOG.md) · [Docs](docs/)

> *Resumen en español:* laboratorio de investigación geoespacial con enfoque *evidence-first*. Los hechos espaciales salen de cálculos deterministas e inspeccionables; cualquier explicación generada por un modelo se mantiene separada de las observaciones y declara procedencia, alcance, incertidumbre y límites. El sitio es bilingüe (ES/EN).

---

## What this is

SK Spatial Intelligence Lab is a research and engineering project built on one rule: **spatial claims must be traceable to deterministic, inspectable calculations**. Model-generated text, where it is ever used, must stay distinct from observations and carry provenance, geographic and temporal scope, uncertainty, and interpretation limits.

### Honest status

| Component | State |
|---|---|
| Space (Hugging Face) | Static, bilingual HTML site on Hugging Face. Reported as private on 2026-12-04; public access unverified (see the status ledger). |
| Evidence Explorer V0.1 | Static search over a fixed 12-record catalog. Plain text search, not AI. |
| Claim-to-Source Trace V0.1 | Draft. Exact line-range permalinks for three records. |
| GeoImpact Evidence Copilot V0.1–V0.2.1 | Local, deterministic prototype. Draft. Verdict **HOLD**. |
| Madrid Urban Evidence Lens | Separate, independent public web application (own repository, not hosted in this Space). Canonical source of the spatial analysis and evidence registry used below. |
| Madrid Evidence MCP (v0.5.1) | Local, read-only stdio server with five tools over six Lens registry query shapes. PR #31 adds `ambito_building_licences` to the server introduced in PRs #9, #12 and #15. Engineering prototype, not independently validated, not hosted. |
| Spatial Investigation Studio v0.2 | Local web interface over the real MCP: guided questions, deterministic Spanish text routing, JSON-pointer evidence tracing, explicit abstention. No LLM, geocoding, hosting or public demo. Merged (PRs #18, #19). Not validated. **v0.3 is in draft PR #37 (not merged):** version guard, chained ámbito-licences question, JSON export; it does not change the status above until merged. |
| MCP agent evaluation | Exploratory, not independently validated: v0.1 (30 sealed cases), v0.3 licences (10 cases, one pass, verdict **MODIFY**, 2 critical errors), and a preregistered v0.3/v0.4 comparison, **closed with verdict MODIFY** (critical errors 5/20 vs 2/20, R4 fails in both versions, descriptive only; [closure report](docs/madrid-evidence-mcp-v04cmp-cierre.es.md)). **Stage 2 is merged (PR #17):** 6 new adversarial cases × 2 repetitions on unchanged v0.4, 0/12 critical errors and 1/12 unsupported local claim, **MODIFY (provisional)**. A language-model reader performed blind adjudication, not an independent human; the E1 upper-bound ambiguity is documented, and an alternative interpretation would yield HOLD. No safety or improvement claim follows. [Stage 2 report](mcp/madrid-evidence/eval/results-stage2/informe-stage2.es.md). |
| Case Study 01 | [Nuevo Mahou-Calderón](docs/case-studies/01-mahou-calderon.md) (Spanish): technical demonstrator of source-to-claim traceability; not checked against the official portal, not scientifically validated. |
| Case Study 02 | [Madrid Green Walkability V1](docs/case-studies/02-madrid-green-walkability.md) (Spanish): exploratory comparison of pedestrian itineraries by LiDAR-derived high vegetation coverage; not a walkability index, not independently validated. |
| LLM, agent, EO inference, hosted model | **None implemented.** Roadmap items are plans only. |

Scores in this repository are measured on synthetic data and are not real-world accuracy.

### Status ledger — 4 December 2026 / Registro de estado — 4 de diciembre de 2026

This section is the canonical status summary; the GitHub wiki and the Hugging Face Space reflect it and are not separate roadmaps. Each line separates what exists from what is published, tested and validated. "Validated" means independently validated: no line below is. Passing CI shows that code and checks run; it does not validate a scientific result. /
Esta sección es el resumen de estado canónico; la wiki de GitHub y el Space de Hugging Face lo reflejan y no son hojas de ruta independientes. Cada línea separa lo que existe de lo publicado, probado y validado. «Validado» significa validado de forma independiente: ninguna línea lo está. Que la CI pase muestra que el código y las comprobaciones se ejecutan; no valida un resultado científico.

**Phase names / Nombres de fases.** `MCP-P0` to `MCP-P4` are the gates of [issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27) (the issue itself writes them as P0 to P4). `VI-P1` and `VI-P2` are the phases of `research/visual-intelligence/` (written P1 and P2 in that package). They are separate sequences. / `MCP-P0` a `MCP-P4` son los gates de la [issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27) (la issue los escribe P0 a P4). `VI-P1` y `VI-P2` son las fases de `research/visual-intelligence/` (que las escribe P1 y P2). Son secuencias distintas.

| Project / Proyecto | State / Estado | Evidence / Evidencia |
|---|---|---|
| Madrid Evidence MCP v0.5.1 | Local, read-only, not hosted. Pinned to Lens `3a78b01` (PR #63, merged 2026-12-13, CI green). On 2026-12-14 the owner's Claude Code ran it from SK Lab `e237c0b` with that Lens commit. A deterministic contrast with the official WFS GML met its preregistered criteria (transformation fidelity only, not independent validation); no agent evaluation covers v0.5.1. / Local, solo lectura, no alojado. Fijado a Lens `3a78b01` (PR #63, fusionado el 2026-12-13, CI en verde). El 2026-12-14 el Claude Code del propietario lo ejecutaba desde SK Lab `e237c0b` con ese commit de Lens. Un contraste determinista con el GML oficial del WFS cumplió sus criterios preregistrados (solo fidelidad de transformación, no validación independiente); no hay evaluación de agente para v0.5.1. | [PR #63](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/63), [GML contrast](research/spatial-evidence-fidelity/phase1/gml-contrast/README.md), [issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27) |
| Spatial Investigation Studio v0.2 | Merged, local, not hosted, not validated. It does not call the fifth MCP tool (`ambito_building_licences`). / Fusionado, local, no alojado, no validado. No llama a la quinta herramienta del MCP (`ambito_building_licences`). | [PR #18](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/18), [PR #19](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/19), [Studio README](studio/README.md) |
| MCP agent evaluation / Evaluación del agente MCP | Exploratory studies closed with recorded verdicts (v0.3 licences MODIFY; v0.3/v0.4 comparison MODIFY; Stage 2 provisional MODIFY). / Estudios exploratorios cerrados con veredictos registrados (licencias v0.3 MODIFY; comparación v0.3/v0.4 MODIFY; Stage 2 MODIFY provisional). | [eval index](mcp/madrid-evidence/eval/README.md) |
| Spatial Evidence Fidelity Framework (SEFF, provisional name) / (SEFF, nombre provisional) | Offline evaluation instrument for Madrid Evidence MCP v0.5 answers, merged on 2026-12-05; its implementation phase is closed. Tested on synthetic data only (59 offline tests): it contains no human annotations, no benchmark cases and no model runs, and it is not scientifically validated. Pilot start is blocked by `HUMAN_REVIEWERS_PENDING` and `ETHICS_REVIEW_PENDING`; no participant has been recruited and the pilot has not started. Full benchmark: `MODIFY`. Phase 3 not started. Its academic affiliation and ethics and data-protection requirements are to be consulted with the UCM; it is not assumed to be part of any thesis. Phase 1 record (T-chain): 724/724 scopes on the real MCP 0.5.0 server, no discrepancies detected in the calculations checked; this does not show that the official data or physical locations are correct. / Instrumento de evaluación offline de respuestas sobre Madrid Evidence MCP v0.5, fusionado el 2026-12-05; su fase de implementación está cerrada. Probado solo con datos sintéticos (59 pruebas offline): no contiene anotaciones humanas, casos del benchmark ni ejecuciones de modelos, y no está validado científicamente. El inicio del piloto está bloqueado por `HUMAN_REVIEWERS_PENDING` y `ETHICS_REVIEW_PENDING`; no se ha reclutado a nadie y el piloto no ha empezado. Benchmark completo: `MODIFY`. Fase 3 sin iniciar. Su adscripción académica y los requisitos de ética y protección de datos se consultarán con la UCM; no se asume que forme parte de ningún trabajo académico. Registro de la Fase 1 (T-cadena): 724/724 ámbitos sobre el servidor MCP 0.5.0 real, sin discrepancias detectadas en los cálculos comprobados; no demuestra que el dato oficial ni la ubicación física sean correctos. | [PR #40](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/40), [SEFF README](research/spatial-evidence-fidelity/README.md), [technical verdict](research/spatial-evidence-fidelity/docs/08-dictamen.md) |
| Tourism Data Guard v0.1 | `HOLD_EXTERNAL_DEPENDENCY`, incomplete. Steps A and B merged (validator hardened in [PR #38](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/38): a schema failure can no longer pass silently); schema step A2 merged in [PR #42](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/42); 7 source cards, 10 checked statements (all in MITMS basic studies, from formulations approved by the owner on 2026-12-04) and 50 pending `[X]`. MITMS basic studies: `coverage.temporal` is checked as declared coverage (start 2022-01, no declared end), not as effective availability; `methodBreaks.review` remains pending, so its `--release` fails. SIT visitor flow: HOLD (needs Madrid Destino documentation; the owner sent the technical request on 2026-12-04 at 13:53 Europe/Madrid, as reported by the owner and checked by ChatGPT in Gmail, not by this repository's tooling; no reply yet). / `HOLD_EXTERNAL_DEPENDENCY`, incompleto. Pasos A y B fusionados (validador reforzado en el [PR #38](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/38): un fallo de esquema ya no puede pasar en silencio); paso de esquema A2 fusionado en el [PR #42](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/42); 7 fichas, 10 afirmaciones comprobadas (todas en MITMS estudios básicos, a partir de formulaciones aprobadas por el titular el 2026-12-04) y 50 `[X]` pendientes. MITMS estudios básicos: `coverage.temporal` está comprobada como cobertura declarada (inicio 2022-01, sin fin declarado), no como disponibilidad efectiva; `methodBreaks.review` sigue pendiente, por lo que su `--release` falla. SIT flujo de visitantes: HOLD (requiere documentación de Madrid Destino; el titular envió la solicitud técnica el 2026-12-04 a las 13:53 (Europa/Madrid), según informa el titular y comprobó ChatGPT en Gmail, no las herramientas de este repositorio; sin respuesta todavía). | [PR #25](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/25), [PR #26](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/26), [PR #34](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/34), [evidence gate](research/tourism-data-guard/README.md) |
| MITMS scientific audit / Auditoría científica MITMS | Source and file audit with derived tables, part of the Tourism Data Guard gate. It does not validate the producer's estimates and changes no source card. The CI does not run its Python scripts. / Auditoría de fuentes y archivos con tablas derivadas, dentro de la puerta de Tourism Data Guard. No valida las estimaciones del productor ni modifica ninguna ficha. La CI no ejecuta sus scripts de Python. | [PR #34](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/34) |
| GeoImpact Evidence Copilot V0.1–V0.2.1 | `HOLD`, unchanged. Local, deterministic, synthetic data only; no independent review completed. / `HOLD`, sin cambios. Local, determinista, solo datos sintéticos; sin revisión independiente completada. | [V0.2.1 readiness](docs/geoimpact-v0.2.1-independent-review-readiness.md) |
| Visual Intelligence `VI-P1` (`research/visual-intelligence/`) | Experimental 0.1.0, merged. 17/17 package tests. The 9/9 agreement is an internal reproduction of reference geometric metrics frozen in an earlier phase of the same method: it is not independent validation and not field accuracy. Step 0 stays MIXED; M3 stays HOLD. The `VI-P2` field campaign (12 stations x 8 targets, 96 pairs) is a proposal with no coordinates or observations; it is not the exploratory 25-point FieldPack of FieldOS. Not a walkability index. **External reproducibility is limited:** the input footprints and the frozen Step 0 and 2A results live in `mva-isovistas-research`, a private repository, the source layer's update date is unrecorded and the private repository publishes no licence. / Experimental 0.1.0, fusionado. 17/17 pruebas del paquete. La concordancia 9/9 es una reproducción interna de métricas geométricas de referencia congeladas en una fase anterior del mismo método: no es validación independiente ni precisión de campo. Step 0 sigue MIXED; M3 sigue en HOLD. La campaña de campo `VI-P2` (12 estaciones x 8 objetivos, 96 pares) es una propuesta sin coordenadas ni observaciones; no es el FieldPack exploratorio de 25 puntos de FieldOS. No es un índice de caminabilidad. **La reproducibilidad externa es limitada:** las huellas de entrada y los resultados congelados de Step 0 y 2A están en `mva-isovistas-research`, un repositorio privado, no consta la fecha de actualización de la capa fuente y ese repositorio privado no publica licencia. | [PR #35](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/pull/35), [P1 decision](research/visual-intelligence/P1_DECISION.md), [provenance](research/visual-intelligence/LICENSE_PROVENANCE.md) |
| Madrid Green Walkability V1 (`research/green-walkability/`) | Exploratory scenario 0.1.0, registered on 2026-12-20 on branch `claude/green-walkability-v1`, not merged. **Not a walkability index**: the variable is high vegetation ≥ 3 m from PNOA-LiDAR (effective capture 17–18 March 2024, two passes; the share of each date in the mask is not quantified) inside a 5 m geometric corridor; it is not shade, microclimate, comfort or accessibility, and the itineraries are not a navigation product. Within the frozen Gate 2A.1 network, this metric and the stated budgets, the maximum-coverage itinerary is exact: all 73 942 simple paths under the +30 % budget were enumerated. Agreement with labels photo-interpreted on a 2025 orthophoto at 142 points in three parcels: balanced 0.887 — agreement between two remote-sensing sources of different dates, not ground truth. DeepForest + SAM 3 was evaluated against the same points and closed as **NO-GO** (sensitivity 0.508). No independent review, no second annotator, no field validation. Raw tiles, model weights and geometry are excluded; 24 external artefacts are recorded by SHA-256 and 16 seals verified. / Escenario exploratorio 0.1.0, registrado el 2026-12-20 en la rama `claude/green-walkability-v1`, sin fusionar. **No es un índice de caminabilidad**: la variable es vegetación alta ≥ 3 m de PNOA-LiDAR (captura efectiva del 17 y 18 de marzo de 2024, dos pasadas; la contribución de cada fecha a la máscara no se ha cuantificado) en un corredor geométrico de 5 m; no es sombra, microclima, confort ni accesibilidad, y los itinerarios no son un producto de navegación. Dentro de la red congelada de Gate 2A.1, esta métrica y los presupuestos declarados, el itinerario de máxima cobertura es exacto: se enumeraron los 73 942 caminos simples del presupuesto +30 %. Concordancia con etiquetas fotointerpretadas sobre ortofotografía de 2025 en 142 puntos de tres parcelas: equilibrada 0,887 — concordancia entre dos fuentes de teledetección de fechas distintas, no verdad terreno. DeepForest + SAM 3 se evaluó contra los mismos puntos y se cerró como **NO-GO** (sensibilidad 0,508). Sin revisión independiente, sin segundo anotador y sin validación de campo. Se excluyen teselas brutas, pesos de modelos y geometría; 24 artefactos externos quedan registrados por SHA-256 y 16 sellos verificados. | [case study](docs/case-studies/02-madrid-green-walkability.md), [package](research/green-walkability/README.md), [decisions](research/green-walkability/DECISIONS.md), [limits](research/green-walkability/SCIENTIFIC_LIMITATIONS.md) |
| Network Evidence (in Madrid Urban Evidence Lens) / Network Evidence (en Madrid Urban Evidence Lens) | Published research, implemented in the Lens repository, not in this one. Three parts, kept apart: **Network Evidence V1** (aggregate view, 5 neighbourhoods, counts only, nothing per portal; [Lens PR #245](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/pull/245)), **Network Reach** (pedestrian reach from a point, San Isidro only) and **Dynamic Network Compare** (A/B comparison within one neighbourhood, threshold and category). The two Zenodo deposits are archived OpenStreetMap extracts under ODbL 1.0: they preserve inputs and are neither scientific validation nor publication of individual results. No extension is promised here. / Investigación publicada, implementada en el repositorio de Lens, no en este. Tres partes, separadas: **Network Evidence V1** (vista agregada, 5 barrios, solo recuentos, nada por portal), **Network Reach** (alcance peatonal desde un punto, solo San Isidro) y **Dynamic Network Compare** (comparación A/B dentro de un barrio, umbral y categoría). Los dos depósitos de Zenodo son extractos archivados de OpenStreetMap bajo ODbL 1.0: conservan insumos y no son validación científica ni publicación de resultados individuales. Aquí no se promete ninguna ampliación. | Lens [STATUS](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/blob/main/docs/STATUS.md), [Network Evidence V1](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/blob/main/docs/NETWORK_EVIDENCE_V1.md), [Network Reach V1](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/blob/main/docs/NETWORK_REACH_V1.md), [Data provenance](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/blob/main/docs/DATA_PROVENANCE.md), DOI [10.5281/zenodo.24288645](https://doi.org/10.5281/zenodo.24288645), [10.5281/zenodo.24664797](https://doi.org/10.5281/zenodo.24664797) |
| FieldOS, Madrid Isovist Demo | Related projects in their own repositories. Not part of this repository, not hosted in this Space and not reviewed here; status as stated in each repository. / Proyectos relacionados en repositorios propios. No forman parte de este repositorio, no están alojados en este Space ni se han revisado aquí; estado según cada repositorio. | [fieldos](https://github.com/soroushkarahrodi79-oss/fieldos), [madrid-isovist-demo](https://github.com/soroushkarahrodi79-oss/madrid-isovist-demo) |
| SK GeoAudit | Backlog / discovery. No code, no commitment, not prioritised. / Backlog / exploración. Sin código, sin compromiso, no priorizado. | [issue #32](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/32) |
| Hugging Face Space | Deployed manually on 2026-11-17 (commit `89ca0df`). On 2026-12-04 the Hugging Face listing for the owner's account reported the Space as **private**, and an anonymous request to its Hugging Face API from a GitHub runner returned **HTTP 401** ([run #16](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/47445468939)). Public anonymous access is therefore not available and is not claimed. Visibility, permissions and configuration were not changed. The deploy preflight reads the destination anonymously, so a new deployment is blocked until the owner decides on visibility. The deployed text predates MCP v0.5.0. / Desplegado manualmente el 2026-11-17 (commit `89ca0df`). El 2026-12-04 el listado de Hugging Face de la cuenta del titular indicaba que el Space es **privado** y una petición anónima a su API desde un runner de GitHub devolvió **HTTP 401** ([ejecución #16](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/actions/runs/47445468939)). Por tanto no hay acceso público anónimo y no se afirma. No se cambió su visibilidad, permisos ni configuración. El preflight del despliegue lee el destino de forma anónima, así que un nuevo despliegue queda bloqueado hasta que el titular decida sobre la visibilidad. El texto desplegado es anterior a MCP v0.5.0. | [deployment record](docs/deployment.md) |

## Components

### Static Space (`space/`)
The Hugging Face Space root: a bilingual landing page plus the Evidence Explorer, with no build step and no runtime dependency.

### Evidence Explorer V0.1 (`data/`)
A commit-pinned catalog of 12 records, each with separate **provenance, reproducibility, validation and review** labels (there is deliberately no single "VERIFIED" badge). Limitations and HOLD states are shown, not hidden. Claim-level traces tie a claim, method and limitation to exact line ranges of pinned documents.
See [Evidence Explorer V0.1](docs/evidence-explorer-v0.1.md) and [Claim-to-Source Trace V0.1](docs/claim-trace-v0.1.md).

### GeoImpact Evidence Copilot (`geoimpact-copilot/`)
A local, deterministic question-answering prototype over canonical GeoImpact-CI report V4/V5 JSON. It:

- validates report structure and cross-field consistency;
- ties every quantity to a typed report path and binds versions and identifiers to exact cited strings;
- rejects a value attached to the wrong field, label or unit (V0.2 semantic claim binding);
- **abstains** when the report cannot support the question.

No LLM client, credentials, API or UI is included. A server-side adapter boundary is documented and fail-closed: a model could only select pre-authorized claim IDs while the application renders all facts and numbers.

```sh
npm run copilot -- --report geoimpact-copilot/fixtures/block-v5.json --question "Why did this report BLOCK?"
```

Details: [V0.1](docs/geoimpact-evidence-copilot-v0.1.md) · [V0.2](docs/geoimpact-evidence-copilot-v0.2.md) · [V0.2.1 review readiness](docs/geoimpact-v0.2.1-independent-review-readiness.md) · [V0.3 design and release gate](docs/geoimpact-v0.3-claude-integration-design.md).


### Madrid Evidence MCP (`mcp/madrid-evidence/`)
The server delegates six deterministic query shapes to Lens (`AMBITO_AT_POINT`, `AMBITO_PHASES`, `AMBITO_EDITION_DIFF`, `SOURCE_PROVENANCE`, `LICENCES_IN_LENS`, `AMBITO_BUILDING_LICENCES`). It verifies SHA-256 for the twelve files in [`lens-pin-v0.5.1.json`](mcp/madrid-evidence/lens-pin-v0.5.1.json) before starting and integrates no LLM. The exploratory evaluations indexed in [`eval/`](mcp/madrid-evidence/eval/README.md) cover earlier versions. Stage 2 reports a provisional MODIFY for v0.4 with explicit limits. See [the MCP setup and tests](mcp/madrid-evidence/README.md) and [Case Study 01: Nuevo Mahou-Calderón](docs/case-studies/01-mahou-calderon.md) (Spanish; an unvalidated technical demonstrator).

### Spatial Investigation Studio (`studio/`)
A local, read-only interface that starts the real MCP over stdio and shows what it returns, with each displayed value mapped to a JSON pointer in the raw response. v0.2 adds guided questions and a deterministic, Spanish-only router that abstains (running no MCP call) when it cannot assign a question with certainty. No LLM, no geocoding, no hosting. See [its README](studio/README.md).

```text
Official sources -> Madrid Urban Evidence Lens (public app) -> Madrid Evidence MCP (local) -> Studio (local)
Agent evaluation studies how a model behaves with the MCP tools; it is not part of the data path.
```
This is a conceptual diagram, not a deployment diagram.

## Repository layout

```text
space/                 Hugging Face Space root (static site)
data/                  Evidence catalog, JSON schema, claim excerpts
geoimpact-copilot/     Deterministic report parser and evidence-linked Q&A prototype
mcp/madrid-evidence/   Local read-only MCP server over the Madrid Lens evidence registry (+ eval/ protocols and results)
studio/                Local Spatial Investigation Studio over the MCP
research/              Experimental research packages (Tourism Data Guard evidence gate, Visual Intelligence VI-P1); not part of the Space
scripts/               Content checks, link checks, deploy planner, browser checks
tests/                 Test suites
docs/                  Roadmap, ADRs, deployment, security, release and review records
backups/               Exact snapshot of the deployed Space at commit da10c68f
.github/workflows/     validate.yml (CI) and deploy-space.yml (manual, approval-gated)
```

Architecture decisions are recorded as ADRs in [`docs/architecture-decisions/`](docs/architecture-decisions/).

## Getting started

Requires **Node.js 22+**. Dependencies are development-only and pinned in `package-lock.json`.

```sh
npm ci
npx playwright install chromium
npm test
```

Checks are grouped in three suites, plus two coverage reports, so what each command covers is explicit:

| Command | What it checks | Needs |
|---|---|---|
| `npm test` | Standalone suite: HTML and site validation, evidence and source-card checks, offline claim trace, Copilot tests and evaluations (v1 and v2), the research-package tests, evaluation-seal verification, transcript verifier and v0.3 scorer, the Studio local guard, the Lens guard and the browser check. | Chromium (`npx playwright install chromium`). No network, no Lens. |
| `npm run test:lens` | Real Madrid Evidence MCP and Studio against the pinned Lens: MCP, licences, ámbito licences, the SEFF T-chain, Studio (Lens and question-driven tests) and the three Studio browser checks. | `MADRID_LENS_ROOT` = checkout of the Lens commit in `mcp/madrid-evidence/lens-pin-v0.5.1.json`, and Chromium. Without the variable every Lens suite fails explicitly; skipped tests are never counted as passed. |
| `npm run test:historical` | Historical evaluation locks (v0.4cmp, Stage 2) run unmodified at the commit that locked them, plus byte-identity of the sealed evaluation files. | Git history containing commit `760b2f6` (`git fetch --no-tags origin 760b2f683be0e78fe364ba0548c793f74da8f4a6` on a shallow clone). No Lens, no network once fetched. |
| `npm run test:online` | External links and the pinned claim lines of the evidence catalog. | Network. Results depend on third-party sites. |
| `npm run test:coverage` | Line, branch and function coverage of `geoimpact-copilot/lib/` and `geoimpact-copilot/provider-contract/` only, measured while running the four Copilot test files. Fails below 90 % lines, 80 % branches or 90 % functions. | Nothing extra. |
| `npm run test:coverage:lens` | Coverage of `mcp/madrid-evidence/*.mjs` and `studio/*.mjs` only (including the server processes the tests start), measured while running the MCP, licences, verifier, v0.3 scorer and Studio test files. Fails below 95 % lines, 90 % branches or 90 % functions. | `MADRID_LENS_ROOT`. |

The coverage percentages are not repository-wide: they exclude `scripts/`, `research/`, the browser checks, the evaluation harnesses and the static site. They also measure which lines run, not whether the assertions are strong. The thresholds were set from measurements on Node 22 (Copilot: 96.3 % lines, 88.7 % branches, 98.0 % functions; MCP and Studio: 98.7 %, 95.7 %, 96.2 %) with a margin of several points, so they block a clear regression without failing on small, legitimate changes.

`npm run test:all` runs `npm test`, `test:lens`, `test:historical`, `test:online` and both coverage reports, in that order; CI (`.github/workflows/validate.yml`) runs the same commands as separate steps, so a local `npm run test:all` with `MADRID_LENS_ROOT` set and the historical commit fetched reproduces them. The environment is not identical: CI uses Node 24 on Ubuntu with `npx playwright install --with-deps chromium`, while local runs use whatever Node 22+ and browser you have. `PLAYWRIGHT_CHROMIUM=/path/to/chrome` makes every browser check use a preinstalled Chromium instead of the one Playwright expects. Without Lens, `npm test`, `test:historical` and `test:coverage` still run; every command that needs Lens fails and says so, and a skipped test is reported as skipped, never as passed. Serving the site needs no build step.

## Deployment and safety

Deployment to Hugging Face is **manual only**: no push trigger, a previewed inventory, an explicit approval input, a protected GitHub environment, a three-file allowlist (`space/README.md`, `space/index.html`, `space/style.css`), and deletion disabled. Unexpected destination files or metadata drift stop preflight.

Read before enabling production sync: [deployment and first-run approval](docs/deployment.md) · [credential setup](docs/security-and-credentials.md) · [change inventory](docs/pre-deployment-inventory.md) · [rollback](docs/rollback.md).

## Research integrity principles

1. Spatial facts come from deterministic, inspectable calculations.
2. Model output is never presented as observation.
3. Every claim carries provenance, scope, uncertainty and limits.
4. Status is multi-dimensional; unreviewed means unreviewed.
5. Systems abstain rather than guess.
6. Roadmap items are never described as implemented.

## Contributing and license

Issues and discussion are welcome through GitHub. Please keep changes consistent with the principles above and run `npm test` before opening a pull request. Code is licensed under [MIT](LICENSE); original documentation and research text under [CC BY 4.0](LICENSES/CC-BY-4.0.txt). Third-party material (Leaflet, OpenStreetMap, open data from the Ayuntamiento de Madrid and MITMA) keeps its own terms: see [LICENSING.md](LICENSING.md).

**Author:** Soroush Karahrodi
