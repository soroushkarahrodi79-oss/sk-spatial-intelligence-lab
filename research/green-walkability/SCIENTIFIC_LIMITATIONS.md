# Limitaciones científicas de Madrid Green Walkability V1

## Qué se puede afirmar

- Sobre **este** grafo congelado, **estos** presupuestos y **la métrica de enumeración**, el itinerario de máxima cobertura está determinado por una enumeración completa de los 73 942 caminos simples dentro del +30 %, no por una heurística. La cobertura con la que se ordenan se evaluó sobre una discretización de 0,25 m de la unión de búferes por arista; las cifras publicadas por itinerario proceden de un recálculo posterior sobre el corredor disuelto de la geometría fusionada. Los dos cálculos coinciden hasta ~5 × 10⁻⁶, pero son distintos, y la garantía de optimalidad es sobre el primero. Véase [`METHOD.md`](METHOD.md), sección 5.
- En los 142 puntos de las tres parcelas, la superficie de vegetación alta derivada del LiDAR de 2024 concuerda con las etiquetas fotointerpretadas sobre ortofotografía de 2025 con sensibilidad 0,877, precisión 0,877 y exactitud equilibrada 0,887.
- Las máscaras de U01 y B01 recalculadas dentro del mosaico de Gate 3A son idénticas bit a bit a las de Gate 2D.2: el método es estable frente al cambio de unidad de trabajo.
- Las cifras impresas en la lámina coinciden con los resultados almacenados (25 comprobaciones) y los productos intermedios son internamente consistentes (828 comprobaciones).
- Los artefactos conservan los hashes que se les sellaron antes de abrir la referencia (16 sellos comprobados).

## Qué no se puede afirmar

- **Que esto mida caminabilidad.** La variable es presencia de vegetación alta ≥ 3 m dentro de un corredor geométrico. No es sombra, no es microclima, no es confort, no es calidad del espacio público y no es accesibilidad.
- **Que los itinerarios sirvan para navegar.** Son una comparación exploratoria. Los tres incluyen los dos tramos de escaleras de Gate 2A.1 (vías OSM 158854578 y 1259314909, 22,5 m), de modo que ninguno está libre de escalones.
- **Que la concordancia de 0,887 sea exactitud.** Es acuerdo entre dos fuentes de fechas distintas (LiDAR 2024, ortofotografía 2025), ambas teledetección, ninguna verdad terreno. Un error compartido por las dos pasaría como acierto.
- **Que el resultado se generalice.** Un corredor, un barrio, una ciudad, un vuelo, una estación del año. No hay segunda área, ni validación cruzada espacial, ni conjunto retenido.
- **Que la diferencia entre itinerarios sea significativa.** No hay intervalo de confianza sobre las coberturas de ruta, ni prueba de hipótesis, ni análisis de cuánto cambiaría el orden con otra máscara o con otro ancho de corredor. La sensibilidad calculada (3 m y 10 m, máscara original) mantiene la ganancia de la mejor alternativa del +10 % entre +8,4 y +9,2 pp, pero eso describe la robustez de una cifra, no su significación.

## Defectos y límites del propio instrumento

1. **El corredor no es el espacio peatonal.** Es una banda geométrica de 5 m a cada lado del eje. Incluye calzada, edificios y cualquier otra cosa que caiga dentro. La cobertura de una arista no dice que esa vegetación esté sobre la acera.
2. **La captura no es estrictamente de un solo día.** En las ventanas de 150 m de los 40 bloques hay 6 942 976 puntos del 17 de marzo de 2024 y 305 869 del 18. La clase 12 (solape) suma 295 376. En 4 de los 40 bloques el conteo del 18 supera al de la clase 12 en 10 493 puntos, así que al menos esos puntos de la segunda pasada no son solape. **El registro por bloque no cruza fecha y clase**, de modo que no se puede cuantificar cuántos puntos de clase 5 proceden de cada día. El efecto previsible es pequeño y no se ha medido.
3. **Desfase temporal de 33 meses** entre el LiDAR (marzo de 2024) y la extracción de la red (diciembre de 2026). Los árboles cambian y la red también. Lo que cambió entre las dos fechas no se puede separar del error de método.
4. **Vuelo de marzo.** Un vuelo de primeros de primavera puede infrarrepresentar la fronda de las especies caducifolias, que son buena parte del arbolado del Paseo del Prado. La magnitud de esa infrarrepresentación no se ha estimado.
5. **Dependencia de la clasificación del proveedor.** La máscara se apoya en la clase 5 tal como la etiquetó el PNOA. Un error de clasificación del proveedor se propaga sin que este estudio lo detecte.
6. **Un umbral, sin análisis de sensibilidad.** El criterio «al menos un punto de clase 5 con HAG ≥ 3 m» no se ha variado. No se sabe cuánto cambiarían los resultados con dos puntos, o con 2,5 m, o con 4 m.
7. **El cierre morfológico 3 × 3 es una elección, no un resultado.** Se designó como principal antes de evaluar, lo que evita el sesgo de selección, pero no lo convierte en el valor óptimo. No se probaron otros tamaños.
8. **Red candidata, no validada.** La red peatonal de Gate 2A.1 es una extracción de OpenStreetMap congelada. Nadie ha comprobado en campo que esos 1 012 tramos existan, sean transitables ni estén correctamente conectados.
9. **Una sola arista con datos insuficientes.** En los tres presupuestos hay exactamente una arista con `DATOS_INSUFICIENTES` (2,44 m). Es marginal, pero existe.
10. **Sin revisión humana independiente.** Las 150 referencias las fotointerpretó una sola persona. No hay segundo anotador, ni acuerdo entre anotadores, ni preregistro externo. Ningún revisor ajeno ha examinado el método, las referencias ni los dictámenes.

## Reproducibilidad externa

Limitada por decisión de alcance. El paquete no incluye las teselas LiDAR, la geometría de la red ni los rásteres de máscara. Quien no disponga de los originales puede leer el método, auditar el código y comprobar la coherencia interna, pero no puede volver a ejecutar la cadena. Los hashes de los 24 artefactos excluidos permiten a quien sí los tenga comprobar que son los mismos que produjeron estos resultados.

Los scripts conservan rutas absolutas de la máquina del autor. Es deliberado —el código registrado debe ser el que produjo los resultados— y obliga a adaptarlas antes de reejecutar.

## Qué haría falta para subir el estatus

Una segunda área piloto con características distintas; validación de campo de una muestra de celdas, independiente del LiDAR y de la ortofotografía; un segundo anotador ciego sobre las referencias; análisis de sensibilidad del umbral de altura, del tamaño del cierre y del ancho de corredor; un vuelo de hoja desarrollada con el que contrastar el de marzo; y verificación en campo de la transitabilidad de la red. Mientras falte todo eso, el paquete es un escenario exploratorio y así debe citarse.
