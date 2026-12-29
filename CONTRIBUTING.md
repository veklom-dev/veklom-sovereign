# Contributing

Thank you for your interest in contributing to this Veklom Inc. repository.

## Before You Contribute

- Check the repository [`LICENSE`](./LICENSE) (or `LICENSE.md`) before submitting code or redistributing assets. Public visibility does **not** imply an open-source license unless an OSI license file is present.
- Never commit secrets, credentials, `.env` files, build artifacts (`dist/`, `target/`, `node_modules/`), logs, local databases, or internal host details.
- Follow the [VEKLOM VGS-004 Corporate Release Gate](https://github.com/veklom-dev/vgs-004-standard) principles: separate verified evidence from planned capabilities and never fabricate benchmarks or compliance claims.

## Workflow

1. Fork or branch from the default branch (`main`).
2. Keep changes focused and accompanied by relevant tests where applicable.
3. Run available local checks (`npm test`, `npx tsc --noEmit`, `node --test`, etc.) before opening a pull request.
4. Submit a pull request describing what changed, why, and exact verification commands run.

## Security Issues

Do **not** report vulnerabilities via public issues or pull requests. See [`SECURITY.md`](./SECURITY.md) (`security@veklom.com`).
