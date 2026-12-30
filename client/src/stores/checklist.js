import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

const KEY = 'hammyguide.checklist.v1'

export const useChecklist = defineStore('checklist', () => {
  const done = ref(JSON.parse(localStorage.getItem(KEY) || '{}'))
  const celebrated = ref(false)
  watch(done, (value) => localStorage.setItem(KEY, JSON.stringify(value)), { deep: true })
  const count = computed(() => Object.values(done.value).filter(Boolean).length)
  function toggle(key) { done.value[key] = !done.value[key] }
  function isDone(key) { return !!done.value[key] }
  return { done, count, toggle, isDone, celebrated }
})
