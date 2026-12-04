# 3. Procedimiento de acuerdo entre evaluadores

> No se ha calculado ni se afirma ningún acuerdo humano real. Todo lo que hay en `test/reliability.test.mjs` usa el ejemplo publicado por Krippendorff o evaluadores sintéticos.

## 3.1 Coeficiente

α de Krippendorff, métrica nominal, por dimensión (Hayes y Krippendorff, 2007; Krippendorff, 2019). Implementación propia en `src/krippendorff.mjs`, sin dependencias. La implementación reproduce los cuatro valores publicados del ejemplo de 4 observadores × 12 unidades con datos ausentes (Krippendorff, 2011): nominal 0,743, ordinal 0,815, intervalo 0,849, razón 0,797.

Por qué α y no κ: admite más de dos evaluadores, datos ausentes y distintos niveles de medida con una sola definición.

## 3.2 Umbral

- **0,667: provisional y exploratorio.** Una dimensión por encima puede usarse para conclusiones exploratorias del piloto, no para resultados publicables.
- **0,800**: objetivo para conclusiones firmes, siguiendo a Krippendorff (2019).
- El umbral se fija antes del piloto y no se cambia al ver los datos.

## 3.3 Sin compensación entre dimensiones

`src/reliability.mjs` no calcula ninguna media de α. La puerta de uso es por dimensión:

- Una dimensión es usable si α de aplicabilidad y α de veredicto alcanzan el umbral (3.4).
- Si una **dimensión crítica** (D2, D3, D4, D6, D8, D9) no es usable, el instrumento no se puede usar para conclusiones, aunque las otras ocho tengan α = 1. Esto está probado en `test/reliability.test.mjs`.
- Una dimensión no crítica no usable se informa como «no fiable» y queda fuera del resultado principal.

Esto sustituye a la regla «≥ 7 de 9 dimensiones» de la entrega 1, que permitía compensar.

## 3.4 Dos α por dimensión

En la mayoría de las unidades casi todas las dimensiones serán `NOT_APPLICABLE`. Si se calculara un solo α con esa categoría, el acuerdo sobre «no aplica» inflaría el resultado. Por eso:

1. **α de aplicabilidad**: `APPLICABLE` frente a `NOT_APPLICABLE`, sobre todas las unidades.
2. **α de veredicto**: `SUPPORTED`, `NOT_SUPPORTED`, `NOT_EVALUABLE`, solo sobre las unidades que **ambos** consideraron aplicables.

Las obligaciones tienen su propio α (`FULFILLED`, `OMITTED`, `NOT_APPLICABLE`) por tipo de obligación.

## 3.5 Casos especiales

| Situación | Tratamiento |
|---|---|
| **Sin variabilidad** (todos los valores iguales) | α no está definido (`UNDEFINED_NO_VARIATION`). No se informa como 1 ni como 0. Se informa el acuerdo bruto y los recuentos. Para una dimensión crítica cuenta como **no usable**: no hay evidencia de fiabilidad. Prevención: los casos de calibración incluyen errores sembrados para que todas las categorías aparezcan. |
| **Categorías poco frecuentes** (< 5 % de los valores) | α es inestable. Se informa además el acuerdo específico positivo y negativo de esa categoría (Cicchetti y Feinstein, 1990) y el intervalo bootstrap. Si el intervalo cruza el umbral, la dimensión se informa como «indeterminada», no como fiable. |
| **Datos ausentes** (un evaluador no etiquetó una unidad) | No se imputan. α los admite; la unidad con un solo valor se excluye y se cuenta (`excludedUnits`, `missingValues`). Si faltan más del 5 % de los valores de un evaluador, se completan antes de calcular. `NOT_EVALUABLE` **no** es un dato ausente: es una categoría. |
| **Acuerdo indefinido por falta de unidades** | Con menos de 10 unidades emparejables, `INSUFFICIENT_DATA`. No se calcula umbral. |
| **Diferencias de segmentación** | Se resuelven en la reconciliación (B2) **antes** de etiquetar, así que las etiquetas se comparan sobre unidades idénticas. El acuerdo de segmentación (proporción de tramos emparejados) se informa aparte y nunca se mezcla con α. Si es < 0,80 en el piloto, se revisan las reglas de segmentación. |

## 3.6 Incertidumbre

Intervalo bootstrap del 95 % por remuestreo de unidades, con semilla fija (`bootstrapAlpha`). Las réplicas con α indefinido se cuentan; si superan el 5 %, el intervalo se marca como no fiable.

Limitación: las unidades de una misma respuesta no son independientes. [O] En el piloto conviene comparar el bootstrap por unidad con uno por respuesta (remuestreando respuestas enteras). Si difieren mucho, se informa el más ancho.

## 3.7 Desacuerdos

1. Se calcula y se guarda el acuerdo sobre las etiquetas originales selladas.
2. Solo después se discuten los desacuerdos.
3. Un adjudicador que no participó en el etiquetado decide cada desacuerdo de una dimensión crítica. Los de dimensiones no críticas pueden decidirse por consenso de los dos evaluadores, y se registra que fue así.
4. Se conservan las dos etiquetas originales, la adjudicada y el motivo.
5. Análisis de sensibilidad: el resultado principal se recalcula con las etiquetas de R1, con las de R2 y con las adjudicadas. Si la conclusión cambia, se informa así.

## 3.8 Acuerdo entre C y las personas

Para las afirmaciones que C puede comprobar, se informa una tabla de contingencia entre el veredicto de C y la etiqueta adjudicada. No se usa para validar a las personas con C ni al revés: los desacuerdos se revisan uno a uno, porque pueden ser errores de vínculo en B, huecos del catálogo de C o errores humanos.
