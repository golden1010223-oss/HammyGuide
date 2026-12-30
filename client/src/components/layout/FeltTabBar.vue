<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { primeTab } from '@/router/index.js'
import { api } from '@/api/http.js'
function warm(path){
  primeTab(path)
  const url=path==='/care'?'/articles':path==='/foods'?'/foods?limit=80':null
  if(url)api(url).catch(()=>{})
}
import { useRoute } from 'vue-router'
import Icon from '@/components/base/Icon.vue'
import { bounceIcon, movePill, prefersReducedMotion } from '@/composables/useIosMotion.js'

const route = useRoute()
const bar = ref(null)
const pill = ref(null)
let primed = false
const tabs = [
  ['/', '鼠窩', 'cage'],
  ['/foods', '飲食', 'bowl'],
  ['/care', '指南', 'book'],
  ['/vets', '就醫', 'cross'],
  ['/login', '帳號', 'user'],
]
let observer
let moving = 0

function on(to) {
  if (to === '/') return route.path === '/' || route.path.startsWith('/habitat')
  if (to === '/login') return route.path === '/login'
  return route.path === to || route.path.startsWith(`${to}/`)
}

async function place(animate = true) {
  await nextTick()
  const active = bar.value?.querySelector('a.is-on')
  if (!active || !pill.value) return
  const shouldAnimate = primed && animate && !prefersReducedMotion()
  if (shouldAnimate) {
    window.clearTimeout(moving)
    moving = window.setTimeout(() => { moving = 0; place(false) }, 380)
  }
  movePill(pill.value, {
    x: active.offsetLeft,
    y: 0,
    width: active.offsetWidth,
  }, shouldAnimate)
  if (shouldAnimate) bounceIcon(active.querySelector('.icon'))
  primed = true
}

watch(() => route.fullPath, () => place(true))
onMounted(() => {
  place(false)
  window.addEventListener('resize', onResize)
  observer = new ResizeObserver(() => { if (!moving) place(false) })
  if (bar.value) observer.observe(bar.value)
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
  window.clearTimeout(moving)
})

function onResize() {
  place(false)
}
</script>

<template>
  <nav ref="bar" class="tabbar" aria-label="主要分頁">
    <i ref="pill" class="tab-pill" />
    <RouterLink
      v-for="[to, label, icon] in tabs"
      :key="to" @pointerenter="warm(to)" @focus="warm(to)" @touchstart.passive="warm(to)"
      :to="to"
      :class="{ 'is-on': on(to) }"
      :aria-current="on(to) ? 'page' : undefined"
    >
      <span class="tab-inner">
        <Icon :name="icon" :size="20" />
        <span class="tab-label">{{ label }}</span>
      </span>
    </RouterLink>
  </nav>
</template>
