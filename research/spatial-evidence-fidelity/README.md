# Spatial Evidence Fidelity Framework (SEFF), nombre provisional

Instrumento offline para evaluar si las afirmaciones de un agente que usa Madrid Evidence MCP v0.5 dicen solo lo que permiten las respuestas estructuradas de las herramientas.

> **Estado: diseño implementado y probado con datos sintéticos. No está validado científicamente.** No contiene anotaciones humanas, casos del benchmark ni ejecuciones de modelos. El benchmark completo sigue en MODIFY; la preparación del piloto humano sin modelos está autorizada, pero el piloto no ha empezado. Inicio del piloto bloqueado por `HUMAN_REVIEWERS_PENDING` y `ETHICS_REVIEW_PENDING`. Fase de implementación cerrada (`docs/08-dictamen.md`).

## Qué hay aquí

| Ruta | Contenido |
|---|---|
| `docs/01-instrumento.md` | Arquitectura en cinco capas (A–E), catálogo de campos afirmables, E1–E10 y las nueve dimensiones con constructo, unidad, definición operativa, evidencia, ejemplos, ambigüedades, severidad, reglas, parte automática y parte humana |
| `docs/02-rubrica.md` | Rúbrica humana: segmentación en afirmaciones atómicas, reconciliación de unidades, etiquetas, obligaciones de advertencia, independencia |
| `docs/03-acuerdo.md` | Procedimiento de acuerdo: α por dimensión, umbral exploratorio, no compensación, casos especiales, desacuerdos |
| `docs/04-privacidad-sellado.md` | Qué es público y qué no; sellado por compromiso SHA-256 |
| `docs/05-registro-fase1.md` | Registro reproducible de la Fase 1 (capa T), incluida T-cadena |
| `docs/06-limitaciones.md` | Limitaciones metodológicas |
| `docs/07-piloto.md` | Preparación del piloto: diseño, mínimos, criterios de decisión |
| `docs/08-dictamen.md` | Dictamen técnico actualizado |
| `docs/09-reclutamiento.md` | Material para reclutar evaluadores (sin enviar) |
| `pilot/config.json` | Parámetros congelados: umbrales, dimensiones y obligaciones críticas, bootstrap |
| `pilot/reviewers.json` | Estado de los participantes: `HUMAN_REVIEWERS_PENDING`. Solo booleanos por rol, nunca nombres |
| `pilot/ethics.json` | Consulta de ética y protección de datos con la UCM: `ETHICS_REVIEW_PENDING` |
| `pilot/design-template.json` | Plantilla vacía del diseño del piloto (rellenarla fuera del repositorio) |
| `tools/pilot-design-check.mjs` | Comprueba que el diseño prevé unidades aplicables, variación de aplicabilidad y de veredicto, y unidades repartidas entre respuestas |
| `src/claim-checker.mjs` | Comprobador determinista (capa C) |
| `src/krippendorff.mjs`, `src/reliability.mjs`, `src/align.mjs`, `src/config.mjs` | α de Krippendorff con bootstrap por respuesta, validación del universo de unidades, puerta de fiabilidad sin compensación, alineación de segmentos (capas B y E) |
| `src/dimensions.mjs` | Dimensiones, etiquetas, códigos, severidades y obligaciones |
| `tools/seal.mjs` | Sellado y verificación de casos privados |
| `fixtures/synthetic/` | 11 casos sintéticos públicos (`SYN-*`) |
| `templates/` | Plantillas CSV de segmentación, anotación, obligaciones y adjudicación |
| `phase1/` | Scripts, resultados y manifiesto de la Fase 1 |

## Ejecutar

Todo es offline y sin dependencias nuevas.

```sh
# Pruebas del instrumento (comprobador, α, alineación, sellado): sin red, sin Lens
node --test research/spatial-evidence-fidelity/test/*.test.mjs

# T-cadena sobre el servidor MCP real (necesita un checkout de Lens en el pin de lens-pin-v0.5.1.json)
MADRID_LENS_ROOT=/ruta/lens node research/spatial-evidence-fidelity/phase1/t-chain.mjs

# Sellar casos privados (la carpeta y las sales deben estar FUERA del repositorio)
node research/spatial-evidence-fidelity/tools/seal.mjs commit ~/privado/casos manifiesto.json ~/privado/sales.json
```

## Qué no toca

No modifica Lens, `mcp/madrid-evidence/` (servidor, pines, `eval/`), los candados históricos ni `package-lock.json`. No cambia el contrato MCP. No ejecuta agentes ni jueces LLM.

## Referencias

Cicchetti, D. V., y Feinstein, A. R. (1990). High agreement but low kappa: II. Resolving the paradoxes. *Journal of Clinical Epidemiology, 43*(6), 551–558. https://doi.org/10.1016/0895-4356(90)90159-M

Hayes, A. F., y Krippendorff, K. (2007). Answering the call for a standard reliability measure for coding data. *Communication Methods and Measures, 1*(1), 77–89. https://doi.org/10.1080/19312450709336664

Krippendorff, K. (2011). *Computing Krippendorff's alpha-reliability*. Annenberg School for Communication, University of Pennsylvania. https://www.asc.upenn.edu/sites/default/files/2021-03/Computing%20Krippendorff%27s%20Alpha-Reliability.pdf

Krippendorff, K. (2019). *Content analysis: An introduction to its methodology* (4.ª ed.). SAGE. [Verificar páginas de los umbrales 0,667 y 0,800.]

Jacovi, A., et al. (2023). [X: referencia completa sobre contaminación de conjuntos de prueba y cadenas canario, por verificar antes de citar.]
