<script setup>
import { onMounted, ref } from 'vue'
import { api } from '@/api/http.js'
import Icon from '@/components/base/Icon.vue'
import SourceCredit from '@/components/layout/SourceCredit.vue'
import { titleFor } from './guide.js'
const articles = ref([])
const error = ref('')
onMounted(async () => {
  try { articles.value = (await api('/articles')).data } catch (err) { error.value = err.message }
})
</script>
<template>
  <main id="main" class="wrap section guide-index">
    <header><h1>新手指南</h1><RouterLink class="btn btn-primary" to="/care/checklist">準備清單</RouterLink></header>
    <section class="quick-care" aria-label="每天照顧重點">
      <strong>每天看三件事</strong>
      <ul><li>換清水，拿走剩下的鮮食。</li><li>看溫度計，避開直曬和冷風。</li><li>等牠睡醒，留意食慾和活動。</li></ul>
      <a href="https://www.bluecross.org.uk/advice/hamster/hamster-care" target="_blank" rel="noopener">Blue Cross 照護資料 ↗</a>
    </section>
    <p v-if="error" class="banner">{{ error }}</p>
    <div v-else class="guide-columns">
      <section v-for="([name,icon],i) in [['接回家前','home'],['日常照顧','heart']]" :key="name" class="panel">
        <h2><Icon :name="icon" :size="26"/>{{ name }}</h2>
        <div class="chapter-list">
          <RouterLink v-for="a in articles.filter(a=>Number(a.chapter>5)===i)" :key="a.slug" class="guide-row" :to="'/care/'+a.slug">
            <span>{{ String(a.chapter).padStart(2,'0') }}</span>{{ titleFor(a) }}
            <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="m6 4 5 5-5 5" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </RouterLink>
        </div>
      </section>
    </div>
    <SourceCredit />
  </main>
</template>
<style scoped>
.quick-care{margin:16px 0 22px;padding:16px 20px;background:var(--c-accent-soft);border-radius:18px}
.quick-care ul{display:flex;gap:8px 28px;flex-wrap:wrap;margin:6px 0;padding:0;list-style:none;font-size:15px}
.quick-care li::before{content:'✓ ';font-weight:800}
.quick-care a{font-size:12px;color:inherit}
@media(max-width:650px){.quick-care ul{display:grid;gap:4px}}

.guide-index{width:min(calc(100% - 32px),970px);max-width:970px;padding-block:22px 110px}
header,h2,.guide-row{display:flex;align-items:center;gap:12px}
header{justify-content:space-between;margin-bottom:20px}
h1,h2{margin:0}
h1{font-size:clamp(26px,4vw,40px)}
h2{font-size:21px;padding:6px 9px 14px}
.guide-columns{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:22px}
section.panel{padding:18px;--badge:var(--c-orange-100)}
section.panel+section{--badge:var(--c-sage-100)}
.guide-row{min-height:55px;padding:8px 10px;text-decoration:none;font-size:17px;font-weight:650;color:var(--c-brown);border-radius:14px}
.guide-row:hover{background:var(--c-cream)}
.guide-row span{display:grid;place-items:center;background:var(--badge);font-size:14px;font-weight:750;width:34px;height:34px;border-radius:12px}
.guide-row svg{margin-left:auto;color:var(--c-muted)}
@media(max-width:700px){.guide-columns{grid-template-columns:1fr;gap:12px}section.panel{padding:12px}.guide-row{min-height:47px;padding:5px 8px}h2{padding-bottom:6px}}
</style>
