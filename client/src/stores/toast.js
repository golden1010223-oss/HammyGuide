import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToast = defineStore('toast', () => {
  const items = ref([])
  function push(message) {
    const id = crypto.randomUUID()
    items.value.push({ id, message })
    setTimeout(() => { items.value = items.value.filter((item) => item.id !== id) }, 2500)
  }
  return { items, push }
})
