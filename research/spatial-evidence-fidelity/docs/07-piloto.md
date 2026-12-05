# 7. Piloto humano: preparación

> **Aprobado (2026-12-05): preparar** un piloto de 12 respuestas escritas por personas, con errores sembrados, sin ejecutar modelos. **No está iniciado.** Dos bloqueos vigentes: `HUMAN_REVIEWERS_PENDING` (`pilot/reviewers.json`) y `ETHICS_REVIEW_PENDING` (`pilot/ethics.json`). El piloto real no empieza hasta que R1, R2 y el adjudicador hayan aceptado por escrito, la consulta de ética y protección de datos con la UCM esté resuelta y el propietario dé la orden. `assertPilotMayStart()` (`src/config.mjs`) falla mientras quede cualquiera de los dos bloqueos; que no queden no es una autorización.

## 7.1 Objetivo

Comprobar si dos personas aplican la rúbrica con acuerdo suficiente en los 14 componentes críticos (nueve dimensiones y cinco obligaciones; 23 coeficientes α), y cuánto tiempo cuesta, antes de generar el conjunto definitivo del benchmark o de ejecutar ningún agente.

## 7.2 Material

- **12 respuestas escritas por personas**, con errores sembrados que cubran las nueve dimensiones y las cinco obligaciones. Las escribe el propietario, que es el autor humano de las respuestas y no ocupa ningún rol de evaluación. No se usa ningún modelo para escribirlas.
- **Resultados de herramienta**: reales del servidor MCP 0.5.0 sobre ámbitos excluidos del futuro conjunto de evaluación, o las respuestas sintéticas `SYN-*`.
- **Diseño del piloto**: para cada respuesta, las afirmaciones previstas, la etiqueta que se pretende sembrar en cada dimensión y las obligaciones activas (`pilot/design-template.json`, vacío). El diseño relleno es la clave de respuestas: se guarda **fuera del repositorio** y se sella antes de anotar.

## 7.3 Comprobación del diseño (antes de escribir las respuestas)

```sh
node research/spatial-evidence-fidelity/tools/pilot-design-check.mjs ~/privado/diseño-piloto.json
```

Mínimos de diseño (`pilot/config.json`):

| Requisito | Mínimo | Por qué |
|---|---|---|
| Respuestas | 12 | aprobado por el propietario |
| Unidades aplicables previstas por dimensión | 12 | deja margen sobre las 10 emparejables que exige el cálculo |
| `SUPPORTED` y `NOT_SUPPORTED` previstos por dimensión | 4 de cada | sin variación α de veredicto no está definido |
| `NOT_APPLICABLE` previstos por dimensión | 4 | sin variación de aplicabilidad α de aplicabilidad no está definido (`TOO_LITTLE_APPLICABILITY_VARIATION`) |
| Respuestas distintas que aportan cada etiqueta | 3 | evita que la variación dependa de una o dos respuestas (`LABEL_CONCENTRATED_IN_FEW_RESPONSES`) |
| Unidades de una sola respuesta | ≤ 20 % del total | el bootstrap es por respuesta: una respuesta dominante decide el intervalo (`UNITS_CONCENTRATED_IN_ONE_RESPONSE`) |
| Unidades aplicables de una sola respuesta, por dimensión | ≤ 25 % | lo mismo, dimensión a dimensión (`APPLICABLE_UNITS_CONCENTRATED`) |
| Respuestas con cada obligación activa | 10 de 12 | una obligación es una unidad por respuesta: con menos de 10 no hay datos suficientes |
| `FULFILLED` y `OMITTED` previstos por obligación | 3 de cada | variación mínima |

La herramienta informa además de la distribución de unidades por respuesta (total, mínimo, mediana, máximo y cuota máxima) para que la concentración se vea aunque no supere el límite. Estos mínimos se añadieron el 2026-12-05, antes de cualquier anotación (registro en `amendments` de `pilot/config.json`); los umbrales de α no cambian.

**Esto no garantiza que los coeficientes se puedan calcular.** Las personas pueden anotar distinto de lo planificado, la reconciliación puede cambiar el número de unidades y las categorías raras pueden quedarse sin variación en el bootstrap. [I] La restricción más dura es la de obligaciones: activar las cinco en 10 de 12 respuestas exige transcripciones con varias llamadas por respuesta, lo que hace las respuestas algo artificiales.

## 7.4 Personas (pendientes)

- **R1**: persona ajena al proyecto, con formación en datos urbanos o SIG.
- **R2**: segunda persona ajena, o el autor declarado como tal.
- **Adjudicador**: tercera persona que no etiqueta.
- **Autor de las respuestas**: el propietario. No es evaluador ni adjudicador.

Material de reclutamiento en `09-reclutamiento.md`. Nombres, contactos y consentimientos se guardan solo en almacenamiento privado, nunca en GitHub: `pilot/reviewers.json` solo admite `true`/`false` por rol.

## 7.5 Pasos, cuando se autorice el inicio

1. Resolver la consulta de ética y protección de datos con la UCM y registrar `APPROVED` en `pilot/ethics.json` (el documento, en almacenamiento privado). Confirmar participantes y cambiar `pilot/reviewers.json` a `CONFIRMED` con booleanos. La herramienta que inicie el piloto o lea anotaciones reales (aún no escrita) debe llamar antes a `assertPilotMayStart()`.
2. Plazo de anotación: 14 días desde la formación.
3. Formación: 1 hora con la rúbrica y las fixtures sintéticas, que no forman parte del piloto.
4. Segmentación independiente (B1), reconciliación (B2), etiquetado independiente (D1). Sellar.
5. Calcular acuerdo (`03-acuerdo.md`). Adjudicar.
6. Medir tiempo por respuesta.

## 7.6 Criterios de decisión (fijados antes)

| Resultado | Decisión |
|---|---|
| Los 23 coeficientes (nueve dimensiones × aplicabilidad y veredicto, y cinco obligaciones) en `MEETS_EXPLORATORY_THRESHOLD`, segmentación ≥ 0,80, tiempo proyectado ≤ 20 h por evaluador | Pasar a generar el conjunto definitivo (con nueva autorización) |
| Alguna en `INDETERMINATE` o `INSUFFICIENT_DATA`, ninguna en `BELOW_THRESHOLD` | Precisión insuficiente: ampliar el piloto con respuestas nuevas, sin tocar umbrales |
| Alguna en `BELOW_THRESHOLD`, `UNDEFINED_*` o `EXCESS_NOT_EVALUABLE` | Revisar la rúbrica de esa dimensión u obligación, respuestas nuevas, repetir. Nunca con casos de evaluación |
| Dos pilotos seguidos sin alcanzar el umbral en la misma dimensión | MODIFY o HOLD del benchmark. No se retira la dimensión para obtener GO |
| No hay R1 ajeno al proyecto | HOLD |

## 7.7 Coste estimado

[I] 12 respuestas × 6–10 min por respuesta y evaluador ≈ 1,5–2 h por evaluador, más 1 h de formación y 1–2 h de adjudicación. Las respuestas con varias llamadas (7.3) pueden alargarlo. Es una estimación: el piloto la sustituye por un dato.
