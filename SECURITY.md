# Security Policy

OpenAuthCert's whole value is that its registry can be trusted. If you can
break that trust — forge or alter a badge, reach the signing key, make the
site or the verifier lie — we want to hear from you privately, first.

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately via GitHub's private vulnerability reporting:
**[Report a vulnerability](https://github.com/openauthcert/openauthcert/security/advisories/new)**
(also linked from the [contact page](https://openauthcert.org/contact)).
Reports are visible only to the maintainers (and GitHub, as platform operator).

We aim to acknowledge reports within **7 days**. We will keep you informed as
we triage and work on a fix, credit you in the advisory if you wish, and ask that you
give us a reasonable window to remediate before any public disclosure. This
is a volunteer-run project with no bug bounty — only genuine gratitude and
credit.

## In scope

- **Registry integrity**: anything that lets a badge be created, altered or
  revived without a valid Ed25519 signature from the trust root — including
  flaws in canonicalization, signature verification (CLI, site verifier,
  `@openauthcert/core`), or schema validation.
- **Signing infrastructure**: the GitHub Actions workflows (`sign-badge`,
  `renew-badges`, `rotate-key`, `revoke-on-fail`, `probe-compliance`) —
  injection, privilege escalation, ways to reach `OAC_PRIVATE_KEY_B64`, or
  ways to bypass the gated signing environment.
- **The nightly probe**: ways to make a non-compliant product keep its badge
  (defeating the 7-strike revocation) or to revoke a compliant one.
- **The website and embed**: `openauthcert.org`, `embed.js`, and the badge
  SVGs — XSS, content injection, or anything that misrepresents a badge's
  status.

## Out of scope

- **Vulnerabilities in certified vendors' products.** A badge certifies free
  open-identity support, not security. Report product flaws to that vendor.
  If a vendor *misrepresents* what their badge covers, use the public
  [report form](https://github.com/openauthcert/openauthcert/issues/new/choose)
  instead — that is a compliance matter, not a vulnerability.
- Denial of service against GitHub-hosted infrastructure, spam, or findings
  from automated scanners with no plausible impact on the trust chain.

## If you believe the signing key is compromised

Say so explicitly in a private report. Key compromise is our worst case and
has a prepared path: the key is rotated with the `rotate-key` workflow, every
badge is re-signed, and the old key is published in
[`key-history.json`](https://openauthcert.org/docs/trust) so verifiers can
pinpoint exactly which signatures to distrust and from when.
