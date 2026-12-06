---
title: Documentation
description: Everything about OpenAuthCert in one place — the spec, verification guides, certification lifecycle, governance, trust model and operations.
---

# Documentation

Every reference the rest of the site points at, organized by what you're trying to
do. All of it lives in the public repository too — the site is built from it.

## The badge images

Every registry entry is also served as a live SVG at
`/badges/<vendor>/<application>/<version>.svg`. The image names **what** is
certified (the `badge_types`) and its **current status** — it is regenerated on
every deploy and nightly, so it flips to *expired* or *revoked* on its own — a
stale "certified" graphic cannot linger when the image is loaded live from
openauthcert.org.

<div class="badge-visuals">
  <figure class="badge-visual badge-visual--light">
    <img src="/badges/acme-cloud/cloud-sso/1.0.0.svg" alt="Default badge variant on a light page" />
    <figcaption><b>Default</b> — dark label panel, for light pages:<br><code>…/1.0.0.svg</code></figcaption>
  </figure>
  <figure class="badge-visual badge-visual--dark">
    <img src="/badges/acme-cloud/cloud-sso/1.0.0-white.svg" alt="White badge variant on a dark page" />
    <figcaption><b>White</b> — hairline border, for dark pages:<br><code>…/1.0.0-white.svg</code></figcaption>
  </figure>
</div>

<p class="badge-visuals-note">(<code>acme-cloud</code> is the registry's fictional example vendor — these two
images demonstrate the variants, not a real certification.)</p>

**When it appears:** only after the Initiative signs (certification); until then an
application has no public image. **How to use it:** copy-paste snippets — plain
image, Markdown, or the clickable widget that opens your registry entry — are in
every registry card and documented under
[show your badge](/apply#show-your-badge). The widget sets no cookies and does no
tracking.

<style scoped>
.badge-visuals {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  margin: 1rem 0 1.5rem;
}
.badge-visual {
  margin: 0;
  padding: 1.1rem 1.25rem;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
}
.badge-visual--light { background: #ffffff; }
.badge-visual--light figcaption { color: #334155; }
.badge-visual--dark { background: #0f172a; }
.badge-visual--dark figcaption { color: #cbd5e1; }
.badge-visual figcaption { font-size: 0.8rem; margin-top: 0.6rem; line-height: 1.5; }
.badge-visual code { font-size: 0.75rem; }
/* The figures hard-code their backgrounds, so the inline code inside must
   not inherit the THEME's code colors (indigo on navy was ~2.8:1). */
.badge-visual--dark code { color: #a5b4fc; background: rgba(255, 255, 255, 0.12); }
.badge-visual--light code { color: #3730a3; background: rgba(15, 23, 42, 0.06); }
.badge-visuals-note { font-size: 0.8rem; color: var(--vp-c-text-2); margin: -0.5rem 0 1rem; }
</style>

## Understand a badge

- **[Badge specification](/docs/spec)** — the JSON format, field by field.
  - [Badge types](/docs/spec#badge-types) — what each `badge_types` entry certifies, and
    how each claim is verified afterwards (probe-backed vs review-verified).
  - [Fields](/docs/spec#fields) — the full field reference for schema v2.
  - [Canonicalization & signing](/docs/spec#canonicalization-signing) — the exact byte
    layout the Ed25519 signature covers. This is **the** reference the FAQ and the
    verify page mean by "the documented canonicalization".
  - [Lifecycle](/docs/spec#lifecycle) — intrinsic expiry, explicit revocation.
  - Machine-readable schema: <a href="../schema/badge/v2"><code>/schema/badge/v2</code></a>
    (archived v1: <a href="../schema/badge/v1"><code>/schema/badge/v1</code></a>).

## Verify a badge

- **[Verify in the browser](/verify)** — paste a badge, verified locally via WebCrypto.
- **[Trust model](/docs/trust)** — what a signature proves, what it doesn't:
  - [Signature model](/docs/trust#signature-model) and
    [authenticity vs freshness](/docs/trust#authenticity-vs-freshness);
  - [Command-line verification](/docs/trust#verifying-on-the-command-line) with `oac`;
  - [Trust root history](/docs/trust#trust-root-history) — every key rotation, with
    fingerprints, plus the `openssl` one-liner to check your downloaded key;
  - [Algorithm agility](/docs/trust#algorithm-agility) — the post-quantum path.
- The public key itself: <a href="../public_key.pem" download><code>/public_key.pem</code></a>.

## Get (and stay) certified

- **[Apply for certification](/apply)** — fork → badge JSON → PR → review → signing.
  - [Evidence vs checks](/apply#_2-prepare-the-badge-json) — what reviewers weigh vs
    what the probe re-tests nightly.
  - [Keeping your certification](/apply#keeping-your-certification) — automatic
    renewal for probe-backed badges, manual renewal for the rest.
  - [Show your badge](/apply#show-your-badge) — embed snippets, the white variant,
    the click-to-registry widget.
- **[Governance](/docs/governance)** — who decides what, in the open:
  - [What a claim rests on](/docs/governance#what-a-claim-rests-on) — probe-backed vs
    review-verified, the LDAP policy;
  - [Review & approval flow](/docs/governance#review-approval-flow) and
    [staying certified](/docs/governance#staying-certified) (nightly probe, 7-strike
    auto-revocation);
  - [Revocation triggers](/docs/governance#revocation-triggers) and
    [key custody](/docs/governance#key-custody).

## Use the registry

- **[Badge registry](/registry)** — search, filter, embed.
- **[FAQ](/docs/faq)** — the short answers; **[About](/about)** — what the Initiative is.
- **[Contact](/contact)** — structured GitHub forms, including compliance reports
  with automatic re-probing where the badge declares live endpoints.
- **[Badge usage policy](/docs/badge-usage)** — how vendors may (and may not) display
  the mark; **[Terms of use](/terms)** — disclaimer and licenses.

## Operations & source

- **[Maintainer operations](/docs/operations)** — the signing runbook: review →
  dispatch → environment approval → certification PR, recovery paths and
  troubleshooting.
- The repository: [github.com/openauthcert/openauthcert](https://github.com/openauthcert/openauthcert)
  — monorepo layout, CLI (`oac`), workflows and the secrets/rotation runbook are
  in the README.
- Probe evidence (dated, public): the
  [`evidence-data` branch](https://github.com/openauthcert/openauthcert/tree/evidence-data/registry/evidence).
- Key rotation log: [`specs/badge-spec/key-history.json`](https://github.com/openauthcert/openauthcert/blob/main/specs/badge-spec/key-history.json).
