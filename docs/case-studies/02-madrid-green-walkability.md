# SK Spatial Intelligence Lab — Caso de estudio 02: Madrid Green Walkability V1

*Estado: escenario exploratorio, no validado científicamente. Registrado como caso de estudio experimental el 2026-12-20. No es un índice de caminabilidad.*

## 1. Problema profesional

Cuando se propone un itinerario peatonal «más verde», la pregunta que rara vez se contesta es cuánto cuesta. Este caso mide una sola cosa con precisión acotada: cuántos metros de recorrido adicional hay que aceptar por cada punto porcentual de cobertura de vegetación alta que se gana, en un corredor concreto, con una fuente concreta y en una fecha concreta.

La aportación no es el mapa. Es que la respuesta está acotada por una enumeración completa en lugar de por una heurística, que la fuente de vegetación se evaluó contra una referencia antes de usarla, y que la ausencia de observación no se confunde en ningún punto con ausencia de vegetación.

## 2. Área de estudio

- **Corredor:** Paseo del Prado, a la altura de la Puerta de Goya, hasta la Puerta de Alcalá por su paso occidental. Distrito de Retiro / Centro, Madrid.
- **Origen A:** 441 249,0 E, 4 474 008,7 N (ETRS89 / UTM 30N, EPSG:25830).
- **Destino B:** 441 513,5 E, 4 474 630,2 N.
- **Extensión del análisis:** mosaico de 400 000 celdas de 1 m procesadas en 40 bloques de 100 × 100 m.
- **Red:** 1 012 tramos peatonales explícitos de OpenStreetMap congelados en Gate 2A.1; dentro del presupuesto +30 % son utilizables 561 aristas y 6 399,3 m.

## 3. Arquitectura y garantías

PNOA-LiDAR 3ª cobertura → máscara de vegetación alta de 1 m (clase 5 con HAG ≥ 3 m sobre un MDT propio por TIN, más cierre 3 × 3) → cobertura por arista en corredor disuelto de 5 m → enumeración de itinerarios sobre la red congelada → lámina.

Tres garantías sostienen el resultado y conviene no confundirlas con una validación:

1. **Sello previo.** Las máscaras de 2C.1 y 2D.2 se sellaron con SHA-256 **antes** de abrir la referencia manual. La máscara cerrada se designó resultado principal también antes de evaluar. Ninguna de las dos elecciones pudo hacerse a la vista de los resultados.
2. **Método congelado.** Fijado en Gate 2D.1 y aplicado sin cambios en 2D.2, 3A y 3B. La regresión lo confirma: las máscaras de U01 y B01 recalculadas dentro del mosaico son idénticas bit a bit a las de 2D.2.
3. **Enumeración completa.** 73 942 caminos simples dentro del +30 %, evaluados con una discretización de 0,25 m. El óptimo es exacto respecto de esa métrica y dentro de ese alcance; la heurística por sí sola no lo encontró en +30 %.

Nada de esto acredita que la vegetación cartografiada esté donde el mapa dice, ni que los itinerarios sean transitables.

## 4. Métodos evaluados y descartados

| Método | Sensibilidad | Precisión | Exactitud equilibrada | Decisión |
|---|---|---|---|---|
| Segmentación automática TerraLab sobre ortofotografía | — | — | — | **NO-GO** en la configuración ensayada |
| DeepForest + SAM 3 sobre ortofotografía | 0,508 | 0,971 | 0,747 | **NO-GO** |
| LiDAR, máscara cerrada 3 × 3 | 0,877 | 0,877 | 0,887 | **GO** condicionado |
| LiDAR, máscara original | 0,846 | 0,902 | 0,884 | sensibilidad |

El primer intento fue la segmentación automática de TerraLab sobre la ortofotografía de Madrid 2025, en las mismas tres parcelas. Devolvió **cero copas aceptadas**: U01 y B01 no guardaron ninguna candidata ni bajando el umbral a 0,10, y las tres de P01 puntuaron 0,1336, 0,1125 y 0,1023, por debajo del umbral de 0,20. Sus áreas superaban el mínimo de 3 m², de modo que las excluyó la confianza y no el filtro de área. Apareció además una discrepancia espacial: el 72,98 % del área candidata caía fuera de la parcela, pese a que el servicio declaró 0 objetos descartados fuera de zona. Un recorte RGB independiente confirmó que la ortofotografía muestra copas, sombras y superficies abiertas, así que la causa no es una imagen vacía. La línea se cerró **antes de llegar a la evaluación**, por lo que no tiene métricas, y el motor no reveló identificador ni versión del modelo: es un `NO-GO` de esa configuración, no del motor.

Los otros tres se evaluaron contra los mismos 142 puntos inequívocos de las mismas tres parcelas. DeepForest + SAM 3 casi no produce falsos positivos pero no ve la mitad del arbolado: con sensibilidad 0,508 frente a un umbral de 0,75, la línea se cerró. El resultado se informó **sin optimizar sobre la referencia**, que es la parte del protocolo que hace creíble el NO-GO.

## 5. Resultados

| Itinerario | Distancia | Desvío | Cobertura | Ganancia | Metros por punto (acumulado) |
|---|---|---|---|---|---|
| Ruta mínima | 1 134,6 m | — | 49,5 % | — | — |
| Alternativa de compromiso | 1 160,9 m | +2,3 % | 57,2 % | +7,7 pp | 3,4 |
| Mejor dentro del +10 % | 1 239,6 m | +9,3 % | 58,5 % | +9,0 pp | 11,7 |
| Mejor dentro del +20 % | 1 357,2 m | +19,6 % | 59,9 % | +10,4 pp | 21,4 |
| Mejor dentro del +30 % | 1 462,6 m | +28,9 % | 60,8 % | +11,3 pp | 28,9 |

**El hallazgo principal está en la segunda fila.** 26,3 m adicionales, un 2,3 % de desvío, compran 7,7 puntos porcentuales de cobertura.

La última columna de la tabla es un **ratio acumulado**: metros adicionales sobre la ruta mínima divididos entre los puntos ganados sobre la ruta mínima. Sirve para comparar cada itinerario con el de partida, pero no dice lo que cuesta pasar de un itinerario al siguiente. Ese **coste marginal**, calculado entre filas consecutivas, es mucho más duro:

| Paso | Metros | Puntos | Coste marginal |
|---|---:|---:|---:|
| Mínima → compromiso | +26,3 m | +7,66 pp | 3,4 m/pp |
| Compromiso → mejor +10 % | +78,7 m | +1,29 pp | 61,1 m/pp |
| Mejor +10 % → mejor +20 % | +117,5 m | +1,46 pp | 80,2 m/pp |
| Mejor +20 % → mejor +30 % | +105,5 m | +0,91 pp | 115,3 m/pp |

El primer tramo es casi dieciocho veces más barato que el segundo, y unas treinta y cuatro veces más barato que el último. Los ratios acumulados (3,4; 11,7; 21,4; 28,9 m/pp) suavizan esa caída porque siguen dividiendo entre la ganancia grande del primer tramo. La curva de la lámina muestra la saturación mejor que cualquiera de las dos columnas.

La alternativa de compromiso es además el único itinerario que las **cinco** penalizaciones positivas de Dijkstra (λ ∈ {0,5; 1; 2; 4; 8}) devuelven de forma unánime. Con λ = 0 el coste penalizado se reduce a la distancia y el algoritmo devuelve, como es de esperar, la ruta mínima; los seis valores ensayados son por tanto cinco penalizaciones más el caso de control.

## 6. Observación frente a ausencia

De las 400 000 celdas procesadas, 5 921 (1,48 %) carecen de observación LiDAR: 5 651 sin ningún punto y 271 con MDT no válido. No se les asigna cobertura cero en ningún momento.

El cierre morfológico añadió 78 celdas sin observación en todo el mosaico. Esas celdas no reciben crédito de cobertura confirmada. En los corredores de los tres itinerarios comparados son **0 m²** a 3, 5 y 10 m, de modo que ninguna de las cifras de la tabla depende de ellas.

La leyenda de la lámina mantiene las cinco categorías separadas, en lugar de colapsarlas en «verde / no verde».

## 7. Procedencia y versiones

- **LiDAR:** `LiDAR-PNOA-cob3`, fecha de producto 2022-2025, teselas 440-4475, 441-4474 y 441-4475. Captura efectiva en el área: 17 y 18 de marzo de 2024, en dos pasadas; la contribución de cada fecha a la máscara no se ha cuantificado. Atribución obligatoria: «Obra derivada de LiDAR-PNOA-cob3 2022-2025 CC-BY 4.0 scne.es».
- **Red peatonal:** OpenStreetMap, extracción local del 20 de diciembre de 2026, congelada en Gate 2A.1. © OpenStreetMap contributors, ODbL 1.0.
- **Referencia:** 150 puntos fotointerpretados sobre ortofotografía de 2025, 142 inequívocos. Congelados; nunca usados para ajustar parámetros.
- **SK Lab:** rama de trabajo `claude/green-walkability-v1` sobre `main` en `5f5f2b4`.
- **Hashes:** 24 artefactos externos registrados en [`research/green-walkability/references/lineage.json`](../../research/green-walkability/references/lineage.json).

## 8. Límites científicos e interpretativos

El detalle está en [`SCIENTIFIC_LIMITATIONS.md`](../../research/green-walkability/SCIENTIFIC_LIMITATIONS.md). Los cinco que condicionan cualquier lectura:

1. **No es caminabilidad.** La variable es presencia de vegetación alta ≥ 3 m en una banda geométrica. No es sombra, microclima, confort ni accesibilidad. Los tres itinerarios incluyen 22,5 m de escaleras.
2. **El corredor no es la acera.** No excluye calzada ni edificios. Que una arista tenga cobertura no dice que esa vegetación esté sobre el espacio por el que se camina.
3. **33 meses de desfase** entre el LiDAR (17 y 18 de marzo de 2024) y la extracción de la red, y un vuelo de marzo que puede infrarrepresentar la fronda caducifolia. Ninguno de los dos efectos se ha medido.
4. **Concordancia, no exactitud.** El 0,887 compara dos productos de teledetección de fechas distintas. Un error compartido pasaría como acierto.
5. **Sin revisión independiente.** Una sola persona fotointerpretó las referencias. No hay segundo anotador, acuerdo entre anotadores, preregistro ni validación de campo de la red.

## 9. Reproducibilidad

El paquete conserva el método, los scripts tal como se ejecutaron, los resultados en JSON y CSV, la lámina y los hashes. No conserva las teselas, los pesos de los modelos, la geometría ni los rásteres.

Con los originales, la cadena se vuelve a ejecutar adaptando las rutas absolutas de los scripts. Sin ellos se puede auditar el código y comprobar la coherencia interna, pero no reejecutar. `python3 research/green-walkability/src/verify_integrity.py` comprueba los hashes del paquete, los de los artefactos externos presentes y los sellos de las tres puertas; la ejecución registrada da 16/16 sellos correctos y ningún fallo, y no necesita dependencias.

## 10. Valor práctico y líneas de investigación

El caso ofrece un patrón: separar observación de ausencia en todo el recorrido, sellar antes de evaluar, designar el resultado principal antes de ver las cifras y acotar la afirmación de optimalidad a una enumeración completa en lugar de a una heurística. Ese patrón es transferible a cualquier comparación de itinerarios por una variable derivada de teledetección.

Las líneas que abre: una segunda área con otra morfología; un vuelo de hoja desarrollada con el que contrastar el de marzo; análisis de sensibilidad del umbral de altura y del ancho de corredor; y validación de campo tanto de la vegetación como de la transitabilidad de la red.

## Conclusión crítica

**Demuestra** que, en este corredor y con estos datos, existe un itinerario que gana 7,7 puntos porcentuales de cobertura de vegetación alta por 26,3 m adicionales, que ese resultado es exacto dentro de la red, la métrica y los presupuestos declarados, y que la fuente de vegetación concuerda con una referencia fotointerpretada en 142 puntos con exactitud equilibrada 0,887.

**No demuestra** que esto mida caminabilidad, sombra, confort ni accesibilidad; que la vegetación cartografiada esté donde el mapa dice; que los itinerarios sean transitables ni recomendables; ni que el resultado valga para otro corredor, otra ciudad u otra estación del año.

## Referencias verificadas (HTTP 200, 2026-12-20)

- [Condiciones de licencia de uso del IGN](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf)
- [Tabla de productos del SCNE](http://www.scne.es/tablaProductos.php)
- [Aviso legal del Centro de Descargas del CNIG](https://centrodedescargas.cnig.es/CentroDescargas/aviso-legal)
- [Copyright de OpenStreetMap](https://www.openstreetmap.org/copyright)

Se comprobó que las tres primeras URL responden y que la fórmula de atribución para obra derivada y el identificador `LiDAR-PNOA-cob3 2022-2025` proceden de ellas. No se comprobó que el contenido de las teselas descargadas coincida con una edición concreta publicada por el CNIG más allá de su SHA-256.
