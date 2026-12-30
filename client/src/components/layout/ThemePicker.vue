<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import GlideTrack from '@/components/base/GlideTrack.vue'
import { useSettings } from '@/stores/settings'

const settings = useSettings()
const open = ref(false)
const root = ref(null)
const colors = [
  ['system', '跟隨系統'],
  ['cream', '奶油', '#E9AD79'],
  ['sage', '鼠尾草', '#7E9A78'],
  ['pink', '粉紅', '#E7A3B0'],
  ['night', '深色'],
]
const selected = computed(() => (settings.followSystem ? 'system' : settings.color))
const activeName = computed(() => (settings.effectiveColor === 'night' ? '深色' : settings.effectiveColor === 'sage' ? '鼠尾草' : settings.effectiveColor === 'pink' ? '粉紅' : '奶油'))

function onDoc(event) {
  if (!root.value?.contains(event.target)) open.value = false
}

onMounted(() => document.addEventListener('pointerdown', onDoc))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc))
</script>

<template>
  <div ref="root" class="theme-picker">
    <button class="icon-btn" type="button" aria-haspopup="dialog" :aria-expanded="open" aria-label="主題設定" @click="open = !open">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <circle cx="8" cy="9" r="3.2" fill="#E9AD79" />
        <circle cx="15.2" cy="8" r="3.2" fill="#A8B99A" />
        <circle cx="12" cy="15.2" r="3.2" fill="#E7A3B0" />
      </svg>
    </button>
    <Transition name="ios-pop">
    <div v-if="open" class="theme-pop theme-panel" role="dialog" aria-label="主題設定">
      <p class="theme-title">主題設定</p>
      <p class="theme-kicker">顏色</p>
      <GlideTrack class="theme-colors" role="radiogroup" aria-label="顏色" :watch-key="selected">
        <button
          v-for="[id, label, swatch] in colors"
          :key="id"
          type="button"
          class="theme-option"
          role="radio"
          :aria-checked="selected === id"
          @click="settings.choose(id)"
        >
          <i :class="id" :style="swatch ? { background: swatch } : undefined" />
          <span>{{ label }}</span>
          <svg v-if="selected === id" class="theme-check" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </GlideTrack>
      <p v-if="settings.followSystem" class="theme-now">目前跟隨系統（{{ activeName }}）</p>
      <p class="theme-kicker">動態</p>
      <div class="motion-modes" role="group" aria-label="動態">
        <button v-for="[id,name] in [['auto','自動'],['full','完整'],['lite','精簡'],['reduced','減少']]" :key="id"
          type="button" :aria-pressed="settings.motion === id" @click="settings.motion=id">{{ name }}</button>
      </div>
      <p class="theme-kicker">節日</p>
      <button class="theme-switch" type="button" role="switch" :aria-checked="settings.festive" @click="settings.festive = !settings.festive">
        <span>聖誕裝飾</span>
        <span class="switch-ui" aria-hidden="true"><span /></span>
      </button>
      <button class="theme-switch" type="button" role="switch" :aria-checked="settings.snow" @click="settings.snow = !settings.snow">
        <span>下雪</span>
        <span class="switch-ui" aria-hidden="true"><span /></span>
      </button>
    </div>
    </Transition>
  </div>
</template>
