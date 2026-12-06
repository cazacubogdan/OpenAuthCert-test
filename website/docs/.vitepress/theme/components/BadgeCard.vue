<script setup lang="ts">
import { computed } from 'vue'
import { statusSvgUrl, registryDeepLink } from '@openauthcert/core/browser'
import { GITHUB_REPO_URL, SITE_URL } from '../site-config'
import type { Badge } from '../../registry'
import EvidenceLinks from './EvidenceLinks.vue'

const props = defineProps<{
  badge: Badge
  /** Compact rendering for the home page: no embed panel, evidence or notes. */
  compact?: boolean
}>()

/**
 * Per-capability verification method, shown next to each certified claim so a
 * badge never implies more than was verified:
 *  - SSO-IdP (its own discovery document) and SAML-SP (its own SP metadata)
 *    with a matching live check → re-tested by the nightly probe;
 *  - OIDC (RP role — a discovery document is the IdP's artifact, not the
 *    product's), LDAP and Multi-IdP are review-verified by policy, at
 *    issuance AND renewal.
 */
const TYPE_LABELS: Record<string, string> = {
  'free-oidc-support': 'OIDC',
  'free-saml-support': 'SAML',
  'free-ldap-support': 'LDAP',
  'free-sso-idp': 'SSO IdP',
  'multi-idp-ready': 'Multi-IdP',
}
const typeClaims = computed(() => {
  const checks = props.badge.checks ?? {}
  return (props.badge.badge_types ?? []).map((t) => {
    let probe = false
    if (t === 'free-sso-idp') probe = !!checks.oidc_discovery
    if (t === 'free-saml-support') probe = !!checks.saml_metadata
    // free-oidc-support / free-ldap-support / multi-idp-ready:
    // review-verified by policy.
    return { type: t, label: TYPE_LABELS[t] ?? t, probe }
  })
})

const reviewLine = computed(() => props.badge.review)
const reviewIsHuman = computed(
  () => !!reviewLine.value && !reviewLine.value.by.endsWith('-automation'),
)
const reviewPrUrl = computed(() =>
  reviewLine.value?.pr ? `${GITHUB_REPO_URL}/pull/${reviewLine.value.pr}` : undefined,
)

const issued = computed(() =>
  props.badge.issued_at ? formatDate(props.badge.issued_at) : undefined,
)
const expires = computed(() =>
  props.badge.expires_at ? formatDate(props.badge.expires_at) : undefined,
)
const revoked = computed(() =>
  props.badge.revoked_at ? formatDate(props.badge.revoked_at) : undefined,
)

const jsonUrl = computed(() => `${GITHUB_REPO_URL}/blob/main/${props.badge.path}`)
const badgeImg = computed(() => statusSvgUrl(props.badge, SITE_URL))
const badgeImgWhite = computed(() => statusSvgUrl(props.badge, SITE_URL, 'white'))
const registryUrl = computed(() => registryDeepLink(props.badge, SITE_URL))

const embedMarkdown = computed(
  () => `[![OpenAuthCert](${badgeImg.value})](${registryUrl.value})`,
)
const embedHtml = computed(
  () => `<a href="${registryUrl.value}"><img src="${badgeImg.value}" alt="OpenAuthCert status"></a>`,
)
const widgetSnippet = computed(
  () =>
    `<div data-openauthcert\n` +
    `     data-vendor="${props.badge.vendor}"\n` +
    `     data-application="${props.badge.application}"\n` +
    `     data-version="${props.badge.version}"></div>\n` +
    `<script src="${SITE_URL}/embed.js" async><\/script>`,
)

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date)
}
</script>

<template>
  <article class="oac-card badge-card" :class="{ inactive: badge.effective !== 'certified' }">
    <header class="badge-card__header">
      <div>
        <component :is="compact ? 'h3' : 'h2'" class="badge-card__title">
          <a :href="registryUrl" class="badge-card__titlelink">
            <span class="vendor">{{ badge.vendorName ?? badge.vendor }}</span>
            <span class="sep">/</span>
            <span>{{ badge.application }}</span>
            <span v-if="badge.vendorName" class="badge-card__vendorid" title="Signed vendor id">{{ badge.vendor }}</span>
          </a>
        </component>
        <p class="badge-card__meta">
          v{{ badge.version }}
          <span v-if="badge.example" class="badge-card__example">Example</span>
          <span
            v-if="badge.submission === 'community'"
            class="badge-card__community"
            title="Submitted by a community member from public evidence — the vendor has not confirmed this entry and no domain challenge was run."
          >Community-submitted</span>
        </p>
        <p class="badge-card__claims">
          <span
            v-for="c in typeClaims"
            :key="c.type"
            class="badge-card__claim"
            :class="{ probe: c.probe }"
            :title="c.probe
              ? 'Re-tested every night by the compliance probe'
              : 'Verified by human review at issuance and renewal'"
          >
            {{ c.label }}
            <small>{{ c.probe ? 'probe · nightly' : 'review-verified' }}</small>
          </span>
        </p>
      </div>
      <span class="oac-status" :data-status="badge.effective">{{ badge.effective }}</span>
    </header>

    <p v-if="compact" class="badge-card__live">
      <a :href="registryUrl"><img
        :src="badgeImg"
        :alt="`OpenAuthCert ${badge.effective} badge for ${badge.vendor}/${badge.application}`"
        loading="lazy"
      /></a>
    </p>

    <dl class="badge-card__dates">
      <div v-if="issued">
        <dt>Issued</dt>
        <dd>{{ issued }}</dd>
      </div>
      <div v-if="badge.expires_at">
        <dt>{{ badge.effective === 'expired' ? 'Expired' : 'Expires' }}</dt>
        <dd>{{ expires }}</dd>
      </div>
      <div v-if="badge.revoked_at && badge.effective === 'revoked'">
        <dt>Revoked</dt>
        <dd>{{ revoked }}</dd>
      </div>
      <div v-if="reviewLine && !compact">
        <dt>Approved by</dt>
        <dd>
          <template v-if="reviewIsHuman">
            <a :href="`https://github.com/${reviewLine.by}`" rel="noopener" target="_blank">@{{ reviewLine.by }}</a>
          </template>
          <template v-else>{{ reviewLine.by }}</template>
          <a v-if="reviewPrUrl" :href="reviewPrUrl" rel="noopener" target="_blank" class="badge-card__reviewpr">PR #{{ reviewLine.pr }}</a>
        </dd>
      </div>
    </dl>

    <p v-if="badge.notes && !compact" class="badge-card__notes">{{ badge.notes }}</p>

    <EvidenceLinks v-if="!compact" :badge="badge" />

    <p v-if="!compact" class="badge-card__links">
      <a :href="jsonUrl" rel="noopener" target="_blank">View signed JSON ↗</a>
    </p>

    <details v-if="!compact" class="badge-card__embed">
      <summary>Embed this badge</summary>
      <p>
        A live status image — it flips to <em>expired</em> or <em>revoked</em> automatically.
        Clicking it opens this registry entry.
      </p>
      <div class="badge-card__variants">
        <span class="badge-card__variant badge-card__variant--light">
          <img :src="badgeImg" alt="OpenAuthCert status preview" />
        </span>
        <span class="badge-card__variant badge-card__variant--dark">
          <img :src="badgeImgWhite" alt="OpenAuthCert status preview, white variant" />
        </span>
      </div>
      <p class="badge-card__variant-hint">
        Two variants: the default (dark label) and a white one for dark pages —
        append <code>-white.svg</code> to the image URL, or set
        <code>data-variant="white"</code> on the widget.
      </p>
      <label>Markdown</label>
      <pre><code>{{ embedMarkdown }}</code></pre>
      <label>HTML</label>
      <pre><code>{{ embedHtml }}</code></pre>
      <label>Clickable widget (JS)</label>
      <pre><code>{{ widgetSnippet }}</code></pre>
    </details>
  </article>
</template>

<style scoped>
.badge-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  transition: border-color 0.2s;
}
.badge-card:hover {
  border-color: var(--vp-c-brand-1);
}
.badge-card__titlelink {
  color: inherit !important;
  text-decoration: none !important;
}
.badge-card__titlelink:hover {
  color: var(--vp-c-brand-1) !important;
}
.badge-card__live {
  margin: 0;
}
.badge-card__live img {
  display: block;
}
.badge-card.inactive {
  opacity: 0.92;
}
.badge-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}
.badge-card__title {
  margin: 0;
  font-size: 1.05rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  align-items: baseline;
}
.badge-card__title .vendor {
  font-weight: 700;
}
.badge-card__title .sep {
  color: var(--vp-c-text-3);
}
.badge-card__vendorid {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--vp-c-text-2);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  padding: 0 0.35rem;
}
.badge-card__reviewpr {
  margin-left: 0.45rem;
  font-weight: 500;
  font-size: 0.82rem;
}
.badge-card__meta {
  margin: 0.25rem 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.badge-card__community {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vp-c-text-2);
  border: 1px dashed var(--vp-c-text-3);
  border-radius: 999px;
  padding: 0.08rem 0.5rem;
}
.badge-card__example {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vp-c-brand-1);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 999px;
  padding: 0.08rem 0.5rem;
}
.badge-card__dates {
  display: flex;
  gap: 1.5rem;
  margin: 0;
}
.badge-card__dates dt {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.badge-card__dates dd {
  margin: 0.2rem 0 0;
  font-weight: 600;
  font-size: 0.92rem;
}
.badge-card__notes {
  margin: 0;
  padding: 0.6rem 0.8rem;
  border-left: 3px solid var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  border-radius: 0 8px 8px 0;
  color: var(--vp-c-text-2);
  font-size: 0.88rem;
}
.badge-card__links {
  margin: 0;
  font-size: 0.88rem;
}
.badge-card__embed {
  font-size: 0.88rem;
  border-top: 1px dashed var(--vp-c-divider);
  padding-top: 0.6rem;
}
.badge-card__embed summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.badge-card__embed label {
  display: block;
  margin-top: 0.5rem;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.badge-card__embed pre {
  margin: 0.25rem 0 0;
  padding: 0.5rem 0.75rem;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow-x: auto;
  font-size: 0.78rem;
}
.badge-card__embed img {
  margin-top: 0.5rem;
}
.badge-card__variants {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.25rem;
}
.badge-card__variant {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
}
.badge-card__variant img {
  margin-top: 0;
}
.badge-card__variant--light {
  background: #ffffff;
}
.badge-card__variant--dark {
  background: #0f172a;
}
.badge-card__variant-hint {
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
  margin: 0.25rem 0 0;
}
.badge-card__claims {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.4rem 0 0;
}
.badge-card__claim {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  font-size: 0.78rem;
  font-weight: 600;
}
.badge-card__claim small {
  font-weight: 400;
  color: var(--vp-c-text-2);
  font-size: 0.68rem;
}
.badge-card__claim.probe {
  border-color: color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent);
}
.badge-card__claim.probe small {
  color: var(--vp-c-brand-1);
}
</style>
