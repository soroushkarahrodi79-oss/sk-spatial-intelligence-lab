# 6. Limitaciones metodológicas

[H] = hecho comprobado; [I] = inferencia; [O] = opinión de diseño.

## 6.1 Del instrumento

1. **No está validado.** [H] Las 59 pruebas comprueban que el código hace lo que la rúbrica dice, con datos sintéticos. No dicen nada de si la rúbrica mide bien el constructo ni de si dos personas la aplican igual. Eso solo lo puede decir el piloto.
2. **El comprobador depende de la anotación.** [H] C compara vínculos que una persona estructuró. Si la persona vincula mal, C hereda el error. Por eso C no sustituye al juicio humano y su concordancia con las personas se analiza caso a caso (`03-acuerdo.md`, 3.8).
3. **Catálogo de campos incompleto.** [H] Solo `ambito_building_licences`, `licences_in_lens` y `ambito_at_point` tienen campos afirmables. Las afirmaciones basadas en `source_provenance` y `ambito_snapshot_at_point` (estado publicado, diferencias de edición) quedan como cualitativas. [O] Ampliar el catálogo es trabajo de la siguiente fase, no un cambio del contrato MCP.
4. **Vocabulario de unidades cerrado.** [H] Las unidades físicas y las lecturas de la marca de 10 m que C reconoce son una lista fija. Una formulación nueva no la detecta C: la detecta, o no, la persona.
5. **Dimensiones que se solapan.** [I] Un mismo fallo puede caer en varias dimensiones (p. ej. un cero de una abstención en D6 y D8). Es deliberado, pero hace que las tasas por dimensión no se puedan sumar.
6. **Puerta exigente.** [H] Las nueve dimensiones y las cinco obligaciones son críticas (decisión del propietario, 2026-12-05): 14 componentes críticos y 23 coeficientes α (9 × 2 + 5) deben pasar por separado. [I] Con 12 respuestas, es más probable un resultado `INDETERMINATE` que un GO limpio. La severidad por defecto de cada código sigue siendo una propuesta de diseño.
7. **Severidad sin calibrar.** [I] La distinción entre CRÍTICA y MAYOR no se ha probado con personas. Puede ser la parte menos fiable de la rúbrica.
8. **El comprobador es estricto a propósito.** [I] Exigir unidad, entidad, familia y periodo en cada afirmación hará que muchas afirmaciones reales salgan `INSUFFICIENT_CONTEXT`. Es preferible a imputar atributos, pero exige que la persona de la capa B registre el contexto inmediato con cuidado.

## 6.2 Del acuerdo

1. **No hay anotaciones humanas.** [H] Ningún α de este directorio procede de personas. Evaluadores y adjudicador: `HUMAN_REVIEWERS_PENDING`.
2. **Unidades no independientes y solo 12 respuestas.** [I] Varias afirmaciones de una misma respuesta comparten contexto. Por eso el análisis principal es el bootstrap por respuesta, con solo 12 conglomerados: los intervalos serán anchos, inestables en categorías raras y sensibles a una sola respuesta atípica. El bootstrap por unidad, más estrecho, solo se informa como sensibilidad. Ninguno de los dos corrige que 12 respuestas sean una muestra pequeña.
3. **Respuestas escritas por personas.** [I] Con errores sembrados, el piloto mide si la rúbrica se aplica de forma consistente, no la distribución de errores de agentes reales. La prevalencia de cada error la decide quien diseña el piloto.
4. **Categorías raras.** [I] Si los agentes fallan poco en una dimensión, `NOT_SUPPORTED` será rara y α será inestable aunque las personas coincidan casi siempre. El instrumento lo trata (acuerdo específico, «indeterminada»), pero no lo resuelve: con pocos casos no hay forma de certificar fiabilidad.
5. **Reconciliación por un adjudicador.** [I] Que una persona fije las unidades antes del etiquetado mejora la comparabilidad, pero introduce su criterio en todas las anotaciones posteriores.
6. **Umbral convencional.** [O] 0,667 y 0,800 son convenciones de Krippendorff, no propiedades del constructo.

## 6.3 De la capa T (Fase 1)

Se resumen en `05-registro-fase1.md`, §5.3: independencia de implementación parcial, sin independencia de fuentes ni de revisión humana, diferencias de edición inferidas e instantánea original irrecuperable.

## 6.4 De alcance

- Un solo servidor, un solo dominio (licencias urbanísticas de Madrid) y un solo autor. [I] Lo que se aprenda no se generaliza sin más a otras herramientas MCP ni a destinos turísticos naturales.
- [H] No se asume que SEFF forme parte del TFM. Su adscripción académica y los requisitos de ética y protección de datos se consultarán con la UCM (`pilot/ethics.json`, `ETHICS_REVIEW_PENDING`).
- [O] Si esa consulta lo admitiera, el constructo sería transferible a estadísticas públicas de espacios naturales: leer un cero, una cobertura parcial o un registro administrativo como realidad física es el mismo error. No se amplía ahora para no doblar el alcance.

## 6.5 Sostenibilidad

[O] La dimensión D9 protege contra el uso más dañino de estos datos: presentar recuentos de licencias como prueba de transformación urbana, gentrificación o presión turística. Coste ambiental de esta fase: solo CPU local (pruebas en segundos, T-cadena unos 8 s). No se llamó a ningún modelo.
