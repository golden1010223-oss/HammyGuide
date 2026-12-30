<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import SourceCredit from '@/components/layout/SourceCredit.vue'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { api } from '@/api/http.js'
import BaseButton from '@/components/base/BaseButton.vue'
import PhotoFrame from '@/components/base/PhotoFrame.vue'
import SafetyBadge from '@/components/base/SafetyBadge.vue'
import HammyCharacter from '@/components/hammy/HammyCharacter.vue'
import { useSettings } from '@/stores/settings'
import Icon from '@/components/base/Icon.vue'

const settings = useSettings()
const articles = ref([])
const foods = ref([])
const factIndex = ref(0)
const error = ref('')
const root = ref(null)
const zoneEl = ref(null)
const ghost = ref(null)
const draggingId = ref('')
const demo = ref([
  { id: 'wheel', label: '跑輪', icon: 'wheel', placed: false, x: 28, y: 58, pop: false },
  { id: 'hide', label: '躲避屋', icon: 'hide', placed: false, x: 68, y: 46, pop: false },
  { id: 'sand', label: '沙盆', icon: 'sand', placed: false, x: 48, y: 74, pop: false },
])
const slots = [
  { x: 28, y: 40 },
  { x: 74, y: 40 },
  { x: 50, y: 72 },
]
const demoDone = computed(() => demo.value.every((item) => item.placed))
let drag = null
const steps = [
  { title: '到家前', text: '先量底面積，準備實心跑輪和挖得動的墊料。數字以來源為準，不是照片裡的籠子。', photo: 'douhua-03' },
  { title: '第一週', text: '給幾天安靜的時間。不要在白天把牠從墊料裡挖起來，水和食物先放在固定的地方。', photo: 'douhua-09' },
  { title: '每一天', text: '換水、清掉吃剩的新鮮食物，看有沒有吃、有沒有喝、糞便是否成形。', photo: 'shubing-08' },
]
const floaters = [
  { kind: 'seed', x: '6%', y: '18%' },
  { kind: 'paw', x: '88%', y: '12%' },
  { kind: 'shaving', x: '78%', y: '70%' },
  { kind: 'seed', x: '12%', y: '74%' },
  { kind: 'paw', x: '46%', y: '8%' },
  { kind: 'shaving', x: '92%', y: '46%' },
]
const fact = computed(() => articles.value[factIndex.value]?.tidbit || '倉鼠白天多半在睡覺。')
let ctx

function motionOn() {
  return settings.effectiveMotion !== 'reduced'
}

async function load() {
  error.value = ''
  try {
    const [articleRes, foodRes] = await Promise.all([
      api('/articles'),
      api('/foods?limit=80'),
    ])
    articles.value = articleRes.data.filter((item) => item.tidbit)
    foods.value = foodRes.data.filter((item) => ['grape', 'apple', 'sunflower-seed'].includes(item.slug))
    requestAnimationFrame(() => ScrollTrigger.refresh())
  } catch (err) {
    error.value = err.message
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function bounce(item) {
  item.pop = false
  requestAnimationFrame(() => {
    item.pop = true
    window.setTimeout(() => { item.pop = false }, 480)
  })
}

function placeAt(item, clientX, clientY, box) {
  item.placed = true
  item.x = clamp(((clientX - box.left) / box.width) * 100, 26, 74)
  item.y = clamp(((clientY - box.top) / box.height) * 100, 22, 78)
  bounce(item)
}

function placeInNextSpot(item) {
  const slot = slots.find((spot) => !demo.value.some((row) => row.placed && row.x === spot.x && row.y === spot.y)) || slots[0]
  item.placed = true
  item.x = slot.x
  item.y = slot.y
  bounce(item)
}

function clearDrag() {
  drag = null
  ghost.value = null
  draggingId.value = ''
}

function onTokenDown(event, item) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  const el = event.currentTarget
  drag = {
    id: item.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    el,
    label: item.label,
    icon: item.icon,
  }
  try { el.setPointerCapture(event.pointerId) } catch { /* already captured or unsupported */ }
}

function onTokenMove(event) {
  if (!drag || event.pointerId !== drag.pointerId) return
  if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return
  drag.moved = true
  draggingId.value = drag.id
  ghost.value = { label: drag.label, icon: drag.icon, x: event.clientX, y: event.clientY }
}

function finishPointer(event, place) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const session = drag
  clearDrag()
  if (event.currentTarget?.hasPointerCapture?.(event.pointerId)) {
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* already released */ }
  }
  if (!place) return
  const item = demo.value.find((row) => row.id === session.id)
  if (!item) return
  const box = zoneEl.value?.getBoundingClientRect()
  const inside = box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
  if (session.moved && inside) placeAt(item, event.clientX, event.clientY, box)
  else if (session.moved && item.placed) item.placed = false
  else if (!session.moved && item.placed) item.placed = false
  else if (!session.moved) placeInNextSpot(item)
}

function onTokenUp(event) { finishPointer(event, true) }
function onTokenCancel(event) { finishPointer(event, false) }
function onTokenLost(event) { finishPointer(event, false) }

function resetDemo() {
  clearDrag()
  demo.value.forEach((item) => { item.placed = false; item.pop = false })
}

async function setupMotion() {
  if (!motionOn() || !root.value) return
  const full = settings.effectiveMotion === 'full'
  await nextTick()
  ctx = gsap.context(() => {
    const chars = root.value.querySelectorAll('.char')
    if (chars.length && full) {
      const reveal = gsap.from(chars, { yPercent: 40, opacity: 0, duration: 0.28, stagger: 0.012, ease: 'power3.out', clearProps: 'transform,opacity' })
      setTimeout(() => { reveal.progress(1); gsap.set(chars, { clearProps: 'transform,opacity' }) }, 640)
    }
    if (full) {
      gsap.fromTo('.hero-photo img', { scale: 1.05 }, {
        scale: 1.16,
        yPercent: -6,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
      })
      gsap.fromTo('.hero-hammy', { y: 24 }, {
        y: -16,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top 80%', end: 'bottom top', scrub: true },
      })
      gsap.to('.floater', {
        y: (index) => 30 + index * 18,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top bottom', end: 'bottom top', scrub: true },
      })
    }
  }, root.value)
}

onMounted(() => {
  load()
  setupMotion()
  if (window.matchMedia('(pointer: fine)').matches && settings.effectiveMotion === 'full') {
    window.addEventListener('pointermove', onPointer)
  }
})

function onPointer(event) {
  const nodes = root.value?.querySelectorAll('.floater')
  if (!nodes) return
  const dx = event.clientX / window.innerWidth - 0.5
  const dy = event.clientY / window.innerHeight - 0.5
  nodes.forEach((node, index) => {
    node.style.translate = `${dx * (10 + index * 6)}px ${dy * (8 + index * 4)}px`
  })
}

onUnmounted(() => {
  clearDrag()
  ctx?.revert()
  window.removeEventListener('pointermove', onPointer)
  if (root.value) root.value.style.background = ''
})
</script>

<template>
  <main id="main" ref="root" class="home-page">
    <div class="wrap hero">
      <div class="floaters" aria-hidden="true">
        <span v-for="(item, index) in floaters" :key="index" class="floater" :class="item.kind" :style="{ left: item.x, top: item.y }" />
      </div>
      <div class="hero-copy">
        <p class="kicker" lang="en">Your little friend deserves the best</p>
        <h1 aria-label="小小的生命，值得大大的用心。">小小的生命，<br>值得大大的用心。</h1>
        <p class="lede">從第一天到家的準備，到打造專屬的小窩，陪伴你成為更懂倉鼠的飼主。</p>
        <div class="hero-actions">
          <BaseButton to="/care">開始飼養指南</BaseButton>
          <BaseButton to="/habitat" variant="soft">打造我的鼠窩</BaseButton>
        </div>
      </div>
      <div class="hero-photo">
        <PhotoFrame id="douhua-09" eager ratio="4 / 5" sizes="(max-width: 900px) 100vw, 46vw" caption="豆花" />
        <HammyCharacter class="hero-hammy" expression="curious" />
      </div>
    </div>

    <section class="section wrap story-stack">
      <p class="kicker">From day one</p>
      <h2>從到家到每一天</h2>
      <article v-for="(step, index) in steps" :key="step.title" class="story-card">
        <p class="story-num">0{{ index + 1 }}</p>
        <div>
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </div>
        <PhotoFrame :id="step.photo" :credit="false" ratio="1 / 1" sizes="160px" />
      </article>
    </section>

    <section class="section wrap">
      <h2>今天想了解什麼？</h2>
      <div class="entry-grid">
        <RouterLink class="entry lift tilt" to="/care">
          <PhotoFrame id="douhua-05" :credit="false" sizes="40vw" />
          <div class="entry-body"><h3>新手飼養指南</h3><p>從準備到日常照顧</p></div>
        </RouterLink>
        <RouterLink class="entry entry-sage lift tilt" to="/foods">
          <PhotoFrame id="shubing-01" :credit="false" sizes="40vw" />
          <div class="entry-body"><h3>飲食百科</h3><p>今天可以吃什麼？</p></div>
        </RouterLink>
        <RouterLink class="entry entry-orange lift tilt" to="/health-check">
          <PhotoFrame id="shubing-05" :credit="false" sizes="40vw" />
          <div class="entry-body"><h3>健康評估</h3><p>了解鼠寶的生活狀況</p></div>
        </RouterLink>
        <RouterLink class="entry entry-line lift tilt" to="/habitat">
          <PhotoFrame id="douhua-03" :credit="false" sizes="40vw" />
          <div class="entry-body"><h3>鼠窩配置器</h3><p>設計鼠寶的專屬小窩</p></div>
        </RouterLink>
        <RouterLink class="entry lift" to="/vets">
          <div class="entry-body"><h3>就醫資訊</h3><p>愛鼠協會公開的醫院名單，就診前先電話確認</p></div>
        </RouterLink>
        <RouterLink class="entry entry-sage lift" to="/hammy">
          <div class="entry-body"><h3>問湯圓</h3><p>用站內已查證的資料回答</p></div>
        </RouterLink>
      </div>
    </section>

    <section class="section meet-wrap">
      <div class="wrap">
        <p class="kicker" lang="en">Meet them</p>
        <h2>認識豆花與鼠餅</h2>
      </div>
      <div class="meet wrap">
        <article class="meet-big tilt">
          <PhotoFrame id="douhua-07" :credit="false" ratio="4 / 5" sizes="(max-width: 800px) 100vw, 50vw" />
          <div class="meet-copy">
            <h3>豆花 · 黃金鼠</h3>
            <p>敘利亞倉鼠。照片是家裡的生活紀錄，不是標準籠的示範。</p>
            <RouterLink to="/care/species">看黃金鼠和侏儒的差別</RouterLink>
          </div>
        </article>
        <article class="meet-side">
          <div class="panel meet-note">
            <HammyCharacter expression="happy" style="width:84px" />
            <div>
              <h3>我是湯圓</h3>
              <p>{{ fact }}</p>
              <button class="btn btn-soft btn-sm" type="button" @click="factIndex = (factIndex + 1) % Math.max(articles.length, 1)">再說一句</button>
            </div>
          </div>
          <article class="panel meet-small tilt">
            <PhotoFrame id="shubing-06" :credit="false" ratio="1 / 1" sizes="220px" />
            <div>
              <h3>鼠餅 · 三線鼠</h3>
              <p>冬白侏儒倉鼠。體型、跑輪和含糖食物的注意事項都不一樣。</p>
              <RouterLink to="/about">看更多照片</RouterLink>
            </div>
          </article>
        </article>
      </div>
    </section>

    <section class="section wrap">
      <h2>可以吃嗎？</h2>
      <p v-if="error" class="banner">飲食卡暫時無法載入。 <button class="btn btn-ghost btn-sm" type="button" @click="load">重試</button></p>
      <div class="food-grid">
        <article v-for="food in foods" :key="food.slug" class="flip tilt" :class="{ 'is-flipped': food.flipped }">
          <div class="flip-inner">
            <div class="face face-front">
              <h3>{{ food.name.zhTW }}</h3>
              <SafetyBadge :safety="food.safety" />
              <button class="btn btn-ghost btn-sm" type="button" @click="food.flipped = true">翻面</button>
            </div>
            <div class="face face-back">
              <p>{{ food.feedingMethod }}</p>
              <p v-if="food.sourceConflict?.hasConflict">{{ food.sourceConflict.summary }}</p>
              <RouterLink :to="`/foods/${food.slug}`">看詳細與來源</RouterLink>
              <button class="btn btn-soft btn-sm" type="button" @click="food.flipped = false">翻回來</button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="section vet-tease">
      <div class="wrap vet-grid">
        <div>
          <h2>不確定要不要看獸醫？</h2>
          <ol>
            <li>選品種與最近的變化</li>
            <li>勾精神、食慾、糞便、呼吸</li>
            <li>看急迫程度，不是疾病名稱</li>
          </ol>
          <p class="banner">這不是診斷，也不會開藥。</p>
          <BaseButton to="/health-check">開始評估</BaseButton>
        </div>
        <PhotoFrame id="shubing-06" caption="鼠餅" ratio="1 / 1" sizes="280px" />
      </div>
    </section>

    <section class="section play-band">
      <div class="wrap play-grid">
        <div>
          <h2>把三樣東西放進籠子</h2>
          <p>點一下會放進空位，也可以拖進玻璃缸。放好的可以再拖，或點一下拿出來。這只是練習，不是福利標準。</p>
          <p v-if="demoDone" class="banner" role="status">三樣都放好了。湯圓在旁邊慶祝。尺寸、重疊和墊料深度要到配置器才會檢查。</p>
          <div class="chip-row">
            <BaseButton to="/habitat" variant="soft">打開完整配置器</BaseButton>
            <button class="btn btn-ghost" type="button" @click="resetDemo">重擺</button>
          </div>
          <div class="tray" aria-label="托盤">
            <button
              v-for="item in demo.filter((row) => !row.placed)"
              :key="item.id"
              class="token"
              :class="{ 'is-dragging': draggingId === item.id }"
              type="button"
              @pointerdown="onTokenDown($event, item)"
              @pointermove="onTokenMove"
              @pointerup="onTokenUp"
              @pointercancel="onTokenCancel"
              @lostpointercapture="onTokenLost"
            >
              <Icon :name="item.icon" :size="22" />
              {{ item.label }}
            </button>
          </div>
        </div>
        <div class="cage-stage" :class="{ done: demoDone }">
          <div v-if="demoDone" class="cage-cheer">
            <HammyCharacter expression="happy" label="湯圓" />
            <p>放好了</p>
          </div>
          <div ref="zoneEl" class="cage-floor">
            <span class="cage-bed" aria-hidden="true" />
            <span class="cage-glass" aria-hidden="true" />
            <button
              v-for="item in demo.filter((row) => row.placed)"
              :key="item.id"
              class="token token-placed"
              :class="{ pop: item.pop, 'is-dragging': draggingId === item.id }"
              :style="{ left: item.x + '%', top: item.y + '%' }"
              type="button"
              @pointerdown="onTokenDown($event, item)"
              @pointermove="onTokenMove"
              @pointerup="onTokenUp"
              @pointercancel="onTokenCancel"
              @lostpointercapture="onTokenLost"
            >
              <Icon :name="item.icon" :size="22" />
              {{ item.label }}
            </button>
          </div>
        </div>
      </div>
      <Teleport to="body">
        <div v-if="ghost" class="token token-ghost" :style="{ left: ghost.x + 'px', top: ghost.y + 'px' }">
          <Icon :name="ghost.icon" :size="22" />
          {{ ghost.label }}
        </div>
      </Teleport>
    </section>
    <div class="wrap"><SourceCredit /></div>

    <section class="reel">
      <div class="wrap reel-head">
        <h2>沿著看下去</h2>
        <p>橫向滑過十個章節。手機上可以直接左右滑。</p>
      </div>
      <div class="reel-viewport">
        <div class="reel-track">
          <RouterLink v-for="article in articles" :key="article.slug" class="reel-card tilt panel" :to="`/care/${article.slug}`">
            <p class="kicker">第 {{ article.chapter }} 章</p>
            <h3>{{ article.title }}</h3>
            <p>{{ article.summary }}</p>
          </RouterLink>
        </div>
      </div>
    </section>

  </main>
</template>
