<div align="center">

<img src="website/brand/logo.svg" width="100" alt="OpenAuthCert logo">

# OpenAuthCert

**Open identity. Open standards. Uncompromised trust.**

[![CI](https://github.com/openauthcert/OpenAuthCert/actions/workflows/ci.yml/badge.svg)](https://github.com/openauthcert/OpenAuthCert/actions/workflows/ci.yml)
[![Registry validation](https://github.com/openauthcert/OpenAuthCert/actions/workflows/validate-badges.yml/badge.svg)](https://github.com/openauthcert/OpenAuthCert/actions/workflows/validate-badges.yml)
[![Compliance monitoring](https://github.com/openauthcert/OpenAuthCert/actions/workflows/probe-compliance.yml/badge.svg)](https://github.com/openauthcert/OpenAuthCert/actions/workflows/probe-compliance.yml)
[![License](https://img.shields.io/github/license/openauthcert/OpenAuthCert)](LICENSE)

[Website](https://openauthcert.org) · [Apply for certification](https://openauthcert.org/apply) · [OACI](https://github.com/openauthcert) · [Sponsor](https://github.com/sponsors/openauthcert)

</div>

**Signed, verifiable certifications that identity essentials — LDAP, OIDC, SAML — stay free and out from behind enterprise paywalls.**

OpenAuthCert certifies that software products offer **open-identity support in their free tier**. Each certification (badge) is an Ed25519-signed JSON document in this repository's public registry, verifiable offline against the Initiative's public key — and re-checked nightly against the vendor's live endpoints.

Website: **[openauthcert.org](https://openauthcert.org)** · Code: **Apache-2.0** · Registry data: **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)** (credit "OpenAuthCert — openauthcert.org")

---

## Monorepo layout

| Path | What it is |
|---|---|
| `packages/core` | `@openauthcert/core` — canonicalization (the signing contract), Ed25519 sign/verify, badge types, lifecycle (`effectiveStatus`), embed URL helpers, Ajv schema validation. Pure modules are re-exported for the browser via `@openauthcert/core/browser`. |
| `packages/cli` | `@openauthcert/cli` — the `oac` tool: `keygen`, `sign`, `verify`, `validate`, `revoke`, `probe`. |
| `registry/` | The public registry: `badge-registry/<vendor>/<application>/<version>.json` (signed badges), `vendor-registry/vendors.json`, `evidence/` (probe output; history lives on the `evidence-data` branch). |
| `specs/badge-spec/` | `schema-v2.json` (single schema source), `public.pem` (single public-key source), archived v1 schema. |
| `website/` | VitePress site: docs, searchable registry, in-browser verifier, embeddable live status badges, contact + privacy pages. |
| `.github/workflows/` | CI, registry validation, the required `registry-gate` check that keeps unsigned-badge PRs red (applications never merge directly), Pages deploy (nightly), nightly compliance probe with 7-strike auto-revocation, one-click certification signing (`sign-badge`), application auto-close after the certification PR merges (`close-application`), recovery signing for a pending badge merged by mistake (`recover-pending`), weekly probe-backed auto-renewal (`renew-badges`), one-click key rotation with automatic registry re-signing (`rotate-key`), manual revocation. |

Toolchain: **Node 22**, **pnpm** (versions shared via `catalog:` in `pnpm-workspace.yaml`), TypeScript 6, vitest 5. The engine packages carry their own `vite` so vitest 5 coexists with VitePress's vite 5. TypeScript 7 is deliberately deferred.

## Quick start

```bash
pnpm install
pnpm build          # build core + cli
pnpm test           # unit + integration tests
pnpm validate       # path + schema + signature check over the registry
pnpm site:build     # build the website (regenerates badges/schemas/key copies)
```

The `make` targets below wrap the CLI; `pnpm oac <command>` runs it directly.

### Working with badges

```bash
# Generate an Ed25519 keypair (prints the OAC_PRIVATE_KEY_B64 seed + public PEM)
make keygen

# Sign a badge in place (defaults issued_at=now, expires_at=+12 months)
make sign BADGE=registry/badge-registry/<v>/<a>/<ver>.json SEED=/path/to/seed.b64

# Verify one badge / the whole registry
make verify BADGE=registry/badge-registry/<v>/<a>/<ver>.json
make validate

# Re-test live compliance (writes dated evidence + revoke-list.json)
make probe
```

`--seed-b64` / `--pub` accept a literal value, a file path, or `@path`.
`pnpm oac --help` lists every command and flag.

## How certification stays honest

1. **Signatures** — Ed25519 over canonical JSON (sorted keys, raw UTF-8, `digital_signature` excluded). The same `canonicalize` runs in Node and the browser, so a badge verifies identically in the CLI, CI and the website.
2. **Expiry** — `expires_at` is signed and required; a certified badge past it reads as **expired** everywhere, with no re-signing (like TLS). Default window: 12 months.
3. **Nightly probe** — `probe-compliance.yml` re-tests each certified badge's `checks` endpoints (OIDC discovery, SAML metadata, LDAP TCP, docs paywall scan). Evidence + the per-badge failure counter are appended to the `evidence-data` branch (append-only — never force-pushed).
4. **7-strike auto-revocation** — a badge failing **seven consecutive runs** (a full week) is re-signed as revoked by the gated auto-revoke job (human approval of the `OpenAuthCert-signing` environment), and a public revocation PR is opened which a maintainer reviews and merges — revocations never auto-merge. One outage never revokes anyone; a pending revocation is re-raised nightly until it lands, deduped against open PRs.
5. **Probe-backed auto-renewal** — `renew-badges.yml` (weekly) re-signs a certified badge for another 12 months only when **every** certified claim is probe-coverable (`free-sso-idp` via OIDC discovery, `free-saml-support` via SP metadata), its probe record is clean, and the expiry is approaching. Badges carrying any review-verified claim (`free-oidc-support`, `free-ldap-support`, `multi-idp-ready`) renew through a manual review PR.
6. **Live embeds** — status SVGs under `/badges/…` are regenerated on every deploy and nightly; the `embed.js` widget links them to the vendor's registry entry. A stale "certified" image cannot linger.

## Operations runbook

### Secrets

| Secret | Used by | Purpose |
|---|---|---|
| `OAC_PRIVATE_KEY_B64` | `sign-badge`, `renew-badges`, `rotate-key`, `probe-compliance` (auto-revoke job), `revoke-on-fail` | Ed25519 private key — the base64 of the raw 32-byte seed, the base64 of a PKCS#8 DER key, or the PKCS#8 PEM pasted as-is; before signing, the workflows verify the derived public key matches `specs/badge-spec/public.pem` and refuse otherwise — **the trust root**. Without it, automated revocation/renewal log a warning and skip signing. Every job that holds it declares `environment: OpenAuthCert-signing`: create that Environment (Settings → Environments → `OpenAuthCert-signing`), add **required reviewers**, restrict its deployment branches to `main`, and store this secret **in the environment**, so every signing run waits for an explicit human approval. The nightly probe itself runs ungated — only its auto-revoke job is bound to `OpenAuthCert-signing`. Keep one offline, encrypted escrow copy with a second custodian. |
| `OAC_BOT_TOKEN` (optional) | every PR-opening workflow | Fine-scoped PAT (contents+PRs on this repo). GitHub does not run `pull_request` CI on PRs opened with the default `github.token`, so without this the bot PRs merge on their own in-run validation only (or hang if `validate-badges` is a required check). With it, bot PRs get real CI like everyone else. |

Set the seed (from `make keygen`, or the handover at the v2 launch) in the
`OpenAuthCert-signing` environment:

```bash
gh secret set OAC_PRIVATE_KEY_B64 --env OpenAuthCert-signing --body "<seed-base64>"
```

The **public** key is committed at `specs/badge-spec/public.pem` and served at `https://openauthcert.org/public_key.pem` — one source of truth; the site copies it at build time.

### Repository settings (one-time)

1. **Settings → General → Allow auto-merge** — required for the certify (`sign-badge`), renew and rotate PRs. Revocation PRs never auto-merge; a maintainer reviews and merges them.
2. **Branch protection on `main`** — import `.github/rulesets/main.json` (Settings → Rules → Rulesets → Import). It requires the status checks by their job names, `build-test` and `validate`, and enables *"Require branches to be up to date before merging"* (prevents overlapping-merge lockfile corruption freezing CI).
3. **Enable private vulnerability reporting** (Settings → Code security) so the security contact link on the website's contact page works. All other contact runs through the issue forms in `.github/ISSUE_TEMPLATE/` — no third-party form processor.

### Signing an application (maintainers)

Application PRs are **never merged directly** — the required `registry-gate` check keeps any PR that adds or modifies an unsigned badge red, by design. Review the application PR, then run the **`sign-badge`** workflow with its PR number **and the exact head commit SHA you reviewed** — the full 64-character SHA (this repository uses SHA-256 object names), from `gh api repos/openauthcert/OpenAuthCert/pulls/<N> --jq .head.sha` or the PR's Commits tab. The workflow refuses to run if the branch moved after your review, accepts only newly **added** `pending` badge files at canonical paths (never modifications of existing badges, never symlinks), flips them to `certified`, stamps the 12-month window, signs with the secret key and opens an auto-merging certification PR. The `close-application` workflow closes the application PR only **after** that certification PR merges — the "Closes #…" line in the certify PR body does not do it. The key never leaves GitHub's secret store — no local tooling needed.

If a pending application was merged into `main` by mistake, run **`recover-pending`** (badge path + original application PR number): it signs the badge through the same protections. Never hand-edit the registry. The full runbook, including troubleshooting, is at [openauthcert.org/docs/operations](https://openauthcert.org/docs/operations).

### Key rotation (one click, nothing goes invalid)

1. `make keygen` locally → store the NEW seed: `gh secret set OAC_PRIVATE_KEY_B64 --env OpenAuthCert-signing --body "<seed>"`. It must be the **environment** secret: the signing jobs read the `OpenAuthCert-signing` environment, so a repo-level secret is shadowed and the rotation would silently re-sign with the OLD key.
2. Run the **`rotate-key`** workflow (type `ROTATE` to confirm). It derives the matching `public.pem` from the secret, automatically **re-signs every signed badge in place** (statuses and dates untouched), archives the retired key under `specs/badge-spec/archive/` and appends the rotation to the public log `specs/badge-spec/key-history.json` — all validated and delivered through one auto-merging PR. The trust page renders the log, so rotations are publicly visible with no extra step.

The trust root was last rotated at the **v2 launch (2026-12)**; nothing signed before then verifies (by design — no real certifications existed).

### The `evidence-data` branch

Probe output (dated evidence + `probe-state.json`) lives on the **append-only** `evidence-data` branch, keeping `main` clean while preserving every night's dated record — that history is what makes a "7 consecutive failures" revocation publicly verifiable. Deleting the branch is safe but destroys that audit trail; the next probe run recreates it and the 7-strike counters restart from zero. Recommended: branch-protect it against humans (bot pushes only).

## Applying for certification

See **[openauthcert.org/apply](https://openauthcert.org/apply)** — the whole flow is a public pull request, validated by CI and signed by the Initiative's maintainers after review.

Choose one of the [four application routes](https://openauthcert.org/apply#choose-your-application-route): new or existing vendor, submitted directly or by the community. New vendors are registered in the same PR; existing vendor IDs are reused. Direct vendor submissions require a domain challenge, while community submissions do not. Both undergo the same evidence review and signing process.

---

© OpenAuthCert Initiative — advancing open, ethical identity access. Apache-2.0.
