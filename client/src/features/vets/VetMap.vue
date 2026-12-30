<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const host = ref(null)
let map

onMounted(async () => {
  const L = await import('leaflet')
  await import('leaflet/dist/leaflet.css')
  if (!host.value) return
  map = L.map(host.value, { scrollWheelZoom: false }).setView([23.7, 121], 7)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 18,
  }).addTo(map)
  setTimeout(() => map?.invalidateSize(), 200)
})

onUnmounted(() => map?.remove())
</script>

<template>
  <div>
    <div ref="host" style="height:360px;border-radius:16px;overflow:hidden" />
    <p class="banner">地圖上沒有診所標記。尚未收錄經查證的動物醫院，請自行電話確認對方是否診治倉鼠。</p>
  </div>
</template>
