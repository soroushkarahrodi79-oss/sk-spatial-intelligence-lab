# Registro de decisiones GO / NO-GO (20 de diciembre de 2026)

Nueve puertas, tres métodos ensayados y dos descartados. Las decisiones se conservan tal como se emitieron, incluida la que cerró una línea de trabajo.

| Puerta | Objeto | Decisión |
|---|---|---|
| 2B.1 | Segmentación automática de copas (TerraLab) | **`NO-GO`** en la configuración ensayada |
| 2C.0 | Auditoría del enfoque GeoAI | `MODIFY` |
| 2C.1 | DeepForest + SAM 3 sobre ortofotografía | **`NO-GO`** |
| 2D.0 | Viabilidad de PNOA-LiDAR | `GO` condicionado |
| 2D.1 | Calibración del método LiDAR | `PASS` |
| 2D.2 | Evaluación LiDAR contra 142 puntos | `GO` condicionado |
| 3A | Preparación del ruteo | `GO` |
| 3B | Optimización de itinerarios | `GO` como escenario exploratorio |
| 4 | Composición cartográfica final | entregada y verificada |

## 2B.1 — Segmentación automática de copas, TerraLab (NO-GO en la configuración ensayada)

Primer intento de obtener la capa de arbolado, anterior a DeepForest + SAM 3.

**Motor.** Modo *Automatic* de TerraLab AI Segmentation, con modelos propios ejecutados en servidores de TerraLab. Las respuestas de ejecución no revelan identificador de modelo, arquitectura, *checkpoint* ni versión, de modo que el resultado no se puede atribuir a una versión concreta.

**Entrada.** Ortofotografía de Madrid 2025, capa WMS `ORTO_2025_10_20` del servicio oficial del Ayuntamiento de Madrid, única entrada de imagen. El campo de metadatos de la capa indica «Fuente no verificada» y no se verificó licencia ni condición de reutilización.

**Zona y parámetros de la tanda homogénea.** Las mismas tres parcelas de 100 × 100 m (U01, B01, P01), 0,03 km². Clase `tree crowns`; detalle 3; 9 *crops* por parcela; resolución objetivo 0,063 m/píxel y resolución de terreno devuelta 0,044 m/píxel; umbral de confianza 0,20; área mínima 3 m²; simplificación 0,032 m; relleno de huecos menores de 20 m²; recorte de picos activado. El detector informó 27 *crops*, 9 por zona, sin fallidos, vacíos ni limitados.

**Resultado: cero copas aceptadas en las tres parcelas.**

| Parcela | Candidatas almacenadas | Scores | Aceptadas ≥ 0,20 |
|---|---|---|---|
| U01 | 0 (también 0 bajando a 0,10) | — | 0 |
| B01 | 0 (también 0 bajando a 0,10) | — | 0 |
| P01 | 3 | 0,1336; 0,1125; 0,1023 | 0 |

Las tres áreas candidatas de P01 son 163,153, 52,060 y 32,674 m², todas por encima del mínimo de 3 m²: **las excluye el umbral de confianza, no el filtro de área**.

**Discrepancia de integridad espacial.** De 247,887 m² de área candidata total, 66,978 m² intersectan el polígono P01 y 180,910 m² (72,98 %) quedan fuera, pese a que el diagnóstico del servicio declaró 0 objetos descartados fuera de zona. Una de las tres candidatas no intersecta P01 en absoluto. La información guardada no permite saber si los *crops* recibidos eran los correctos.

**Control visual independiente.** Un recorte RGB de 50 × 50 m a 0,10 m/píxel, fuera de las tres parcelas y sin solape con ellas, muestra copas, sombras y superficies abiertas (39 176 colores distintos; rangos R 11–188, G 15–181, B 7–168). La ortofotografía no está vacía, de modo que la ausencia de detecciones no se explica por una imagen en blanco.

**`NO-GO`.** Cero detecciones aceptadas y una discrepancia espacial sin explicar. La línea se cerró **sin llegar a la evaluación contra los 142 puntos**, por lo que no hay métricas de concordancia que informar. Es un `NO-GO` **de esta configuración sobre esta imagen**, no un juicio sobre el motor: no se ensayaron otros umbrales, otras resoluciones ni otras imágenes, y la versión del modelo no se pudo documentar.

## 2C.0 — Auditoría (MODIFY)

Revisión en modo de solo lectura del enfoque de detección de arbolado. Dictamen `MODIFY`: seguir con DeepForest + SAM 3 bajo condiciones, sin entrenar modelos, sin instalar dependencias y sin tocar las 150 referencias manuales.

## 2C.1 — DeepForest + SAM 3 (NO-GO)

Calibración sobre una parcela y evaluación sobre U01, B01 y P01 contra los 142 puntos. Máscaras selladas con SHA-256 antes de abrir la referencia.

| Parcela | n | TP | FN | FP | TN | Precisión | Sensibilidad | Exactitud equilibrada |
|---|---|---|---|---|---|---|---|---|
| U01 | 46 | 6 | 4 | 0 | 36 | 1,000 | 0,600 | 0,800 |
| B01 | 48 | 12 | 13 | 0 | 23 | 1,000 | 0,480 | 0,740 |
| P01 | 48 | 15 | 15 | 1 | 17 | 0,938 | 0,500 | 0,722 |
| **Total** | **142** | **33** | **32** | **1** | **76** | **0,971** | **0,508** | **0,747** |

**NO-GO.** La precisión es alta —casi nada de lo detectado es falso— pero la sensibilidad de 0,508 queda muy por debajo del umbral de 0,75: el método no ve la mitad del arbolado. La exactitud equilibrada de 0,747 tampoco alcanza el 0,80 exigido. Se informó del resultado **sin optimizar sobre la referencia de evaluación**, como establecía el enunciado. La línea se cerró y se abrió la alternativa LiDAR.

El código se conserva en [`src/gate2c1/`](src/gate2c1/) como registro del método descartado. Los pesos de DeepForest y de SAM 3 no se incorporan.

## 2D.0 — Viabilidad de PNOA-LiDAR (GO condicionado)

Investigación de la fuente sin descargar toda la ciudad ni procesar nada. Resultado: la 3ª cobertura cubre el área piloto con ≥ 5 puntos/m², clase 5 ya etiquetada y alturas ortométricas, lo que obliga a construir un MDT propio. `GO` condicionado a calibrar primero sobre una sola parcela.

## 2D.1 — Calibración (PASS)

Una tesela, una parcela. El método quedó fijado aquí y no se modificó después. Se conservaron las dos máscaras, original y cerrada; el cierre añade 139 m², del 56,56 % al 62,12 %.

## 2D.2 — Evaluación LiDAR (GO condicionado)

Las tres parcelas procesadas con exactamente el método de 2D.1. Las **seis máscaras selladas con SHA-256 antes de consultar la referencia**, y la máscara cerrada designada como resultado principal antes de evaluar.

Resultado principal (máscara cerrada), 142 puntos: TP 57, FN 8, FP 8, TN 69.

| | Precisión | Sensibilidad | Especificidad | F1 | Exactitud equilibrada |
|---|---|---|---|---|---|
| Cerrada (principal) | 0,877 | 0,877 | 0,896 | 0,877 | 0,887 |
| Original (sensibilidad) | 0,902 | 0,846 | — | — | 0,884 |

Por parcela, la exactitud equilibrada de la máscara principal es 0,872 (U01), 0,855 (B01) y 0,883 (P01). Ninguna parcela baja de 0,50. El intervalo de Wilson al 95 % para la sensibilidad de la máscara cerrada es 0,78–0,94.

Los cuatro criterios se cumplen. **`GO` condicionado:** la máscara cerrada pasa a resultado principal y la original queda como análisis de sensibilidad, tal como se había fijado. No se seleccionó retrospectivamente la que diera mejores cifras: la cerrada gana en sensibilidad y la original en precisión.

## 3A — Preparación del ruteo (GO)

- Ruta mínima reproducida: 1 134,5929 m, |Δ| 7,6 × 10⁻⁶ m.
- Aristas utilizables y longitudes de los tres presupuestos, y suficiencia de las tres teselas comprobada ventana por ventana.
- 40 bloques procesados con el método congelado.
- **Regresión:** las máscaras de U01 y B01 recalculadas dentro del mosaico resultan **idénticas bit a bit** a las de Gate 2D.2, 0 celdas distintas. Un bloque desplazado 50 m también da 0 celdas distintas.
- 1,48 % de las celdas procesadas sin observación; el corredor de 5 m está observado en el 99,2 %.

`GO`. Cinco capas se añadieron al proyecto QGIS abierto, en un grupo propio; **el proyecto no se guardó** y ninguna capa original se modificó.

## 3B — Optimización de itinerarios (GO como escenario exploratorio)

Enumeración completa de 73 942 caminos simples dentro del +30 %, evaluados con la métrica de enumeración (discretización de 0,25 m sobre la unión de búferes por arista); las cifras publicadas proceden del recálculo posterior sobre el corredor disuelto, que coincide hasta ~5 × 10⁻⁶. Óptimos por presupuesto: +10 % → 1 239,6457 m / 58,45 % (+8,95 pp); +20 % → 1 357,1697 m / 59,92 % (+10,42 pp); +30 % → 1 462,6403 m / 60,83 % (+11,33 pp).

Verificación independiente: **828 comprobaciones, 0 fallos**.

`GO` **como escenario exploratorio** sobre red OSM 2026 y vegetación alta LiDAR 2024. La enumeración garantiza el óptimo dentro de ese alcance, y respecto de su propia métrica, no fuera de él. La heurística sola no encontró el óptimo en +30 %, y así queda registrado.

Nota de método: la primera versión del verificador marcó 7 fallos en la comprobación «corredor disuelto ≤ suma de buffers» por una diferencia del −0,2 %. El defecto estaba en la comprobación, que comparaba un corredor disuelto de extremos redondeados con áreas por arista de extremos planos. Corregida la comparación, 0 fallos. Se deja constancia porque el error estuvo en el instrumento, no en el resultado.

## 4 — Lámina final

Compuesta solo a partir de los resultados de 3B, sin ejecutar análisis nuevos. Verificación independiente de que cada cifra impresa coincide con lo guardado: **25 comprobaciones, 0 fallos**, incluidas la identidad entre la geometría de cada ruta y la unión de sus aristas trazadas, y la pertenencia de cada arista a la red congelada de 2A.1.
