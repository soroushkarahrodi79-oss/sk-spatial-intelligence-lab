# 9. Material para reclutar evaluadores

> Estado: `HUMAN_REVIEWERS_PENDING`. Este material no se ha enviado a nadie. Los campos `[X]` los decide el propietario antes de usarlo.

## 9.1 Roles y perfiles

| Rol | Perfil | Restricción |
|---|---|---|
| **R1** (evaluador externo) | Formación en datos urbanos, SIG, planeamiento o estadística pública. No hace falta programar. | Ajeno al proyecto: no ha visto el diseño, las respuestas del piloto ni los casos. |
| **R2** (segundo evaluador) | Mismo perfil. | Ajeno al proyecto o, si no lo hay, el autor, declarado como tal en todos los resultados. |
| **Adjudicador** | Experiencia en análisis de datos o métodos de investigación. | No etiqueta. No ha escrito las respuestas del piloto. |
| **Autor de las respuestas** | Conoce el MCP y la rúbrica. | Distinto de R1, R2 y el adjudicador. |

## 9.2 Qué se pide

| Tarea | Quién | Tiempo estimado [I] |
|---|---|---|
| Formación con la rúbrica y ejemplos sintéticos | R1, R2, adjudicador | 1 h |
| Segmentar 12 respuestas en afirmaciones | R1, R2 | 0,5–1 h |
| Etiquetar afirmaciones (9 dimensiones) y obligaciones | R1, R2 | 1,5–2 h |
| Reconciliar segmentaciones y adjudicar desacuerdos | Adjudicador | 1–2 h |

Total estimado por evaluador: 3–4 h, en un plazo de [X] días. Es una estimación: el piloto la sustituye por un dato.

## 9.3 Condiciones que se deben aceptar por escrito

1. **Independencia**: anotar sin consultar a la otra persona ni al autor hasta que se cierre y selle el etiquetado.
2. **Conflicto de interés**: declarar si se ha participado en el diseño de Lens, del MCP o de este instrumento, o si se han visto respuestas o casos.
3. **Confidencialidad**: no compartir ni publicar las respuestas, el diseño ni las anotaciones hasta que el propietario lo autorice. No subir el material a servicios de IA ni pedir ayuda a modelos para anotar.
4. **Uso de las anotaciones**: se usan solo para medir el acuerdo y mejorar la rúbrica. En los resultados aparecen como R1, R2 y adjudicador. El nombre solo se publica (por ejemplo, en agradecimientos) si la persona lo autoriza expresamente.
5. **Retirada**: se puede abandonar en cualquier momento. [X] Qué pasa con las anotaciones ya hechas: se borran o se conservan, según lo que elija la persona.
6. **Compensación**: [X] ninguna, reconocimiento o pago. Decidir antes de invitar.
7. **No se evalúa a las personas**: el objeto de estudio es la rúbrica, no el rendimiento de quien anota.

## 9.4 Protección de datos (mínimos)

- Datos que se guardan: nombre, contacto, formación declarada y declaración de conflicto de interés. Nada más.
- Dónde: fuera del repositorio, en un almacenamiento privado del propietario.
- [X] Base jurídica y responsable del tratamiento según el RGPD, y si hace falta la aprobación de un comité de ética de la universidad para un estudio con anotadores humanos dentro de un TFM. Verificar con la tutoría antes de invitar.

## 9.5 Mensaje de invitación (borrador, sin enviar)

> **Asunto**: Colaboración breve: evaluar respuestas sobre datos urbanos de Madrid (3–4 h)
>
> Hola, [nombre]:
>
> Estoy preparando un piloto para comprobar si una rúbrica permite evaluar, de forma consistente entre personas, si un asistente de IA describe con fidelidad los datos que le devuelve una herramienta sobre licencias urbanísticas en Madrid.
>
> Te propongo participar como evaluador o evaluadora. Consistiría en leer 12 respuestas breves, dividirlas en afirmaciones y marcar si cada una está respaldada por los datos de la herramienta, siguiendo una guía. Hay una formación previa de una hora con ejemplos. En total calculo 3–4 horas, en un plazo de [X] días.
>
> No necesitas programar. Busco a alguien con formación en datos urbanos, SIG o estadística pública que no haya participado en el proyecto.
>
> Las anotaciones serán confidenciales y en los resultados aparecerás como R1 o R2, salvo que prefieras figurar con tu nombre. [X: compensación.]
>
> Si te interesa, te envío la guía y las condiciones para que lo valores con calma.
>
> Gracias,
> [firma]

## 9.6 Formulario de aceptación (campos)

| Campo | Respuesta |
|---|---|
| Nombre | |
| Rol aceptado (R1, R2, adjudicador) | |
| Formación relevante | |
| ¿Has participado en Lens, el MCP o este instrumento? | Sí / No (detallar) |
| ¿Has visto respuestas, diseño o casos del piloto? | Sí / No |
| Acepto las condiciones 9.3 (1–7) | Sí / No |
| Autorizo que mi nombre figure en agradecimientos | Sí / No |
| Fecha | |

Cuando las tres personas hayan aceptado, se registran en `pilot/reviewers.json` (o en una copia privada con solo los roles, si se prefiere no publicar nombres) y el estado pasa a `CONFIRMED`. Eso no inicia el piloto: el inicio requiere una orden expresa del propietario.
