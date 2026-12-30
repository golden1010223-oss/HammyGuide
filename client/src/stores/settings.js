import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

const KEY = 'hammyguide.settings.v1'
const COLORS = ['cream', 'sage', 'pink', 'night']

function readSaved() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}

function savedColor(saved) {
  if (COLORS.includes(saved.color)) return saved.color
  if (saved.theme === 'night') return 'night'
  if (saved.theme === 'mint') return 'sage'
  if (saved.theme === 'pink') return 'pink'
  return 'cream'
}

function savedFollow(saved) {
  if (typeof saved.followSystem === 'boolean') return saved.followSystem
  return savedColor(saved) === 'cream'
}

export const useSettings = defineStore('settings', () => {
  const saved = readSaved()
  const motion = ref(saved.motion || 'auto')
  const hammy = ref(saved.hammy !== false)
  const color = ref(savedColor(saved))
  const followSystem = ref(savedFollow(saved))
  const snow = ref(saved.snow !== false)
  const festive = ref(saved.festive !== false)
  const sound = ref(localStorage.getItem('hammy.sound')==='on')
  watch(sound, enabled=>localStorage.setItem('hammy.sound',enabled?'on':'off'))
  const panel = ref(false)
  const reduced = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const systemDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener?.('change', (event) => { reduced.value = event.matches })
  scheme.addEventListener?.('change', (event) => { systemDark.value = event.matches })

  const effectiveMotion = computed(() => (motion.value === 'auto' ? (reduced.value ? 'reduced' : 'full') : motion.value))
  const effectiveColor = computed(() => (followSystem.value ? (systemDark.value ? 'night' : 'cream') : color.value))

  function choose(id) {
    if (id === 'system') {
      followSystem.value = true
      return
    }
    if (!COLORS.includes(id)) return
    followSystem.value = false
    color.value = id
  }

  watch([motion, hammy, color, snow, festive, followSystem, effectiveMotion, effectiveColor], () => {
    localStorage.setItem(KEY, JSON.stringify({
      motion: motion.value,
      hammy: hammy.value,
      color: color.value,
      followSystem: followSystem.value,
      snow: snow.value,
      festive: festive.value,

    }))
    document.documentElement.dataset.motion = effectiveMotion.value
    document.documentElement.dataset.hammy = hammy.value ? 'on' : 'off'
    document.documentElement.dataset.theme = effectiveColor.value
    document.documentElement.dataset.festive = festive.value ? 'on' : 'off'
    document.documentElement.dataset.snow = snow.value ? 'on' : 'off'
  }, { immediate: true })

  return { motion, hammy, color, followSystem, snow, festive, sound, panel, effectiveMotion, effectiveColor, choose }
})
