---
title: Verify a badge
description: Verify any OpenAuthCert badge's Ed25519 signature and lifecycle status directly in your browser — nothing is uploaded anywhere.
---

<script setup lang="ts">
import VerifyForm from './.vitepress/theme/components/VerifyForm.vue'
// The samples are imported from the registry at build time, so they can never
// drift from the real signed entry (a re-sign/rotation updates them automatically).
import exampleRaw from '../../registry/badge-registry/acme-cloud/cloud-sso/1.0.0.json?raw'
const validSample = exampleRaw.trim()
const tampered = JSON.parse(exampleRaw)
tampered.notes = 'TAMPERED: one character of this badge was changed after signing.'
const tamperedSample = JSON.stringify(tampered, null, 2)
</script>

# Verify a badge

A certification is a point-in-time attestation of free-tier identity support — not an
endorsement, security audit or guarantee ([terms](/terms)).

Paste a badge JSON document to check its **Ed25519 signature** and its **lifecycle
status** (certified / expired / revoked). Verification runs entirely in your browser
with the Web Crypto API — no data leaves this page.

## Verify now

<VerifyForm />

::: tip Public key
Verification uses the Initiative's public key, published at
<a href="./public_key.pem" download><code>/public_key.pem</code></a>. Pin it in your own
pipelines for automated checks.
:::

::: details ✅ Sample that verifies (the registry's real example entry — paste it above)
This is the live signed entry, embedded at build time, so the signature always
matches the current trust root.

<pre class="sample-json"><code>{{ validSample }}</code></pre>
:::

::: details ❌ Sample that fails (the same badge, tampered after signing)
One field was changed after the Initiative signed — exactly what verification
exists to catch. Paste it above and watch it fail.

<pre class="sample-json"><code>{{ tamperedSample }}</code></pre>
:::

<style scoped>
.sample-json {
  background: var(--vp-code-block-bg);
  border-radius: 8px;
  padding: 1rem 1.25rem;
  overflow-x: auto;
  font-size: 0.8rem;
  line-height: 1.6;
}
</style>

## How verification works

1. The badge JSON is parsed and the `digital_signature` field is set aside.
2. The remaining payload is **canonicalized**: keys recursively sorted (code-unit
   order), arrays kept in order, compact separators, raw UTF-8.
3. The Initiative's public key is imported via the Web Crypto API.
4. The Ed25519 signature is checked against the canonical bytes.
5. If the signature holds, the **lifecycle** is evaluated too: a certified badge past
   its `expires_at` reports as *expired*; a revoked badge reports as *revoked*.

A valid signature proves authenticity of the document — the lifecycle check reads the
status *inside* it. The [registry](/registry) is authoritative for current status: a
revoked badge's pre-revocation copy still verifies cryptographically, which is why the
verifier cross-checks the registry entry. Both matter; see the
[trust model](/docs/trust).

## Verify from the command line

```bash
# From a checkout of the registry repository:
pnpm install && pnpm build
node packages/cli/dist/cli.js verify \
  registry/badge-registry/acme-cloud/cloud-sso/1.0.0.json \
  --pub specs/badge-spec/public.pem
```

If a result surprises you, compare the badge against its [registry entry](/registry) —
the repository is the source of truth.
