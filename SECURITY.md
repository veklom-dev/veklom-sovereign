# Security Policy

## Supported Scope

Veklom Inc. accepts coordinated private vulnerability reports for the active codebase of this repository.

## Reporting a Vulnerability

Please do **not** open public GitHub issues for suspected security vulnerabilities, exposed secrets, or exploitable proof-of-concept payloads.

Report privately via:

- **Email:** `security@veklom.com`
- **Channel:** GitHub Private Vulnerability Reporting (if enabled on this repository)

Please include:
1. Affected repository, commit SHA, or component.
2. Reproduction steps or minimal proof of impact (without real secrets or user data).
3. Potential severity and suggested mitigation, if known.

## Response Targets

- **Initial acknowledgment:** Within 5 business days.
- **Triage & remediation:** Coordinated disclosure timeline agreed prior to any public advisory.

## Handling of Secrets & Testnet Scope

- Never commit API keys, private keys, `.env` files, or production credentials.
- Any experimental smart contracts or testnet integrations are unaudited and **not** authorized for mainnet value transfer prior to an independent third-party security audit.
