<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { gsap } from 'gsap'
import { Flip } from 'gsap/Flip'
import { api } from '@/api/http.js'
import PhotoFrame from '@/components/base/PhotoFrame.vue'
import SafetyBadge from '@/components/base/SafetyBadge.vue'
import SpeciesPicker from '@/components/base/SpeciesPicker.vue'

const route = useRoute()
const router = useRouter()
const foods = ref([])
const species = ref([])
const error = ref('')
const loading = ref(false)
const q = ref(route.query.q || '')
const categories = ref(String(route.query.category || '').split(',').filter(Boolean))
const safeties = ref(String(route.query.safety || '').split(',').filter(Boolean))
const speciesSlug = ref(route.query.species || '')
const detail = ref(null)
const flipped = ref({})
const grid = ref(null)
const ready = ref(false)

const categoryOptions = [
  ['staple', '主食'], ['grainSeed', '穀物與種子'], ['vegetable', '蔬菜'], ['fruit', '水果'],
  ['protein', '蛋白質'], ['treat', '零食'], ['unsafe', '不適合'],
]
const safetyOptions = [['safe', '適當'], ['caution', '注意'], ['avoid', '不適合'], ['unknown', '資料不足']]
let timer

const visible = computed(() => {
  const query = q.value.trim()
  if (!query) return foods.value
  const rank = (food) => {
    const name = food.name?.zhTW || ''
    const aliases = food.name?.aliases || []
    if (name === query || aliases.includes(query)) return 0
    if (name.startsWith(query)) return 1
    return 2
  }
  return [...foods.value].sort((a, b) => rank(a) - rank(b) || a.name.zhTW.localeCompare(b.name.zhTW, 'zh-Hant'))
})

function syncUrl() {
  const query = {}
  if (q.value) query.q = q.value
  if (categories.value.length) query.category = categories.value.join(',')
  if (safeties.value.length) query.safety = safeties.value.join(',')
  if (speciesSlug.value) query.species = speciesSlug.value
  if (route.params.slug) query.slug = undefined
  router.replace({ path: route.params.slug ? `/foods/${route.params.slug}` : '/foods', query })
}

async function load() {
  const motion = document.documentElement.dataset.motion
  const state = ready.value && motion !== 'reduced' && grid.value
    ? Flip.getState(grid.value.querySelectorAll('[data-flip-id]'))
    : null
  if (!ready.value) loading.value = true
  error.value = ''
  const params = new URLSearchParams()
  if (q.value) params.set('q', q.value)
  if (categories.value.length) params.set('category', categories.value.join(','))
  if (safeties.value.length) params.set('safety', safeties.value.join(','))
  if (speciesSlug.value) params.set('species', speciesSlug.value)
  params.set('limit', '80')
  try {
    foods.value = (await api(`/foods?${params.toString()}`)).data
    ready.value = true
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
  await nextTick()
  if (!state || !grid.value) return
  Flip.from(state, {
    duration: motion === 'lite' ? 0.2 : 0.28,
    ease: 'power2.out',
    absolute: true,
    stagger: 0,
    prune: true,
    onEnter: (els) => {
      gsap.fromTo(els, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.24, ease: 'power2.out', clearProps: 'opacity,transform' })
      setTimeout(() => gsap.set(els, { clearProps: 'all' }), 320)
    },
  })
}

function toggleCategory(id) {
  categories.value = categories.value.includes(id) ? categories.value.filter((item) => item !== id) : [...categories.value, id]
}
function toggleSafety(id) {
  safeties.value = safeties.value.includes(id) ? safeties.value.filter((item) => item !== id) : [...safeties.value, id]
}

async function openFood(slug) {
  detail.value = (await api(`/foods/${slug}`)).data
  if (route.params.slug !== slug) router.replace({ path: `/foods/${slug}`, query: route.query })
}

watch([categories, safeties, speciesSlug], () => { syncUrl(); load() }, { deep: true })
watch(q, () => {
  clearTimeout(timer)
  timer = setTimeout(() => { syncUrl(); load() }, 200)
})
watch(() => route.params.slug, (slug) => { if (slug) openFood(slug) })

onUnmounted(()=>clearTimeout(timer))
onMounted(async () => {
  const catalog=load()
  try { species.value=(await api('/species')).data } catch(err){error.value=err.message}
  await catalog
  if (route.params.slug) openFood(route.params.slug)
})
</script>

<template>
  <main id="main" class="wrap section">
    
    <h1>飲食百科</h1>
    <div class="food-hero">
      <PhotoFrame id="shubing-04" sizes="(max-width: 700px) 160px, 220px" />
      <p>只列來源點名的食物。</p>
    </div>
    <label class="field">搜尋食物
      <input v-model="q" type="search" placeholder="例如蘋果、葡萄、葵花籽" />
    </label>
    <div class="food-filters">
      <div class="chip-row">
        <button v-for="[id, label] in categoryOptions" :key="id" class="chip" type="button" :aria-pressed="categories.includes(id)" @click="toggleCategory(id)">{{ label }}</button>
      </div>
      <div class="chip-row">
        <button v-for="[id, label] in safetyOptions" :key="id" class="chip" type="button" :aria-pressed="safeties.includes(id)" @click="toggleSafety(id)">{{ label }}</button>
      </div>
      <div class="field">品種
        <SpeciesPicker v-model="speciesSlug" allow-all all-label="不特別指定" />
      </div>
    </div>
    <p v-if="error" class="banner">{{ error }} <button class="btn btn-ghost btn-sm" type="button" @click="load">重試</button></p>
    <p v-if="loading && !foods.length">載入中…</p>
    <p v-else-if="!visible.length" class="empty">找不到符合的食物。</p>
    <div v-show="visible.length" ref="grid" class="food-grid" style="margin-top:16px">
      <article v-for="food in visible" :key="food.slug" :data-flip-id="food.slug" class="flip tilt" :class="{ 'is-flipped': flipped[food.slug] }">
        <div class="flip-inner">
          <div class="face face-front">
            <div class="food-card-top">
              <h2>{{ food.name.zhTW }}</h2>
              <SafetyBadge :safety="food.displaySafety || food.safety" />
            </div>
            <p class="food-en">{{ food.name.en }}</p>
            <div class="food-actions">
              <button class="btn btn-ghost btn-sm" type="button" @click="flipped[food.slug] = true">翻面</button>
              <button class="btn btn-soft btn-sm" type="button" @click="openFood(food.slug)">詳細</button>
            </div>
          </div>
          <div class="face face-back">
            <p v-if="food.feedingMethod">{{ food.feedingMethod }}</p>
            <p v-if="food.displayNote">{{ food.displayNote }}</p>
            <button class="btn btn-ghost btn-sm" type="button" @click="flipped[food.slug] = false">翻回</button>
          </div>
        </div>
      </article>
    </div>

    <Transition name="ios-sheet">
    <div v-if="detail" class="drawer-back" @click="detail = null" />
    </Transition>
    <Transition name="ios-drawer">
    <aside v-if="detail" class="drawer" role="dialog" aria-label="食物詳細">
      <button class="btn btn-ghost btn-sm" type="button" @click="detail = null">關閉</button>
      <h2>{{ detail.name.zhTW }}</h2>
      <SafetyBadge :safety="detail.safety" />
      <p>{{ detail.feedingMethod }}</p>
      <p v-if="detail.portion?.text">份量：{{ detail.portion.text }}</p>
      <p v-else>目前未找到可靠份量資料。</p>
      <p v-for="line in detail.cautions" :key="line">{{ line }}</p>
      <p v-if="detail.sourceConflict?.hasConflict" class="banner-warn banner">{{ detail.sourceConflict.summary }}</p>
      <ul>
        <li v-for="source in detail.sources" :key="source.code"><a :href="source.url" target="_blank" rel="noopener">{{ source.code }} {{ source.organization }}</a></li>
      </ul>
      <p v-if="detail.safetyBySpecies?.length">品種差異：</p>
      <p v-for="row in detail.safetyBySpecies" :key="row.species">{{ row.species }}：{{ row.note }}</p>
    </aside>
    </Transition>
  </main>
</template>
