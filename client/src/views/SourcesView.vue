<script setup>
import { onMounted, ref } from 'vue'
import { api } from '@/api/http.js'

const rows = ref([])
const error = ref('')
onMounted(async () => {
  try { rows.value = (await api('/sources')).data } catch (err) { error.value = err.message }
})
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">Sources</p>
    <h1>資料來源</h1>
    <p>照護數字只採用已核對的公開資料。未核對或互相矛盾的地方會標出來，不會被平均成一個新數字。照片只作插圖。</p>
    <p v-if="error" class="banner">{{ error }}</p>
    <article v-for="row in rows" :key="row.code" class="panel" style="padding:14px;margin-bottom:10px">
      <h2 style="font-size:20px">{{ row.code }} · {{ row.organization }}</h2>
      <p>{{ row.title }}</p>
      <p>{{ row.verified ? '已核對' : '未列入統計' }}<template v-if="row.accessedAt"> · 查閱 {{ row.accessedAt }}</template></p>
      <p v-if="row.notes">{{ row.notes }}</p>
      <p><a :href="row.url" target="_blank" rel="noopener">{{ row.url }}</a></p>
    </article>
  </main>
</template>
