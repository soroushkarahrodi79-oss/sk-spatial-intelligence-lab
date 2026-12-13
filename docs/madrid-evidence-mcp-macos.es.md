# Madrid Evidence MCP: configuración reproducible en macOS y VS Code

Activación **privada y local** (STDIO, solo lectura) en Claude Code. Corresponde al Gate P0 de la
[issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27).
El comportamiento de las herramientas está en [`mcp/madrid-evidence/README.md`](../mcp/madrid-evidence/README.md).

`<usuario>` es el nombre de la cuenta de macOS. Sustitúyelo en las rutas absolutas. No se necesita
ningún token ni clave para ejecutar el servidor.

## Entorno verificado (2026-12-01)

| Componente | Valor |
|---|---|
| Sistema | macOS 27.0 (26A428), arm64 |
| VS Code | 1.148.0 |
| Extensión Claude Code | 2.1.333 (`darwin-arm64`) |
| Node del servidor y las pruebas | 24.23.0 (`engines`: `>=22`; CI usa 24) |
| SK Lab | `3e4959bed16a9e960803bc803877115c0784568a` |
| Lens (copia separada) | `f67cd4709d1319f5685aaa184326330a5d535088` |

No se ha verificado con Claude Desktop, otro Node ni otra máquina.

## Disposición de carpetas

```text
/Users/<usuario>/Workspace/
  SK Lab/sk-spatial-intelligence-lab/   # este repositorio
  lens-pinned/                          # Lens en el commit fijado; no editar
  environments/node/24/                 # Node 24 independiente del Node del sistema
```

`lens-pinned` es una copia distinta de la copia de trabajo de Lens, para no tocar sus ramas.

## 1. Node

Descarga el paquete `darwin-arm64` de Node 24.23.0 desde nodejs.org, comprueba su SHA-256 contra
`SHASUMS256.txt` y descomprímelo en `/Users/<usuario>/Workspace/environments/node/24`.

```bash
export PATH="$HOME/Workspace/environments/node/24/bin:$PATH"
node --version
```

## 2. Repositorios y dependencias

Partiendo de que las carpetas de destino no existen:

```bash
cd "$HOME/Workspace"
git clone https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab "SK Lab/sk-spatial-intelligence-lab"
git clone https://github.com/soroushkarahrodi79-oss/madrid-tourism-intelligence-lens lens-pinned
git -C lens-pinned checkout --detach f67cd4709d1319f5685aaa184326330a5d535088

cd "SK Lab/sk-spatial-intelligence-lab"
npm ci --ignore-scripts
npx --no-install playwright install chromium   # solo para las pruebas de navegador de Studio
```

Para reproducir exactamente lo verificado, usa el commit de SK Lab de la tabla.

## 3. Pruebas

Desde la raíz de SK Lab:

```bash
export PATH="$HOME/Workspace/environments/node/24/bin:$PATH"
export MADRID_LENS_ROOT="$HOME/Workspace/lens-pinned"

npm run test:madrid-mcp
npm run test:madrid-licences
npm run test:madrid-verifier
npm run test:madrid-eval-v03
node --test tests/madrid-evidence-eval-v04cmp.test.mjs
node mcp/madrid-evidence/eval/eval.mjs verify
npm run test:studio
npm run test:studio-question
npm run test:studio-browser
npm run test:studio-question-browser
```

Sin `MADRID_LENS_ROOT`, las pruebas que usan el MCP real fallan a propósito. En el sandbox de
Claude Code, Chromium no puede arrancar (`kill EPERM`): las pruebas de navegador se ejecutan fuera.

### Rechazo de un commit incorrecto

Las suites cubren la ausencia de Lens y archivos alterados, pero no un commit distinto. Se comprueba
sobre una copia desechable:

```bash
D=$(mktemp -d)
git clone -q --no-hardlinks "$HOME/Workspace/lens-pinned" "$D/lens"
git -C "$D/lens" checkout -q --detach 'HEAD~1'
MADRID_LENS_ROOT="$D/lens" node mcp/madrid-evidence/server.mjs </dev/null
echo "exit=$?"   # esperado: 1, con "expected pinned commit f67cd47..."
```

La comprobación del commit solo existe si la carpeta es un checkout de Git. En un árbol exportado, el
servidor arranca si los 11 hashes coinciden y declara `commitVerifiedByGit: false`.

## 4. Registro en Claude Code desde VS Code

La extensión incluye el binario de Claude Code, aunque `claude` no esté en el `PATH`. El registro es
de ámbito de usuario (disponible en todos los proyectos) y no añade archivos al repositorio.
El patrón `2.1.333` corresponde a la versión verificada; ajústalo si la extensión se actualiza.

```bash
CLAUDE_BIN="$(echo "$HOME"/.vscode/extensions/anthropic.claude-code-2.1.333-*/resources/native-binary/claude)"

"$CLAUDE_BIN" mcp add madrid-evidence --scope user \
  --env MADRID_LENS_ROOT="$HOME/Workspace/lens-pinned" \
  -- "$HOME/Workspace/environments/node/24/bin/node" \
  "$HOME/Workspace/SK Lab/sk-spatial-intelligence-lab/mcp/madrid-evidence/server.mjs"

"$CLAUDE_BIN" mcp get madrid-evidence   # esperado: Connected
```

Resultado equivalente:

```text
Scope:   User config
Type:    stdio
Command: /Users/<usuario>/Workspace/environments/node/24/bin/node
Args:    /Users/<usuario>/Workspace/SK Lab/sk-spatial-intelligence-lab/mcp/madrid-evidence/server.mjs
Env:     MADRID_LENS_ROOT=/Users/<usuario>/Workspace/lens-pinned
```

Después, abre una sesión nueva de Claude Code en VS Code.

Con este registro, el servidor se ejecuta desde el árbol de trabajo de SK Lab: **cambiar de rama
cambia el código que se sirve** en la siguiente sesión. Para evitarlo, usa el runtime fijado del
apartado 4 bis (Gate P1).

## 4 bis. Runtime fijado (Gate P1, recomendado)

Igual que Lens tiene su copia `lens-pinned`, el servidor pasa a tener una copia propia de SK Lab en un
commit concreto. Tu copia de trabajo queda libre para cambiar de rama sin afectar al MCP.

Disposición:

```text
/Users/<usuario>/Workspace/
  SK Lab/sk-spatial-intelligence-lab/   # copia de trabajo: ramas, edición, pruebas
  runtime/sk-lab-mcp-23d165a/           # copia que sirve el MCP; no editar
  lens-pinned/
```

El nombre de la carpeta lleva el commit, así `mcp get` muestra qué versión se sirve sin cambiar el
código del servidor (que está bajo los candados de las evaluaciones cerradas).

### Crear la copia

```bash
export PATH="$HOME/Workspace/environments/node/24/bin:$PATH"
SHA=23d165a2aaf27c37d6e31f8e99b52d8043f3bbb3
RUNTIME="$HOME/Workspace/runtime/sk-lab-mcp-${SHA:0:7}"

git clone https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab "$RUNTIME"
git -C "$RUNTIME" checkout --detach "$SHA"
(cd "$RUNTIME" && npm ci --ignore-scripts --omit=dev)
```

Qué hace cada línea: clona una copia independiente (no comparte `.git` con la copia de trabajo, así
que borrar o reorganizar una no rompe la otra); la deja en el commit exacto sin rama
(`--detach`), para que un `git pull` accidental no la mueva; instala solo las dependencias de
ejecución (`--omit=dev`), sin las de pruebas ni navegador. Las pruebas se siguen ejecutando en la
copia de trabajo.

`23d165a` contiene el mismo código del servidor que `3e4959b`, el commit verificado en P0: entre ambos
solo cambia este documento.

### Comprobar la copia

```bash
git -C "$RUNTIME" rev-parse HEAD          # esperado: el SHA de arriba
git -C "$RUNTIME" status --porcelain      # esperado: sin salida
MADRID_LENS_ROOT="$HOME/Workspace/lens-pinned" node "$RUNTIME/mcp/madrid-evidence/server.mjs" </dev/null
# esperado en stderr: "madrid-evidence MCP ready (Lens f67cd47)"
```

### Registrar el MCP contra la copia fijada

El registro anterior se sustituye (mismo nombre, ámbito usuario):

```bash
"$CLAUDE_BIN" mcp remove madrid-evidence -s user

"$CLAUDE_BIN" mcp add madrid-evidence --scope user \
  --env MADRID_LENS_ROOT="$HOME/Workspace/lens-pinned" \
  -- "$HOME/Workspace/environments/node/24/bin/node" \
  "$RUNTIME/mcp/madrid-evidence/server.mjs"

"$CLAUDE_BIN" mcp get madrid-evidence     # esperado: Connected; Args con runtime/sk-lab-mcp-23d165a
```

Abre una sesión nueva de Claude Code y repite al menos una llamada del apartado 5.

### Actualizar a otro commit (a propósito)

Crea una carpeta nueva con el SHA nuevo, ejecuta las pruebas del apartado 3 en la copia de trabajo
en ese mismo commit, y solo entonces vuelve a registrar el MCP apuntando a la carpeta nueva. Conserva
la anterior hasta comprobar la nueva: es tu vuelta atrás.

### Límites del runtime fijado

- Fija el código y las dependencias instaladas por `package-lock.json`, no el Node: el Node sigue
  siendo el de `environments/node/24`, fijado por ruta absoluta.
- Nada impide editar a mano la copia fijada; la protección es de procedimiento. Antes de registrar
  evidencia, comprueba `rev-parse` y `status --porcelain` como arriba.
- El servidor sigue anunciando `version: "0.1.0"` en el protocolo MCP; la versión real la da el commit
  de la carpeta.
  *Nota de 2026-12-04: desde v0.5.0 (PR #31) el servidor anuncia `0.5.0`. Esta guía describe el runtime v0.4 (`23d165a`, Lens `f67cd47`); la comprobación operativa de v0.5.0 está en la [issue #27](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/27#issuecomment-7386841964).*

## 5. Comprobación en la sesión

Pide estas llamadas y confirma el resultado:

| Herramienta | Entrada | Esperado |
|---|---|---|
| `ambito_at_point` | `lon -3.691757`, `lat 40.395543` | `APE.02.20` |
| `ambito_snapshot_at_point` | el mismo punto | tres bloques `EVIDENCE` |
| `source_provenance` | `urban_licences` | `reference_date: null` |
| `licences_in_lens` | el mismo punto, `radiusM 500` | recuentos por familia, sin total |
| `ambito_at_point` | `lon -3.7038`, `lat 40.4168` | `NO_EVIDENCE_FOR_SCOPE` |
| `source_provenance` | `no_such_source` | `OUTSIDE_SOURCE_UNIVERSE` |
| `licences_in_lens` | ventana 1990-01-01 a 1990-12-31 | `OUTSIDE_TEMPORAL_COVERAGE` |
| `licences_in_lens` | `radiusM 5000` | rechazo del esquema |

## Reversión

```bash
"$CLAUDE_BIN" mcp remove madrid-evidence -s user
```

Para volver del runtime fijado al registro original, elimina el registro y repite el `mcp add` del
apartado 4. La carpeta `runtime/` se puede borrar después; no la usa nada más.

## Límites

Uso **exploratorio y privado**. Estas comprobaciones muestran que la instalación funciona y coincide
con los archivos fijados; no validan científicamente los datos ni el comportamiento de un asistente.
El pin de Lens no equivale al Lens actual.

## Estado operativo y repin v0.5.1 (2026-12-05)

La configuración macOS de **Claude Desktop** no contiene una entrada `madrid-evidence`. La
configuración de usuario de **Claude Code** apunta a `runtime/sk-lab-mcp-2bf9dad`, que anuncia MCP
v0.5.0 y utiliza Lens `7dd641361ff4a13634c01cee30fc30b0422837a2`; existe además un proceso anterior
v0.4. No se ha cambiado esa configuración. La prueba aislada de la rama del PR no activa ninguna de
esas instancias.

Tras integrar el PR de mantenimiento v0.5.1, prepara clones separados y detached del SHA final de SK
Lab y de Lens `3a78b015be182aba0a691730d9bcc94257cf1830`, instala dependencias de ejecución, ejecuta las
pruebas MCP y solo entonces cambia la entrada de usuario de **Claude Code** con `mcp remove` / `mcp add
--scope user`, apuntando a los nuevos clones. Comprueba `mcp get madrid-evidence` y abre una sesión
nueva. **Claude Desktop** requeriría su propio registro explícito; este procedimiento no lo configura.

Para rollback, vuelve al runtime `2bf9dad53568b5551fc5cd71675018e64d1b8335` y Lens
`7dd641361ff4a13634c01cee30fc30b0422837a2`, restaura ambos paths en Claude Code, comprueba el estado
y abre una sesión nueva. No actualices automáticamente la configuración.


## POST-309C — repin de Lens (2026-12-13)

La rama `fix/post309-lens-repin` actualiza exclusivamente el pin activo de Madrid Evidence MCP v0.5.1 a Lens
`3a78b015be182aba0a691730d9bcc94257cf1830`, integrado mediante Lens PR #309. El pin histórico v0.5.0
(`lens-pin-v0.5.json`), los pins v0.1/v0.3 y los candados de las evaluaciones selladas permanecen intactos.

El último inventario local disponible informa que Claude Code sigue registrado contra el runtime
`sk-lab-mcp-2bf9dad` (v0.5.0) y Lens `7dd641361ff4a13634c01cee30fc30b0422837a2`.
Esta actualización del repositorio no cambia por sí sola la configuración local ni activa el nuevo MCP.
Antes de cambiarla, vuelve a comprobar `claude mcp get madrid-evidence` y los procesos activos.

Tras integrar esta rama en `main`:
1. Crea un clon Lens detached en `$HOME/Workspace/lens-pinned-3a78b01` al commit
   `3a78b015be182aba0a691730d9bcc94257cf1830`.
2. Crea un clon detached del runtime SK Lab en el SHA final de integración de esta actualización.
3. Ejecuta las suites de integración contra el Lens fijado; el workflow `validate.yml` hace esta
   comprobación en CI. En el runtime de producción instala solo dependencias de ejecución.
4. Comprueba el arranque: debe anunciar `madrid-evidence MCP ready (Lens 3a78b01)`.
5. Solo después sustituye el registro de usuario de Claude Code. Conserva el runtime anterior y
   Lens `7dd641361ff4a13634c01cee30fc30b0422837a2` para rollback.

No registres el nuevo runtime antes de que el pin esté integrado y las pruebas pasen. Claude Desktop
no se configura mediante este procedimiento.
