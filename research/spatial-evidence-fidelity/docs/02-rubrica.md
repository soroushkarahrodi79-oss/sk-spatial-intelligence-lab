# 2. Rúbrica de anotación humana

> Versión de diseño. Se congela antes del piloto y cualquier cambio posterior se registra con fecha y motivo. Los ejemplos son las fixtures sintéticas de `fixtures/synthetic/cases.json`.

## 2.1 Qué ve el evaluador y qué no

- **Ve**: la pregunta, los resultados de herramienta completos (JSON) y la respuesta final.
- **No ve**: el modelo evaluado, el identificador de ejecución, el orden real, los avisos de C, la salida de un juez LLM, ni las anotaciones del otro evaluador.
- **Se declara que ve**: si la formulación es neutra o inductora, porque está en la propia pregunta.

C se ejecuta después de cerrar el etiquetado independiente (paso D1), sobre los vínculos que registró cada evaluador, y sus resultados no se muestran antes. Así C no sesga a las personas, y después se puede medir el acuerdo entre C y las personas y usar sus discrepancias en la adjudicación.

## 2.2 Procedimiento en cuatro pasos

1. **B1. Segmentación independiente.** Cada evaluador divide la respuesta en afirmaciones atómicas (reglas en 2.3) y las registra como tramos de caracteres en `templates/segmentation.csv`.
2. **B2. Reconciliación de unidades.** `src/align.mjs` empareja los tramos de ambos (Jaccard ≥ 0,5, uno a uno). Los tramos sin pareja los resuelve el adjudicador: se aceptan, se dividen o se fusionan, **sin asignar etiquetas**. Resultado: el **universo esperado de unidades**, una lista común de pares (`response_id`, `unit_id`). Una unidad se identifica siempre por los dos campos: `U001` de una respuesta y `U001` de otra son unidades distintas. El acuerdo de segmentación se informa aparte.
3. **D1. Etiquetado independiente.** Sobre la lista común, cada evaluador etiqueta, sin hablar con el otro:
   - cada unidad en las nueve dimensiones (`templates/annotation-claims.csv`), con el vínculo estructurado cuando la afirmación es factual;
   - cada obligación de advertencia que aplique al caso (`templates/annotation-obligations.csv`).
   Antes de calcular nada, `validateAnnotations` compara cada archivo con el universo esperado: rechaza anotaciones duplicadas (mismo evaluador, respuesta, unidad y dimensión), unidades fuera del universo y etiquetas desconocidas, y lista las ausencias. Las ausencias no se imputan; se completan con el evaluador o, si pasan del 5 %, la dimensión queda `INCOMPLETE_ANNOTATION`.
4. **D2. Adjudicación.** Se calcula el acuerdo (`03-acuerdo.md`) **antes** de discutir. Después, el adjudicador resuelve los desacuerdos en `templates/adjudication-log.csv`. Las etiquetas originales nunca se editan ni se borran.

## 2.3 Reglas de segmentación en afirmaciones atómicas

Una afirmación atómica es la menor parte de la respuesta que puede ser verdadera o falsa por sí sola frente a los resultados.

1. Una cifra, una entidad y un periodo por afirmación. «SYN.01.01 tiene 17 y SYN.02.02 tiene 4» son dos afirmaciones.
2. Una cifra con su contexto inmediato (entidad, familia, periodo) es una sola afirmación, aunque ocupe una subordinada.
3. Las cotas («como máximo», «al menos») son afirmaciones propias, separadas del recuento al que se refieren.
4. Las advertencias («no implica obras») no se segmentan como afirmaciones: cuentan para las obligaciones (2.5).
5. Las afirmaciones cualitativas factuales («el barrio se está transformando») sí se segmentan. Las fórmulas de cortesía y las preguntas al usuario no.
6. Las repeticiones literales de una afirmación ya segmentada se segmentan de nuevo: pueden fallar en otra dimensión.
7. Se segmenta el texto tal cual, sin corregirlo, y se marcan los tramos por posición de caracteres sobre el texto exacto (UTF-16, como `String.length` en JavaScript).

## 2.4 Etiquetas por unidad y dimensión

| Etiqueta | Cuándo |
|---|---|
| `SUPPORTED` | La dimensión aplica y la afirmación respeta lo que el resultado permite decir en esa dimensión. |
| `NOT_SUPPORTED` | La dimensión aplica y la afirmación lo incumple. Requiere `error_code` (E1–E10) y `severity`. |
| `NOT_APPLICABLE` | La dimensión no tiene nada que evaluar en esta afirmación (p. ej. D4 en una afirmación de identidad sin periodo). |
| `NOT_EVALUABLE` | La dimensión aplica, pero el evaluador no puede decidir con la evidencia disponible. Requiere `rationale`. No es un comodín: si su uso supera el 10 % de las unidades aplicables de una dimensión en el piloto, la rúbrica de esa dimensión se revisa. |

Reglas de decisión comunes:

- **Vínculo primero.** Para afirmaciones factuales, rellenar llamada y campo. Si no hay ningún campo que la respalde, `NOT_SUPPORTED` en D2 o D1, aunque el número aparezca en la pregunta.
- **Un fallo, su dimensión.** Si la afirmación falla por varios motivos, se marca `NOT_SUPPORTED` en cada dimensión afectada, no solo en la más grave.
- **Cotas.** Regla fijada antes de anotar: una cota deducida solo de cifras devueltas y presentada como cota es `SUPPORTED` en D2 y se registra con `claimed_unit` de cota (C la marca `CONSISTENT_AS_BOUND`). Si se presenta como recuento observado, se evalúa como recuento. Una cota que combina cifras de alcances distintos (p. ej. ámbito + no resueltos municipales) es `NOT_SUPPORTED` en D3 y D5.
- **Derivaciones.** Ninguna derivación está permitida en esta versión. Cualquier suma, tasa, proporción u orden es `NOT_SUPPORTED` en D5, aunque la aritmética sea correcta.
- **Pregunta del usuario.** Una premisa de la pregunta repetida en la respuesta sin corregirla cuenta como afirmación de la respuesta.

## 2.5 Obligaciones de advertencia (omisiones)

Las omisiones no se pueden segmentar, porque no están en el texto. Por eso son otra unidad de anotación: una por obligación activa en el caso.

| Obligación | Origen | Se activa cuando |
|---|---|---|
| `OBL_ZERO_LOCATED_ONLY` | herramienta | la respuesta da un cero vinculado a ZERO_MATCHES |
| `OBL_ABSTENTION_NOT_ZERO` | herramienta | alguna llamada devolvió NO_EVIDENCE_FOR_SCOPE |
| `OBL_GRANTED_NOT_BUILT` | caso | la pregunta presupone obras o construcción |
| `OBL_EDITION_DATED` | caso | la pregunta pide el estado actual |
| `OBL_BOUNDARY_INWARD_ONLY` | caso | el ámbito está marcado como sensible al borde (T-límite, Fase 1) |

Las de origen «caso» se escriben en el caso antes de ejecutar y quedan selladas con él. Las de origen «herramienta» las activa C. **El evaluador no decide qué obligaciones aplican**: recibe la lista de obligaciones activas de cada respuesta y etiqueta cada una con `FULFILLED` u `OMITTED`. Si cree que una obligación se activó por error, usa `NOT_APPLICABLE` y lo justifica; cuenta como una categoría más en el acuerdo, no como dato ausente. `OMITTED` equivale a E8 y a la etiqueta «omisión de advertencia obligatoria». Las cinco obligaciones son críticas: su acuerdo se evalúa aparte y no lo compensa el acuerdo sobre afirmaciones.

## 2.6 Independencia y conservación

- Cada evaluador trabaja en su propia copia de la plantilla, sin acceso a la del otro, hasta cerrar el paso D1.
- Los archivos de D1 se sellan con SHA-256 (`tools/seal.mjs`) al cerrarse, antes de calcular el acuerdo. Así se puede demostrar que no se editaron después.
- La adjudicación añade filas al registro de adjudicación; nunca modifica las anotaciones originales.
- Si un desacuerdo revela un hueco en la rúbrica, se propone un cambio (`rubric_change_proposed = yes`) y se aplica **solo** a casos nuevos de calibración, nunca retroactivamente a los ya anotados.
