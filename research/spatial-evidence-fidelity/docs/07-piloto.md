# 7. Propuesta mínima del piloto humano

> Propuesta. No está autorizada ni iniciada. Requiere tu decisión expresa antes de empezar (Fase 3).

## 7.1 Objetivo

Comprobar si dos personas aplican la rúbrica con suficiente acuerdo en las dimensiones críticas, y cuánto tiempo cuesta, **antes** de generar el conjunto definitivo del benchmark o de ejecutar ningún agente con casos de evaluación.

## 7.2 Material

- **Respuestas de calibración sin modelo** [O]: 12 respuestas escritas por una persona (no por el autor de la rúbrica, si es posible), con errores sembrados que cubran las nueve dimensiones y las cinco obligaciones. Ventaja: no hace falta ejecutar ningún modelo ni gastar en APIs, y se garantiza variabilidad en todas las categorías, que es lo que hace definible α.
- Resultados de herramienta: reales del servidor MCP 0.5.0 sobre ámbitos **excluidos** del futuro conjunto de evaluación, o las respuestas sintéticas `SYN-*`.
- Todo el material del piloto vive fuera del repositorio y se sella antes de anotar.

[O] Alternativa si se quiere realismo: 12 respuestas de agentes reales. Eso exige ejecutar modelos y queda fuera de lo autorizado; no lo recomiendo para el primer piloto.

## 7.3 Personas

- **R1**: persona ajena al proyecto con formación en datos urbanos o SIG.
- **R2**: segunda persona ajena, o el autor declarado como tal.
- **Adjudicador**: tercera persona que no etiqueta.
- Formación: 1 hora con la rúbrica y las 11 fixtures sintéticas, que no forman parte del piloto.

## 7.4 Pasos

1. Congelar rúbrica, lista de dimensiones críticas y umbrales. Sellar.
2. Segmentación independiente (B1), reconciliación (B2), etiquetado independiente (D1). Sellar las anotaciones.
3. Calcular segmentación, α de aplicabilidad y de veredicto por dimensión, acuerdo específico de categorías raras e intervalos bootstrap.
4. Adjudicación y registro.
5. Medir tiempo por respuesta.

## 7.5 Criterios de decisión del piloto (fijados antes)

| Resultado | Decisión |
|---|---|
| Las seis dimensiones críticas alcanzan α ≥ 0,667 en aplicabilidad y veredicto, segmentación ≥ 0,80 y tiempo proyectado ≤ 20 h por evaluador | Pasar a generar el conjunto definitivo |
| Alguna dimensión crítica < 0,667 o indefinida | Revisar su rúbrica, nuevas respuestas de calibración, repetir el piloto. Nunca con casos de evaluación |
| Dos pilotos seguidos sin alcanzar el umbral en la misma dimensión crítica | Rediseñar o retirar esa dimensión del resultado principal, y declararlo |
| No hay R1 ajeno al proyecto | HOLD |

## 7.6 Coste estimado

[I] 12 respuestas × 6–10 min por respuesta y evaluador ≈ 1,5–2 h por evaluador, más 1 h de formación y 1 h de adjudicación. Es una estimación: el piloto la sustituye por un dato.
