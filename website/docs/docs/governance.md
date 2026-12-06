---
title: Governance
description: How the OpenAuthCert Initiative reviews, signs, renews and revokes certifications — including the nightly compliance probe and the 7-strike automatic revocation.
---

# Governance

The **OpenAuthCert Initiative** stewards badge issuance, renewal, revocation and
evidence integrity, vendor-neutral by process. Everything happens in the open: the
registry is a public Git repository, and every lifecycle change is a reviewable
commit carrying the re-signed badge.

## Who runs this

Today the Initiative is **one volunteer maintainer**
([github.com/cazacubogdan](https://github.com/cazacubogdan)) plus the automation in
this repository. There is no legal entity. That is exactly why nothing here asks you
to trust a person:

- every decision is a signed artifact you can verify yourself;
- the signing key sits behind a gated GitHub environment whose approvals are public;
- an offline, encrypted escrow copy of the key exists with a second custodian (to be
  named here);
- every badge expires on its own after 12 months.

The expiry doubles as a dead-man's switch: every signing run needs a human approval,
so if the maintainer disappears, no new signatures can be produced and every badge
visibly lapses to **expired** within 12 months. The registry fails safe rather than
going stale-but-green.

To be plain about the limits: with a single maintainer, the environment approval is
self-approval. It defends against stolen credentials and runaway automation, not
against the maintainer. What defends against the maintainer is that every artifact —
every badge, probe record, ledger entry and key rotation — is public and verifiable.

The maintainer discloses employer and affiliations in this file before reviewing any
application from an affiliated vendor; such applications are flagged on the PR and
left open for public comment for 14 days before signing.

**Growing beyond one maintainer is the plan, not the exception.** The machinery is
already multi-maintainer: every [ledger](#the-review-ledger) entry names the
individual account that approved that decision, the signing environment takes
multiple required reviewers, and nothing in the process assumes a single person.
New maintainers are added by public pull request to this file — each one is listed
here by GitHub account, with their affiliations, and from that moment their
approvals appear in the ledger under their own name. When that happens, the
self-approval limitation above disappears: reviews and signing approvals can then
come from different people.

## Badge status values

- `pending` — submitted for review; not yet approved or signed.
- `certified` — approved and signed by the Initiative; evidence verified.
- `revoked` — certification withdrawn; requires `revoked_at` and a note.
- `denied` — application rejected; kept in history for transparency.

Additionally, a signed `certified` badge is displayed as **expired** once its
`expires_at` passes. Expiry is *computed*, not re-signed — exactly as a TLS
certificate lapses on its own.

## What a claim rests on

Every entry in a badge's `badge_types` is displayed with its own verification
method, so a badge never implies more than was checked:

- **Probe-backed** — SSO-IdP and SAML-SP claims with matching `checks`: their
  declared endpoints are re-tested every night. These show as *probe · nightly* in
  the registry.
- **Review-verified** — everything else rests on the human review at issuance and
  renewal. **OIDC (RP) claims are review-verified by policy**: a discovery document
  is the IdP's artifact, not the product's, so no probe of it can prove free-tier RP
  support. **LDAP claims are always review-verified by policy**: a network probe can
  show a host is reachable, never that a directory bind is free of charge.
  **Multi-IdP is a composite claim** and is review-verified too. The
  [review criteria](/docs/review-criteria) page lists what the human review checks.

Vendors are contacted about their badges **through GitHub** — the account that
opened the application PR. No email addresses are collected or published.

## Review & approval flow

1. **Application** — the vendor opens a PR with the badge JSON and evidence
   ([apply](/apply)).
2. **Validation** — CI checks the registry path, the schema and, once present, the
   signature on every PR. The required `registry-gate` check stays red on every
   PR that adds or modifies an unsigned badge, so an application can never be
   merged directly — only the signed certification PR passes the gate.
3. **Review** — the maintainer verifies the evidence against the published
   [review criteria](/docs/review-criteria) and discusses publicly on the PR.
4. **Signing** — on approval, the maintainer dispatches the `sign-badge` workflow
   with the application PR number and the exact head commit they reviewed; a push
   after review makes the run refuse. The run waits for approval of the gated
   `OpenAuthCert-signing` environment, re-runs the domain challenge, and signs the
   canonical payload with the Initiative's Ed25519 key inside GitHub Actions. The
   key lives only in the environment's secret store; it is never downloaded, and
   vendors never sign.
5. **Publication** — the signed badge lands on `main` through an auto-merging
   certification PR; the application PR is closed automatically after that merge,
   and the site and the registry redeploy. The step-by-step runbook is
   [maintainer operations](/docs/operations).

## Staying certified

Certification is an ongoing commitment, enforced by three mechanisms:

1. **Expiry/renewal** — every badge carries a signed `expires_at`, 12 months after
   issuance. Renewal is **automatic** only when every certified claim is
   probe-covered (SSO-IdP, SAML-SP) and the probe record is clean: in the weeks
   before expiry the `renew-badges` workflow re-signs them. The probe re-verifies
   that the declared public endpoints are still present and answering; free-ness is
   established by human review at issuance. Badges carrying any review-verified
   claim (OIDC-RP, LDAP always, multi-IdP) renew through a fresh review PR.
2. **Nightly compliance probe** — a scheduled job re-tests each certified badge's
   declared `checks` endpoints (OIDC discovery, SAML metadata, LDAP reachability, docs
   paywall scan). Dated evidence is recorded publicly on the repository's
   `evidence-data` branch (created by the first probe run). A paywall-phrase hit on
   the `docs` check **flags the badge for human review** — it is a heuristic and
   never counts a strike toward revocation; only technical failures (an endpoint
   gone) count strikes.
3. **Automatic revocation after 7 strikes** — a per-badge failure counter persists
   across runs. If a certified badge fails its checks on **seven consecutive probe
   runs**, the probe re-signs it as `revoked` (after a human approval of the gated
   signing environment) and opens a public pull request. Revocation PRs never
   auto-merge: a maintainer reviews the probe evidence and merges. The 7-strike
   gate means one outage never revokes anyone: a vendor has a week of failing
   nights before a revocation PR is even opened.

## Revocation triggers

A badge may be revoked — automatically or by maintainer decision — when:

- the certified feature is removed or moved behind a paywall — the docs-page scan
  *flags* suspected paywalling for human review (it is a heuristic); revocation
  strikes come from technical probe failures and from human-confirmed paywalling;
- a security issue invalidates the reviewed behavior;
- evidence turns out to be inaccurate or ceases to demonstrate the claim;
- the vendor fails to address critical findings within a timeline agreed on the
  badge's PR or compliance issue;
- the certified version is end-of-life with no supported successor;
- the vendor misuses the badge mark or misrepresents what their badge covers
  ([badge usage policy](/docs/badge-usage)) and does not remedy it after notice.

Revocations always carry `revoked_at` and a note. Revoked and expired entries stay in
the registry — the history is the point.

## The review ledger

Every certification decision — human **and** automated — is recorded in
[`registry/review-ledger.jsonl`](https://github.com/openauthcert/openauthcert/blob/main/registry/review-ledger.jsonl)
— one JSON line per decision: when, which badges, who decided, the application PR
and the exact reviewed commit. The `sign-badge` workflow appends action
`certified` with the account that dispatched the signing run; the renewal and
auto-revoke workflows append action `renewed` / `revoked` attributed to the
automation, with the triggering run URL and the evidence commit. Each append
happens in the same commit as the registry change, so the record can never drift
from the registry and its full history is plain `git log`. Denials and other
manual decisions are appended by hand in the same format. The
[registry](/registry) page shows each badge's latest review entry (approved-by) —
the site reads the ledger at build time. The ledger is deliberately a repository
file rather than a page of its own: traceability without turning reviewers into a
public leaderboard.

## Key custody

The Initiative's Ed25519 private seed is generated offline and stored as a GitHub
**environment** secret (`OpenAuthCert-signing`), read only by the gated signing
jobs, plus one encrypted offline escrow copy held with a second custodian. It never
appears in CI logs or the repository. The public key is committed at
`specs/badge-spec/public.pem` and served at
<a href="../public_key.pem"><code>/public_key.pem</code></a>.

**Rotation never invalidates the registry.** Rotating the trust root is a routine,
one-click operation: after the new seed is stored as the environment secret, the
`rotate-key` workflow derives the matching public key and automatically **re-signs
every signed badge** in place — statuses and dates untouched — through a single
reviewable PR. Every rotation is recorded automatically in the public log
`specs/badge-spec/key-history.json` (rendered on the [trust](/docs/trust) page), and the
retired key is archived under `specs/badge-spec/archive/`, so anyone can see whether
and when the trust root changed.

## Disputes and appeals

A vendor who believes a revocation or denial is wrong opens a
[dispute issue](https://github.com/openauthcert/openauthcert/issues/new?template=dispute.yml)
(see [contact](/contact)). Where the decision rests on probe results, the probe is
re-run in the open and the fresh evidence is posted on the issue. Target first
response: within 14 days.

Appeals are decided by the same maintainer who made the original decision — there
is no separate body. What keeps this honest is that both the decision and the
appeal happen in public, against published evidence, and the full record stays in
Git. A revoked product may re-apply through the normal
[application process](/apply) once the certified behavior is restored.

## Policy changes

Policy and specification changes are proposed as pull requests and discussed in
[GitHub issues](https://github.com/openauthcert/openauthcert/issues). Material
spec changes bump the schema version ([spec](/docs/spec)).
