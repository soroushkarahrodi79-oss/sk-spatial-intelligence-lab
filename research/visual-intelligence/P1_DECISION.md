# Cierre de P1 y decisión de campo

## Alcance P1 completado

- Firma radial determinista de 360 rayos en EPSG:25830 y extracción reutilizable de sectores.
- Convención de azimut de cuadrícula desde el norte, ancho angular parametrizable, profundidad y apertura de sector normalizada.
- Asimetrías frontal/posterior e izquierda/derecha con signo y relativas.
- Estados explícitos de cobertura, geometría inválida, origen bloqueado e incertidumbre.
- Pruebas sintéticas y prueba de un lector GeoPackage mínimo incorporado.
- Salida diagnóstica de los nueve anclajes y perfil geométrico de cinco poses ordenadas, ambos con la geometría 2A fijada por hash y sin la capa EMT.
- Comparación de concordancia con las nueve medias de rayo y fracciones de horizonte congeladas en los resultados originales 2A.
- Formulario de campo independiente con registros separados para visibilidad física y pertenencia a un sector angular.
- Consulta de objetivo por intersección directa al azimut arbitrario, con cobertura censurada y casos geométricos de borde como estados no concluyentes; no usa interpolación de la firma radial como línea de visión de referencia.
- Prueba sintética de un obstáculo entre azimuts enteros de la firma de 360 rayos.

Los recuentos de ejecución y las comprobaciones están en [`outputs/P1_acceptance.json`](outputs/P1_acceptance.json); las profundidades por anclaje y los valores de concordancia están en [`outputs/anchor-diagnostics.json`](outputs/anchor-diagnostics.json). La concordancia con el resultado 2A cubre la media de rayo y la fracción de rayos al horizonte publicadas; no existe un vector original de 360 profundidades para comparar dirección por dirección. La apertura P1 tiene una definición radial de 360 muestras distinta del área 2A con rayos añadidos a esquinas. No se inventó ni sustituyó ninguna observación de campo por una simulación.

## Puerta para un estudio geométrico de campo acotado: GO

GO solo para un ejercicio pequeño de observación geométrica independiente dentro del área de estudio acotada, una vez congelados los nuevos puntos de campo, objetivos, regla de azimut y anchos de sector. El objetivo es medir la concordancia de línea de visión por objetivo para la geometría 2D suministrada y comprobar si los resúmenes por sector acompañan la fracción observada de objetivos visibles condicionada por dirección a través de distintos azimuts y poses ordenadas.

Este dictamen no autoriza un estudio de percepción, comodidad, accesibilidad, walkability, elección de ruta, conteos peatonales, 3D ni una expansión a toda la ciudad. M3 continúa en HOLD.

### Criterios de aceptación de campo que se deben preregistrar

1. Seleccionar nuevos puntos de campo independientemente de los nueve anclajes recuperados y documentar sus estratos de contraste; no describirlos como representativos.
2. Topografiar cada posición de observador y objetivo, punto/altura de objetivo y altura ocular; conservar la precisión horizontal y la incertidumbre de azimut de cuadrícula. No excluir silenciosamente observaciones ambiguas.
3. Mantener al equipo de campo ciego a las predicciones. Registrar visibilidad física de objetivos dentro y fuera del sector; calcular la pertenencia al sector por separado.
4. Informar matriz de confusión por objetivo, sensibilidad, especificidad, exactitud balanceada y tasas de datos inciertos/ausentes para las comprobaciones radiales de línea de visión, estratificadas por contexto y categoría de obstáculo. No usar diferencias de precisión M1/M2 como evidencia del aporte direccional.
5. Evaluar descriptivamente el aporte direccional mediante cambios pareados de orientación en una misma posición y transiciones entre poses ordenadas, comparando apertura/profundidad de sector con la fracción independiente de objetivos topografiados visibles dentro del mismo sector. Declarar el tamaño pequeño y no inferir comportamiento peatonal.
6. Usar `lineOfSightToTarget()` para cada objetivo topografiado. Si los obstáculos observados que no aparecen en la fuente explican la mayoría de los desacuerdos, o si la incertidumbre de posición/rumbo es comparable al margen angular o distancia del objetivo, volver a MODIFY y corregir la fuente/protocolo antes de ampliar cualquier afirmación.

La propuesta de campaña P2 en [`P2_FIELD_CAMPAIGN.md`](P2_FIELD_CAMPAIGN.md) define 12 estaciones exploratorias y ocho objetivos por estación, pero no selecciona coordenadas ni contiene observaciones. Antes de ejecutar la campaña sigue pendiente resolver o declarar el alcance temporal de la fuente de edificios y congelar los puntos y objetivos con sus precisiones.

Antes de recoger datos, verificar una versión actual de la fuente permitida o declarar expresamente que la comparación evalúa la instantánea histórica 2A. Si se usa esa instantánea, los resultados solo describen su concordancia con las observaciones, no la forma urbana actual.

## Límites residuales conocidos

La versión y fecha exactas de actualización de las huellas no quedaron registradas en 2A; el rectángulo de extensión no certifica que la geometría sea completa. El protocolo de visibilidad de objetivos está preparado, pero no se ha ejecutado. Los resultados de los nueve anclajes recuperados son diagnósticos computacionales únicamente. El paquete se aloja en un repositorio sin licencia publicada; cualquier reutilización queda sujeta a la decisión de derechos del titular. El adaptador GeoPackage usa la API SQLite incorporada de Node, que sigue en fase experimental; el motor radial y direccional no depende de ella.
