# Método y contrato de métricas

## Coordenadas y convenciones angulares

- Las coordenadas y distancias son planas, en metros EPSG:25830. Los metadatos del GeoPackage deben declarar este CRS; el lector rechaza otro CRS horizontal.
- Los azimuts son **azimuts de cuadrícula** en EPSG:25830, en sentido horario desde el norte de cuadrícula: 0° norte, 90° este, 180° sur y 270° oeste. No son rumbos magnéticos. Un rumbo de campo referido al norte verdadero debe convertirse a norte de cuadrícula y conservar su incertidumbre.
- La firma radial contiene exactamente 360 rayos, en azimuts enteros de 0° a 359°, separados por un grado. El rayo `i` mide la primera intersección desde el observador con el límite de un obstáculo y se limita al alcance solicitado.
- Para una comprobación contra un objetivo concreto se usa `lineOfSightToTarget()` / `raycastAtAzimuth()`, que construye un rayo en el azimut calculado directamente desde las coordenadas del observador y del objetivo y ejecuta la intersección rayo-segmento a ese ángulo. No interpola la firma de 360 rayos. Devuelve estados separados para objetivo visible, bloqueo en la geometría suministrada, objetivo sobre un límite de obstáculo, cobertura censurada y geometría inválida. Una consulta exacta respecto a la geometría suministrada no certifica que esa fuente esté completa ni que represente todos los obstáculos físicos.
- La intersección rayo-segmento sigue la convención del método congelado de 2A: distancia de rayo positiva, parámetro del segmento en [0,1], tolerancia 1e-12 para líneas paralelas y límite `R`. Se filtran segmentos cuya distancia punto-segmento sea mayor que `R + 1 m`, igual que el margen de preparación del original.

## M1 y M2

M1 es la firma radial invariante a la dirección de la mirada. Su longitud media de rayo es la media aritmética de las 360 profundidades uniformes. La apertura omnidireccional es el área visible integrada radialmente dividida por `πR²`.

M2 extrae sectores de M1; no vuelve a lanzar rayos. Cada sector se define por azimut central y ancho angular. En un perfil del observador, su centro es `azimut + desplazamiento`. El perfil estándar usa cuatro sectores de 90°: frontal (desplazamiento 0°), posterior (180°), izquierdo (-90°) y derecho (+90°). Los azimuts y extremos se normalizan módulo 360°, incluidos los sectores que cruzan 0°.

Para un sector de ancho `Δθ`, el área visible se integra a partir de la firma radial lineal a trozos. Si los extremos angulares consecutivos tienen profundidades `r₀` y `r₁`, el intervalo aporta `Δθ(r₀² + r₀r₁ + r₁²)/6`. La apertura direccional es el área del sector dividida por `R²Δθ/2`; es adimensional y está en [0,1]. No es la proporción de direcciones que encuentran un obstáculo. La profundidad media del sector es la integral angular de la profundidad radial lineal a trozos dividida por el ancho del sector. Estos resúmenes describen la firma de un grado y su interpolación lineal; una comparación de visibilidad para objetivos se hace con la consulta directa arbitraria descrita arriba. Mediana y extremos son valores descriptivos de la firma radial y los rayos muestreados a un grado.

La asimetría frontal/posterior con signo es `apertura frontal - apertura posterior`; la asimetría izquierda/derecha con signo es `apertura izquierda - apertura derecha`. La asimetría relativa es `|a-b|/(a+b)` y se informa como no disponible cuando falta alguna apertura. Son descriptores geométricos, no medidas de exposición humana o comodidad.

## Estados de cobertura, geometría e incertidumbre

La extensión rectangular declarada por el GeoPackage solo sirve para detectar rayos censurados por el borde. Los rayos que salen de esa extensión antes de alcanzar la distancia solicitada tienen el estado `EDGE_CENSORED`; si un intervalo de sector toca esos rayos, se omiten su apertura y área. La firma solo informa `WITHIN_DECLARED_BOUNDS` cuando el rectángulo de alcance cabe dentro del rectángulo declarado. Esto no demuestra que la capa esté completa dentro de esos límites.

Para las geometrías de obstáculos locales se comprueban cierre de anillos, coordenadas finitas, área no nula, aristas de longitud cero e intersecciones del anillo consigo mismo. Una estructura local inválida produce `INVALID_GEOMETRY` y omite la firma. Un origen sobre o dentro de un obstáculo produce `ORIGIN_BLOCKED`. Estas comprobaciones no certifican todas las relaciones topológicas entre exteriores, huecos y componentes multiparte.

Si una firma contiene algún rayo censurado, su estado es `PARTIAL`. Un sector que toca cualquier rayo censurado informa `COVERAGE_CENSORED` y devuelve como nulos apertura, área, profundidad media, mediana, mínimo y máximo; los valores parciales no se presentan como resumen completo. `globalMetrics()` aplica la misma regla al círculo completo e informa todas sus métricas como nulas. Las consultas de objetivo que alcanzan el borde declarado antes del objetivo devuelven `modelVisibility: null`.

Incluso con una firma de alcance completo, la incertidumbre es `SOURCE_COMPLETENESS_UNVERIFIED`: los datos son huellas de edificios derivadas de cubiertas y no incluyen árboles, vehículos aparcados, señales, mobiliario urbano, obstáculos temporales ni geometría a altura peatonal. El cálculo no interpreta silenciosamente un rayo censurado por el borde como cielo abierto.

## Perfil de poses ordenadas

El perfil P1.4 es una lista ordenada de cinco posiciones fijas del observador. Los azimuts son rumbos de cuadrícula desde cada punto al siguiente; el último usa el anterior. Los cambios pareados de apertura y profundidad frontal caracterizan transiciones en esa geometría ordenada. La secuencia no es una red peatonal y no implica movilidad ni accesibilidad.

## Concordancia

El hash del GeoPackage de entrada coincide con el insumo de edificios original de 2A. El resultado original de 2A publica la longitud media de rayo con resolución de 0,001 m y la fracción de rayos al horizonte con resolución 0,0001, pero no conserva las 360 profundidades individuales por azimut. Cada uno de los nueve puntos se compara con media unidad de esas resoluciones de redondeo (0,00051 m y 0,000051, respectivamente); la concordancia es a nivel de esos dos resúmenes, no rayo por rayo.

La apertura original de 2A se calcula con un polígono cuyos rayos se aumentan en los vértices de obstáculos para corregir el problema de esquinas. La apertura P1 integra la firma uniforme de 360 direcciones. Son definiciones distintas y no se afirma que sus valores de apertura coincidan. La comparación solo verifica media de rayos y fracción al horizonte. Esto es una comprobación computacional contra resultados congelados, no evidencia independiente de que la geometría fuente sea precisa o completa.
