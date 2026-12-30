<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '@/api/http.js'
import { useChecklist } from '@/stores/checklist.js'
import { useSettings } from '@/stores/settings.js'

const items = ref([])
const error = ref('')
const checklist = useChecklist()
const settings = useSettings()
const groups = [
  ['beforeArrival', '到家前'],
  ['firstWeek', '到家第一週'],
  ['routine', '每日／每週'],
]
const total = computed(() => items.value.length)
const done = computed(() => items.value.filter((item) => checklist.isDone(item.key)).length)
const ratio = computed(() => (total.value ? done.value / total.value : 0))

async function burst() {
  if (settings.effectiveMotion === 'reduced') return
  const confetti = (await import('canvas-confetti')).default
  confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 }, colors: ['#F2A65A', '#8FAF91', '#E8CDAF', '#A66B45'] })
}

watch(ratio, (value, old) => {
  if (value === 1 && old < 1 && total.value) {
    checklist.celebrated = true
    burst()
  }
})

onMounted(async () => {
  try { items.value = (await api('/checklist')).data } catch (err) { error.value = err.message }
})
</script>

<template>
  <main id="main" class="wrap section">
    
    <h1>新手準備清單</h1>
    <p>進度自動存到這台裝置。</p>
    <svg class="ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill="none" stroke="#E8CDAF" stroke-width="4" />
      <circle cx="18" cy="18" r="15" fill="none" stroke="#8A5535" stroke-width="4" stroke-linecap="round" :stroke-dasharray="`${ratio * 94} 94`" transform="rotate(-90 18 18)" />
    </svg>
    <p>{{ done }} / {{ total }}（{{ Math.round(ratio * 100) }}%）</p>
    <p v-if="ratio === 1" class="banner">已完成準備清單。</p>
    <p v-if="error" class="banner">{{ error }}</p>
    <section v-for="[key, label] in groups" :key="key">
      <h2>{{ label }}</h2>
      <label v-for="item in items.filter((row) => row.group === key)" :key="item.key" class="panel" style="display:flex;gap:10px;padding:12px;margin-bottom:8px">
        <input type="checkbox" :checked="checklist.isDone(item.key)" @change="checklist.toggle(item.key)" />
        <span>{{ item.label }}</span>
      </label>
    </section>
  </main>
</template>
