---
title: Maintainer operations
description: The maintainer runbook — reviewing applications, dispatching the signing workflow, environment approval, recovery paths, key handling and troubleshooting.
---

# Maintainer operations

The runbook for everything a maintainer does between "an application PR exists"
and "a signed badge is live". Applicants are welcome to read it too — it is the
exact process your application goes through. The review *criteria* live on their
own page: [review criteria](/docs/review-criteria).

## The lifecycle at a glance

1. **Application** — a PR adds `registry/badge-registry/<vendor>/<app>/<version>.json`
   (`status: "pending"`, empty signature, no dates) and, for a new vendor, the
   `vendors.json` entry.
2. **Review** — a maintainer checks the evidence against the
   [review criteria](/docs/review-criteria) and notes the exact head commit reviewed.
3. **Dispatch** — the maintainer runs the `sign-badge` workflow with the PR number
   and that exact head SHA.
4. **Environment approval** — the run pauses until a required reviewer approves
   the `OpenAuthCert-signing` environment; only then can it read the signing key.
5. **Certification PR** — the run re-checks the domain challenge, signs the badge
   and opens a `certify/…` PR.
6. **Auto-merge** — the certification PR merges on its own once required checks pass.
7. **Closure** — a separate workflow (`close-application`) closes the application
   PR only *after* the certification PR has merged.

::: danger Never manually merge a certification application PR
The required **`registry-gate`** check keeps every PR that adds or modifies an
*unsigned* badge red — **the red gate on an application is by design, not a
failure**. Applications are never merged directly: the `sign-badge` workflow is
what produces the mergeable certification PR. Merging an application by hand
puts an unsigned badge on `main`; if that ever happens, use
[`recover-pending`](#recover-pending-a-pending-badge-merged-by-mistake) — never
hand-edit the registry.
:::

::: danger Never merge `evidence-data` into `main`
`evidence-data` is an append-only bot branch holding nightly probe output. A PR
from it must never be merged into `main` (it happened once — PR #5 — and had to
be cleaned up). If such a PR appears, close it.
:::

## Reviewing an application

Work through the [review criteria](/docs/review-criteria) on the application PR:
the free-tier boundary, the evidence bar, and — for review-verified claims —
written notes on what was actually looked at. Also confirm:

- the PR touches nothing outside the application surface (new badge files plus,
  for a new vendor, an additive `vendors.json` entry) — the signing workflow
  re-checks and refuses, but the review should catch it first;
- the badge JSON has `spec_version: "2"`, `status: "pending"`, an empty
  `digital_signature` and **no** `issued_at`/`expires_at`;
- for a vendor submission, the `verify-vendor` check is green (the domain
  challenge file vouches for the applicant's GitHub account); for a community
  submission (`"submission": "community"`) no challenge runs and the entry will
  carry the community-submitted label;
- `validate-badges` is green. `registry-gate` will be red — that is expected on
  every application.

Discussion happens publicly in the PR thread. When satisfied, record your
approval in the thread and move to signing.

## Getting the exact head SHA

You sign a *commit*, not a PR: the dispatch takes the full head commit SHA you
reviewed, and the run refuses anything else. This repository uses SHA-256 object
names, so the SHA is **64 lowercase hex characters** — not the 40 of SHA-1, and
never an abbreviation. Get it from the API:

```bash
gh api repos/openauthcert/OpenAuthCert/pulls/<N> --jq .head.sha
```

or from the PR's **Commits** tab (copy the full SHA of the latest commit). Do
this *after* your review, and compare against what you reviewed.

## Dispatching `sign-badge`

Actions → **sign-badge** → *Run workflow*, with:

| Input | Value |
|---|---|
| `pr_number` | The application PR number. |
| `head_sha` | The full 64-character lowercase head SHA you reviewed. |
| `ttl_months` | Validity window; leave the default `12` unless policy says otherwise. |
| `skip_domain_check` | Leave `false`. Set `true` only for documented edge cases — e.g. a vendor with no website of its own — and write the reason on the application PR; the run logs a warning either way. Community submissions need no skip: the challenge is not required of them in the first place. |

The run then:

1. **waits for environment approval** — see below;
2. pins the PR head to your `head_sha` and stops if the branch has moved;
3. accepts only newly *added* `pending` badge files at canonical paths (never
   modifications, never symlinks);
4. re-runs the domain challenge at signing time (the PR's own green check is
   advisory);
5. verifies the signing key matches the committed public key, signs, appends the
   [review ledger](/docs/governance#the-review-ledger) entry and opens the
   certification PR.

### The environment approval

Every job that can read `OAC_PRIVATE_KEY_B64` declares
`environment: OpenAuthCert-signing`, which has required reviewers. The dispatched
run sits in *Waiting* until a reviewer approves that deployment — a second,
deliberate confirmation that a human stands behind this signature. Approvals are
public on the run page. If the run is wrong (wrong PR, wrong SHA, second
thoughts), **reject** it; nothing has been signed at that point.

### What the certification PR contains

The `certify/pr-<N>-<run id>` branch, opened against `main`:

- the badge file(s) flipped to `certified`, with `issued_at` stamped,
  `expires_at` set from `ttl_months`, and the Ed25519 signature filled in;
- the new vendor's `vendors.json` entry carried over (strictly additive —
  existing entries byte-identical, new IDs matching the badges being signed);
- one appended line in `registry/review-ledger.jsonl` naming who dispatched the
  run, the PR and the reviewed SHA.

It validates the whole registry in-run and enables auto-merge: it lands as soon
as the required checks pass — `registry-gate` is green here because the badge is
now signed.

### How closure happens

Do not close the application PR yourself. The `close-application` workflow
closes it, with a comment linking the certification, only **after** the
certification PR has actually merged — closure is driven by the merge event,
not by a "Closes #N" reference, so an application is never closed for a
certification that failed to land.

## Stale review: a push after your review

If the applicant pushes after you reviewed, the dispatched SHA no longer matches
and the run refuses:

```
PR #N head is <actual>, not the reviewed <head_sha> — re-review before signing
```

This is the time-of-check/time-of-use protection working. Re-review the new
head — the whole diff, not just the newest commit — then dispatch again with the
new 64-character SHA. Never re-dispatch with the new SHA without re-reviewing.

## `recover-pending`: a pending badge merged by mistake

If an application PR was merged directly despite the gate, `main` holds an
unsigned `pending` badge. Run the **`recover-pending`** workflow
(workflow_dispatch) with:

- `badge_path` — the merged badge file's path under `registry/badge-registry/`;
- the **original application PR number** — so the review ledger and the closure
  comment attach to the real application.

It signs the badge through the same protections as `sign-badge` — environment
approval, domain challenge, key check — and delivers the signed badge through a
certification PR. Never hand-edit the registry to "fix" a badge: an unsigned or
locally-signed edit fails validation, and a change outside the workflows leaves
no ledger entry.

## The signing key

`OAC_PRIVATE_KEY_B64` is an **environment secret** on `OpenAuthCert-signing`
(not a repository secret — the environment value is what the signing jobs read).
It accepts base64 of either:

- the **raw 32-byte Ed25519 seed** (what `make keygen` prints), or
- a **PKCS#8 DER** Ed25519 private key (base64), or
- the **PKCS#8 PEM** itself, pasted as-is — exactly what `openssl genpkey`
  prints, armor lines included.

Before signing anything, the workflow derives the public key from the secret and
compares it to the committed `specs/badge-spec/public.pem`. On mismatch it
refuses with:

```
signing key does not match the committed public key
```

That means the stored secret is not the key behind the published trust root —
typically a stale secret after a rotation, a secret set on the wrong
environment, or a repository-level secret edited while the environment one still
holds the old value. Safe next steps, in order:

1. Check *which* environment the failed job used (the run page names it) and
   whether `OAC_PRIVATE_KEY_B64` exists **in that environment** and when it was
   last updated (Settings → Environments → `OpenAuthCert-signing`).
2. If a rotation was started but not finished, finish it: store the new seed in
   the environment, then run `rotate-key`, which re-derives `public.pem` and
   re-signs the registry.
3. If the secret was corrupted, re-set it from the offline escrow copy.

Never print, echo or log the secret while investigating — compare derived
*public* keys only, and only inside the workflows built for it.

## Renewing and revoking manually

- **Renewal** is automatic only when every certified claim is probe-coverable
  (`free-sso-idp`, `free-saml-support`) and the probe record is clean — the
  weekly `renew-badges` run handles those. A badge carrying any review-verified
  claim (`free-oidc-support`, `free-ldap-support`, `multi-idp-ready`) renews
  through a fresh review: the vendor applies again for the new period and the
  flow above runs unchanged.
- **Revocation** — automatic (7-strike) or by maintainer decision
  ([triggers](/docs/governance#revocation-triggers)) — always goes through a
  signing run gated by the same environment, and revocation PRs **never
  auto-merge**: a maintainer reviews the evidence and merges by hand.
- Every decision, human and automated, lands in the
  [review ledger](/docs/governance#the-review-ledger); automated entries carry
  the triggering run URL.

## Key rotation

Rotation is a routine one-click operation that never invalidates the registry —
the full runbook is in the repository README under
[*Key rotation*](https://github.com/openauthcert/openauthcert/blob/main/README.md#key-rotation-one-click-nothing-goes-invalid);
the custody model is under [key custody](/docs/governance#key-custody).

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `head_sha must be the full … lowercase commit SHA you reviewed` | The dispatch got an abbreviated, uppercase or otherwise malformed SHA. | Pass the full 64-character lowercase head SHA — `gh api repos/openauthcert/OpenAuthCert/pulls/<N> --jq .head.sha`. |
| `PR head is <X>, not the reviewed <Y>` | The applicant pushed after your review. | Re-review the new head in full, then dispatch again with the new SHA ([above](#stale-review-a-push-after-your-review)). |
| `expected a 32-byte Ed25519 seed, got 48 bytes` | Historical: the secret holds a PKCS#8 DER key and the run used an old workflow version that accepted only the raw seed. Both formats are accepted now. | Re-run the workflow from current `main`; the secret itself is fine. |
| `signing key does not match the committed public key` | The environment secret is not the key behind `specs/badge-spec/public.pem` — stale after rotation, wrong environment, or a repo-level secret edited instead of the environment one. | Follow [the signing key](#the-signing-key): check which environment secret the job read, finish the rotation or restore from escrow. Never print the key. |
| A required check never reports on a bot-opened PR, so it cannot merge | The PR was opened with the default `github.token`, which never triggers `pull_request` CI. | Configure `OAC_BOT_TOKEN` (fine-scoped PAT, contents + PRs) so bot PRs get real CI. |
| `could not enable auto-merge` warning; certification PR sits open | *Allow auto-merge* is disabled in the repository settings. | Settings → General → *Allow auto-merge*; then enable auto-merge on the open PR by hand. |
| The *Run workflow* button is missing for a dispatchable workflow | The workflow YAML on `main` is malformed — GitHub cannot parse it, so the dispatch UI disappears. | Validate and fix the YAML on `main` (the Actions tab shows the parse error on the workflow's page). |
