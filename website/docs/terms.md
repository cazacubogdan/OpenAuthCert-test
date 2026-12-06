---
title: Terms of use
description: What OpenAuthCert certifications are and are not, the site's disclaimer of warranties, and the licenses that apply to the code, the registry data and the badge mark.
---

# Terms of use

## What a certification is — and is not

An OpenAuthCert certification is a **point-in-time attestation**, maintained by
review and (where live `checks` are declared) nightly re-probing, that a
specific `vendor/application/version` offers the identity capabilities named in
its `badge_types` in the product's free tier. It is **not**:

- a security audit or code review of the product;
- an endorsement of the product's overall quality, fitness or support;
- a guarantee about any version, tier or time other than the one certified.

The [trust model](/docs/trust) describes exactly what a signature proves and what it
doesn't.

## No warranty, no liability

The site, the registry, the badges and the tooling are provided **"as is"**,
without warranty of any kind, express or implied. The Initiative and its
maintainers accept, to the maximum extent permitted by applicable law, no
liability for reliance on a certification, for an
erroneously issued, renewed, expired or revoked badge, for probe results, or
for the availability of this site. Certification decisions, including
revocations, are made in the open under the [governance](/docs/governance) rules and
may change at any time as facts change.

## Licenses

- **Code** (CLI, site, workflows, schema tooling):
  [Apache-2.0](https://github.com/openauthcert/openauthcert/blob/main/LICENSE).
- **Badge images, mark and name**: not covered by the code license — display is
  governed by the [badge usage policy](/docs/badge-usage).
- **Registry data** (the badge and vendor JSON files under `registry/`, and
  the probe evidence on the `evidence-data` branch): licensed under
  [CC&nbsp;BY&nbsp;4.0](https://creativecommons.org/licenses/by/4.0/), to the
  extent we hold rights in it. Probe evidence may quote material captured from
  vendors' own endpoints and pages — rights in that material remain with its
  owners and the CC license does not cover it, nor does it grant any trademark
  rights in vendor names. You may copy, republish and build on the data —
  dashboards, package-manager integrations, research — provided you credit
  **OpenAuthCert** (openauthcert.org) as the source and indicate any changes.
  Attribution does not imply endorsement, and republished copies do not carry
  the live registry's status updates: always verify against the signed
  originals.

## Content and takedowns

Registry content is maintained through public pull requests under
[governance](/docs/governance). Disputes about certification decisions —
revocations and denials — follow the process in
[governance: disputes and appeals](/docs/governance#disputes-and-appeals).
Disputes about content and takedown requests (copyright and the like) follow
GitHub's content policies and DMCA process, since the registry is hosted on
GitHub; you can also [open an issue](/contact).

## Changes

These terms change only via public pull request, so their full history is
auditable in the repository.
