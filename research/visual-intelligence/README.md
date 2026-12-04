# Madrid Visual Intelligence — paquete de investigación P1 direccional 2D

**Nomenclatura:** en este paquete, «P1» y «P2» son `VI-P1` y `VI-P2`; no son los gates `MCP-P1` y `MCP-P2` de la issue #27.

**Estado:** implementación experimental acotada, versión 0.1.0. **No es un índice validado de walkability.** Step 0 conserva el resultado **MIXED**. Este paquete no usa la capa EMT, no reproduce Step 0, no incluye geometría 3D y no infiere una ruta transitable, accesibilidad, comodidad, percepción ni comportamiento peatonal.

## Alcance

El motor calcula una firma radial de 360 direcciones por posición de observador a partir de límites de huellas de edificios 2D. Los sectores M2 se extraen de esa misma firma. Por tanto, M1 y M2 comparten la profundidad de línea de visión de cada objetivo. Este paquete no compara su precisión. La aportación direccional es resumir profundidad y apertura visual condicionadas por el azimut, asimetrías frontal/posterior e izquierda/derecha, y cambios entre poses ordenadas explícitamente.

M0 morfológico y M3 de visibilidad 3D quedan fuera de este incremento P1. M3 sigue en HOLD.

## Entradas y ejecución

El paquete no requiere dependencias externas. Usa APIs incorporadas en Node.js, incluida `node:sqlite` (Node 22.13+). La API SQLite de Node sigue en fase experimental/desarrollo activo en algunas versiones compatibles; su uso está aislado en un adaptador de lectura reemplazable. El motor de rayos acepta geometrías GeoJSON ordinarias. El programa abre el GeoPackage 2D original en modo de solo lectura y no lo copia al repositorio.

Obtén el archivo permitido de huellas 2D desde el archivo original de 2A en el commit fijado en [`references/lineage.json`](references/lineage.json). Verifica su SHA-256 antes de usarlo. Después ejecuta:

```sh
node research/visual-intelligence/src/run-diagnostics.mjs \
  --gpkg /ruta/a/buildings_25830.gpkg \
  --output-dir research/visual-intelligence/outputs
```

El programa se detiene si cambia el hash de entrada. Escribe:

- [`outputs/anchor-diagnostics.json`](outputs/anchor-diagnostics.json): los nueve anclajes recuperados de 2A, cada firma radial de 360 rayos y un barrido de ocho orientaciones con sectores frontal, posterior, izquierdo y derecho de 90°.
- [`outputs/orientation-sequence-profile.csv`](outputs/orientation-sequence-profile.csv): perfil geométrico ordenado de cinco poses construido con los anclajes cand-022 a cand-026. El orden y los azimuts son explícitos; esto no afirma que exista un recorrido peatonal transitable.

Las medias de rayo y fracciones de rayos al horizonte de [`references/phase2a-mean-rays.csv`](references/phase2a-mean-rays.csv) son una referencia de resultados, no una copia de los datos de entrada. La ejecución las compara respetando el redondeo publicado. [`references/lineage.json`](references/lineage.json) conserva commits y hashes originales.

El resumen de pruebas y diagnósticos ejecutados está en [`outputs/P1_acceptance.json`](outputs/P1_acceptance.json).

## Pruebas

Ejecuta solo las pruebas aisladas del paquete:

```sh
node --test research/visual-intelligence/test/*.test.mjs
```

Las escenas sintéticas cubren espacio abierto, calle recta, intersección, calle sin salida, plaza, observador junto a fachada, cambio de orientación, rotación, sector que cruza el norte, geometría inválida, cobertura censurada, determinismo y convención de azimut. Una GeoPackage sintética pequeña comprueba el lector incorporado. La prueba de concordancia con los nueve anclajes reales forma parte de `run-diagnostics.mjs` y requiere el GeoPackage original fijado por hash, fuera de este repositorio.

El workflow CI existente del laboratorio ejecuta estas pruebas en cada pull request. Para comparar con un objetivo topografiado usa `lineOfSightToTarget()`; esta calcula una intersección directa al azimut arbitrario entre sus coordenadas y no toma la firma de un grado ni su interpolación como referencia exacta. La cobertura censurada se devuelve como estado no concluyente y métricas nulas.

## Interpretación

Los nueve anclajes son casos de diagnóstico de una fase exploratoria previa. No son una validación independiente ni una muestra representativa. El barrido de orientaciones es una prueba de sensibilidad controlada, no una dirección corporal observada. Las huellas no incluyen árboles, vehículos aparcados, mobiliario urbano, objetos temporales ni otros bloqueadores visuales. La extensión rectangular declarada no demuestra cobertura completa. Los resultados emiten estos límites mediante estados explícitos.

El formulario de campo independiente está en [`FIELD_FORM.md`](FIELD_FORM.md); la propuesta de campaña exploratoria de 12 estaciones y 96 pares está en [`P2_FIELD_CAMPAIGN.md`](P2_FIELD_CAMPAIGN.md); el dictamen de P1 está en [`P1_DECISION.md`](P1_DECISION.md). La propuesta no contiene coordenadas ni observaciones. Cualquier dato de campo debe recogerse por separado y nunca inferirse de las salidas del modelo.
