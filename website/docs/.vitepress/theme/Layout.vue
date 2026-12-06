<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { withBase } from 'vitepress'
import SiteFooter from './components/SiteFooter.vue'

const { Layout } = DefaultTheme
</script>

<template>
  <Layout>
    <!-- Branded 404: the default slot prerenders empty without JS. -->
    <template #not-found>
      <div class="oac-notfound">
        <p class="oac-notfound__code">404</p>
        <h1>This page is not in the registry.</h1>
        <p>
          The address may have moved — everything worth finding is one click
          away:
        </p>
        <p class="oac-notfound__links">
          <a class="oac-btn" :href="withBase('/')">Home</a>
          <a class="oac-btn secondary" :href="withBase('/registry')">Browse the registry</a>
          <a class="oac-btn secondary" :href="withBase('/docs/')">Documentation</a>
        </p>
      </div>
    </template>
    <template #layout-bottom>
      <SiteFooter />
    </template>
  </Layout>
</template>

<style scoped>
.oac-notfound {
  max-width: 640px;
  margin: 0 auto;
  padding: 96px 24px 128px;
  text-align: center;
}
.oac-notfound__code {
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: var(--vp-c-brand-1);
  margin: 0 0 0.5rem;
}
.oac-notfound h1 {
  font-size: 1.6rem;
  font-weight: 700;
  margin: 0 0 0.75rem;
}
.oac-notfound__links {
  display: flex;
  gap: 0.75rem;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 1.5rem;
}
</style>
