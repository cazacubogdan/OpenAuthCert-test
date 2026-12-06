---
title: FAQ
description: The short answers — what certification proves, what it costs, expiry, revocation, the example badge, and verifying without trusting this site.
---

# Frequently asked questions

<details class="faq">
<summary>What does certification actually prove?</summary>

That at the time of review the certified product offered the claimed identity
capabilities **in its free tier**, with public evidence, verified by human
review and sealed with an Ed25519 signature — and that where live `checks`
are declared, the nightly probe has re-verified ever since that those public
endpoints are still present and answering. Free-ness itself is established by
the review; the probe guards continuity.

</details>

<details class="faq">
<summary>What does it <em>not</em> prove?</summary>

It is not a security audit, not a code review, and not an endorsement of the
product's overall quality. It speaks only to the availability of the certified
identity capabilities without a paywall — see the [terms of use](/terms).

</details>

<details class="faq">
<summary>What does it cost?</summary>

Nothing. Certification, renewal and the registry are free, in both directions —
vendors cannot pay for a badge, and [donations](/donate) buy no influence. The
project is maintained in the open under the Apache-2.0 license.

</details>

<details class="faq">
<summary>Why do badges expire?</summary>

A point-in-time attestation decays: products change, tiers change. The signed
12-month `expires_at` forces a periodic re-review — exactly how TLS
certificates stay trustworthy. An expired badge isn't an accusation; it simply
means "due for renewal".

</details>

<details class="faq">
<summary>How does automatic revocation work?</summary>

If a certified badge declares live `checks` endpoints, a nightly probe
re-tests them. Seven **consecutive** failed runs — a full week — raise a
public revocation that a maintainer confirms and merges. One blip never
revokes anyone. Details in [governance](/docs/governance#staying-certified).

</details>

<details class="faq">
<summary>What's the <code>acme-cloud</code> badge in the registry?</summary>

A fictional, clearly-labeled **example** that documents the badge format end
to end (it is signed with the real key, so the [verify form](/verify) works on
it). It is not a real certification and its vendor does not exist.

</details>

<details class="faq">
<summary>A certified product put SSO behind a paywall — what do I do?</summary>

Report it with the
[compliance report form](https://github.com/openauthcert/openauthcert/issues/new?template=report-noncompliance.yml)
— where the badge declares live endpoints, a bot immediately re-probes them
and posts the result on your report. Maintainers verify (contacting the vendor
through their application PR) and, if confirmed, revoke — the vendor's
embedded badge flips to *revoked* automatically.

</details>

<details class="faq">
<summary>Can I verify a badge without trusting this website?</summary>

Yes — that's the point. Clone the repository, take the committed public key,
and run `oac verify` (or your own Ed25519 implementation against the
[documented canonicalization](/docs/spec#canonicalization-signing)) fully offline.

</details>

<details class="faq">
<summary>How do I get my product certified?</summary>

Start at [apply for certification](/apply). The whole flow is a public pull
request.

</details>

<details class="faq">
<summary>Can I dispute a revocation or denial?</summary>

Yes. Open a [dispute issue](/contact) — where the badge declares live
`checks`, the probe re-runs in the open; the target first response is 14
days. Appeals are decided by the same maintainer who made the original
decision (there is no separate body); what keeps that honest is that both
happen in public, against published evidence, with the full record in Git —
see [disputes and appeals](/docs/governance#disputes-and-appeals). A revoked
product may re-apply once the certified behavior is restored.

</details>

<details class="faq">
<summary>What happens if the project is abandoned?</summary>

The registry fails safe. Every signing run — renewals included — needs a
human approval on the gated signing environment, and every badge carries a
signed 12-month expiry. If maintenance stops, no new signatures can be
produced and every badge visibly lapses to **expired** within a year: the
worst case is an obviously stale registry, never a stale-but-green one.

</details>

<style scoped>
.faq {
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  padding: 0.8rem 1.1rem;
  margin: 0.6rem 0;
}
.faq summary {
  cursor: pointer;
  font-weight: 600;
  list-style-position: outside;
}
.faq[open] summary {
  margin-bottom: 0.4rem;
}
.faq p {
  margin: 0.4rem 0 0.2rem;
}
</style>
