<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PhotoFrame from '@/components/base/PhotoFrame.vue'

const router = useRouter()
const saved = ref(null)
function printPage() { window.print() }
onMounted(() => {
  try { saved.value = JSON.parse(sessionStorage.getItem('hammyguide.health.v1') || 'null') } catch { saved.value = null }
  if (!saved.value?.result) router.replace('/health-check')
})
</script>

<template>
  <main v-if="saved" id="main" class="wrap section">
    <p class="kicker">Result</p>
    <h1>{{ saved.result.label }}</h1>
    <p v-if="saved.result.redFlag" class="banner banner-hot">請盡快聯繫能診治倉鼠的獸醫。這不是病名，也不是用藥指示。</p>
    <p class="banner">{{ saved.result.disclaimer || saved.result.summary }}</p>
    <p>{{ saved.result.summary }}</p>
    <div class="intro-photo">
      <PhotoFrame id="shubing-04" ratio="1 / 1" caption="鼠餅" sizes="(max-width: 700px) 100vw, 720px" />
    </div>
    <section v-if="saved.result.matched?.length">
      <h2>對上的提醒</h2>
      <article v-for="rule in saved.result.matched" :key="rule.code" class="panel" style="padding:14px;margin-bottom:10px">
        <h3>{{ rule.title }} <small v-if="!rule.counted">（背景說明，沒有提高急迫程度）</small></h3>
        <p v-for="line in rule.factors" :key="line">{{ line }}</p>
        <p v-if="rule.observe?.length">可以觀察：{{ rule.observe.join('、') }}</p>
        <p v-if="rule.careTips?.length">照顧上：{{ rule.careTips.join(' ') }}</p>
      </article>
    </section>
    <p v-else>目前輸入沒有觸發規則。這不代表健康。</p>
    <p v-if="saved.result.sources?.length">依據：
      <a v-for="source in saved.result.sources" :key="source.code" :href="source.url" target="_blank" rel="noopener">{{ source.code }} {{ source.organization }}</a>
    </p>
    <p class="no-print" style="display:flex;gap:8px">
      <button class="btn btn-soft" type="button" @click="printPage">列印這份結果</button>
      <RouterLink class="btn btn-ghost" to="/health-check">重新填寫</RouterLink>
      <RouterLink class="btn btn-ghost" to="/vets">看就醫資訊</RouterLink>
    </p>
  </main>
</template>
