<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { movePill, prefersReducedMotion } from '@/composables/useIosMotion.js'

const props = defineProps({
  activeSelector: { type: String, default: '[aria-selected="true"], [aria-pressed="true"], [aria-checked="true"]' },
  watchKey: { type: [String, Number, Boolean], default: '' },
})

const root = ref(null)
const pill = ref(null)
let observer
let primed = false
let moving = 0
let onClick

function snapSoon() {
  if (!moving) place(false)
}

async function place(animate = true) {
  await nextTick()
  const active = root.value?.querySelector(props.activeSelector)
  if (!active || !pill.value) return
  const next = {
    x: active.offsetLeft,
    y: active.offsetTop,
    width: active.offsetWidth,
    height: active.offsetHeight,
  }
  const shouldAnimate = primed && animate && !prefersReducedMotion()
  if (shouldAnimate) {
    window.clearTimeout(moving)
    moving = window.setTimeout(() => { moving = 0 }, 300)
  }
  movePill(pill.value, next, shouldAnimate)
  primed = true
}

watch(() => props.watchKey, () => place(true))
onMounted(() => {
  place(false)
  observer = new ResizeObserver(snapSoon)
  if (root.value) observer.observe(root.value)
  onClick = () => place(true)
  root.value?.addEventListener('click', onClick)
})
onUnmounted(() => {
  observer?.disconnect()
  window.clearTimeout(moving)
  root.value?.removeEventListener('click', onClick)
})
</script>

<template>
  <div ref="root" class="glide-track">
    <i ref="pill" class="glide-pill" aria-hidden="true" />
    <slot />
  </div>
</template>
