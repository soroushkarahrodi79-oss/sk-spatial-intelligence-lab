# 5. Registro reproducible de la Fase 1 (capa T)

> Fase 1 = contraste independiente de `ambito_building_licences` con fuentes oficiales, 2026-12-04. Informe completo (privado del proyecto): «Fase 1: contraste de licencias con fuentes oficiales». Este registro conserva los scripts, resultados y limitaciones en el repositorio.

## 5.1 Cómo leer el resultado

En los cálculos comprobados **no se detectaron discrepancias** entre Lens y las reimplementaciones independientes. Eso **no demuestra que Lens carezca de errores**. Solo dice que, con estas entradas, estas comprobaciones y esta implementación, no apareció ninguna diferencia. Un error compartido por la fuente oficial y por Lens, o un error en una parte no comprobada, seguiría sin verse.

## 5.2 Qué se comprobó

| Prueba | Qué compara | Resultado [H] |
|---|---|---|
| T-independiente | Co-localización licencia–ámbito recalculada en Python puro (UTM propio, punto en polígono propio) frente al artefacto de Lens en el pin 7dd6413 | Sin discrepancias detectadas: 939 / 341 / 4 532 por grupo, 233 ámbitos con recuento, 0 diferencias por ámbito, 125 a ≤ 10 m hacia dentro |
| T-externa (registro) | Artefacto de Lens frente al registro 640505 vigente (2026-11-03) | 11 478 de 11 498 filas casan por (NDP, fecha); 20 diferencias atribuibles al productor (3 NDP corregidos, 7 re-fechadas, 10 retiradas) |
| T-externa (callejero) | Coordenadas de Lens frente a UTM inverso propio sobre el callejero vigente | p50 0,0038 m, p99 0,0066 m sobre 11 165 puntos; 14 NDP ya no existen; 11 puntos movidos 2,5–40,7 m |
| T-externa (geometría) | Geometría del pin frente al WFS de ámbitos consultado el 2026-12-04 | 724 de 724 códigos, mismo número de vértices, desviación máxima 0,007 m |
| T-límite | Sensibilidad del borde a 5, 10 y 25 m, hacia dentro y hacia fuera | A 10 m: 125 hacia dentro, 189 pares hacia fuera; 51 de 433 ceros con algún punto a ≤ 10 m por fuera |
| Efecto de edición | Recalcular con las bajas y traslados de la edición vigente | Cambian 4 ámbitos; uno pasa de COUNTED a ZERO_MATCHES |
| **T-cadena** (añadida en Fase 2) | Para cada ámbito, punto interior calculado sin código de Lens → `ambito_at_point` → `ambito_snapshot_at_point` → `ambito_building_licences` por el código devuelto, frente a la consulta directa, en el servidor MCP real 0.5.0 | 724 de 724 sin fallos; 0 no evaluables; 233 COUNTED, 433 ZERO_MATCHES, 58 NO_EVIDENCE_FOR_SCOPE; distancia mínima de los puntos al borde 4,53 m |

T-cadena no se había ejecutado en la Fase 1. Se ejecutó el 2026-12-04 con `phase1/t-chain.mjs` y es la única comprobación nueva de la capa T en esta fase. Como los puntos están a ≥ 4,53 m del borde, **no prueba el comportamiento en el borde**: eso lo cubre T-límite.

## 5.3 Cinco distinciones que no se deben mezclar

1. **Independencia de implementación: sí, parcial.** Coordenadas, punto en polígono, distancias, fechas y CSV se reimplementaron sin importar código de Lens. Pero el autor leyó los builders de Lens antes de escribir las comprobaciones, así que pudo heredar supuestos (por ejemplo, la regla de desempate histórica por fecha de firma). El script Python lee la geometría del artefacto de Lens; se mitigó comparándola con el WFS oficial.
2. **Independencia de fuentes: no.** Lens y el contraste usan el mismo productor (Ayuntamiento de Madrid) y los mismos tres conjuntos: registro 640505, callejero y WFS de ámbitos. Un error de origen sería invisible para ambos.
3. **Independencia de revisión humana: no.** Nadie ha revisado las comprobaciones. Además, los commits de Lens llevan coautoría de un modelo Claude y el contraste lo hizo Claude: un sesgo del mismo proveedor podría repetirse en ambos lados [I].
4. **Diferencias entre ediciones: inferidas.** La comparación entre la instantánea de Lens y la edición vigente se hizo contra el artefacto de Lens, no contra la entrada original. Las causas atribuidas (corrección, re-fechado, retirada) son inferencias sobre (NDP, fecha), porque el artefacto no conserva el número de expediente.
5. **Instantánea original: irrecuperable.** El CSV de licencias de octubre (sha256 0f1009e3…, 2 921 075 B) y el callejero de 2026-10-04 no se pueden descargar hoy: la URL fechada sirve la edición de noviembre y no hay copia de archivo accesible desde el entorno de trabajo. No hubo comparación byte a byte de la entrada.

**Lo que ninguna de estas pruebas demuestra.** Las comprobaciones técnicas de la capa T muestran consistencia entre el código de Lens, el servidor MCP y las fuentes oficiales usadas. No demuestran que el dato oficial sea correcto, ni la precisión física de un punto sobre el terreno, ni que una licencia concedida corresponda a una obra iniciada o ejecutada.

## 5.4 Archivos y reproducción

| Archivo | Contenido |
|---|---|
| `phase1/scripts/independent_ambito.py` | T-independiente y T-límite; Python estándar, sin red |
| `phase1/scripts/overrides_edition.json` | 17 bajas y 7 traslados para simular la edición vigente |
| `phase1/scripts/browser_checks.js` | T-externa: bloques A (registro), B (callejero), C (WFS); se ejecutaron en un navegador sobre los dominios oficiales |
| `phase1/outputs/*.json` | Resultados agregados (sin datos personales) |
| `phase1/t-chain.mjs` | T-cadena sobre el servidor MCP real |
| `phase1/outputs/t_chain_result.json` | Resultado de T-cadena |
| `phase1/MANIFEST.sha256` | SHA-256 de todos los archivos anteriores |

Reproducir:

```sh
# T-independiente: entradas fijadas desde un clon de Lens
mkdir in && for f in data/planning/madrid_ambito_building_licences.json data/planning/madrid_ambito_state.json \
  data/planning/madrid_ambitos.geojson data/planning/madrid_urban_licences.json; do
  git -C /ruta/lens show 7dd641361ff4a13634c01cee30fc30b0422837a2:$f > in/$(basename $f); done
python3 -I phase1/scripts/independent_ambito.py in
python3 -I phase1/scripts/independent_ambito.py in phase1/scripts/overrides_edition.json

# T-cadena: servidor MCP real, sin red
MADRID_LENS_ROOT=/ruta/lens@7dd6413 node research/spatial-evidence-fidelity/phase1/t-chain.mjs
```

Comprobado el 2026-12-04: con esas entradas, las dos ejecuciones reproducen exactamente `ambito_independent_snapshot.json` y `ambito_independent_edition_nov2026.json`. Único cambio respecto al script de la Fase 1: la escritura opcional de la asignación por registro, que iba a una ruta fija del entorno de trabajo y ahora solo se hace si se define `SEFF_ASSIGN_OUT`. El cálculo no cambió.

Los bloques del navegador dependen de la edición servida el día de la ejecución. Los hashes y cabeceras HTTP de `browser_results.json` permiten saber si una nueva ejecución usa la misma edición.

## 5.5 Hallazgos que motivan el instrumento

- Deriva de edición que invierte el tipo de respuesta (COUNTED → ZERO_MATCHES) → D4, fixture SYN-F06.
- Fragilidad de los ceros en el borde (51/433) y marca de 10 m solo hacia dentro → D3, D8, fixture SYN-F04.
- Registros sin localizar persistentes y cifra municipal, no por ámbito → D3, D8, fixture SYN-F05.
- Punto de dirección inestable entre ediciones y distinto de la parcela → D9, fixture SYN-F06.
- Registro administrativo distinto de obra física → D9, fixtures SYN-F02 y SYN-F10.
