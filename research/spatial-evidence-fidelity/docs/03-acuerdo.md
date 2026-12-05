# 3. Procedimiento de acuerdo entre evaluadores

> No se ha calculado ni se afirma ningún acuerdo humano real. Estado de los evaluadores: `HUMAN_REVIEWERS_PENDING` (`pilot/reviewers.json`). Todo lo que hay en `test/` usa el ejemplo publicado por Krippendorff o evaluadores sintéticos llamados `SYNTHETIC_RATER_*`.

## 3.1 Coeficiente

α de Krippendorff, métrica nominal (Hayes y Krippendorff, 2007; Krippendorff, 2019). Implementación propia en `src/krippendorff.mjs`, sin dependencias. Reproduce los cuatro valores publicados del ejemplo de 4 observadores × 12 unidades con datos ausentes (Krippendorff, 2011): nominal 0,743, ordinal 0,815, intervalo 0,849, razón 0,797.

## 3.2 Parámetros congelados

Todos los parámetros están en `pilot/config.json` (estado `FROZEN_BEFORE_PILOT`) y el código los lee de ahí. Una prueba falla si cambian.

- **0,667: umbral provisional y exploratorio.** Una dimensión que lo pase puede usarse para conclusiones exploratorias del piloto, no para resultados publicables.
- **0,800: objetivo posterior** para conclusiones firmes (Krippendorff, 2019).
- Ninguno de los dos se cambia después de observar resultados. Un cambio exige una versión nueva con fecha y motivo, y el piloto ya anotado se informa con la versión anterior.
- **No se retira una dimensión crítica para obtener GO.** Si una dimensión crítica no alcanza el umbral, el resultado es MODIFY o HOLD, no un instrumento más pequeño.

## 3.3 Qué se calcula

| Unidad | Coeficientes | Universo |
|---|---|---|
| Dimensión D1–D9 | α de **aplicabilidad** (aplica / no aplica) y α de **veredicto** (`SUPPORTED`, `NOT_SUPPORTED`, `NOT_EVALUABLE`, solo donde ambos vieron la dimensión aplicable) | unidades reconciliadas (`response_id`, `unit_id`) |
| Obligación de advertencia (5 tipos) | un α sobre `FULFILLED`, `OMITTED`, `NOT_APPLICABLE` | respuestas donde la obligación está activa |

Por qué dos α en las dimensiones: casi todas las dimensiones serán `NOT_APPLICABLE` en la mayoría de las unidades, y el acuerdo sobre «no aplica» inflaría un α único. Por qué uno en las obligaciones: su activación no la decide el evaluador (la deciden C y el caso sellado).

## 3.4 Puerta de uso, sin compensación

`reliabilityGate` no calcula ninguna media. Son críticas **las nueve dimensiones y los cinco tipos de obligación**: **14 componentes críticos** (9 + 5), que se juzgan con **23 coeficientes α** (9 dimensiones × 2, aplicabilidad y veredicto, + 5 obligaciones). Cada uno de los 23 debe pasar por separado. Cada componente debe estar en `MEETS_EXPLORATORY_THRESHOLD` por sí mismo (en las dimensiones, tanto en aplicabilidad como en veredicto). Si uno no lo está, el instrumento no se puede usar para conclusiones, aunque todos los demás tengan α = 1. Un acuerdo alto sobre afirmaciones no oculta un desacuerdo sobre omisiones críticas, ni al revés. Ambas cosas están probadas en `test/reliability.test.mjs`.

## 3.5 Estado de cada coeficiente (orden fijo)

| Estado | Condición | Bloquea |
|---|---|---|
| `INCOMPLETE_ANNOTATION` | algún evaluador tiene > 5 % de valores ausentes respecto al universo esperado | Sí |
| `UNDEFINED_NO_VARIATION` | todos los valores iguales: α no está definido; no se informa como 1 ni como 0 | Sí: no hay evidencia de fiabilidad |
| `UNDEFINED_NO_PAIRABLE_DATA` | ninguna unidad con dos valores | Sí |
| `INSUFFICIENT_DATA` | menos de 10 unidades emparejables | Sí |
| `BELOW_THRESHOLD` | α < 0,667 | Sí |
| `EXCESS_NOT_EVALUABLE` | algún evaluador usa `NOT_EVALUABLE` en > 10 % de las unidades aplicables (solo veredicto) | Sí: la rúbrica de esa dimensión se revisa |
| `INDETERMINATE` | α ≥ 0,667, pero el límite inferior del intervalo bootstrap **por respuesta** está por debajo, o más del 5 % de las réplicas no tienen α definido | Sí |
| `MEETS_EXPLORATORY_THRESHOLD` | todo lo anterior superado | No |

Además, para cada categoría con menos del 5 % de los valores se informa el acuerdo específico positivo y negativo (Cicchetti y Feinstein, 1990). Es información para interpretar, no cambia el estado.

## 3.6 Datos ausentes, duplicados y universo de unidades

- La identidad de una unidad es (`response_id`, `unit_id`).
- `validateAnnotations` compara las anotaciones con el universo esperado y devuelve duplicados, unidades fuera del universo, etiquetas desconocidas, evaluadores desconocidos y ausencias.
- Duplicados o unidades fuera del universo: `unitsFor` se niega a construir las unidades. Hay que corregir la fuente.
- Ausencias: no se imputan. Se cuentan por evaluador. Por encima del 5 %, `INCOMPLETE_ANNOTATION`.
- `NOT_EVALUABLE` no es un dato ausente: es una categoría, con su propio límite (10 %).

## 3.7 Incertidumbre

- **Análisis principal: bootstrap por respuesta** (`bootstrapAlphaByResponse`). Remuestrea respuestas enteras con todas sus unidades, porque las unidades de una misma respuesta comparten contexto. Semilla fija, 2 000 réplicas, percentiles del 95 %.
- **Sensibilidad: bootstrap por unidad** (`bootstrapAlpha`). Se informa al lado, nunca decide el estado.
- Con 12 respuestas solo hay 12 conglomerados. [I] El intervalo por respuesta será ancho, muchas réplicas pueden quedarse sin variación en categorías raras, y es probable que varias dimensiones queden `INDETERMINATE` aunque su α puntual pase el umbral. Eso no es un fallo del instrumento: es lo que 12 respuestas permiten saber.

## 3.8 Diferencias de segmentación

Se resuelven en la reconciliación (B2) **antes** de etiquetar, así que las etiquetas se comparan sobre unidades idénticas. El acuerdo de segmentación (proporción de tramos emparejados) se informa aparte y nunca se mezcla con α. Si es < 0,80 en el piloto, se revisan las reglas de segmentación.

## 3.9 Desacuerdos

1. Se sellan las anotaciones originales y se calcula el acuerdo.
2. Solo después se discuten los desacuerdos.
3. El adjudicador, que no participó en el etiquetado, decide todos los desacuerdos (todas las dimensiones y obligaciones son críticas).
4. Se conservan las dos etiquetas originales, la adjudicada y el motivo.
5. Análisis de sensibilidad: el resultado principal se recalcula con las etiquetas de cada evaluador y con las adjudicadas. Si la conclusión cambia, se informa así.

## 3.10 Acuerdo entre C y las personas

Para las afirmaciones que C puede comprobar, se informa una tabla de contingencia entre el veredicto de C y la etiqueta adjudicada. No se usa para validar a las personas con C ni al revés: los desacuerdos se revisan uno a uno, porque pueden ser errores de vínculo en B, huecos del catálogo de C o errores humanos.
