<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '@/api/http.js'
import PhotoFrame from '@/components/base/PhotoFrame.vue'
import SourceCredit from '@/components/layout/SourceCredit.vue'
import SpeciesGuide from '@/components/base/SpeciesGuide.vue'

import { brief, titleFor } from './guide.js'

const route = useRoute()
const expanded = ref(false)
const article = ref(null)
const list = ref([])
const species = ref([])
const selected = ref('all')
const error = ref('')
const open = ref({})
const progress = ref(0)
const temp = ref(20)

const names = { syrian: '黃金鼠', campbell: '一線鼠', 'winter-white': '三線鼠', roborovski: '老公公鼠', all: '全部' }
const speciesOrder = ['syrian', 'winter-white', 'campbell', 'roborovski']
const speciesRows = computed(() => [...species.value].filter((item) => item.slug !== 'chinese').sort((a, b) => speciesOrder.indexOf(a.slug) - speciesOrder.indexOf(b.slug)))

const blocks = computed(() => (article.value?.blocks || []).filter((block) => {
  if (!block.speciesOnly?.length || selected.value === 'all') return true
  return block.speciesOnly.includes(selected.value)
}))

function tempMood(value) {
  if (value < 16) return '偏冷。PDSA 提醒過冷可能進入 torpor。'
  if (value <= 21) return '落在 PDSA 的 18–21°C 裡，或非常接近。'
  if (value <= 27) return '高於 PDSA 的 21°C，仍在臺北市指南的 18–27°C。'
  if (value <= 30) return '接近台灣愛鼠協會說的上限。'
  return '超過 30°C。來源提醒過熱有中暑風險。'
}

async function load(slug) {
  error.value = ''
  article.value = null
  try {
    const [one, all, spec] = await Promise.all([
      api(`/articles/${slug}`),
      list.value.length ? Promise.resolve({ data: list.value }) : api('/articles'),
      slug === 'species' ? api('/species') : Promise.resolve({ data: [] }),
    ])
    article.value = one.data
    list.value = all.data
    species.value = spec.data
    api(`/articles/${slug}/view`, { method: 'POST' }).catch(() => {})
  } catch (err) {
    error.value = err.message
  }
}

function onScroll() {
  const node = document.getElementById('article-body')
  if (!node) return
  const rect = node.getBoundingClientRect()
  const total = node.offsetHeight - window.innerHeight
  progress.value = Math.min(100, Math.max(0, ((-rect.top + 80) / Math.max(total, 1)) * 100))
}

onMounted(()=>load(route.params.slug))
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <main id="main" class="section">
    <div class="meter" style="position:sticky;top:72px;z-index:5"><span :style="{ width: progress + '%', transform: 'none' }" /></div>
    <div class="wrap reading">
      <nav class="chapter-nav">
        <RouterLink to="/care">‹ 指南</RouterLink>
        <select v-if="list.length" :value="route.params.slug" aria-label="切換章節" @change="$router.push('/care/'+$event.target.value)">
          <option v-for="item in list" :key="item.slug" :value="item.slug">{{ item.chapter }} · {{ titleFor(item) }}</option>
        </select>
        <RouterLink to="/care/checklist">清單</RouterLink>
      </nav>
      <article v-if="article" id="article-body" class="prose">
        <div class="chapter-head">
          <h1>{{ titleFor(article) }}</h1>
          <button v-if="blocks.some(b=>b.type==='paragraph' && brief(b.content)!==b.content)" class="chip" type="button" :aria-pressed="expanded" @click="expanded=!expanded">{{ expanded?'看重點':'讀全文' }}</button>
        </div>
        <p v-if="expanded || article.slug==='temperature'">{{ article.summary }}</p>
        <div v-if="article.slug === 'species'" class="panel" style="padding:14px;overflow:auto">
          <h2>黃金鼠與侏儒，差在哪裡</h2>
          
          <table>
            <thead>
              <tr><th>品種</th><th>跑輪（本站採用）</th><th>底面積通過線</th><th>沙浴</th></tr>
            </thead>
            <tbody>
              <tr v-for="item in speciesRows" :key="item.slug">
                <td>{{ item.names.zhTW[0] }}<br /><small>{{ item.scientificName }}</small></td>
                <td>{{ item.husbandry.wheelDiameterCm.minimum ? `至少 ${item.husbandry.wheelDiameterCm.minimum} cm` : '資料不足' }}</td>
                <td>{{ item.husbandry.floorAreaCm2.minimum.toLocaleString('zh-TW') }} cm²</td>
                <td>{{ item.husbandry.sandBath === 'recommended' ? '黃金鼠資料建議有' : '沒有當成必要項' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <SpeciesGuide v-if="route.params.slug === 'species'" />
        <div v-if="article.blocks.some(b=>b.speciesOnly?.length)" class="chip-row" role="group" aria-label="品種">
          <button v-for="key in ['all', 'syrian', 'winter-white', 'campbell', 'roborovski']" :key="key" class="chip" type="button" :aria-pressed="selected === key" @click="selected = key">{{ names[key] }}</button>
        </div>
        <template v-for="(block, index) in blocks" :key="index">
          <p v-if="block.type === 'paragraph'">{{ expanded ? block.content : brief(block.content) }} <template v-if="expanded"><sup v-for="code in block.sourceCodes" :key="code">{{ code }} </sup></template></p>
          <p v-else-if="block.type === 'tip'" class="banner">{{ block.content }}</p>
          <p v-else-if="block.type === 'warning'" class="banner banner-hot">{{ block.content }}</p>
          <PhotoFrame v-else-if="block.type === 'photo'" :id="block.content.photoId" :caption="block.content.caption" sizes="(max-width: 800px) 100vw, 640px" />
          <div v-else-if="block.type === 'conflict'" class="conflict">
            <h3>{{ block.content.title }}</h3>
            <details><summary>比較各來源</summary><p v-for="row in block.content.rows" :key="row.value">{{ row.value }}（{{ row.sources.join('、') }}）</p></details>
            <p>{{ block.content.note }}</p>
          </div>
          <div v-else-if="block.type === 'temperature'" class="panel" style="padding:16px">
            <label class="field">室溫大約 {{ temp }}°C
              <input v-model.number="temp" type="range" min="10" max="35" />
            </label>
            <p>{{ tempMood(temp) }}</p>
            <p v-for="range in block.content.ranges" :key="range.label">{{ range.label }}：{{ range.min }}–{{ range.max }}°C（{{ range.sources.join('、') }}）</p>
            <p>{{ block.content.coldNote }}</p>
            <p>{{ block.content.heatNote }}</p>
            <p>{{ block.content.humidity }}</p>
          </div>
          <div v-else-if="block.type === 'myths'" class="supply-grid">
            <button v-for="(myth, mythIndex) in block.content" :key="myth.myth" class="flip" :class="{ 'is-flipped': open[mythIndex] }" type="button" @click="open[mythIndex] = !open[mythIndex]">
              <span class="flip-inner">
                <span class="face face-front"><strong>迷思</strong><span>{{ myth.myth }}</span></span>
                <span class="face face-back"><strong>解答</strong><span>{{ myth.fact }}</span><small>{{ myth.sourceCodes.join(' ') }}</small></span>
              </span>
            </button>
          </div>
        </template>
        <details v-if="article.sources?.length"><summary>參考來源</summary>
          <a v-for="source in article.sources" :key="source.code" :href="source.url" target="_blank" rel="noopener">{{ source.code }} {{ source.organization }}</a>
        </details>
        <SourceCredit />
      </article>
      <p v-else-if="error" class="banner">{{ error }}</p>
      <p v-else>載入中…</p>
    </div>
  </main>
</template>

<style scoped>
.reading{width:min(calc(100% - 32px),780px);padding-bottom:96px}
.chapter-nav,.chapter-head{display:flex;align-items:center;gap:12px;justify-content:space-between}
.chapter-nav a{white-space:nowrap;font-weight:650}
.chapter-nav select{min-width:0;max-width:62%;color:var(--c-brown);border:1px solid var(--c-line);background:var(--c-surface);padding:8px 12px;border-radius:14px}
.chapter-head{margin-block:24px 12px}
.chapter-head h1{margin:0;font-size:clamp(25px,4vw,38px)}
.chapter-head button{flex:none}
details{margin:16px 0}
summary{cursor:pointer;color:var(--c-caramel-700);font-weight:700}
details a{display:block;padding:4px 0}
</style>