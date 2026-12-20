# Guía mínima de reproducción externa

Los scripts de [`src/`](src/) se conservan **sin modificar**, tal como se ejecutaron. Alterarlos rompería la correspondencia entre el código registrado y los resultados y hashes que produjo, así que la adaptación corre por cuenta de quien reproduce. Esta guía dice exactamente qué hay que cambiar, qué hace falta tener y hasta dónde llega la reproducción.

## 1. Qué se puede reproducir sin nada más

Con solo clonar el repositorio:

```sh
python3 research/green-walkability/src/verify_integrity.py
```

Comprueba el SHA-256 de los 43 archivos del paquete, que no haya ninguno sin registrar, y los 16 sellos de las puertas 2C.1, 2D.2 y 3A contra los hashes del linaje. Los 24 artefactos externos se informan como `NO_DISPONIBLE` y **no cuentan como aprobados**. Solo necesita Python 3 y su biblioteca estándar.

Eso verifica integridad y coherencia interna. **No reejecuta la cadena científica**: para eso hacen falta los datos de la sección 3.

## 2. Entorno

Los resultados registrados se produjeron con:

| Componente | Versión |
|---|---|
| Python | 3.12.16 |
| numpy | 2.5.5 |
| scipy | 1.18.1 |
| pandas | 3.1.2 |
| geopandas | 1.2.0 |
| shapely | 2.2.0 |
| pyogrio | 0.13.0 |
| pyproj | 3.8.0 |
| rasterio | 1.5.2 |
| networkx | 3.7 |
| matplotlib | 3.11.2 |
| `pdal_wrench` | el que distribuye QGIS, en `/Applications/QGIS.app/Contents/MacOS/pdal_wrench` |

No hay `requirements.txt` ni entorno fijado por hash: la tabla es un registro de lo que había, no una garantía de equivalencia. Versiones distintas de scipy o shapely pueden mover decimales.

Gate 2C.1 necesita además DeepForest y SAM 3. **Los pesos no se incluyen** y la línea quedó en NO-GO, así que su reejecución no es necesaria para el resultado principal.

El plan de trabajo original se ejecutó en macOS ARM64. Nada del método depende del sistema operativo, salvo la ruta de `pdal_wrench`.

## 3. Datos de entrada

Ninguno está en el repositorio. [`references/lineage.json`](references/lineage.json) registra el SHA-256 y el tamaño de los 24; comprueba cada uno antes de usarlo.

**Teselas LiDAR** — descárgalas del Centro de Descargas del CNIG, producto `LiDAR-PNOA-cob3`, hojas 440-4475, 441-4474 y 441-4475, H30:

| Archivo | SHA-256 |
|---|---|
| `PNOA_2024_MAD_440-4475_H30_NPC02.LAZ` | `d612c2b3d516f06a46a5ee5c7501381ffd409686095bd00bb173e09a40d1360b` |
| `PNOA_2024_MAD_441-4474_H30_NPC02.LAZ` | `51c6163f846041b3108c6c85ab67a1e985d31a4702b0f9be930ce8222b47250e` |
| `PNOA_2024_MAD_441-4475_H30_NPC02.LAZ` | `fa43cf804aca333d74e6584cdb16284d524779caed5b55c8c2a774f277e6cd05` |

Los scripts las buscan en `~/Downloads` con esos nombres exactos (`Path.home() / "Downloads"` en `src/gate2d/gate2d2_process.py` y `src/gate3a/lidar_method.py`). Si las pones ahí con su nombre original, no hay que tocar nada.

Si el CNIG hubiera republicado la tesela y el hash no coincidiera, **el resultado no sería reproducible**: no hay forma de recuperar la edición exacta que se usó más allá de ese hash.

**Red peatonal y referencia** — no son públicas en este repositorio. Están en la máquina del autor, en `~/processing/`:

| Artefacto | Archivo | Qué contiene |
|---|---|---|
| Red congelada en Gate 2A.1 | `madrid_green_walkability_gate2a.gpkg` | 1 012 tramos OSM y la ruta mínima de 1 134,5929 m |
| GeoPackage base del proyecto | `madrid_green_walkability.gpkg` | capas de partida del piloto |
| Referencia manual | `referencia_manual_canopy_2b.gpkg` | 150 puntos fotointerpretados, 142 inequívocos |

Sus hashes están en el linaje. **Sin estos tres archivos la cadena no se puede reejecutar**, y es la limitación principal de esta guía: la red deriva de OpenStreetMap (ODbL) y la referencia de una ortofotografía de 2025 cuyos términos de reutilización no constan, así que no se redistribuyen aquí.

## 4. Rutas que hay que adaptar

Cada script trae rutas absolutas de la máquina del autor. Esta es la lista completa:

| Script | Rutas que contiene |
|---|---|
| `gate2c1/00_fetch_parcels.py` | intérprete `…/environments/sk-geoai/.venv/bin/python` |
| `gate2c1/02_deepforest.py` | caché de pesos de DeepForest |
| `gate2c1/03_sam3.py` | caché de pesos de SAM 3 |
| `gate2c1/05_phaseB.py` | raíz `…/Workspace/environments` |
| `gate2c1/06_seal_and_evaluate.py` | `~/processing/referencia_manual_canopy_2b.gpkg` |
| `gate2d/gate2d2_process.py` | `pdal_wrench` y `~/Downloads` (teselas) |
| `gate2d/gate2d2_evaluate.py` | `~/processing/referencia_manual_canopy_2b.gpkg` |
| `gate3a/lidar_method.py` | `pdal_wrench` y `~/Downloads` (teselas) |
| `gate3a/01_budget.py`, `gate3a/02_edges.py` | `~/processing/` |
| `gate3a/probe_graph.py` | los dos GeoPackages de `~/processing/` |
| `gate3b/common.py` | `~/Workspace/gate3a/` (salidas de la puerta anterior) |
| `gate3b/06_routes.py` | `~/processing/madrid_green_walkability.gpkg` |
| `gate3b/08_verify.py` | `~/processing/` |
| `gate4/composicion_gate4.py` | `~/Workspace/gate3b/salida/` |
| `gate4/verificar_gate4.py` | salidas de 3B y la red congelada |

**Los scripts leen con rutas absolutas pero escriben con rutas relativas.** Hay que invocarlos desde el directorio de trabajo de su puerta, que es donde se crea el subdirectorio `salida/` o `run/`:

```
<raíz>/gate2d1/   -> src/gate2d/*.py
<raíz>/gate3a/    -> src/gate3a/*.py
<raíz>/gate3b/    -> src/gate3b/*.py
<raíz>/gate4/     -> src/gate4/*.py
```

Invocarlos desde el repositorio falla con `FileNotFoundError` sobre `salida/`.

## 5. Orden de ejecución

```sh
# 1. Máscara LiDAR y evaluación contra la referencia  (desde gate2d1/)
python3 .../src/gate2d/gate2d1.py            # calibración, fija el método
python3 .../src/gate2d/gate2d2_process.py    # U01, B01, P01 + sello SHA-256
python3 .../src/gate2d/gate2d2_evaluate.py   # 142 puntos, solo DESPUÉS del sello

# 2. Preparación del ruteo  (desde gate3a/)
python3 .../src/gate3a/01_budget.py          # presupuestos y aristas utilizables
python3 .../src/gate3a/02_edges.py           # GeoPackage de aristas
python3 .../src/gate3a/03_run_blocks.py      # 40 bloques, secuencial
python3 .../src/gate3a/04_corridors.py       # cobertura por arista

# 3. Itinerarios  (desde gate3b/)
python3 .../src/gate3b/05_cells_edges.py
python3 .../src/gate3b/06_routes.py          # Dijkstra con lambda + enumeración exhaustiva
python3 .../src/gate3b/07_export.py
python3 .../src/gate3b/08_verify.py          # 828 comprobaciones
python3 .../src/gate3b/09_lambda_table.py

# 4. Lámina  (desde gate4/)
python3 .../src/gate4/composicion_gate4.py
python3 .../src/gate4/verificar_gate4.py     # 25 comprobaciones
```

`src/gate2c1/` corresponde al método descartado por NO-GO y no forma parte de esta cadena.

El paso 3 es el más costoso: la enumeración de los 73 942 caminos simples y el cálculo de su cobertura exacta tardó 486 s. `03_run_blocks.py` procesa los 40 bloques en serie; el paralelismo con `ProcessPoolExecutor` falla en entornos con restricciones de semáforos POSIX.

## 6. Qué debe salir

| Comprobación | Resultado registrado |
|---|---|
| Ruta mínima reproducida | 1 134,5929 m, \|Δ\| 7,6 × 10⁻⁶ m |
| Regresión de máscaras U01 y B01 frente a 2D.2 | 0 celdas distintas (idénticas bit a bit) |
| Concordancia de la máscara cerrada, 142 puntos | sensibilidad 0,877, precisión 0,877, equilibrada 0,887 |
| Enumeración dentro del +30 % | 73 942 caminos simples, enumeración completa |
| Alternativa de compromiso | 1 160,8974 m, 57,16 % |
| Mejor dentro del +10 % | 1 239,6457 m, 58,45 % |
| `08_verify.py` | 828 comprobaciones, 0 fallos |
| `verificar_gate4.py` | 25 comprobaciones, 0 fallos |
| `verify_integrity.py` | 83 comprobaciones, 0 fallos |

Los valores completos están en [`results/`](results/). Si una cifra no coincide, compara primero los hashes del linaje: una tesela distinta o una red distinta explican la diferencia antes que el código.

## 7. Límites de esta reproducción

1. **No es reproducción independiente.** Reejecutar este código con estos datos comprueba determinismo, no corrección. Una implementación independiente del método sería una comprobación distinta y más fuerte.
2. **Falta la mitad de las entradas.** Red y referencia no se redistribuyen. Sin ellas solo se puede llegar hasta la máscara de vegetación.
3. **El entorno no está fijado.** La tabla de la sección 2 es un registro, no un lockfile.
4. **La contribución por fecha no está cuantificada.** La captura es de los días 17 y 18 de marzo de 2024 y el registro por bloque no cruza fecha y clase, así que reejecutar no resolverá cuántos puntos de clase 5 vienen de cada pasada.
5. **Nada de esto valida el resultado.** Las limitaciones científicas están en [`SCIENTIFIC_LIMITATIONS.md`](SCIENTIFIC_LIMITATIONS.md) y no las levanta ninguna reejecución.
