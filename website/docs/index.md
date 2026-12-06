---
layout: home
title: OpenAuthCert — certified free & open SSO (OIDC, SAML, LDAP)
titleTemplate: false
description: OpenAuthCert certifies that software products offer free, paywall-free open-identity support — LDAP, OIDC, SAML — with Ed25519-signed, publicly verifiable badges.

hero:
  name: OpenAuthCert
  text: Free & open SSO, certified.
  tagline: Signed, verifiable certifications that identity essentials — LDAP, OIDC, SAML — stay free and out from behind enterprise paywalls.
  image:
    src: /favicon.svg
    alt: OpenAuthCert mark
  actions:
    - theme: brand
      text: Browse the registry
      link: /registry
    - theme: alt
      text: Verify a badge
      link: /verify
    - theme: alt
      text: Apply for certification
      link: /apply

features:
  - icon: ✍️
    title: Signed & offline-verifiable
    details: Every badge is an Ed25519-signed JSON document. Verify it in your browser, in CI, or fully offline against the Initiative's public key.
  - icon: 🔓
    title: The free-SSO attestation
    details: Each badge attests that the named identity capabilities — LDAP, OIDC, SAML — ship in the product's free tier. No "SSO tax", no enterprise paywall — and a badge never claims more than was certified.
  - icon: 📡
    title: Continuously re-checked
    details: A nightly probe re-tests every declared endpoint of certified badges. Seven consecutive failures — a full week — raise an automatic, publicly-reviewed revocation, so probe-backed badges can't quietly go stale.
  - icon: 🏛️
    title: Open governance
    details: The registry is a public Git repository. Every issuance, renewal and revocation is a reviewable commit carrying the re-signed, Ed25519-verified badge.
---

<script setup>
import { getAllBadges } from './.vitepress/registry'
import BadgeCard from './.vitepress/theme/components/BadgeCard.vue'
const latest = getAllBadges()
  .sort((a, b) => new Date(b.issued_at) - new Date(a.issued_at))
  .slice(0, 3)
</script>

## How it works

1. **A vendor applies** with evidence that LDAP, OIDC or SAML support is available in the product's free tier → [application process](/apply).
2. **Maintainers review; GitHub Actions signs.** Approved badges are signed with the Initiative's Ed25519 key — which never leaves the repository's secret store — and merged into the [public registry](/registry).
3. **Everyone can verify.** Badges carry a 12-month validity window, are [verifiable anywhere](/verify), and — where live `checks` are declared — are re-probed nightly. Expiry and revocation propagate automatically, including to badges embedded on vendor sites.

## Latest registry entries

<div class="home-latest">
  <BadgeCard v-for="b in latest" :key="b.slug" :badge="b" compact />
</div>

Browse, search and filter everything in the [registry](/registry) — and certified
vendors get copy-paste [embed snippets](/apply#show-your-badge) whose live badge
flips to *expired* or *revoked* on its own.

<style>
.home-latest {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  margin: 1rem 0 2rem;
}
</style>
