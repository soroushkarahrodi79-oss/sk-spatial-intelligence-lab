# Método

El método quedó fijado en Gate 2D.1, se validó en Gate 2D.2 y **no se modificó después**. Gates 3A y 3B lo aplican sin cambiar ningún parámetro. Esta es una condición del estudio: la evaluación contra la referencia se hizo una sola vez, con el método ya congelado.

## 1. De la nube de puntos a la vegetación alta

Entrada: tres teselas de PNOA-LiDAR 3ª cobertura, LAZ 1.4 formato de punto 8, 1×1 km, EPSG:25830, alturas ortométricas, ≥ 5 puntos/m². La captura efectiva en el área piloto es de los días **17 y 18 de marzo de 2024**, en dos pasadas. La contribucion de cada fecha a la mascara no se ha cuantificado: el registro por bloque no cruza fecha y clase. Las clases relevantes son 2 (suelo), 5 (vegetación alta, ≥ 3 m) y 12 (solape).

1. **Unidad de trabajo.** Un bloque de 100 × 100 m del que el proceso es responsable, más 25 m de contexto en cada lado: una ventana de 150 × 150 m. El contexto evita que el modelo del terreno y el cierre morfológico se deformen en el borde del bloque.
2. **Modelo digital del terreno.** Las teselas traen altura ortométrica y no un MDT propio, así que se construye uno: triangulación de los puntos de clase 2 con `scipy.interpolate.LinearNDInterpolator`, evaluada en la rejilla de 1 m.
3. **Altura sobre el terreno (HAG).** Para cada punto, `Z − MDT`.
4. **Máscara primaria.** Una celda de 1 m es vegetación alta si contiene **al menos un punto de clase 5 con HAG ≥ 3 m**. Es un criterio deliberadamente conservador: un solo retorno basta, pero debe ser de clase 5 y estar a 3 m del suelo.
5. **Cierre morfológico.** `scipy.ndimage.binary_closing` con elemento 3 × 3 sobre la máscara primaria. Se conservan **las dos versiones**: la original y la cerrada.

Sobre la parcela de calibración el cierre añadió 139 m², de 56,56 % a 62,12 % de cobertura.

**La máscara cerrada es el resultado principal y la original el análisis de sensibilidad.** Esta asignación se fijó en el enunciado de Gate 2D.2 *antes* de evaluar, precisamente para que no pudiera elegirse a posteriori la que diera mejores cifras.

## 2. Observación frente a ausencia

Una celda sin ningún punto LiDAR, o cuyo MDT no es válido, **no es una celda sin vegetación**: es una celda sin observación. El estudio las distingue en todo el recorrido y nunca les asigna cobertura cero.

En el mosaico de Gate 3A, de 400 000 celdas procesadas, 5 921 (1,48 %) carecen de observación: 5 651 sin ningún punto y 271 con MDT no válido.

El cierre morfológico puede añadir celdas que no fueron observadas. Esas celdas **no reciben crédito de cobertura confirmada** y tampoco se leen como ausencia de vegetación. En el mosaico son 78. En los corredores de los tres itinerarios comparados son 0 m², a 3, 5 y 10 m.

Gate 3B clasifica cada celda en cinco categorías, que son las de la leyenda de la lámina: vegetación observada directamente, añadida por el cierre con celda observada, observada sin vegetación, sin observación LiDAR y fuera del mosaico procesado.

## 3. Red peatonal y presupuestos de distancia

La red es la congelada en Gate 2A.1: 1 012 tramos de trayectorias peatonales explícitas de OpenStreetMap, extracción local del 20 de diciembre de 2026, EPSG:25830. Gate 3A reprodujo la ruta mínima de 1 134,5929 m con una diferencia de 7,6 × 10⁻⁶ m.

Los escenarios son presupuestos de distancia sobre esa ruta mínima:

| Presupuesto | Longitud máxima | Aristas utilizables | Longitud utilizable | Tramos OSM |
|---|---|---|---|---|
| +10 % | 1 248,05 m | 313 | 3 948,5 m | 93 |
| +20 % | 1 361,51 m | 447 | 5 105,4 m | 131 |
| +30 % | 1 474,97 m | 561 | 6 399,3 m | 170 |

Una arista es utilizable si existe algún camino simple de origen a destino que la recorra sin salirse del presupuesto. Las ventanas de 10 m y de 25 m de contexto de todas ellas caen dentro de las tres teselas; el único tramo que alcanzaba la tesela vecina 442-4475 (vía OSM 422266797) aporta 6,9 m utilizables en el escenario +30 %.

## 4. Cobertura de una arista y de un itinerario

La cobertura de una arista es la fracción de su corredor geométrico clasificada como vegetación alta bajo la máscara cerrada. El corredor principal es de **5 m a cada lado**; 3 m y 10 m se conservan como sensibilidad.

Para un itinerario, el corredor se **disuelve** antes de medir: los tramos que se solapan no cuentan dos veces. La diferencia no es despreciable, el disuelto elimina entre el 34 % y el 38 % del área solapada.

El corredor es puramente geométrico: no excluye la calzada ni los edificios. Es una banda alrededor del eje de la trayectoria, no el espacio por el que se camina.

## 5. Optimización de itinerarios

Dos vías, con el mismo criterio de evaluación:

1. **Dijkstra con coste penalizado.** `coste_arista = longitud_m × (1 + λ × (1 − cobertura_arista))`, con λ ∈ {0; 0,5; 1; 2; 4; 8}. Todos los valores de λ distintos de cero devuelven **el mismo camino**: 1 160,8974 m y 57,16 %. Esa es la alternativa de compromiso.
2. **Enumeración exhaustiva.** Búsqueda en profundidad de todos los caminos simples dentro del presupuesto +30 %: **73 942 caminos, enumeración completa** (el tope de 3 000 000 no se alcanzó). Para cada uno se evaluó la cobertura en 486 s.

### Qué evalúa la enumeración, y qué no

La enumeración recorre **todos** los caminos simples del grafo congelado dentro del presupuesto, de modo que no deja ninguno sin examinar. Pero la cobertura con la que los ordena no es la cifra que después se publica, y conviene separar los dos cálculos.

- **Durante la enumeración** (`fast_cov` en `src/gate3b/06_routes.py`): discretización de 0,25 m. Se rasterizan los búferes de 5 m de cada arista, se unen por identificador de subcelda para no contar dos veces el solape, y cada subcelda hereda la clase de su celda de 1 m de la máscara. La cobertura es la **proporción de subceldas únicas** cuya celda madre es vegetación alta.
- **En las cifras publicadas por itinerario** (`cat_counts` en `src/gate3b/common.py`): la misma discretización de 0,25 m, pero sobre el corredor disuelto de la geometría **fusionada** del itinerario, que es un polígono ligeramente distinto de la unión de búferes por arista, y acumulando **áreas por categoría** en vez de recuento de subceldas.

Los dos cálculos coinciden hasta unos 5 × 10⁻⁶ en los tres presupuestos: 0,5845046 frente a 0,5845028 en el +10 %, 0,5991526 frente a 0,5991480 en el +20 % y 0,6082973 frente a 0,6082920 en el +30 %. Son del orden de cinco diezmilésimas de punto porcentual, muy por debajo de cualquier diferencia con significado físico, pero **no son el mismo cálculo**.

Por tanto, la afirmación exacta es esta: dentro de este grafo, estos presupuestos y **la métrica de enumeración**, el itinerario de máxima cobertura está determinado por una enumeración completa y no por una heurística. No se afirma que sea el máximo de la cifra de corredor disuelto que aparece en la tabla, ni que lo sea fuera de este alcance.

La heurística por sí sola encontró el óptimo en +10 % y en +20 %, pero **no en +30 %** (59,92 % frente a 60,83 %). Queda registrado porque es el tipo de resultado que invita a no fiarse de la heurística sin la enumeración.

## 6. Evaluación contra la referencia

Los 142 puntos inequívocos (de 150) fotointerpretados sobre ortofotografía de 2025 en tres parcelas —U01 urbana, B01 bulevar, P01 parque— se usaron **una sola vez por método**, después de sellar las máscaras con SHA-256. Nunca se usaron para ajustar parámetros.

Es una **concordancia entre dos fuentes de fechas distintas**, no verdad terreno: el LiDAR es de marzo de 2024 y las etiquetas se interpretaron sobre ortofotografía de 2025.

Criterios fijados antes de evaluar: sensibilidad ≥ 0,75, precisión ≥ 0,75, exactitud equilibrada ≥ 0,80 y ninguna parcela con fallo grave.

## 7. Lámina final

Gate 4 solo compone. No ejecuta ningún análisis: lee los resultados guardados de Gate 3B y dibuja. `src/gate4/verificar_gate4.py` comprueba de forma independiente que cada cifra impresa coincide con lo almacenado, que la geometría de cada ruta es la unión de sus aristas trazadas y que cada arista está sobre la red congelada de Gate 2A.1.
