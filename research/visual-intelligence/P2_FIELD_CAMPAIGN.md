# Propuesta P2: campaña geométrica exploratoria

**Estado: propuesta; no hay estaciones seleccionadas ni observaciones recogidas.** La campaña no forma una muestra representativa de Lavapiés o Madrid y no mide walkability, percepción subjetiva ni comportamiento peatonal. Step 0 permanece **MIXED** y M3 continúa en HOLD.

## Diseño

Proponer 12 estaciones nuevas dentro de un área compacta de Lavapiés y del área de cobertura de la geometría 2D permitida. Ninguna estación reutiliza los nueve anclajes diagnósticos de 2A. Antes de calcular predicciones, fijar tres estaciones por cada contexto de contraste:

| Estrato exploratorio | Estaciones | Criterio observable para elegirlas |
|---|---:|---|
| Plaza o espacio abierto | 3 | Área abierta con fachadas delimitando parte del horizonte |
| Calle recta | 3 | Eje longitudinal visible y fachadas laterales próximas |
| Intersección | 3 | Al menos tres brazos visibles desde la posición propuesta |
| Calle sin salida | 3 | Eje terminado por una fachada o cierre físico identificable |

Los IDs `P2-S01` a `P2-S12` son marcadores de planificación, no puntos de campo. Se congelarán las coordenadas solo después de comprobar acceso, seguridad, permiso para instalar los objetivos y cobertura de datos. No se moverá una estación tras inspeccionar las predicciones.

En cada estación se proponen ocho objetivos físicos pequeños y normalizados, uno por cada centro de rumbo de cuadrícula `22.5°, 67.5°, 112.5°, 157.5°, 202.5°, 247.5°, 292.5° y 337.5°`. Los ocho rumbos distribuyen las observaciones alrededor de la estación y evitan alinear los objetivos con los límites de sectores de 90° centrados en los cuatro rumbos cardinales. La distancia objetivo y el tamaño/contraste de los marcadores se fijarán en el preregistro; el rango inicial recomendado es 10–60 m y un marcador plano de contraste normalizado. Cada estación debe completar ocho objetivos topografiados; si una dirección no permite colocar un marcador con seguridad, se elige otra estación antes de recoger datos. El plan contiene **96 pares estación–objetivo**, sin valores observados.

La referencia de campo registra si el punto marcador es físicamente visible desde la posición ocular con inspección visual directa. Dos observadores lo clasifican independientemente como `visible`, `no visible` o `incierto`, sin conocer las predicciones. No se puntúan agrado, comodidad, legibilidad subjetiva, atención ni elección de movimiento. La visibilidad de los 96 objetivos se compara una sola vez con `lineOfSightToTarget()` mediante intersección directa al azimut arbitrario. La inclusión de cada objetivo en sectores de 90° para orientaciones de análisis 0°, 90°, 180° y 270° se calcula aparte; no se solicita al observador que transforme esa inclusión en un juicio de visibilidad.

## Precisión y registro

- Topografiar estación, punto ocular y centro del marcador en EPSG:25830. Exigir error horizontal declarado al 95% de **≤0.25 m** para ambos extremos; conservar instrumento, método, control, estimación de error y coordenadas originales. Si no se alcanza, registrar el par como indeterminado para el análisis primario.
- Fijar altura ocular y centro del marcador a **1.60 m ±0.02 m** sobre el suelo local, medir y registrar ambos. Este montaje normalizado evalúa líneas hacia un punto de referencia; no describe a todos los peatones.
- Determinar azimut desde el norte de cuadrícula por levantamiento topográfico. Exigir incertidumbre absoluta declarada de **≤1°** para la orientación de análisis y conservar la observación sin redondear. No convertir silenciosamente rumbo magnético o norte verdadero.
- Registrar fecha y hora local, clima/iluminación, observador, método, estado de precisión, incidencias, foto de referencia si hay permiso, orientación de cámara y hash del archivo original. Las fotos documentan la escena, pero no sustituyen el registro topográfico ni se usan para fabricar etiquetas.
- Los dos observadores completan sus formularios por separado; no comentan resultados ni ven métricas o mapas del motor. El equipo que prepara el modelo recibe las etiquetas únicamente después de cerrar y fechar los registros. Conservar desacuerdos como `incierto`; no desempatar usando la predicción.

## Congelación temporal y procedencia

Antes de la salida, registrar repositorio y commit de origen, archivo y capa exactos, fecha de adquisición/publicación y actualización declarada por el proveedor, condiciones de reutilización, CRS, unidades, número de entidades y SHA-256 del archivo utilizado. Mantener el insumo fuera de este repositorio si sus condiciones no autorizan redistribuirlo. La marca `last_change` del contenedor SQLite/GeoPackage no se tomará como fecha de actualización de la fuente.

La fecha exacta de actualización de la huella original usada en 2A sigue sin verificarse. Hasta resolverla, una comparación solo podrá describirse como concordancia con una **instantánea histórica de fecha de fuente desconocida**, nunca como validación de la geometría actual. Si se obtiene una fuente autorizada y fechada, congelar esa versión y su hash antes de observar. Durante la visita, anotar cambios visibles de edificios o cierres respecto a la fuente con categoría, ubicación, fecha y foto permitida; etiquetar el par como cambio temporal según una regla fijada antes del análisis. Publicar resultados con y sin esos pares, mostrando siempre cuántos se excluyeron.

## Análisis y límites

1. Congelar IDs y coordenadas de las estaciones y objetivos, estratos, alturas, rango, regla de visibilidad, incertidumbres máximas, versión de la geometría y código antes de producir predicciones.
2. Ejecutar las 96 consultas directas. `VISIBLE_IN_SUPPLIED_GEOMETRY` y `BLOCKED_IN_SUPPLIED_GEOMETRY` son predicciones relativas a la geometría suministrada; `COVERAGE_CENSORED`, geometría inválida, incertidumbre posicional excesiva, cambio temporal o juicio `incierto` no cuentan como acierto o error binario.
3. Informar cobertura del conjunto, pares indeterminados y faltantes, acuerdo entre observadores y matriz de confusión por objetivo con intervalos descriptivos. Separar resultados por los cuatro estratos, sin inferencia de representatividad.
4. Resumir por separado la fracción de objetivos físicamente visibles que cae dentro de cada sector bajo las orientaciones de análisis. Esta es una comprobación de exposición direccional condicionada a la orientación elegida, no una comparación de precisión entre M1 y M2 ni evidencia sobre orientaciones humanas reales.
5. Si los errores de posición o azimut exceden los límites, la cobertura de la fuente censura objetivos, la geometría está temporalmente desfasada o la mayoría de los desacuerdos procede de objetos no modelados, detener interpretación y revisar fuente/protocolo antes de aumentar el tamaño o alcance.

La campaña no inicia M3, no incorpora una interfaz ni autoriza expansión geográfica. Las observaciones deben recogerse y verificarse por separado; este documento no contiene resultados de campo.
