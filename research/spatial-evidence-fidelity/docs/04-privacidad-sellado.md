# 4. Privacidad, contaminación y sellado

## 4.1 Qué es público y qué no

| Material | Dónde | Público |
|---|---|---|
| Código del instrumento, rúbrica y plantillas vacías | este directorio | Sí |
| Fixtures sintéticas (`SYN-*`, códigos `SYN.*`) | `fixtures/synthetic/` | Sí: son material didáctico y de prueba, no casos del benchmark |
| Registro de la Fase 1 (scripts y agregados de fuentes abiertas) | `phase1/` | Sí |
| Casos de calibración del piloto | fuera del repositorio | **No**, hasta después del piloto |
| Casos de evaluación, preguntas, referencias y claves de cegamiento | fuera del repositorio | **No**, hasta después de ejecutar y analizar |
| Anotaciones humanas | fuera del repositorio | No, hasta cerrar la adjudicación |
| Manifiesto de compromisos (solo hashes) | puede publicarse | Sí |

El repositorio es público y ya contiene en texto plano los casos, referencias y la clave de cegamiento de Stage 2. Eso no se puede deshacer sin perder trazabilidad. Lo que sí se puede hacer es no repetirlo.

## 4.2 Mecanismo de sellado (compromiso y revelación)

`tools/seal.mjs`:

- Para cada archivo privado, genera una sal aleatoria de 32 bytes y calcula `SHA-256(sal || bytes)`.
- El **manifiesto público** solo contiene identificadores opacos (`S001`, `S002`…) y los compromisos. No lleva nombres de archivo, preguntas, referencias ni claves.
- Las sales y la correspondencia identificador → archivo van a un **archivo privado** (permisos 0600).
- `verify` recalcula los compromisos en la revelación.
- Se niega a sellar una carpeta, o a escribir las sales, dentro del repositorio.

Por qué con sal: sin sal, un caso corto o predecible (una pregunta de plantilla con un código de ámbito) se podría adivinar probando candidatos contra el hash publicado. Con 32 bytes aleatorios eso no es posible.

Momentos de sellado:

1. Al cerrar el conjunto de casos de evaluación (antes de ejecutar ningún agente).
2. Al cerrar las anotaciones independientes de cada evaluador (antes de calcular el acuerdo).
3. Al cerrar la adjudicación.

El manifiesto puede publicarse en el repositorio o en un depósito con fecha (p. ej. Zenodo) en cada momento. [O] Publicar en un sitio con sello de tiempo externo es más fuerte que un commit, que el autor controla.

## 4.3 Defensa adicional

- `.gitignore` local ignora `private/`, `*.salts.json` y `*-private.*`. Es una segunda barrera, no la principal: lo principal es no tener los casos dentro del clon.
- Antes de publicar los casos, añadir una cadena canario única a cada archivo (Jacovi et al., 2023) [verificar referencia completa antes de citarla en un texto académico].
- Ningún dato personal: el registro de licencias se usa solo como agregados por ámbito y NDP (identificador público de dirección).
