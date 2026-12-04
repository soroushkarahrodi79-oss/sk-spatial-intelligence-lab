# Formulario para observación geométrica independiente

**Objetivo:** registrar observaciones físicas de línea de visión para una comprobación geométrica independiente. Este formulario no mide percepción, comodidad, accesibilidad, elección de ruta, marcha ni conteos peatonales. El equipo de campo no debe ver las predicciones del modelo hasta que las observaciones estén cerradas.

## Pose del observador

| Campo | Registro |
|---|---|
| ID de observación / iniciales del observador | |
| Fecha y hora local | |
| Coordenadas este y norte | EPSG:25830, metros |
| Método y precisión horizontal | Instrumento, calidad de fijación y precisión 1σ estimada o tolerancia declarada |
| Altura ocular sobre el suelo local | metros y método de medida |
| Dirección | azimut de cuadrícula horario desde el norte de cuadrícula EPSG:25830, grados |
| Método e incertidumbre de dirección | Línea topográfica, brújula calibrada y corregida a norte de cuadrícula u otro método; registrar incertidumbre |
| Superficie / nota de pendiente local | Descripción únicamente |
| Referencia fotográfica, si procede | ID de archivo, posición y dirección de cámara, hora, consentimiento o condiciones fotográficas aplicables |

## Observaciones de objetivos fijos

Crea una fila por objetivo topografiado. Fija las ubicaciones y alturas de los objetivos antes de que el observador registre la visibilidad.

| ID del objetivo | Coordenadas y CRS | Altura / punto visible del objetivo | Azimut desde observador (cuadrícula) | Distancia (m) | ¿Dentro del sector elegido? | ¿Físicamente visible desde el ojo? | Confianza / motivo si no está claro |
|---|---|---|---:|---:|---|---|---|
| | | | | | Sí / no | Sí / no / incierto | |

**Mantén separadas las dos últimas decisiones.** Un objetivo puede ser físicamente visible y quedar fuera del sector elegido; eso es línea de visión observada, no pertenencia al sector. La pertenencia se calcula a partir de la dirección registrada, el azimut y el ancho angular predeclarado. No marques un objetivo como invisible solo porque quede fuera del sector.

## Obstáculos y notas

Para cada obstáculo entre el observador y el objetivo, registra categoría, posición/altura aproximada si puede medirse, si aparece en la geometría de edificios suministrada y si es temporal: edificio/fachada, árbol/hojas, vehículo aparcado, vehículo en movimiento, señal o mobiliario urbano, persona/aglomeración, obra u otro. Usa `desconocido` si no puede identificarse. No deduzcas el obstáculo a partir de un desacuerdo con el modelo.

## Controles de campo

1. Selecciona nuevas posiciones de campo con independencia de los nueve anclajes diagnósticos. Usa contrastes explícitos como plaza abierta, calle recta, intersección y calle sin salida; el conjunto pequeño sirve para factibilidad, no para representatividad.
2. Congela los IDs de objetivos, punto/altura de cada objetivo, altura ocular, regla de azimut, anchos de sector y regla de decisión de visibilidad antes de recoger datos.
3. El equipo que observa no debe ver profundidades radiales ni sectores predichos. Registra todos los objetivos, también los que estén fuera del sector seleccionado.
4. Repite una parte con un segundo observador o una segunda pasada independiente. Mantén los desacuerdos como `incierto` hasta resolverlos con el registro de campo; no los resuelvas con el resultado del modelo.
5. Informa la concordancia de línea de visión física por objetivo usando `lineOfSightToTarget()` con las coordenadas topografiadas: la consulta calcula una intersección directa al azimut arbitrario y no usa interpolación de la firma radial como línea de visión de referencia. Si la consulta está censurada por el límite declarado, deja la visibilidad predicha como desconocida. Usa la pertenencia al sector solo para resumir exposición visual condicionada por la orientación. No compares M1 y M2 como si fueran predictores independientes de línea de visión.
6. Publica el protocolo, las versiones/hashes de entradas, precisión de coordenadas y azimut, filas ausentes/inciertas y categorías de obstáculos omitidos antes de interpretar los resultados.

Cualquier estudio posterior de percepción o comportamiento peatonal requiere un diseño, consentimiento y medidas distintos. No forma parte de este formulario geométrico.
