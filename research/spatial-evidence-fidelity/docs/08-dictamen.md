# 8. Dictamen técnico (actualizado 2026-12-05)

**Benchmark completo: MODIFY.** **Preparación del piloto humano sin modelos: GO, ya autorizada.** **Inicio del piloto real: no**, bloqueado por `HUMAN_REVIEWERS_PENDING` y `ETHICS_REVIEW_PENDING` hasta que el propietario dé la orden. **Fase de implementación del instrumento: cerrada** (ver al final).

## Correcciones aplicadas tras la revisión del propietario

| # | Corrección | Dónde | Prueba |
|---|---|---|---|
| 1 | Las nueve dimensiones son críticas | `src/dimensions.mjs`, `pilot/config.json`, docs 01–03 | cada una de las nueve bloquea la puerta por sí sola |
| 2 | Identidad de unidad = (`response_id`, `unit_id`); duplicados rechazados; ausencias y unidades fuera del universo detectadas | `src/reliability.mjs` | regresión con `U001` en dos respuestas; duplicados; ausencias |
| 3 | El comprobador distingue `CONTRADICTED`, `UNSUPPORTED`, `INSUFFICIENT_CONTEXT` y `NOT_CHECKABLE`; no imputa unidad, entidad, familia ni periodo | `src/claim-checker.mjs` | ninguna afirmación incompleta sale `CONSISTENT`; cada atributo contradicho se detecta solo |
| 4 | La puerta aplica los criterios de ausentes (5 %), `NOT_EVALUABLE` (10 %), obligaciones críticas e incertidumbre | `src/reliability.mjs` | omisión crítica no compensada; exceso de `NOT_EVALUABLE`; `INDETERMINATE` |
| 5 | Bootstrap por respuesta como análisis principal; por unidad solo como sensibilidad | `src/krippendorff.mjs` | reproducibilidad, 12 conglomerados |
| 6 | Comprobación del diseño del piloto, sin garantía de calculabilidad | `tools/pilot-design-check.mjs` | plantilla vacía falla; obligaciones raras; falta de variación |
| 7 | Umbrales 0,667 / 0,800 congelados en un archivo | `pilot/config.json`, `src/config.mjs` | una prueba falla si cambian |
| 8 | `HUMAN_REVIEWERS_PENDING`; sin participantes ni anotaciones inventados | `pilot/reviewers.json`, `src/config.mjs` | ningún rol relleno; `assertReviewersConfirmed()` falla mientras esté pendiente (ninguna herramienta de este PR procesa anotaciones reales) |
| 9 | Cinco distinciones de independencia de la Fase 1 conservadas y ampliadas | `docs/05-registro-fase1.md` | — |

## Correcciones de cierre (segunda revisión, 2026-12-05)

| # | Corrección | Dónde | Prueba |
|---|---|---|---|
| 10 | Recuento: 14 componentes críticos y 23 coeficientes α (9 × 2 + 5) | docs 03, 06, 07, 08 | — |
| 11 | Variabilidad de aplicabilidad por dimensión (`NOT_APPLICABLE` ≥ 4), etiquetas repartidas en ≥ 3 respuestas, distribución y concentración de unidades por respuesta | `tools/pilot-design-check.mjs`, `pilot/config.json` (enmienda registrada) | dimensión siempre aplicable; etiqueta concentrada en 2 respuestas; respuesta dominante |
| 12 | `ETHICS_REVIEW_PENDING` bloquea el inicio; registro público de evaluadores solo con booleanos | `pilot/ethics.json`, `pilot/reviewers.json`, `src/config.mjs` | `assertPilotMayStart()` falla con ambos bloqueos; un nombre en un rol se rechaza |
| 13 | Decisiones de reclutamiento: voluntario sin remuneración, 14 días, retirada según protocolo aprobado, datos personales solo en privado, propietario como autor de las respuestas | `docs/09-reclutamiento.md`, `docs/07-piloto.md` | — |
| 14 | No se asume que SEFF forme parte del TFM; adscripción y ética, a consultar con la UCM | docs 06, 09, `pilot/ethics.json` | — |
| 15 | Revisión automática (Codex) del commit 4be5f40: un 0 de `perFamily` de una familia no consultada ya no respalda nada (`FAMILY_NOT_QUERIED`, `UNSUPPORTED`); la identidad de la entidad no depende del orden de las claves | `src/claim-checker.mjs`, `src/dimensions.mjs`, fixture `LIL_CIRCLE` con `familiesShown` | regresiones con `familiesShown` de una sola familia y claves invertidas en `SYN-F07` c3 |

## Por qué el benchmark completo sigue en MODIFY [H]

- No hay ninguna anotación humana: no se sabe si la rúbrica se aplica con acuerdo suficiente.
- No hay evaluadores ni adjudicador confirmados, ni consulta de ética y protección de datos resuelta.
- Con 14 componentes críticos (nueve dimensiones y cinco obligaciones), la puerta es exigente: 23 coeficientes α deben pasar por separado.

## Riesgos principales del piloto [I]

- **12 respuestas son pocas.** El intervalo por respuesta tiene solo 12 conglomerados. Es probable que varias dimensiones queden `INDETERMINATE` aunque su α puntual pase el umbral. No garantizo que 12 respuestas basten para calcular todos los coeficientes.
- **Obligaciones.** Cada una necesita estar activa en al menos 10 de 12 respuestas. Es la restricción de diseño más difícil.
- **Respuestas escritas por personas con errores sembrados** miden si la rúbrica se aplica de forma consistente, no cómo fallan los agentes reales. Es el precio de no ejecutar modelos.

## Qué lo pasaría a HOLD

- No encontrar una persona ajena al proyecto para R1.
- Dos pilotos seguidos sin alcanzar el umbral en la misma dimensión u obligación crítica.

## Límite de lo que demuestran las pruebas técnicas

Las pruebas de este directorio y de la Fase 1 demuestran consistencia interna del código y del servidor MCP frente a las fuentes oficiales usadas. No demuestran que el dato oficial sea correcto, ni la precisión física sobre el terreno, ni que una licencia concedida corresponda a una obra real.

## Cierre de la fase de implementación (2026-12-05)

[H] La implementación del instrumento queda cerrada con este PR: capas A–E, comprobador determinista, α con bootstrap por respuesta, puerta sin compensación, sellado, comprobación del diseño del piloto y bloqueos de inicio. No se añaden funcionalidades nuevas. Lo que queda no es desarrollo:

1. Consulta con la UCM sobre adscripción académica, ética y protección de datos (`ETHICS_REVIEW_PENDING`).
2. Reclutamiento de R1, R2 y adjudicador, solo después de esa consulta (`HUMAN_REVIEWERS_PENDING`).
3. Diseño privado del piloto, comprobado con `pilot-design-check.mjs` y sellado, y redacción de las 12 respuestas por el propietario.
4. Orden expresa del propietario para iniciar el piloto.

No se ha reclutado a nadie, no se ha ejecutado ningún modelo y el piloto no ha empezado. El benchmark completo sigue en MODIFY.
