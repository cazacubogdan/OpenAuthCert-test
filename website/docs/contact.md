---
title: Contact
description: Contact the OpenAuthCert Initiative — structured GitHub forms for compliance reports, applications, questions and security issues.
---

# Contact

Everything runs through **GitHub** — structured forms, public threads, full history.
No email addresses to leak, no third-party form processors.

<div class="contact-grid">

<div class="contact-card">
  <span class="contact-card__icon">🛡️</span>
  <a class="contact-card__title" href="https://github.com/openauthcert/openauthcert/issues/new?template=report-noncompliance.yml">Report a compliance problem</a>
  <p>A certified product moved the feature behind a paywall, or a badge looks wrong.
  Where the badge declares live endpoints, a bot immediately re-probes them and posts
  the result on your report; maintainers review either way.</p>
</div>

<div class="contact-card">
  <span class="contact-card__icon">📥</span>
  <a class="contact-card__title" href="https://github.com/openauthcert/openauthcert/issues/new?template=application-help.yml">Help with an application</a>
  <p>Stuck preparing the badge JSON, the evidence or the PR? Ask here — answers help
  the next applicant too. The process itself is on the <a href="./apply">apply page</a>.</p>
</div>

<div class="contact-card">
  <span class="contact-card__icon">❓</span>
  <a class="contact-card__title" href="https://github.com/openauthcert/openauthcert/issues/new?template=question.yml">General question</a>
  <p>Anything about the project, the spec, governance or the registry that isn't
  covered by the <a href="./docs/faq">FAQ</a> or the rest of the <a href="./docs/">documentation</a>.</p>
</div>

<div class="contact-card">
  <span class="contact-card__icon">🔒</span>
  <a class="contact-card__title" href="https://github.com/openauthcert/openauthcert/security/advisories/new">Security issue (private)</a>
  <p>Vulnerabilities in the tooling, the workflows or the signing setup go through
  GitHub's <em>private</em> vulnerability reporting — visible only to maintainers
  until fixed.</p>
</div>

</div>

::: tip Public by design
Issue threads are public (that's the point — decisions stay auditable). The one
private channel is security reporting above. Applications and registry changes are
[pull requests](/apply), not issues.
:::

Browse everything that's already open:
[all open issues](https://github.com/openauthcert/openauthcert/issues).

<style>
.contact-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  margin: 1.5rem 0;
}
/* Equal-height cards only when they sit side by side; in the single-column
   phone layout each card hugs its content. */
@media (min-width: 640px) {
  .contact-grid {
    grid-auto-rows: 1fr;
  }
}
.contact-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 1rem 1.25rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: var(--oac-radius);
  background: var(--vp-c-bg-soft);
  transition: border-color 0.2s;
}
.contact-card:hover {
  border-color: var(--vp-c-brand-1);
}
.contact-card__title {
  font-weight: 600;
  color: var(--vp-c-text-1) !important;
  text-decoration: none !important;
}
.contact-card__title:hover {
  color: var(--vp-c-brand-1) !important;
}
.contact-card__icon {
  font-size: 1.4rem;
  display: block;
  margin-bottom: 0.35rem;
}
.contact-card p {
  margin: 0.4rem 0 0;
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}
</style>
