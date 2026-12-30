<script setup>
import { computed, ref } from 'vue'
import { clinicPages, clinicRegions, clinics } from '@/data/clinics.js'
import GlideTrack from '@/components/base/GlideTrack.vue'
import SourceCredit from '@/components/layout/SourceCredit.vue'

const region = ref('全部')
const kind = ref('all')
const query = ref('')
const shown = computed(() => clinics.filter((item) => {
  const regionOk = region.value === '全部' || item.region === region.value
  const kindOk = kind.value === 'all' || item.kind === kind.value
  const text = `${item.name}${item.address}${item.phone}`
  return regionOk && kindOk && text.includes(query.value.trim())
}))
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">Taiwan only</p>
    <h1>就醫資訊</h1>
    <p class="banner">急症請立即就醫。就診前先電話確認有沒有看倉鼠。</p>
    <p class="banner">來源：Rodents Care。名單可能過期。</p>
    <GlideTrack class="seg" role="group" aria-label="醫院類型" :watch-key="kind">
      <button type="button" :aria-pressed="kind === 'all'" @click="kind = 'all'">全部</button>
      <button type="button" :aria-pressed="kind === 'general'" @click="kind = 'general'">一般動物醫院</button>
      <button type="button" :aria-pressed="kind === 'exotic'" @click="kind = 'exotic'">特寵醫院</button>
    </GlideTrack>
    <p class="chip-row clinic-sources">
      <a v-for="page in clinicPages" :key="page.href" class="chip" :href="page.href" target="_blank" rel="noopener">{{ page.label }}原頁</a>
    </p>
    <div class="chip-row">
      <button class="chip" :aria-pressed="region === '全部'" type="button" @click="region = '全部'">全部</button>
      <button v-for="item in clinicRegions" :key="item" class="chip" :aria-pressed="region === item" type="button" @click="region = item">{{ item }}</button>
    </div>
    <label class="field">搜尋名稱或地址
      <input v-model="query" type="search" placeholder="例如 臺中">
    </label>
    <p class="caption">{{ shown.length }} 間</p>
    <div class="clinic-list">
      <article v-for="item in shown" :key="item.name + item.phone" class="panel clinic-card">
        <p class="kicker">{{ item.region }} · {{ item.kind === 'exotic' ? '特寵醫院' : '一般動物醫院' }}</p>
        <h2>{{ item.name }}</h2>
        <p>{{ item.phone }}</p>
        <p>{{ item.address }}</p>
        <p><a :href="item.source" target="_blank" rel="noopener">資訊來源：Rodents Care</a></p>
      </article>
    </div>
    <p v-if="!shown.length" class="empty">這個地區或關鍵字沒有對到名單。</p>
    <SourceCredit />
  </main>
</template>
