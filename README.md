<div align="center">

# VEKLOM Sovereign — Repo Risk Gate

Client-side repository risk gate and cryptographic governance workbench.

**A VEKLOM Technology Product**

[Website](https://veklom.com/) | [Manifest](./veklom.yaml) | [Capabilities](./capabilities.json) | [Limitations](./limitations.json) | [Evidence](./evidence.json)

</div>

---

## 01. Corporate & Product Identity

| Field | Value |
|---|---|
| Legal Entity | Veklom Inc. |
| Jurisdiction | Canada (Ontario) |
| Corporate Statute | Canada Business Corporations Act (CBCA) |
| Product | VEKLOM Sovereign (Repo Risk Gate) |
| Product ID | VKLM-SOVEREIGN-001 |
| Division | Governed Execution & Security |
| Repository Type | Source |
| Product Version | 0.0.0 |
| Documentation Version | 1.0.0-draft |
| Development Status | EXPERIMENTAL |
| Verification Status | PENDING |
| Ownership Status | PENDING_VERIFICATION |
| License | PENDING_REVIEW |
| Maintainer | PENDING |
| Last Reviewed | 2026-12-28 |

Corporate identity verification:
- Legal name: Veklom Inc.
- Incorporation number: NOT DISCLOSED
- Corporate record reference: PENDING
- Verification date: PENDING

*Corporate identity does not establish ownership of every asset contained in this repository.*

---

## 02. Executive Overview

### What is Repo Risk Gate?

VEKLOM Sovereign (Repo Risk Gate) is a browser-based React/TypeScript workbench built with Vite that fetches real public GitHub repository trees via the GitHub REST API, evaluates file paths against local policy rules, and provides interactive governance capsules for RFC 8785 canonical JSON serialization, Web Crypto AES-256-GCM sealing, fail-closed SHA-256 canonical event hashing, and lock-free `SharedArrayBuffer`/`ArrayBuffer` ring-buffer telemetry. It is intended for developers and enterprise evaluators reviewing repository risk posture and cryptographic governance primitives in a client-side environment. Current development status is `EXPERIMENTAL` and independent verification status is `PENDING`.

### Who is it for?

- Developers evaluating repository risk-gate workflows
- Enterprise evaluators reviewing VEKLOM governance primitives
- Security teams inspecting client-side fail-closed hashing and epoch-fenced controls

### Who is it not for?

- Production compliance attestation or certified enterprise security scanning
- Private GitHub repository scanning without a backend authentication service

---

## 03. Problem, Solution & Differentiation

| Capability | VEKLOM Approach | Evidence |
|---|---|---|
| Live Repository Tree Fetching | Queries `api.github.com/repos/{owner}/{repo}/git/trees/{branch}?recursive=1` with no mock fallback | [VKLM-EVD-001](./evidence.json) |
| Fail-Closed Canonical Hashing | Uses `window.crypto.subtle.digest('SHA-256', ...)` and throws if unavailable | [VKLM-EVD-001](./evidence.json) |
| AES-256-GCM Epoch Binding | RFC 8785 JCS payload sealed with 256-bit AES-GCM and epoch-bound AAD | [VKLM-EVD-001](./evidence.json) |
| Real Telemetry Heartbeat | Uses `performance.now()` and `performance.memory` instead of synthetic random values | [VKLM-EVD-001](./evidence.json) |

*No competitive superiority is implied without documented comparative testing.*

---

## 04. Capabilities & Maturity

| ID | Capability | Status | Evidence |
|---|---|---|---|
| VKLM-CAP-001 | Public GitHub repository tree fetch and policy-rule scanning | IMPLEMENTED | [VKLM-EVD-001](./evidence.json) |
| VKLM-CAP-002 | Fail-closed Web Crypto SHA-256 audit hashing and AES-256-GCM sealing | IMPLEMENTED | [VKLM-EVD-001](./evidence.json) |
| VKLM-CAP-003 | Real-time `SharedArrayBuffer`/`ArrayBuffer` seqlock ring-buffer telemetry | IMPLEMENTED | [VKLM-EVD-001](./evidence.json) |
| VKLM-CAP-004 | Independent third-party security and compliance verification | PLANNED | N/A |

*A `VERIFIED` designation reflects documented reproducible evidence within a specified test scope and does not imply independent certification or production readiness.*

---

## 05. System Architecture & Trust Boundaries

- **Public Front Surface:** Client-side Vite + React 19 SPA (`src/App.tsx`) rendering 11 modular stage capsules.
- **Outbound Network Surface:** Direct browser HTTPS calls to `https://api.github.com` for public repository metadata and recursive git trees.
- **Cryptographic Control Plane:** `src/engine/cryptoGovernance.ts` (RFC 8785 JCS, epoch fence, Web Crypto AES-256-GCM) and `src/utils.ts` (fail-closed SHA-256).
- **Telemetry Plane:** `src/engine/zeroCopyBus.ts` and `src/engine/seqlockRuntime.ts` (`SharedArrayBuffer`/`ArrayBuffer` + `DataView`).
- **Restricted / Local-Only State:** Browser memory and `localStorage` only; no backend database, secrets, or server-side enforcement infrastructure are included.

---

## 06. Product Boundaries & Limitations

| ID | Limitation | Impact | Mitigation |
|---|---|---|---|
| VKLM-LIM-001 | Unauthenticated GitHub API rate limits | Repeated scans may receive HTTP 403 | Surface API error transparently; no mock fallback |
| VKLM-LIM-002 | In-memory WAL fault-barrier state machine | State resets on page reload | Scoped as client-side workbench |
| VKLM-LIM-003 | No backend or Cloudflare Worker bindings yet | Static SPA only | Add `wrangler.jsonc` when deploying to Workers |

---

## 07. System Requirements

| Requirement | Specification |
|---|---|
| Operating System | Windows, macOS, or Linux |
| Runtime | Node.js with npm; modern browser supporting Web Crypto (`crypto.subtle`) and `crypto.randomUUID()` |
| Network | Outbound HTTPS access to `api.github.com` for live repo scans |

---

## 08. Installation & Downloads

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server (http://localhost:3000)
npm run dev

# 3. Type-check and build production bundle
npm run lint
npm run build
```

---

## 09. Reproducibility & Evidence

```bash
# 1. Type-check (expected: 0 errors)
npm run lint

# 2. Production build (expected: dist/ generated cleanly)
npm run build

# 3. Verify live browser load at http://localhost:3000/
# Expected: 200 OK on all assets, 0 console errors, 0 PATHS idle state before scan
```

Independent third-party verification status is **PENDING**.

---

## 10. Security & Privacy

- All repository scanning runs directly from the user's browser to `api.github.com`.
- No API keys, tokens, or credentials are committed in this repository.
- References to PIPEDA or Quebec Law 25 are design considerations and do not constitute compliance certification.

---

## 11. Intellectual Property & Licensing

Veklom Inc. identifies this repository as part of its technology portfolio. No patent protection or patent grant is implied unless explicitly documented. Repository license is **PENDING_REVIEW**. Public availability does not automatically mean open-source licensing.

---

## 14. Machine & AI Discovery

- **Manifest:** [veklom.yaml](./veklom.yaml)
- **JSON Schema:** [schemas/veklom.schema.json](./schemas/veklom.schema.json)
- **Capabilities:** [capabilities.json](./capabilities.json)
- **Limitations:** [limitations.json](./limitations.json)
- **Evidence:** [evidence.json](./evidence.json)
- **Discovery Boundary:** Public discovery metadata never grants execution authority, private source access, or permission to bypass authentication.

---

## 17. Roadmap

- **Released:** Live GitHub REST API tree fetch, fail-closed Web Crypto SHA-256, RFC 8785 JCS + AES-256-GCM sealing, seqlock ring-buffer telemetry, VGS-004 manifest & JSON Schema.
- **In Progress:** Repository creation on `github.com/veklom-dev`, legal/licensing review, Cloudflare Workers Static Assets bootstrap.
- **Planned:** Automated VGS-004 schema validation CI workflow and independent third-party verification.

---

## 19. Federal Incorporation Disclaimer & Legal Notices

Veklom Inc. is incorporated under the Canada Business Corporations Act (CBCA). Federal incorporation does not constitute Government of Canada endorsement, regulatory certification, patent protection, trademark registration, automatic intellectual property transfer, or a guarantee of commercial or technical performance.

Copyright © 2026 Veklom Inc. (verification pending). All rights reserved except as expressly permitted by applicable licenses.

---

<div align="center">

**VEKLOM**
*Where Cloud Meets Its Private Side.*
Canadian Technology · Governed Execution · Sovereign Infrastructure
[https://veklom.com](https://veklom.com/) · Standard: VGS-004 · `1.0.0-draft` · Last Reviewed: `2026-12-28`

</div>
