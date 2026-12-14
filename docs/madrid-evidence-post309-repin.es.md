# Madrid Evidence MCP · POST-309C: repin a Lens corregido

**Estado a 2026-12-14:** integrado en `main` por el PR #63 (`e237c0b`, CI en verde) y activo en el Claude Code del propietario. Las secciones siguientes conservan el texto escrito antes de integrar; ver «Actualización del 2026-12-14».

## Alcance

Se actualiza únicamente el pin activo que lee el servidor MCP v0.5.1:
`mcp/madrid-evidence/lens-pin-v0.5.1.json`.

Lens objetivo: [`3a78b015be182aba0a691730d9bcc94257cf1830`](https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens/commit/3a78b015be182aba0a691730d9bcc94257cf1830), merge de PR #309, 2026-12-13 21:24:21 UTC.

No se modifican `lens-pin.json`, `lens-pin-licences.json`, `lens-pin-v0.5.json`, `server.mjs`, `lens-adapter.mjs`, los locks ni los resultados de evaluaciones selladas. El servidor v0.5.1 lee `lens-pin-v0.5.1.json`; los otros pins son históricos.

## Huellas SHA-256 del pin activo

| Archivo | Pin anterior | Pin POST-309 |
|---|---|---|
| `data/source_registry.json` | `b9f38b601d080ddd71eace2151dc9f46e42c5a1fd4a7ac86ad9e3979626d4596` | `a1e0b2f33285fc1b6462c36ed10bd866997d8cc14787c47637855503d26c0888` |
| `data/planning/madrid_ambitos.geojson` | `0233062c15193d042c8570a495000abf4c38519c11faa41bafeb1b6f79b6efc8` | `4ad977a1f3f99a804bcf43e3280d6b164702c8a76a03757d31fe3748f00962a9` |
| `data/planning/madrid_ambito_building_licences.json` | `1e91e53d9e0e0c5f87ddbe943908da5e7b3f247d5c19c97c2ab8a7d6ce37d28a` | `2d6f5c369ddee13a9fee5e0f7b8345035e9a40522d197ae32f54cffb0376d575` |

Los otros nueve archivos del pin conservan sus hashes anteriores. Los doce hashes nuevos se calcularon sobre los contenidos de Lens en el commit exacto indicado; el cálculo SHA-256 se comprobó con un vector de prueba y el hash de geometría coincide con la validación independiente de POST-309B.

## Cambios de evidencia incorporados

- Geometría: 724 ámbitos, 778 partes, GeoJSON SHA-256 `4ad977a1…`.
- Validación aportada por POST-309B: 724/724 válidas en EPSG:25830; 0 inválidas.
- Reconciliación: 765 entidades en GML; 724 incluidas y 41 excluidas según las clases documentadas.
- Diferencia simétrica de área observada entre GML y GeoJSON: máximo 7,72 m²; mediana 0,18 m²; suma 256,6 m².
- El artefacto de licencias de edificación se reconstruyó con la geometría nueva: `inside_published_ambito=986`, `inside_not_published_ambito=360`, `outside_all_ambitos=4628`, `unresolved_geolocation=130`, `inside_published_ambito_within_10m_of_boundary=131`.

La actualización de `source_registry.json` también incorpora cambios de procedencia acumulados en Lens entre el pin anterior y el commit POST-309; por tanto, `source_provenance` puede reflejar cambios en otras fuentes además de planeamiento. No cambia la lógica del MCP.

## Limitaciones de procedencia

El SHA-256 histórico del GML registrado en los metadatos (`ab2dd3ef…`) no se pudo reproducir en una descarga posterior (`10bbe0b6…`). El timestamp HTTP cambió y la geometría observada coincide con el artefacto, pero no se conserva la respuesta original para demostrar que el timestamp fuese la única diferencia de bytes. La fuente no declara fecha de referencia de la geometría. Esta limitación permanece explícita; el pin verifica los archivos comprometidos en Lens, no autentica retrospectivamente la respuesta WFS.

## Verificación prevista en CI

El workflow `.github/workflows/validate.yml` lee el commit del pin v0.5.1, clona Lens en ese commit y ejecuta `npm run test:lens`. Esto incluye:
- `test:madrid-mcp`: paridad de las herramientas con las consultas directas de Lens.
- `test:madrid-licences`: paridad de `licences_in_lens`.
- `test:madrid-ambito-licences`: paridad para todos los códigos de ámbito y reconciliación del recuento publicado con el artefacto.
- Verificación de candados históricos sin regenerarlos.

La CI todavía debe ejecutarse sobre esta rama. No se afirma que las pruebas hayan pasado antes de su ejecución.

## Activación local

El último inventario local informa que Claude Code sigue usando el runtime v0.5.0 con Lens `7dd6413`. Esta rama no modifica la configuración de usuario ni el runtime local. Tras integrar el pin y superar CI, debe crearse un runtime SK Lab detached en el commit final de integración y un clon Lens detached en `3a78b015be182aba0a691730d9bcc94257cf1830`, ejecutar las pruebas y solo entonces actualizar el registro de Claude Code. Se conserva el runtime anterior para rollback.

## Actualización del 2026-12-14

- **Activación:** el registro de usuario de Claude Code ejecuta `sk-lab-mcp-e237c0b` con `MADRID_LENS_ROOT` en Lens `3a78b01`.
- **SHA-256 del GML:** la diferencia se explica por el atributo `timeStamp` de la respuesta WFS. Una descarga del 2026-12-14, con ese atributo sustituido por `2026-12-13T20:37:24Z`, reproduce `ab2dd3ef…`. La nota de `lens-pin-v0.5.1.json` no se modifica.
- **Contraste con el GML:** ver [`gml-contrast`](../research/spatial-evidence-fidelity/phase1/gml-contrast/README.md).
