# Security Policy

> *Resumen en español:* SK Spatial Intelligence Lab es un prototipo de investigación (v0.1.0) cuyos componentes se ejecutan en local; este repositorio no opera ningún servicio de producción alojado. No publiques secretos ni detalles sensibles en issues públicas. No existe compromiso de tiempo de respuesta, soporte ni mantenimiento: los informes se revisan según la capacidad del titular.

## Scope

This repository is a research prototype. Its components run locally:

- **Madrid Evidence MCP** — a local, read-only stdio server; it integrates no LLM and is not hosted.
- **Spatial Investigation Studio** — a local web interface bound to `127.0.0.1`, with Host, Origin and Content-Type checks.
- **GeoImpact Evidence Copilot** — a local, deterministic prototype over synthetic fixtures; no credentials, API or UI.
- **Static Space** — bilingual static HTML deployed to Hugging Face manually only: a previewed inventory, an explicit approval input, a protected GitHub environment, a three-file allowlist (`space/README.md`, `space/index.html`, `space/style.css`) and deletion disabled. See [deployment and first-run approval](docs/deployment.md).

No component in this repository is independently validated; see the status ledger in the [README](README.md).

## Credentials

Credential handling is documented in [Security and credential setup](docs/security-and-credentials.md). In summary, as already practised in this repository:

- The Hugging Face token is fine-grained, scoped to the single Space repository, and stored only as the GitHub Actions secret `HF_TOKEN`; it is never committed, pasted into chat, or placed in a local `.env`, workflow YAML or screenshots.
- GitHub Actions runs with `contents: read`; the deployment job does not receive a GitHub write token, and the Hugging Face credential is not passed to preflight or validation jobs.
- Private API credentials must never be added to frontend HTML, JavaScript, source maps, public configuration or commits.

## Reporting a vulnerability

Please do not include secrets, tokens or sensitive exploitation details in public issues or pull requests.

- If private vulnerability reporting is available in this repository's Security tab, use it.
- Otherwise, open an issue with a minimal, non-sensitive description so that a private channel can be arranged.

A useful report includes the affected component, the version or commit, steps to reproduce, and the impact you observed.

## What to expect

This is an independent research project maintained by one person. **No response-time, support or maintenance commitment is made.** Reports are reviewed as maintainer capacity allows. When a fix is made, it lands on `main`; there is no commitment to backport fixes to earlier versions.

## Supported versions

No version is under a formal support commitment. The current line is the 0.1.x research prototype; the canonical status of each component is the ledger in the [README](README.md).

## Out of scope

Issues in third-party services or in separate repositories (for example the Madrid Urban Evidence Lens repository, GitHub or Hugging Face) should be reported to their respective owners.
