# Licensing and third-party rights

Scope: this repository, `soroushkarahrodi79-oss/sk-spatial-intelligence-lab`. This file is a map, not legal advice. Where it differs from a licence text, the licence text prevails.

## How to read this file

The tables and path lists in this file determine the **scope** of each licence. The official licence texts ([`LICENSE`](LICENSE), [`LICENSES/CC-BY-4.0.txt`](LICENSES/CC-BY-4.0.txt) and those of third parties) determine its **conditions**, and are reproduced unaltered. The exclusions below prevail over the general rules. No permission is granted over material whose ownership or provenance is uncertain.

## Licences of the original work

| What | Where | Licence (SPDX) |
|---|---|---|
| Source code, scripts, tests, workflows | `*.mjs`, `*.js`, `*.py`, `scripts/`, `tests/`, `.github/`, except `studio/public/vendor/` | `MIT` (file [`LICENSE`](LICENSE)) |
| Original documentation and research text: reports, protocols, design notes, READMEs | `*.md` files written by the author, e.g. `docs/*.md`, `research/**/*.md`, `README.md` | `CC-BY-4.0` ([`LICENSES/CC-BY-4.0.txt`](LICENSES/CC-BY-4.0.txt)) |
| Synthetic test fixtures | `geoimpact-copilot/fixtures/` | `CC0-1.0`, as already declared in their README |

Residual rule for other original files: executable or markup files (`.html`, `.css`, `.yml`, schemas) are MIT; original research content (`.csv`, `.json` outputs, templates, protocols) is CC BY 4.0. An SPDX identifier declared inside a file or its folder README prevails (for example `geoimpact-copilot/evaluation/README.md` declares CC0-1.0). Quotations from third-party sources inside original text keep the terms of their source.

Suggested attribution for CC BY 4.0 material: "Soroush Karahrodi, SK Spatial Intelligence Lab, <URL of the file or release>, CC BY 4.0".

## Excluded from the licences above (no licence is granted here)

- Anything listed in the exceptions table below.
- Screenshots and images under `docs/review/`: they show third-party base maps and are not offered under CC BY.
- `data/sources/*.json` cards whose licence status is `pending` (`[X]`): they describe sources whose reuse terms have not been read in the official text.
- `data/claim-excerpts.json`: verbatim lines of the pinned Lens files, not original text.
- Frozen results and hashes whose upstream source layer or edition is unrecorded (`research/visual-intelligence/references/`, `research/visual-intelligence/outputs/`).
- `research/green-walkability/figures/`: the final plate is produced from PNOA-LiDAR and OpenStreetMap data and carries both required attributions; the composition and its text are CC BY 4.0, the underlying data keeps its source's terms. The 2025 orthophoto behind the reference points has no recorded reuse terms, so no permission is granted over it.
- Data values derived from third-party open data inside original tables: the author's analysis is CC BY 4.0, the underlying data keeps its source's terms.

## Exceptions: not covered by the licences above

| Item | Rights holder and terms | Obligation | Where it appears |
|---|---|---|---|
| Leaflet 1.9.4 | Volodymyr Agafonkin and CloudMade, BSD-2-Clause | Keep its `LICENSE` with the files | `studio/public/vendor/leaflet/` |
| OpenStreetMap tiles shown in the Studio map | OpenStreetMap contributors; data under ODbL 1.0; tile server under the OSMF tile usage policy | Visible attribution with a link to https://www.openstreetmap.org/copyright; no bulk download or prefetching of tiles | `studio/public/app.js`; screenshots under `docs/review/` that contain the base map; `research/green-walkability/` (pedestrian network frozen at Gate 2A.1: no geometry or coordinates are included — only derived values, OSM way identifiers, hashes and the final plate, which carries the attribution) |
| Ayuntamiento de Madrid open data (district boundaries, building footprints, ámbito layers) | Ayuntamiento de Madrid; general reuse conditions (district layer: CC BY 4.0) | Cite "Origen de los datos: Ayuntamiento de Madrid", keep the update date when the source gives one, do not distort or imply endorsement | `research/visual-intelligence/`, `research/spatial-evidence-fidelity/`, `research/tourism-data-guard/` (derived values and hashes only), `research/green-walkability/` |
| PNOA-LiDAR, 3rd coverage (`LiDAR-PNOA-cob3`, 2022-2025) | Centro Nacional de Información Geográfica / Instituto Geográfico Nacional; licence of Orden FOM/2807/2015, compatible with CC-BY 4.0 | Derived-work attribution exactly as the IGN licence states: «Obra derivada de LiDAR-PNOA-cob3 2022-2025 CC-BY 4.0 scne.es», shown visibly with the data and at the foot of the map. No tile is redistributed. | `research/green-walkability/` (derived values, hashes and the final plate only; the three LAZ tiles are excluded) |
| MITMA open data | Ministerio de Transportes y Movilidad Sostenible, open data licence of 2020-12-03 | "Basado en datos abiertos MITMA", cite and link the source, no endorsement | `research/tourism-data-guard/` (no original bytes included; `input_manifest.csv` lists URLs and hashes) |
| Sources with licence "pending" (`[X]`) | INE, SIT Madrid, Parque Nacional de Guadarrama, MITMS full studies | Nothing is redistributed; source cards only link and describe. Do not copy their content until the card says `checked` | `data/sources/` |
| Madrid Tourism Intelligence Lens (separate repository) | Same owner; MIT, Copyright (c) 2026 Soroush Karahrodi, per its [`LICENSE`](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/blob/3a78b015be182aba0a691730d9bcc94257cf1830/LICENSE) at the pinned commit `3a78b01` | Pinned by commit and SHA-256; a few verbatim lines are quoted in `data/claim-excerpts.json` for verification | `mcp/madrid-evidence/`, `data/claim-excerpts.json` |
| `mva-isovistas-research` (private repository, no licence) | Same owner | Not copied; only method, hashes and results are cited | `research/visual-intelligence/` |
| DeepForest and SAM 3 model weights | Their respective providers | Evaluated in Gate 2C.1 and closed as NO-GO. **No weight file is included or redistributed**; only the evaluation code and its metrics. Provider terms apply to the weights. | `research/green-walkability/src/gate2c1/` (code and metrics only) |
| Language-model outputs recorded in evaluations | Generated by Anthropic models; provider terms apply | Keep them labelled as model output, never as observation | `mcp/madrid-evidence/eval/`, `geoimpact-copilot/evaluation/` |

## Dependencies

Installed from npm, not redistributed in this repository (`node_modules/` is ignored). Declared licences in `package-lock.json`: MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0 (dev only) and CC0-1.0 (dev only). All are compatible with MIT.

## Reuse of derived results

Derived values that come from open data keep the attribution of their source. Reusing this repository's text or tables under CC BY 4.0 does not grant any rights over the underlying third-party data.
