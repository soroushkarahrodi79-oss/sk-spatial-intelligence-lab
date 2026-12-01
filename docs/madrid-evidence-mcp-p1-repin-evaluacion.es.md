# Madrid Evidence MCP · Gate P1: evaluación del repin a Lens actual

**Estado: READY_FOR_REVIEW · dictamen del propietario (2026-12-01): HOLD del repin y fijar el runtime del servidor.**
Fecha: 2026-12-01. Roadmap: [#27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27), etapa P1.

Este documento cubre la primera casilla de P1 («Identificar HEAD y diff de contratos, módulos, datos, licencias y shapes desde el pin; inventario de incompatibilidades») y aporta una comparación de paridad exploratoria para la tercera. **No cambia el pin**, no modifica código, artefactos sellados ni Lens. No es validación científica: los hashes y la paridad muestran identidad o diferencia de bytes y de salidas, no que los resultados de Lens sean correctos.

## 1. Commits comparados

| | Commit | Fecha |
|---|---|---|
| SK Lab `main` | `23d165a` (merge del PR #28) | 2026-12-01 |
| Lens fijado (`lens-pin.json`, `lens-pin-licences.json`) | `f67cd4709d1319f5685aaa184326330a5d535088` | 2026-11-09 |
| Lens `main` (HEAD observado) | `5cee591f8bae655fab6afabc3657c239ec0ac408` | 2026-12-01T16:45+01:00 |

Distancia: **67 commits** (`git rev-list --count f67cd47..5cee591`). El registro de P0 decía 65; Lens avanzó dos commits durante el día. La cifra caduca con cada commit de Lens.

## 2. Diff de los 11 archivos fijados

El servidor solo lee los 11 archivos de los dos pins. Se compararon por SHA-256 en Lens HEAD frente al pin:

| Archivo | Rol | ¿Cambia? |
|---|---|---|
| `js/evidence-registry.js` | código | no |
| `js/evidence-scope.js` | código | **sí** (+5 líneas) |
| `js/planning-ambito.js` | código | no |
| `js/geography.js` | código | no |
| `js/ambito-change.js` | código | no |
| `js/ambito-comparison-adapter.js` | código | no |
| `js/urban-licences.js` | código | no |
| `data/source_registry.json` | datos | **sí** (+7 / −3) |
| `data/planning/madrid_ambitos.geojson` | datos | no |
| `data/planning/madrid_ambito_state.json` | datos | no |
| `data/planning/madrid_urban_licences.json` | datos | no |

Commits de Lens que tocan esos archivos: `f8fc9c2` (#187, 2026-11-16, análisis por polígono) y `6482987` (#239, 2026-11-29, BiciMAD desde el CSV oficial de EMT).

### Qué cambia, por categoría del roadmap

- **Contratos y shapes:** `evidence-scope.js` añade el ámbito analítico `LENS_POLYGON` a la lista de scopes, y `source_registry.json` añade su definición. Es aditivo. Ninguna de las cuatro herramientas del MCP lo usa: todas trabajan con punto o círculo. Las cinco query shapes que expone el MCP no cambian (el código de `evidence-registry.js` es idéntico).
- **Módulos:** ningún otro módulo fijado cambia.
- **Datos:** **cero cambios** en geometría de ámbitos, estado de ámbitos y licencias urbanísticas. El repin **no aporta ediciones nuevas** de datos de planeamiento ni de licencias. En `source_registry.json` solo cambia el texto de la fuente `bike` (BiciMAD): «GeoJSON» pasa a «CSV», se describe qué filas se excluyen y el techo interpretativo aclara que incluye estaciones virtuales.
- **Licencias:** el archivo de licencias urbanísticas es idéntico byte a byte, así que la composición por familias (`registerComposition`) no puede cambiar. La licencia de Lens (MIT) no cambia entre los dos commits.

## 3. Paridad de salidas (comprobación exploratoria)

Método: se arrancaron dos servidores con el mismo `server.mjs` de `23d165a`. Uno contra una copia de Lens en `f67cd47` con el pin actual. Otro contra Lens HEAD con un pin temporal (hashes recalculados en una copia desechable, no comiteada). Se hicieron las mismas 27 llamadas en ambos y se compararon las respuestas, ignorando commit y hashes.

Llamadas: `ambito_at_point` (1 evidencia, 1 abstención), `ambito_snapshot_at_point` (1), `licences_in_lens` (500 m y 3000 m), `source_provenance` para los 21 `sourceId` del registro fijado y para un id inexistente (abstención).

Resultado: **26 de 27 idénticas.** La única diferencia es `source_provenance("bike")`, en `ceiling`, `freshnessEvidence`, `interpretationCeiling` y `periodSemantics`, que es el cambio de texto descrito arriba.

Límites: 27 llamadas no son una prueba exhaustiva. La identidad para ámbitos y licencias se apoya sobre todo en que código y datos son idénticos byte a byte; las llamadas solo lo confirman en una muestra. La comparación se hizo en Linux (Node 22.23.5) en un entorno cloud, no en el Mac del propietario.

## 4. Suites con el pin actual y con el pin candidato

Ejecutadas el 2026-12-01 con Node 22.23.5. «Pin actual» = Lens en `f67cd47`. «Candidato» = Lens HEAD con el pin temporal.

| Comando | Pin actual | Candidato |
|---|---|---|
| `npm run test:madrid-mcp` | 15/15 | 15/15 |
| `npm run test:madrid-licences` | 15/15 | 15/15 |
| `npm run test:madrid-verifier` | 16/16 | 16/16 |
| `npm run test:madrid-eval-v03` | 11/11 | **10/11** |
| `node --test tests/madrid-evidence-eval-v04cmp.test.mjs` | 11/11 | **10/11** |
| `node mcp/madrid-evidence/eval/eval.mjs verify` | seal ok | **seal mismatch** |

Los tres fallos del candidato no son fallos de funcionamiento: son los candados de las evaluaciones cerradas detectando que el sistema ya no es el evaluado (ver §5). Las suites de Studio no se ejecutaron en esta comparación.

## 5. Inventario de incompatibilidades

1. **Candados de evaluaciones selladas (bloqueante para un repin in situ).** `lens-pin.json` está incluido en `seal.json` (benchmark v0.1). `lens-pin.json`, `lens-pin-licences.json`, `server.mjs`, `lens-adapter.mjs`, `package-lock.json` y los datos de Lens (`source_registry.json` entre ellos) están incluidos en `protocol-lock-v0.3.json` y `protocol-lock-v0.4cmp.json`; los cuatro primeros archivos y `package-lock.json` también en `protocol-lock-stage2.json`. Reescribir los pins rompe `eval.mjs verify` y dos suites. El roadmap prohíbe sobrescribir artefactos y evaluaciones selladas, así que **un repin exige diseñar antes cómo conviven pin nuevo y candados** (decisión humana).
2. **Brecha entre sistema evaluado y sistema servido.** Las evaluaciones v0.3, v0.4cmp y Stage 2 se ejecutaron contra Lens `f67cd47`. Tras un repin, sus conclusiones (todas exploratorias) dejarían de describir exactamente lo que sirve el MCP. Con el diff actual el efecto es mínimo (solo el texto de `bike`), pero hay que declararlo.
3. **Sin incompatibilidad funcional.** El adaptador carga los módulos nuevos sin error, las cuatro herramientas responden y las abstenciones se conservan en la muestra.

## 6. Valoración

**Hecho:** entre el pin y Lens HEAD, el MCP solo cambiaría un texto de procedencia de BiciMAD. No hay datos nuevos de planeamiento ni de licencias.
**Inferencia:** el beneficio de un repin hoy es casi nulo, y su coste (romper o rediseñar candados de evaluaciones cerradas) es real. El desfase en número de commits (67) exagera el riesgo: la mayoría de esos commits no tocan lo que el MCP lee.
**Opinión (recomendación):** dictamen **HOLD del repin** hasta que Lens publique una edición nueva de ámbitos o licencias, o un cambio de contrato en las shapes que usa el MCP. Mientras tanto, dedicar P1 al riesgo que sí está abierto: que el servidor se ejecute desde el árbol de trabajo mutable de SK Lab.

### Criterio para reabrir el repin

Repetir este análisis (§2 a §4) cuando cambie cualquiera de estos archivos de Lens: `data/planning/madrid_ambitos.geojson`, `data/planning/madrid_ambito_state.json`, `data/planning/madrid_urban_licences.json`, `js/evidence-registry.js`, `js/planning-ambito.js`, `js/urban-licences.js`.

Comprobación rápida, desde una copia de Lens actualizada:

```sh
git log --oneline f67cd4709d1319f5685aaa184326330a5d535088..HEAD -- \
  js/evidence-registry.js js/evidence-scope.js js/planning-ambito.js js/geography.js \
  js/ambito-change.js js/ambito-comparison-adapter.js js/urban-licences.js \
  data/source_registry.json data/planning/madrid_ambitos.geojson \
  data/planning/madrid_ambito_state.json data/planning/madrid_urban_licences.json
```

Si no imprime nada, el MCP serviría exactamente lo mismo con Lens HEAD.

## 7. Riesgo abierto: runtime no fijado (fuera del repin, mismo P1)

Registrado al cerrar P0: el pin y los hashes cubren Lens, no el servidor. El MCP se ejecuta desde el checkout de trabajo de SK Lab, así que cambiar de rama o editar `mcp/` cambia el código servido en la siguiente sesión. Opciones, sin aplicar ninguna:

| Opción | Qué es | Toca archivos sellados | Coste |
|---|---|---|---|
| A. Copia dedicada | Copia de SK Lab en un commit concreto (detached), con su propio `npm ci`, y registrar el MCP apuntando a esa carpeta. Actualizar = crear otra copia con otro commit a propósito. | no | bajo; solo documentación y configuración local |
| B. Autodeclaración del commit | El servidor informa en cada respuesta del commit de SK Lab que ejecuta. | sí (`server.mjs`, `lens-adapter.mjs`) | rompe candados v0.4cmp y Stage 2 |
| C. Paquete (`npm pack`) instalado aparte | Tarball versionado del servidor. | depende | más piezas que mantener |

Recomendación: **A**. Resuelve el riesgo sin tocar código sellado y es reversible (basta volver a registrar la ruta anterior).

**Elegida por el propietario: A.** Se implementa como un clon independiente (no `git worktree`), igual que `lens-pinned`: un worktree comparte `.git` con la copia de trabajo, y borrar o mover esa copia rompería el runtime. Pasos, comprobación y vuelta atrás en el [apartado 4 bis de la guía macOS](madrid-evidence-mcp-macos.es.md#4-bis-runtime-fijado-gate-p1-recomendado). Probado en Linux (Node 22.23.5): clon en `23d165a`, `npm ci --ignore-scripts --omit=dev` (95 paquetes), `status --porcelain` vacío, el servidor arranca contra Lens `f67cd47` y responde a `initialize`. **Pendiente: aplicarlo y probarlo en el Mac del propietario.**

## 8. Versión anunciada por el servidor

`server.mjs` declara `version: "0.1.0"` en el handshake MCP, igual que `package.json` y `VERSION`, mientras que la documentación llama al servidor v0.4. Un cliente no puede saber qué versión ejecuta. Corregirlo cambia `server.mjs`, que está bajo los candados v0.3, v0.4cmp y Stage 2. Se deja como decisión humana; con la opción A, el commit del worktree identifica la versión sin tocar el código.

## 9. Decisiones

1. Dictamen del repin: **HOLD** (decidido por el propietario, 2026-12-01).
2. Runtime fijado: **opción A** (decidido, 2026-12-01). Falta la prueba en el Mac.
3. Pendiente: si se acepta cambiar la versión anunciada por el servidor, sabiendo que rompe candados. Recomendación: no cambiarla mientras el commit de la carpeta identifique la versión.

## 10. Reproducción

```sh
# Copia de Lens en el commit fijado (sin tocar la copia de trabajo)
git -C <lens> worktree add <lens-pin> f67cd4709d1319f5685aaa184326330a5d535088

# Diff de los archivos fijados
git -C <lens> diff --stat f67cd47 HEAD -- <los 11 archivos de §2>

# Suites con el pin actual
MADRID_LENS_ROOT=<lens-pin> npm run test:madrid-mcp   # y el resto de §4
```

El pin candidato de §3 y §4 se generó en una copia desechable de SK Lab recalculando los SHA-256 de los 11 archivos en Lens HEAD; no se comiteó.
