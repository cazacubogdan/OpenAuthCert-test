<script setup lang="ts">
import { withBase } from 'vitepress'
import { GITHUB_REPO_URL } from '../site-config'
const year = new Date().getFullYear()
</script>

<template>
  <footer class="oac-footer">
    <div class="oac-footer__inner">
      <div class="oac-footer__col oac-footer__brand">
        <p class="oac-footer__logo">
          <a :href="withBase('/')" class="oac-footer__home" aria-label="OpenAuthCert home">
            <img :src="withBase('/favicon.svg')" alt="" width="28" height="28" />
            <strong>OpenAuthCert</strong>
          </a>
        </p>
        <p class="oac-footer__tag">
          Signed, verifiable certifications for free &amp; open SSO — LDAP, OIDC, SAML.
        </p>
        <p class="oac-footer__legal">
          © {{ year }} OpenAuthCert Initiative ·
          <a :href="`${GITHUB_REPO_URL}/blob/main/LICENSE`" rel="noopener">Apache-2.0 licensed</a>
        </p>
      </div>
      <div class="oac-footer__col">
        <p class="oac-footer__title">Navigate</p>
        <ul>
          <li><a :href="withBase('/registry')">Badge registry</a></li>
          <li><a :href="withBase('/verify')">Verify a badge</a></li>
          <li><a :href="withBase('/docs/spec')">Specification</a></li>
          <li><a :href="withBase('/apply')">Apply</a></li>
          <li><a :href="withBase('/docs/')">Documentation</a></li>
          <li><a :href="withBase('/about')">About</a></li>
        </ul>
      </div>
      <div class="oac-footer__col">
        <p class="oac-footer__title">Project</p>
        <ul>
          <li><a :href="withBase('/docs/governance')">Governance</a></li>
          <li><a :href="withBase('/donate')">Support us</a></li>
          <li><a :href="withBase('/docs/trust')">Trust model</a></li>
          <li><a :href="withBase('/terms')">Terms of use</a></li>
          <li><a :href="withBase('/docs/badge-usage')">Badge usage</a></li>
          <li><a :href="withBase('/privacy')">Privacy</a></li>
          <li><a :href="withBase('/contact')">Contact</a></li>
          <li><a :href="GITHUB_REPO_URL" rel="noopener">GitHub</a></li>
          <li>
            <a
              href="https://github.com/sponsors/openauthcert"
              rel="noopener"
              class="oac-footer__sponsor"
            >Sponsor <span aria-hidden="true">♥</span></a>
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.oac-footer {
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  margin-top: 3rem;
}
.oac-footer__inner {
  max-width: 1152px;
  margin: 0 auto;
  padding: 2.25rem 1.5rem 2.5rem;
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 2rem;
}
@media (max-width: 719px) {
  .oac-footer__inner {
    grid-template-columns: 1fr;
    gap: 1.25rem;
  }
}
.oac-footer__logo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}
.oac-footer__tag {
  margin: 0 0 0.75rem;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  max-width: 34ch;
}
.oac-footer__legal {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 0.85rem;
}
.oac-footer__legal a {
  color: var(--vp-c-text-2);
  text-decoration: underline;
}
.oac-footer__title {
  margin: 0 0 0.6rem;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--vp-c-text-2);
}
.oac-footer__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.oac-footer__col li {
  margin: 0.35rem 0;
}
.oac-footer__col a {
  color: var(--vp-c-text-1);
  font-size: 0.92rem;
  text-decoration: none;
}
.oac-footer__col a:hover {
  color: var(--vp-c-brand-1);
}
.oac-footer__sponsor span {
  color: #db61a2; /* GitHub Sponsors pink, works on light + dark bg-soft */
}
.oac-footer__home {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: inherit !important;
  text-decoration: none !important;
}
</style>
