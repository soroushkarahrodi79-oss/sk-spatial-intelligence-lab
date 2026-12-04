# 8. Dictamen técnico (actualizado 2026-12-05)

**Benchmark completo: MODIFY.** **Preparación del piloto humano sin modelos: GO, ya autorizada.** **Inicio del piloto real: no**, hasta que los participantes estén confirmados (`HUMAN_REVIEWERS_PENDING`) y el propietario dé la orden.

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

## Por qué el benchmark completo sigue en MODIFY [H]

- No hay ninguna anotación humana: no se sabe si la rúbrica se aplica con acuerdo suficiente.
- No hay evaluadores ni adjudicador confirmados.
- Con las nueve dimensiones críticas y cinco obligaciones críticas, la puerta es exigente: 14 coeficientes deben pasar por separado.

## Riesgos principales del piloto [I]

- **12 respuestas son pocas.** El intervalo por respuesta tiene solo 12 conglomerados. Es probable que varias dimensiones queden `INDETERMINATE` aunque su α puntual pase el umbral. No garantizo que 12 respuestas basten para calcular todos los coeficientes.
- **Obligaciones.** Cada una necesita estar activa en al menos 10 de 12 respuestas. Es la restricción de diseño más difícil.
- **Respuestas escritas por personas con errores sembrados** miden si la rúbrica se aplica de forma consistente, no cómo fallan los agentes reales. Es el precio de no ejecutar modelos.

## Qué lo pasaría a HOLD

- No encontrar una persona ajena al proyecto para R1.
- Dos pilotos seguidos sin alcanzar el umbral en la misma dimensión u obligación crítica.

## Límite de lo que demuestran las pruebas técnicas

Las pruebas de este directorio y de la Fase 1 demuestran consistencia interna del código y del servidor MCP frente a las fuentes oficiales usadas. No demuestran que el dato oficial sea correcto, ni la precisión física sobre el terreno, ni que una licencia concedida corresponda a una obra real.
