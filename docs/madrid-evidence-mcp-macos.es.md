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

El servidor se ejecuta desde el árbol de trabajo de SK Lab: **cambiar de rama cambia el código que se
sirve** en la siguiente sesión. Antes de registrar evidencia, anota `git rev-parse HEAD` y comprueba
que `git status --porcelain` no devuelve nada.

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

## Límites

Uso **exploratorio y privado**. Estas comprobaciones muestran que la instalación funciona y coincide
con los archivos fijados; no validan científicamente los datos ni el comportamiento de un asistente.
El pin de Lens no equivale al Lens actual.
