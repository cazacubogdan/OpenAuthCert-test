---
title: Badge specification
description: The OpenAuthCert badge format — fields, badge types, canonicalization, signing model and lifecycle. Schema v2.
---

# Badge specification (v2)

A badge is a single JSON document, signed by the Initiative, that certifies one
`vendor / application / version` offers a specific piece of **free, paywall-free
open-identity support**. The machine-readable schema is published at
<a href="../schema/badge/v2"><code>/schema/badge/v2</code></a>
(JSON Schema 2020-12). The retired v1 schema remains available at
<a href="../schema/badge/v1"><code>/schema/badge/v1</code></a>.

## Badge types

A badge certifies **exactly the capabilities listed in its `badge_types` array** —
one, several, or all of them — never more. A product that only offers free LDAP gets
an LDAP badge, not a generic "SSO" endorsement: the registry entry and the status
image both name the certified capabilities.

| entry in `badge_types` | The live badge | Certifies | How it is verified after issuance |
|---|---|---|---|
| `free-oidc-support` | <img src="/badges/samples/free-oidc-support.svg" alt="Sample OIDC badge"> | OpenID Connect (RP) in the free tier | **Human review** at issuance and renewal — by policy. It certifies the RP (client) role; a discovery document is the IdP's artifact, so no probe of it can prove the product's free-tier RP support. An optional `docs` check monitors the public documentation. |
| `free-saml-support` | <img src="/badges/samples/free-saml-support.svg" alt="Sample SAML badge"> | SAML 2.0 (SP) in the free tier | **Nightly probe** of the vendor's own SP metadata (it must contain an `SPSSODescriptor`), when declared in `checks`; otherwise human review at issuance and renewal |
| `free-sso-idp` | <img src="/badges/samples/free-sso-idp.svg" alt="Sample SSO IdP badge"> | Acts as an SSO identity provider (OIDC OP / SAML IdP) in the free tier | Nightly probe when a discovery endpoint is declared; otherwise human review at issuance and renewal |
| `free-ldap-support` | <img src="/badges/samples/free-ldap-support.svg" alt="Sample LDAP badge"> | LDAP directory binding (the optional reachability check is a TCP connect to the declared host:port — 389 or 636; no TLS handshake is exercised) in the free tier | **Human review** at issuance and renewal — by policy. An optional `ldap` check monitors reachability, but no network probe can prove *free-ness* of a directory bind, so this claim never rides on the probe alone. |
| `multi-idp-ready` | <img src="/badges/samples/multi-idp-ready.svg" alt="Sample multi-IdP badge"> | Two or more of the protocol capabilities above in the free tier (multi-protocol support — it does not certify simultaneous multi-IdP configuration) | The combined evidence; renewal is review-verified (composite claim) |

The samples above show the certified state for a placeholder `vendor/app`; a real
badge carries the actual slug, combines all certified capabilities on one image,
and flips its status segment on expiry or revocation. A white-background variant
exists for every badge ([badge usage](/docs/badge-usage)).

### How the badge labels its claims

- **A single claim** is written out in full on the image: `OIDC`, `SAML`, `LDAP`,
  `SSO IdP` or `Multi-IdP`. On long vendor/application slugs even a single claim
  compacts to its letter chip on the top row.
- **Several claims** become one letter chip each — `O` (OIDC), `S` (SAML),
  `L` (LDAP), `IdP` (SSO IdP), `M` (multi-IdP) — always in that fixed order
  (the `IdP` chip sorts after `L`, before `M`), **never merged**: three letters
  `O S L` always mean three separate protocol claims. On long
  vendor/application slugs the chips move up to the top row; the slug itself is
  never truncated.
- **`IdP` on a chip means exactly one thing**: the product holds the
  `free-sso-idp` certification. It is never used as shorthand for
  "supports OIDC + SAML + LDAP" — supporting every protocol is not the same claim
  as the SSO-IdP capability, and the two must stay distinguishable at a glance.
  To keep that unmistakable, the `IdP` chip is highlighted in the brand indigo,
  unlike the neutral protocol letters.

Each claim is displayed in the [registry](/registry) with its own verification
method — *probe · nightly* or *review-verified* — so deployers always see exactly
how much machine-checking stands behind it. A badge whose `submission` field is
`community` additionally carries a **community-submitted** label: the claims were
reviewed from public evidence, but the vendor itself has not confirmed the entry.

## Fields

| Field | Required | Meaning |
|---|---|---|
| `spec_version` | ✔ | Pinned schema/signing-contract version — always the string `"2"`. Signed like every field; verifiers reject any other value. |
| `id` | — | Stable external reference (lowercase UUID v4). Signed like every field. |
| `vendor` | ✔ | Vendor identifier; must equal the registry path segment. |
| `application` | ✔ | Product identifier; must equal the registry path segment. |
| `version` | ✔ | Certified release; must equal the registry file name. |
| `badge_types` | ✔ | Non-empty array of entries from the table above (no duplicates). |
| `status` | ✔ | `certified` · `pending` · `revoked` · `denied`. |
| `submission` | — | `vendor` (default when absent) or `community`. Community submissions come from someone who does not represent the vendor: no domain challenge runs, and the registry labels the entry **community-submitted** — the vendor has not confirmed it. Signed like every field. |
| `issued_at` | when signed | RFC 3339 instant of issuance. Absent while `pending`; the Initiative stamps it at signing. |
| `expires_at` | when signed | Certification lapses after this instant (default window: **12 months**). Absent while `pending`; the Initiative stamps it at signing. |
| `revoked_at` | when revoked | Required if and only if `status` is `revoked`. |
| `evidence_urls` | — | Public evidence supporting the claim. |
| `checks` | — | Live endpoints for the [nightly probe](/docs/governance#staying-certified): `oidc_discovery`, `saml_metadata`, `ldap` (`host[:port]`), `docs`. Omit for products without publicly probeable endpoints. |
| `notes` | — | Reviewer or lifecycle notes. |
| `digital_signature` | ✔ | Base64 Ed25519 signature over the canonical payload. Empty (`""`) is allowed only while `pending`/`denied`; the Initiative sets it at signing. |

## Vendor and product identifiers

The vendor directory at `registry/vendor-registry/vendors.json` identifies organizations by a unique, stable `id`, display `name` and HTTPS `website`. The badge's `vendor` field references that ID; the optional badge `id` UUID is a different identifier.

Vendor and application IDs match `^[a-z0-9][a-z0-9._-]*---
title: Badge specification
description: The OpenAuthCert badge format — fields, badge types, canonicalization, signing model and lifecycle. Schema v2.
---

# Badge specification (v2)

A badge is a single JSON document, signed by the Initiative, that certifies one
`vendor / application / version` offers a specific piece of **free, paywall-free
open-identity support**. The machine-readable schema is published at
<a href="../schema/badge/v2"><code>/schema/badge/v2</code></a>
(JSON Schema 2020-12). The retired v1 schema remains available at
<a href="../schema/badge/v1"><code>/schema/badge/v1</code></a>.

## Badge types

A badge certifies **exactly the capabilities listed in its `badge_types` array** —
one, several, or all of them — never more. A product that only offers free LDAP gets
an LDAP badge, not a generic "SSO" endorsement: the registry entry and the status
image both name the certified capabilities.

| entry in `badge_types` | The live badge | Certifies | How it is verified after issuance |
|---|---|---|---|
| `free-oidc-support` | <img src="/badges/samples/free-oidc-support.svg" alt="Sample OIDC badge"> | OpenID Connect (RP) in the free tier | **Human review** at issuance and renewal — by policy. It certifies the RP (client) role; a discovery document is the IdP's artifact, so no probe of it can prove the product's free-tier RP support. An optional `docs` check monitors the public documentation. |
| `free-saml-support` | <img src="/badges/samples/free-saml-support.svg" alt="Sample SAML badge"> | SAML 2.0 (SP) in the free tier | **Nightly probe** of the vendor's own SP metadata (it must contain an `SPSSODescriptor`), when declared in `checks`; otherwise human review at issuance and renewal |
| `free-sso-idp` | <img src="/badges/samples/free-sso-idp.svg" alt="Sample SSO IdP badge"> | Acts as an SSO identity provider (OIDC OP / SAML IdP) in the free tier | Nightly probe when a discovery endpoint is declared; otherwise human review at issuance and renewal |
| `free-ldap-support` | <img src="/badges/samples/free-ldap-support.svg" alt="Sample LDAP badge"> | LDAP directory binding (the optional reachability check is a TCP connect to the declared host:port — 389 or 636; no TLS handshake is exercised) in the free tier | **Human review** at issuance and renewal — by policy. An optional `ldap` check monitors reachability, but no network probe can prove *free-ness* of a directory bind, so this claim never rides on the probe alone. |
| `multi-idp-ready` | <img src="/badges/samples/multi-idp-ready.svg" alt="Sample multi-IdP badge"> | Two or more of the protocol capabilities above in the free tier (multi-protocol support — it does not certify simultaneous multi-IdP configuration) | The combined evidence; renewal is review-verified (composite claim) |

The samples above show the certified state for a placeholder `vendor/app`; a real
badge carries the actual slug, combines all certified capabilities on one image,
and flips its status segment on expiry or revocation. A white-background variant
exists for every badge ([badge usage](/docs/badge-usage)).

### How the badge labels its claims

- **A single claim** is written out in full on the image: `OIDC`, `SAML`, `LDAP`,
  `SSO IdP` or `Multi-IdP`. On long vendor/application slugs even a single claim
  compacts to its letter chip on the top row.
- **Several claims** become one letter chip each — `O` (OIDC), `S` (SAML),
  `L` (LDAP), `IdP` (SSO IdP), `M` (multi-IdP) — always in that fixed order
  (the `IdP` chip sorts after `L`, before `M`), **never merged**: three letters
  `O S L` always mean three separate protocol claims. On long
  vendor/application slugs the chips move up to the top row; the slug itself is
  never truncated.
- **`IdP` on a chip means exactly one thing**: the product holds the
  `free-sso-idp` certification. It is never used as shorthand for
  "supports OIDC + SAML + LDAP" — supporting every protocol is not the same claim
  as the SSO-IdP capability, and the two must stay distinguishable at a glance.
  To keep that unmistakable, the `IdP` chip is highlighted in the brand indigo,
  unlike the neutral protocol letters.

Each claim is displayed in the [registry](/registry) with its own verification
method — *probe · nightly* or *review-verified* — so deployers always see exactly
how much machine-checking stands behind it. A badge whose `submission` field is
`community` additionally carries a **community-submitted** label: the claims were
reviewed from public evidence, but the vendor itself has not confirmed the entry.

## Fields

| Field | Required | Meaning |
|---|---|---|
| `spec_version` | ✔ | Pinned schema/signing-contract version — always the string `"2"`. Signed like every field; verifiers reject any other value. |
| `id` | — | Stable external reference (lowercase UUID v4). Signed like every field. |
| `vendor` | ✔ | Vendor identifier; must equal the registry path segment. |
| `application` | ✔ | Product identifier; must equal the registry path segment. |
| `version` | ✔ | Certified release; must equal the registry file name. |
| `badge_types` | ✔ | Non-empty array of entries from the table above (no duplicates). |
| `status` | ✔ | `certified` · `pending` · `revoked` · `denied`. |
| `submission` | — | `vendor` (default when absent) or `community`. Community submissions come from someone who does not represent the vendor: no domain challenge runs, and the registry labels the entry **community-submitted** — the vendor has not confirmed it. Signed like every field. |
| `issued_at` | when signed | RFC 3339 instant of issuance. Absent while `pending`; the Initiative stamps it at signing. |
| `expires_at` | when signed | Certification lapses after this instant (default window: **12 months**). Absent while `pending`; the Initiative stamps it at signing. |
| `revoked_at` | when revoked | Required if and only if `status` is `revoked`. |
| `evidence_urls` | — | Public evidence supporting the claim. |
| `checks` | — | Live endpoints for the [nightly probe](/docs/governance#staying-certified): `oidc_discovery`, `saml_metadata`, `ldap` (`host[:port]`), `docs`. Omit for products without publicly probeable endpoints. |
| `notes` | — | Reviewer or lifecycle notes. |
| `digital_signature` | ✔ | Base64 Ed25519 signature over the canonical payload. Empty (`""`) is allowed only while `pending`/`denied`; the Initiative sets it at signing. |

; version identifiers match `^[A-Za-z0-9][A-Za-z0-9._-]*---
title: Badge specification
description: The OpenAuthCert badge format — fields, badge types, canonicalization, signing model and lifecycle. Schema v2.
---

# Badge specification (v2)

A badge is a single JSON document, signed by the Initiative, that certifies one
`vendor / application / version` offers a specific piece of **free, paywall-free
open-identity support**. The machine-readable schema is published at
<a href="../schema/badge/v2"><code>/schema/badge/v2</code></a>
(JSON Schema 2020-12). The retired v1 schema remains available at
<a href="../schema/badge/v1"><code>/schema/badge/v1</code></a>.

## Badge types

A badge certifies **exactly the capabilities listed in its `badge_types` array** —
one, several, or all of them — never more. A product that only offers free LDAP gets
an LDAP badge, not a generic "SSO" endorsement: the registry entry and the status
image both name the certified capabilities.

| entry in `badge_types` | The live badge | Certifies | How it is verified after issuance |
|---|---|---|---|
| `free-oidc-support` | <img src="/badges/samples/free-oidc-support.svg" alt="Sample OIDC badge"> | OpenID Connect (RP) in the free tier | **Human review** at issuance and renewal — by policy. It certifies the RP (client) role; a discovery document is the IdP's artifact, so no probe of it can prove the product's free-tier RP support. An optional `docs` check monitors the public documentation. |
| `free-saml-support` | <img src="/badges/samples/free-saml-support.svg" alt="Sample SAML badge"> | SAML 2.0 (SP) in the free tier | **Nightly probe** of the vendor's own SP metadata (it must contain an `SPSSODescriptor`), when declared in `checks`; otherwise human review at issuance and renewal |
| `free-sso-idp` | <img src="/badges/samples/free-sso-idp.svg" alt="Sample SSO IdP badge"> | Acts as an SSO identity provider (OIDC OP / SAML IdP) in the free tier | Nightly probe when a discovery endpoint is declared; otherwise human review at issuance and renewal |
| `free-ldap-support` | <img src="/badges/samples/free-ldap-support.svg" alt="Sample LDAP badge"> | LDAP directory binding (the optional reachability check is a TCP connect to the declared host:port — 389 or 636; no TLS handshake is exercised) in the free tier | **Human review** at issuance and renewal — by policy. An optional `ldap` check monitors reachability, but no network probe can prove *free-ness* of a directory bind, so this claim never rides on the probe alone. |
| `multi-idp-ready` | <img src="/badges/samples/multi-idp-ready.svg" alt="Sample multi-IdP badge"> | Two or more of the protocol capabilities above in the free tier (multi-protocol support — it does not certify simultaneous multi-IdP configuration) | The combined evidence; renewal is review-verified (composite claim) |

The samples above show the certified state for a placeholder `vendor/app`; a real
badge carries the actual slug, combines all certified capabilities on one image,
and flips its status segment on expiry or revocation. A white-background variant
exists for every badge ([badge usage](/docs/badge-usage)).

### How the badge labels its claims

- **A single claim** is written out in full on the image: `OIDC`, `SAML`, `LDAP`,
  `SSO IdP` or `Multi-IdP`. On long vendor/application slugs even a single claim
  compacts to its letter chip on the top row.
- **Several claims** become one letter chip each — `O` (OIDC), `S` (SAML),
  `L` (LDAP), `IdP` (SSO IdP), `M` (multi-IdP) — always in that fixed order
  (the `IdP` chip sorts after `L`, before `M`), **never merged**: three letters
  `O S L` always mean three separate protocol claims. On long
  vendor/application slugs the chips move up to the top row; the slug itself is
  never truncated.
- **`IdP` on a chip means exactly one thing**: the product holds the
  `free-sso-idp` certification. It is never used as shorthand for
  "supports OIDC + SAML + LDAP" — supporting every protocol is not the same claim
  as the SSO-IdP capability, and the two must stay distinguishable at a glance.
  To keep that unmistakable, the `IdP` chip is highlighted in the brand indigo,
  unlike the neutral protocol letters.

Each claim is displayed in the [registry](/registry) with its own verification
method — *probe · nightly* or *review-verified* — so deployers always see exactly
how much machine-checking stands behind it. A badge whose `submission` field is
`community` additionally carries a **community-submitted** label: the claims were
reviewed from public evidence, but the vendor itself has not confirmed the entry.

## Fields

| Field | Required | Meaning |
|---|---|---|
| `spec_version` | ✔ | Pinned schema/signing-contract version — always the string `"2"`. Signed like every field; verifiers reject any other value. |
| `id` | — | Stable external reference (lowercase UUID v4). Signed like every field. |
| `vendor` | ✔ | Vendor identifier; must equal the registry path segment. |
| `application` | ✔ | Product identifier; must equal the registry path segment. |
| `version` | ✔ | Certified release; must equal the registry file name. |
| `badge_types` | ✔ | Non-empty array of entries from the table above (no duplicates). |
| `status` | ✔ | `certified` · `pending` · `revoked` · `denied`. |
| `submission` | — | `vendor` (default when absent) or `community`. Community submissions come from someone who does not represent the vendor: no domain challenge runs, and the registry labels the entry **community-submitted** — the vendor has not confirmed it. Signed like every field. |
| `issued_at` | when signed | RFC 3339 instant of issuance. Absent while `pending`; the Initiative stamps it at signing. |
| `expires_at` | when signed | Certification lapses after this instant (default window: **12 months**). Absent while `pending`; the Initiative stamps it at signing. |
| `revoked_at` | when revoked | Required if and only if `status` is `revoked`. |
| `evidence_urls` | — | Public evidence supporting the claim. |
| `checks` | — | Live endpoints for the [nightly probe](/docs/governance#staying-certified): `oidc_discovery`, `saml_metadata`, `ldap` (`host[:port]`), `docs`. Omit for products without publicly probeable endpoints. |
| `notes` | — | Reviewer or lifecycle notes. |
| `digital_signature` | ✔ | Base64 Ed25519 signature over the canonical payload. Empty (`""`) is allowed only while `pending`/`denied`; the Initiative sets it at signing. |

. All three must match the canonical registry path exactly. Reuse an existing vendor ID across products and releases. New vendors are appended in the same application PR without changing existing entries.

Both submission routes use the vendor directory. Only vendor submissions require the domain challenge (subject to documented maintainer exceptions); community submissions do not establish vendor authorization. Evidence review and signing apply equally to both. See the [application guide](/apply#choose-your-application-route).

## Canonicalization & signing

The signature covers the badge **with `digital_signature` removed**, serialized as:

1. object keys sorted recursively in UTF-16 code-unit order,
2. arrays kept in their original order,
3. standard JSON primitives — raw UTF-8, no `\uXXXX` ASCII escaping,
4. compact separators (no whitespace),
5. encoded as UTF-8 bytes, then signed with **Ed25519**.

A document containing duplicate JSON keys is invalid and MUST be rejected by
verifiers. No Unicode normalization is applied at any step: the exact code
points submitted are signed, byte for byte.

The same implementation runs in the CLI, the CI validator and this site's
[verify form](/verify), so a signature verifies identically everywhere.

**Who signs: the Initiative.** Applicants submit badge payloads and evidence;
maintainers review and sign with the Initiative's key after approval. Vendors never
hold the signing key — see [Governance](/docs/governance).

## Lifecycle

- **Expiry is intrinsic** (like a TLS certificate): a `certified` badge past its
  `expires_at` is treated as **expired** by every verifier, with no re-signing.
  Renewal is automatic only for badges whose **every** certified claim is
  probe-covered (`free-sso-idp`, `free-saml-support`) with a clean nightly-probe
  record; badges carrying any review-verified claim (`free-oidc-support`,
  `free-ldap-support`, `multi-idp-ready`) renew through a fresh review
  ([apply](/apply#keeping-your-certification)).
- **Revocation is explicit**: the Initiative re-signs the badge with
  `status: "revoked"` + `revoked_at`, manually or automatically after
  **7 consecutive** nightly probe failures (a full week).

## Registry layout

Badges live in the public repository at:

```
registry/badge-registry/<vendor>/<application>/<version>.json
```

CI rejects any badge whose path does not match its own `vendor` / `application` /
`version` fields, whose schema is invalid, or whose signature does not verify.
