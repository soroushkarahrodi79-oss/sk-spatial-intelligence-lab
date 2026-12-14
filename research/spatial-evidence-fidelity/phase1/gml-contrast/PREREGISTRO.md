# Contraste MCP frente al GML oficial de ámbitos: criterios fijados antes de ejecutar

Fecha: 2026-12-14. Este archivo se confirma en git antes de la primera ejecución del contraste. Los umbrales no se cambian después.

## Objeto

Madrid Evidence MCP v0.5.1 (`e237c0b`) con Lens `3a78b01`, frente a una referencia construida desde el GML del WFS municipal. Sin modelos de lenguaje.

## Qué significa 0,05 m

Es una tolerancia de **transformación** entre el GML (EPSG:25830) y el artefacto de Lens (EPSG:4326). No es precisión posicional municipal, que la fuente no declara.

Justificación, con propiedades de la entrada y no con resultados del contraste:

| Fuente de diferencia | Cota aproximada |
|---|---|
| Redondeo a 8 decimales del artefacto | 1 mm |
| Ida y vuelta 25830 / 4326 con la misma operación PROJ (ETRS89 a WGS84 nula) | < 1 mm |
| Arista recta en lon/lat (Lens) frente a recta en UTM (referencia); arista más larga 1 096 m | 2 cm |
| Distancia de Lens (esfera, acimutal equidistante) frente a distancia en cuadrícula UTM, a 10 m | 3 cm |

## Métrica geométrica

Por ámbito, en EPSG:25830: distancia de Hausdorff discreta entre los contornos (`shapely.hausdorff_distance`, `densify=0.01`), referencia frente a artefacto reproyectado. El área de la diferencia simétrica se informa, sin umbral propio.

## Censo y cobertura puntual (no son lo mismo)

- **Censo completo de geometrías:** todos los códigos, partes, huecos, validez y pares de ámbitos.
- **Cobertura puntual finita** (determinista, sin azar): un punto interior por parte; uno dentro de cada hueco; en cada anillo, los puntos medios de sus 4 aristas más largas, desplazados a ambos lados a 0,10 m, 1 m y 10 m; un punto en cada solape de área positiva; las cuatro esquinas del rectángulo envolvente de cada ámbito (ampliado 25 m) y cuatro puntos fuera del municipio. Los puntos a ≤ 0,05 m de algún contorno de referencia se informan aparte y no cuentan.

Ningún conjunto finito de puntos demuestra la igualdad en todo el plano.

## Criterios de aceptación

1. Mismos 724 códigos; mismo número de partes y huecos por código; 0 geometrías inválidas en la referencia y en el artefacto.
2. Hausdorff máximo ≤ 0,05 m.
3. Fuera de la banda de 0,05 m, `ambito_at_point` del servidor MCP efectivo coincide con la referencia (código o abstención). La referencia admite varios códigos en un punto; si el MCP devuelve solo uno de varios, el caso se cuenta aparte como ambigüedad.
4. `ambito_building_licences` de los 724 códigos: `building_licences` y `within_10m_of_boundary` idénticos a los de `independent_ambito.py` ejecutado sin cambios sobre la geometría de referencia; y totales por grupo idénticos.
5. Control de regresión: con la geometría anterior al PR 309 (Lens `aa5da4d`), los criterios 1 o 3 deben fallar, incluidos puntos de API.19.01 o API.02.14.
6. Dos ejecuciones dan salidas idénticas, salvo marcas de tiempo.

## Semántica de la distancia de 10 m

`within_10m_of_boundary`: licencias cuyo punto de dirección cae dentro del ámbito y está a ≤ 10 m (inclusive) del segmento de anillo más cercano de ese ámbito, huecos incluidos. Solo hacia dentro. Lens la mide sobre una esfera (acimutal equidistante centrada en el punto); la referencia, en metros de cuadrícula UTM. Los registros entre 9,95 m y 10,05 m se listan aparte, pero el criterio 4 exige igualdad.

## Solapes

Para cada par de ámbitos, en la referencia: área de intersección 0 es contacto de borde; área positiva que desaparece al erosionar 0,025 m es una esquirla dentro de la tolerancia; el resto es solape real. Un solape real en el que el MCP devuelve un único código sin avisar se informa como respuesta ambigua. No se cambia el contrato del MCP.

## Dictamen

- **GO:** se cumplen los seis y no hay solapes reales.
- **MODIFY:** se cumplen 1, 2, 4, 5 y 6, y lo que falla es una limitación acotada del comportamiento (por ejemplo, solapes).
- **HOLD:** la referencia no es comparable o el control de regresión no detecta el defecto.
- **NO-GO:** el MCP actual discrepa de la referencia en geometría, punto o recuentos.

## Límites conocidos de antemano

GML y GeoJSON salen del mismo productor. GDAL, GEOS y PROJ son las mismas bibliotecas que usa parte del ecosistema; la independencia es de serialización, lector y predicado, no de fuente ni de revisión humana. Las licencias y sus coordenadas son las del artefacto de Lens. No es validación externa ni exactitud en campo. No cierra la issue #59.
