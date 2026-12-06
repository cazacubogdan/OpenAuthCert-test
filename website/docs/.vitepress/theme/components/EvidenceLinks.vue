<script setup lang="ts">
import { computed } from 'vue'
import { EVIDENCE_BRANCH_URL } from '../site-config'
import type { Badge } from '../../registry'

const props = defineProps<{ badge: Badge }>()

// Defense in depth on top of the schema's ^https:// pattern: never render a
// link with any other scheme (javascript:, data:, …) on this domain, and show
// the hostname so "Submitted evidence" can't hide where it points.
function httpsOnly(urls: string[]): { url: string; host: string }[] {
  const out: { url: string; host: string }[] = []
  for (const url of urls) {
    try {
      const u = new URL(url)
      if (u.protocol === 'https:') out.push({ url, host: u.hostname })
    } catch {
      /* unparsable: drop */
    }
  }
  return out
}
const external = computed(() => httpsOnly(props.badge.evidence_urls ?? []))
// Nightly probe evidence lives on the `evidence-data` branch (not on the
// site) — and only exists for badges that DECLARE checks; a dead link here
// would imply probe coverage that was never promised.
const hasChecks = computed(() => Object.keys(props.badge.checks ?? {}).length > 0)
const probeEvidenceUrl = computed(
  () => `${EVIDENCE_BRANCH_URL}/${props.badge.vendor}/${props.badge.application}`,
)
</script>

<template>
  <div class="evidence">
    <p class="evidence__title">Evidence</p>
    <ul class="evidence__list">
      <li v-for="(e, i) in external" :key="e.url">
        <a :href="e.url" rel="noopener nofollow" target="_blank"
          >Submitted evidence {{ i + 1 }} ({{ e.host }})&nbsp;↗</a
        >
      </li>
      <li v-if="hasChecks">
        <a :href="probeEvidenceUrl" rel="noopener" target="_blank">Nightly probe evidence&nbsp;↗</a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.evidence__title {
  margin: 0 0 0.25rem;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.evidence__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;
  font-size: 0.88rem;
}
</style>
