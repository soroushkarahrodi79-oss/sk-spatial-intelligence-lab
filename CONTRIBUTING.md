# Contributing

> *Resumen en español:* las contribuciones son bienvenidas mediante issues y pull requests de GitHub, siempre que respeten los principios de integridad de investigación del proyecto: hechos espaciales trazables a cálculos deterministas, procedencia e incertidumbre explícitas, y abstención antes que adivinar. No existe compromiso de tiempo de respuesta ni de fusión: las propuestas se revisan según la capacidad del titular.

## Before you start

- Read the [README](README.md), in particular the honest status table and the status ledger. They state what exists, what is published, what is tested and what is validated — in this repository, nothing is independently validated yet.
- Check the open issues before starting work, and open an issue first for significant changes so the approach can be discussed.
- Architecture decisions are recorded as ADRs in [`docs/architecture-decisions/`](docs/architecture-decisions/); changes that alter an accepted decision should add or supersede an ADR rather than silently contradict it.

## Research integrity principles

Contributions must stay consistent with the principles already stated in the README:

1. Spatial facts come from deterministic, inspectable calculations.
2. Model output is never presented as observation.
3. Every claim carries provenance, scope, uncertainty and limits.
4. Status is multi-dimensional; unreviewed means unreviewed.
5. Systems abstain rather than guess.
6. Roadmap items are never described as implemented.

Scores measured on synthetic data are not real-world accuracy, and must be labelled as such.

## Development setup

Requires **Node.js 22+**. Dependencies are pinned in `package-lock.json`.

```sh
npm ci
npm run validate
npm run test:copilot
npm run evaluate:copilot
npm run check:links
npx playwright install chromium
npm run test:browser
```

`npm test` runs the core check suite. The CI workflow runs additional suites (Spatial Investigation Studio, Madrid Evidence MCP integration against the pinned Lens commit, and the research packages); bringing the local command to full parity with CI is tracked in [issue #56](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/56). Serving the static site needs no build step.

## Pull requests

- Branch from `main` and keep each pull request small and focused on one change.
- Link the issue the change addresses, and state what was verified and how.
- Run the checks above before opening the pull request; CI must pass.
- Update the `Unreleased` section of [CHANGELOG.md](CHANGELOG.md), and the status ledger in the README if the change alters any component's status.
- Keep documentation bilingual (ES/EN) where the surrounding documents are bilingual.
- Do not upgrade any claim, status or verdict without the evidence the repository's own gates require; a passing CI run shows that code and checks execute, it does not validate a scientific result.
- Never commit secrets or credentials; see [SECURITY.md](SECURITY.md) and [Security and credential setup](docs/security-and-credentials.md).

## Review and merge

This project is maintained by one person. **No response-time, support, maintenance or merge commitment is made.** Proposals are reviewed as maintainer capacity allows, and may be declined when they are inconsistent with the principles above.

## License

No license file is currently published for this repository, so all rights are reserved by default until one is added; see [issue #54](https://github.com/soroushkarahrodi79-oss/sk-spatial-intelligence-lab/issues/54).
