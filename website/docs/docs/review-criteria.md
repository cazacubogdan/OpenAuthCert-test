---
title: Review criteria
description: What a maintainer actually checks before signing a certification — the free-tier boundary, the evidence bar, and where judgment is involved.
---

# Review criteria

What gets checked before any application is signed. The point of writing it
down: where the criteria require judgment, you should be able to disagree
with the call while verifying exactly what it was.

## The free-tier boundary

A claimed capability counts as **free** when all of these hold:

- It works in a tier that costs nothing — not a time-limited trial, not a
  "contact us" tier.
- It is not gated behind a paid add-on, plugin or license key.
- Any seat, user or connection cap in the free tier still leaves the feature
  genuinely usable. As a working rule, a cap below **5 seats/users** is
  treated as a demo, not a free tier, unless the review notes justify
  otherwise in writing.
- "Free for now" counts — certification is a point-in-time attestation, the
  badge expires in 12 months, and the probe + revocation process exist
  precisely for tiers that later regress.

## The evidence bar

- **Public, stable URLs** stating the capability and the tier it ships in —
  vendor docs or pricing pages, not marketing claims. These go into
  `evidence_urls` and must stay valid.
- Where documentation is ambiguous, reviewers ask for something
  reproducible: a demo tenant, a setup guide that can be followed, or a
  configuration walkthrough.
- **Review-verified claims get more scrutiny, not less.** OIDC (RP role),
  LDAP and Multi-IdP claims are never machine-vouched ([why](/docs/spec#badge-types)),
  so for these the review notes must say what was actually looked at.
- Declared `checks` endpoints must belong to the product being certified —
  a discovery document or metadata URL that merely points at someone else's
  infrastructure is not evidence.

## Who is applying

- **Vendor-submitted** applications (the default) must pass the
  [domain challenge](/apply#_4-open-a-pull-request): the GitHub
  account applying is vouched for by the vendor's own domain.
- **Community-submitted** applications (`"submission": "community"` in the
  badge) need no domain challenge — the applicant claims nothing on the
  vendor's behalf. The registry labels these entries *community-submitted*,
  and the review leans entirely on public evidence.

## Where judgment is involved

Seat-cap edge cases, "is this tier really free", and evidence quality are
judgment calls. The rule that keeps them honest: **the reasoning is written
in the application PR and in the badge's `notes`**, the decision lands in the
[review ledger](/docs/governance#the-review-ledger) under the account that
made it, and a wrong call can be [disputed](/docs/governance#disputes-and-appeals)
in public, against that written reasoning.

See also: [apply](/apply) · [governance](/docs/governance) ·
[badge specification](/docs/spec)
