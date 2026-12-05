# 9. Material para reclutar evaluadores

> Estado: `HUMAN_REVIEWERS_PENDING` y `ETHICS_REVIEW_PENDING`. Este material no se ha enviado a nadie y no se debe enviar hasta resolver la consulta de ética y protección de datos con la UCM. Decisiones del propietario del 2026-12-05 aplicadas: participación voluntaria sin remuneración, plazo de 14 días, datos personales solo en almacenamiento privado, propietario como autor de las respuestas. No se asume que SEFF forme parte del TFM.

## 9.1 Roles y perfiles

| Rol | Perfil | Restricción |
|---|---|---|
| **R1** (evaluador externo) | Formación en datos urbanos, SIG, planeamiento o estadística pública. No hace falta programar. | Ajeno al proyecto: no ha visto el diseño, las respuestas del piloto ni los casos. |
| **R2** (segundo evaluador) | Mismo perfil. | Ajeno al proyecto. No puede ser el autor de las respuestas. |
| **Adjudicador** | Experiencia en análisis de datos o métodos de investigación. | No etiqueta. No ha escrito las respuestas del piloto. |
| **Autor de las respuestas** | El propietario. | No es evaluador ni adjudicador. |

## 9.2 Qué se pide

| Tarea | Quién | Tiempo estimado [I] |
|---|---|---|
| Formación con la rúbrica y ejemplos sintéticos | R1, R2, adjudicador | 1 h |
| Segmentar 12 respuestas en afirmaciones | R1, R2 | 0,5–1 h |
| Etiquetar afirmaciones (9 dimensiones) y obligaciones | R1, R2 | 1,5–2 h |
| Reconciliar segmentaciones y adjudicar desacuerdos | Adjudicador | 1–2 h |

Total estimado por evaluador: 3–4 h, en un plazo de 14 días. Es una estimación: el piloto la sustituye por un dato.

## 9.3 Condiciones que se deben aceptar por escrito

1. **Independencia**: anotar sin consultar a la otra persona ni al autor hasta que se cierre y selle el etiquetado.
2. **Conflicto de interés**: declarar si se ha participado en el diseño de Lens, del MCP o de este instrumento, o si se han visto respuestas o casos.
3. **Confidencialidad**: no compartir ni publicar las respuestas, el diseño ni las anotaciones hasta que el propietario lo autorice. No subir el material a servicios de IA ni pedir ayuda a modelos para anotar.
4. **Uso de las anotaciones**: se usan solo para medir el acuerdo y mejorar la rúbrica. En los resultados aparecen como R1, R2 y adjudicador. El nombre solo se publica (por ejemplo, en agradecimientos) si la persona lo autoriza expresamente.
5. **Retirada**: la participación es voluntaria y se puede abandonar en cualquier momento, sin dar explicaciones. Las anotaciones ya hechas se tratan conforme al protocolo de protección de datos que se apruebe tras la consulta con la UCM; hasta entonces no se promete ni borrado ni conservación.
6. **Sin remuneración**: no hay pago. Reconocimiento opcional: el nombre figura en agradecimientos solo si la persona lo autoriza expresamente.
7. **No se evalúa a las personas**: el objeto de estudio es la rúbrica, no el rendimiento de quien anota.

## 9.4 Protección de datos (mínimos)

- Datos que se guardan: nombre, contacto, formación declarada y declaración de conflicto de interés. Nada más.
- Dónde: exclusivamente en almacenamiento privado del propietario. Nombres, contactos y consentimientos nunca se suben a GitHub, ni en este repositorio ni en issues, PRs o wikis.
- [X] Adscripción académica de SEFF, base jurídica y responsable del tratamiento según el RGPD, y si hace falta dictamen de un comité de ética. Se consultará con la UCM antes de invitar; no se asume que SEFF forme parte del TFM. Mientras tanto, `pilot/ethics.json` = `ETHICS_REVIEW_PENDING`.

## 9.5 Mensaje de invitación (borrador, sin enviar)

> **Asunto**: Colaboración breve: evaluar respuestas sobre datos urbanos de Madrid (3–4 h)
>
> Hola, [nombre]:
>
> Estoy preparando un piloto para comprobar si una rúbrica permite evaluar, de forma consistente entre personas, si un asistente de IA describe con fidelidad los datos que le devuelve una herramienta sobre licencias urbanísticas en Madrid.
>
> Te propongo participar como evaluador o evaluadora. Consistiría en leer 12 respuestas breves, dividirlas en afirmaciones y marcar si cada una está respaldada por los datos de la herramienta, siguiendo una guía. Hay una formación previa de una hora con ejemplos. En total calculo 3–4 horas, en un plazo de 14 días.
>
> No necesitas programar. Busco a alguien con formación en datos urbanos, SIG o estadística pública que no haya participado en el proyecto.
>
> Las anotaciones serán confidenciales y en los resultados aparecerás como R1 o R2, salvo que prefieras figurar con tu nombre en los agradecimientos. La participación es voluntaria y no remunerada, y puedes retirarte cuando quieras.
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

El formulario relleno se guarda solo en almacenamiento privado. Cuando las tres personas hayan aceptado, en `pilot/reviewers.json` se marca cada rol como `true` (sin nombres: el código rechaza cualquier texto) y el estado pasa a `CONFIRMED`. Eso no inicia el piloto: además hace falta `APPROVED` en `pilot/ethics.json` y una orden expresa del propietario.
