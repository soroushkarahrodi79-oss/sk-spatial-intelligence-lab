# Contraste MCP frente al GML oficial de ámbitos (2026-12-14)

**Dictamen según el [preregistro](PREREGISTRO.md): GO**, solo para la fidelidad de transformación y consulta de Madrid Evidence MCP v0.5.1 (`e237c0b`) con Lens `3a78b01`. No es validación externa humana, ni exactitud posicional o en campo, ni vigencia del dato. No cierra la issue #59.

## Resultados

| Criterio | Lens `3a78b01` | Control, Lens `aa5da4d` (antes del PR 309) |
|---|---|---|
| 1. Códigos, partes, huecos, validez | cumple: 724, 778 partes, 30 huecos, 0 inválidas | falla: 36 códigos con partes o huecos distintos, 40 inválidas |
| 2. Hausdorff de contornos ≤ 0,05 m | cumple: máximo 0,0007 m | cumple (0,0069 m): **no detecta el defecto** |
| 3. `ambito_at_point` | cumple: 0 discrepancias | falla: 950 discrepancias |
| 4. `ambito_building_licences`, 724 códigos | cumple: 0 diferencias; 986 / 360 / 4 628; 131 a ≤ 10 m | falla: 8 códigos; Lens daba 967 / 354 / 4 653 y 127 |
| 5. Control de regresión | cumple: el control falla en 1, 3 y 4, con API.19.01 y API.02.14 | |
| 6. Dos ejecuciones idénticas | cumple en los dos pines (`cmp`) | |

- **Puntos:** 23 101 sondas; 5 dentro de la banda de 0,05 m, sin puntuar.
- **T-cadena** (`../t-chain.mjs`, sin cambios ni `--write`, desde el runtime `e237c0b`): 724 PASS, 0 FAIL; 235 COUNTED, 431 ZERO_MATCHES, 58 NO_EVIDENCE_FOR_SCOPE.
- **Solapes:** 502 contactos de borde; un solo par con área positiva, APE.02.27 / APR.02.15/M (0,0215 m²), dentro de la tolerancia. Ningún solape real, así que devolver el primer ámbito no produce hoy una respuesta ambigua fuera de la banda. El contrato no se ha cambiado.
- **Banda de 10 m:** un registro entre 9,95 y 10,05 m (API.14.03, 9,962 m); ambos lados lo cuentan.

## Qué demuestra el control

Es una **regresión histórica**, no un experimento que aísle el cambio geométrico. Usa la combinación anterior completa: otro commit del servidor MCP (`a2db246`, con su propia instalación) y Lens `aa5da4d`. Entre `a2db246` y `e237c0b`, en `mcp/madrid-evidence/` solo cambian el README y el pin; entre los dos Lens cambian, en los archivos fijados, la geometría, el artefacto de licencias derivado de ella y `source_registry.json`. El control muestra que el contraste detecta el estado defectuoso conocido.

## GML y comparabilidad

Registro en [`gml-provenance.json`](gml-provenance.json). El GML (10 554 658 bytes) no está en git. Sustituyendo su `timeStamp` por `2026-12-13T20:37:24Z` se obtiene el SHA-256 `ab2dd3ef…` que Lens registró como entrada de su construcción: la comparación usa el mismo contenido.

## Cambios tras la revisión QA

Una revisión de un agente QA (no es revisión humana) llevó a cambios posteriores a la primera ejecución. Ningún umbral cambió y los resultados de los criterios 1 a 4 no variaron:

- el script falla si `independent_ambito.py` trunca las diferencias de licencias;
- se compara el número de huecos por parte y el motivo de abstención en puntos;
- se sondea también la esquirla de solape, como decía el preregistro;
- se registra el commit del servidor y el GML se lee desde una copia temporal.

## Limitaciones

- El Hausdorff de contornos no distingue un hueco mal anidado. La igualdad se apoya en el censo de partes y huecos, que compara recuentos, no qué parte contiene cada hueco.
- La diferencia simétrica (256,6 m² en total) se calcula tras `make_valid` y es solo descriptiva; en la geometría defectuosa oculta el defecto.
- La cota de 2 cm entre aristas rectas en lon/lat y en UTM no se ha medido.
- Las sondas de borde usan 4 aristas por anillo, una pequeña parte de las aristas. No demuestran igualdad en todo el plano.
- Mismo productor para GML y artefacto; la regla de clasificación de ámbitos replica la de Lens; ambos usan PROJ. Las licencias, sus coordenadas y el estado publicado son los de Lens.

## Reproducir

Requiere el entorno `sk-geoai` (pyogrio, shapely, pyproj), Node 24 y un servidor MCP instalado.

```sh
python -I -B gml_contrast.py --gml AMBITOS.gml --lens-root LENS@3a78b01 \
  --server SKLAB@e237c0b/mcp/madrid-evidence/server.mjs --node node --out result-3a78b01.json
```
