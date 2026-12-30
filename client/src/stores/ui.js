import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUi = defineStore('ui', () => {
  const loginOpen = ref(false)
  const adminOpen = ref(false)
  const drawerOpen = ref(false)
  return { loginOpen, adminOpen, drawerOpen }
})
