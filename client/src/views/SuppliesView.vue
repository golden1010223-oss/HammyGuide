<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '@/api/http.js'
import SpeciesPicker from '@/components/base/SpeciesPicker.vue'

const route = useRoute()
const products = ref([])
const species = ref([])
const speciesSlug = ref('')
const detail = ref(null)
const compared = ref([])
const diameter = ref(28)
const error = ref('')

const current = computed(() => species.value.find((item) => item.slug === speciesSlug.value) || null)
const wheelNote = computed(() => {
  const wheel = current.value?.husbandry?.wheelDiameterCm
  if (!wheel) return '先選品種。'
  if (wheel.minimum == null) return wheel.unknownDetail || '這個品種沒有查到專屬直徑。'
  const pass = diameter.value >= wheel.minimum
  const alts = (wheel.alternates || []).map((alt) => `${alt.label} ${alt.op === 'gt' ? '大於' : '至少'} ${alt.cm} cm`).join('；')
  return `${pass ? '達到' : '低於'}本站採用的 ${wheel.minimum} cm。${alts ? `其他來源：${alts}。達到較低數字不會被算成通過。` : ''}`
})

async function load() {
  error.value = ''
  try {
    const query = speciesSlug.value ? `?species=${speciesSlug.value}` : ''
    products.value = (await api(`/products${query}`)).data
  } catch (err) {
    error.value = err.message
  }
}

async function open(slug) {
  detail.value = (await api(`/products/${slug}`)).data
}

function toggleCompare(slug) {
  if (compared.value.includes(slug)) compared.value = compared.value.filter((item) => item !== slug)
  else if (compared.value.length < 3) compared.value = [...compared.value, slug]
}

const comparedRows = computed(() => products.value.filter((item) => compared.value.includes(item.slug)))

watch(speciesSlug, load)
watch(() => route.params.slug, (slug) => { if (slug) open(slug) })
onMounted(async () => {
  species.value = (await api('/species')).data
  await load()
  if (route.params.slug) open(route.params.slug)
})
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">Supplies</p>
    <h1>用品怎麼挑</h1>
    <p class="banner">先看挑選原則，再到 <a href="/actions.html#library">3D 用品圖鑑 ↗</a> 看模型與尺寸。</p>
    <div class="field">依品種過濾
      <SpeciesPicker v-model="speciesSlug" allow-all all-label="全部" />
    </div>
    <div class="panel" style="padding:14px;margin:12px 0">
      <h2 style="font-size:20px">跑輪直徑檢查</h2>
      <label class="field">直徑 cm <input v-model.number="diameter" type="number" min="1" max="80" /></label>
      <p>{{ wheelNote }}</p>
    </div>
    <p v-if="error" class="banner">{{ error }}</p>
    <div class="supply-grid">
      <article v-for="item in products" :key="item.slug" class="panel" style="padding:14px">
        <h2 style="font-size:22px">{{ item.name }}</h2>
        <p>{{ item.purpose }}</p>
        <p>價格：未收錄</p>
        <p style="display:flex;gap:8px">
          <button class="btn btn-soft btn-sm" type="button" @click="open(item.slug)">選購條件</button>
          <button class="btn btn-ghost btn-sm" type="button" :aria-pressed="compared.includes(item.slug)" @click="toggleCompare(item.slug)">比較</button>
        </p>
      </article>
    </div>
    <section v-if="comparedRows.length" style="margin-top:18px">
      <h2>最多比較三種類型</h2>
      <div class="supply-grid">
        <article v-for="item in comparedRows" :key="item.slug" class="panel" style="padding:14px">
          <h3>{{ item.name }}</h3>
          <p>{{ item.purpose }}</p>
          <p v-for="tip in item.buyingTips" :key="tip.text">{{ tip.text }}</p>
        </article>
      </div>
    </section>
    <aside v-if="detail" class="drawer" role="dialog" aria-label="用品類型">
      <button class="btn btn-ghost btn-sm" type="button" @click="detail = null">關閉</button>
      <h2>{{ detail.name }}</h2>
      <p>{{ detail.purpose }}</p>
      <p v-for="tip in detail.buyingTips" :key="tip.text">{{ tip.text }}
        <small v-if="tip.sources?.length">（{{ tip.sources.map((source) => source.code).join(' ') }}）</small>
      </p>
    </aside>
    <div v-if="detail" class="drawer-back" @click="detail = null" />
  </main>
</template>
