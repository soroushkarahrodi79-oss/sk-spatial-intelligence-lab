# Madrid Green Walkability — caso de estudio experimental V1

**Estado:** escenario exploratorio, versión 0.1.0, registrado el 20 de diciembre de 2026. **No es un índice validado de caminabilidad.** El paquete compara itinerarios peatonales por la cobertura de vegetación alta derivada de LiDAR (captura de los días 17 y 18 de marzo de 2024), en un corredor piloto. No mide sombra, microclima ni condiciones de marcha, no evalúa accesibilidad y no es un producto de navegación para usuarios finales.

**Nomenclatura:** en este paquete, «Gate 2C», «Gate 2D», «Gate 3A», «Gate 3B» y «Gate 4» son las puertas de decisión de este estudio. No son los gates `MCP-P0`–`MCP-P4` de la [issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27) ni las fases `VI-P1`/`VI-P2` de [`research/visual-intelligence/`](../visual-intelligence/README.md). Son secuencias distintas.

**Relación con otros paquetes del laboratorio:** `VI-P1` calcula firmas visuales direccionales en Lavapiés a partir de huellas de edificios y declara explícitamente que no es un índice de caminabilidad. Este paquete es independiente: otra área, otra fuente (LiDAR), otra variable (vegetación alta) y otro método (ruteo sobre red OSM). Comparten la advertencia: ninguno mide caminabilidad.

## Alcance

El corredor piloto va del Paseo del Prado, a la altura de la Puerta de Goya, a la Puerta de Alcalá por su paso occidental, en EPSG:25830. Sobre la red peatonal explícita congelada en Gate 2A.1 (1 012 tramos de OpenStreetMap, ruta mínima de 1 134,5929 m) se comparan itinerarios por su cobertura de vegetación alta dentro de un corredor geométrico de 5 m a cada lado.

Tres itinerarios componen el resultado principal:

| Itinerario | Distancia | Desvío | Cobertura | Ganancia |
|---|---|---|---|---|
| Ruta mínima | 1 134,6 m | — | 49,5 % | — |
| Alternativa de compromiso | 1 160,9 m | +2,3 % | 57,2 % | +7,7 pp |
| Mejor alternativa dentro del +10 % | 1 239,6 m | +9,3 % | 58,5 % | +9,0 pp |

El hallazgo que el estudio destaca es el primero: **26,3 m adicionales de recorrido a cambio de 7,7 puntos porcentuales de cobertura**, unos 3,4 m por punto ganado. Los óptimos de los presupuestos +20 % y +30 % (1 357,2 m / 59,9 % y 1 462,6 m / 60,8 %) se conservan como contexto.

## Qué contiene

- [`METHOD.md`](METHOD.md): el método congelado, de la nube de puntos a la comparación de itinerarios.
- [`REPRODUCTION.md`](REPRODUCTION.md): guía mínima de reproducción externa: entorno, rutas locales, artefactos de entrada, orden de ejecución, resultados esperados y límites.
- [`DECISIONS.md`](DECISIONS.md): el registro GO/NO-GO de las nueve puertas, incluidos los dos métodos descartados: la segmentación automática de TerraLab en Gate 2B.1 y DeepForest + SAM 3 en Gate 2C.1.
- [`SCIENTIFIC_LIMITATIONS.md`](SCIENTIFIC_LIMITATIONS.md): qué se puede y qué no se puede afirmar.
- [`LICENSE_PROVENANCE.md`](LICENSE_PROVENANCE.md): procedencia, licencias y fórmulas de atribución obligatorias.
- [`references/lineage.json`](references/lineage.json): fuentes, hashes SHA-256 de todo lo incluido y de todo lo excluido, y el commit base del laboratorio.
- [`results/`](results/): métricas, sellos y verificaciones en JSON y CSV.
- [`figures/`](figures/): la lámina científica final en PDF vectorial y en PNG.
- [`src/`](src/): los scripts, agrupados por puerta, **tal como se ejecutaron**.

## Qué no contiene, y por qué

No se incorporan las tres teselas LiDAR (240 MB), los pesos de DeepForest ni de SAM 3, los GeoPackages de red y de rutas, los rásteres de máscara, la enumeración completa de los 73 942 caminos ni los ficheros intermedios `.npz` y `.pkl`. Son datos brutos pesados, pesos de modelos, geometría de terceros o productos regenerables. [`references/lineage.json`](references/lineage.json) registra el SHA-256 y el tamaño de los 24 artefactos excluidos, de modo que quien disponga de los originales puede comprobar que son exactamente los que produjeron estos resultados.

Esto limita la reproducibilidad externa: sin los originales, un tercero puede leer el método, auditar el código y comprobar la coherencia interna de los resultados, pero no puede volver a ejecutar la cadena. Es la misma limitación que declara [`research/visual-intelligence/`](../visual-intelligence/LICENSE_PROVENANCE.md).

## Verificación de integridad

```sh
python3 research/green-walkability/src/verify_integrity.py
```

No necesita dependencias externas, solo la biblioteca estándar de Python 3. Comprueba tres cosas:

1. El SHA-256 de cada archivo del paquete contra `references/lineage.json`, y que no haya archivos sin registrar.
2. El SHA-256 de cada artefacto externo, cuando está presente en la máquina. Si no lo está, lo informa como `NO_DISPONIBLE` y no lo cuenta como aprobado.
3. Los hashes contra los sellos emitidos en 2C.1, 2D.2 y 3A. Los dos primeros se emitieron **antes** de abrir la referencia manual: esa comprobación acredita que las máscaras evaluadas son las selladas y que no se ajustaron después de ver la referencia.

El informe se escribe en [`results/verificacion_integridad.json`](results/verificacion_integridad.json). La ejecución registrada el 20 de diciembre de 2026 dio **16/16 sellos correctos** y ningún fallo.

Este programa no forma parte de `npm test`: la suite autónoma del laboratorio es de Node y no ejecuta Python. Se ejecuta a mano, y así se declara.

## Reproducibilidad

Los scripts de [`src/`](src/) se conservan **sin modificar**, con las rutas absolutas de la máquina del autor. No se han parametrizado a propósito: alterarlos rompería la correspondencia entre el código registrado y los resultados y hashes que produjo. Para volver a ejecutarlos hay que adaptar esas rutas y disponer de:

- Las tres teselas LiDAR, descargadas del Centro de Descargas del CNIG (hashes en el linaje).
- El GeoPackage de la red congelada de Gate 2A.1 y el de la referencia manual.
- Un entorno Python con numpy, scipy, rasterio, geopandas, pandas, networkx, shapely y matplotlib, y `pdal_wrench` para recortar las teselas.

El orden es: `src/gate2d/` (máscara y evaluación), `src/gate3a/` (presupuestos, aristas, 40 bloques, corredores), `src/gate3b/` (celdas, rutas, exportación, verificación), `src/gate4/` (lámina y su verificación). `src/gate2c1/` corresponde al método descartado y se conserva solo como registro del NO-GO.

Los scripts leen con rutas absolutas pero **escriben con rutas relativas**, así que hay que invocarlos desde el directorio de trabajo de su puerta (`gate3a/`, `gate3b/`, `gate4/`), no desde el repositorio.

Dos verificaciones independientes acompañan al resultado y se vuelven a ejecutar con los scripts incluidos: `src/gate3b/08_verify.py` (828 comprobaciones geométricas y de consistencia) y `src/gate4/verificar_gate4.py` (25 comprobaciones de que cada cifra impresa en la lámina coincide con lo guardado). Ambas se reejecutaron desde las copias de este paquete el 20 de diciembre de 2026 y dieron 828/0 y 25/0.

## Lámina científica

[`figures/gate4_madrid_green_walkability.pdf`](figures/gate4_madrid_green_walkability.pdf) es el entregable final: A3 apaisado, con el mapa, la leyenda que separa la red OSM de 2026 de la superficie LiDAR de 2024, la gráfica de distancia adicional frente a cobertura con los cinco escenarios, la tabla comparada, la escala, el norte de cuadrícula, las fuentes, las fechas y los límites metodológicos. El PNG a 220 ppp acompaña al PDF para poder verla en el navegador.

La lámina lleva a pie de mapa las dos atribuciones obligatorias: la del CNIG para obra derivada de PNOA-LiDAR y la de OpenStreetMap.
