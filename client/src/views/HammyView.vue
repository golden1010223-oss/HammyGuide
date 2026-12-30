<script setup>
import { nextTick, ref } from 'vue'
import { api } from '@/api/http.js'
import HammyCharacter from '@/components/hammy/HammyCharacter.vue'

const message = ref('')
const waiting = ref(false)
const box = ref(null)
const log = ref([{ role: 'hammy', text: '嗨，我是湯圓！問我飲食、空間或照顧，也可以問某個功能在哪一頁。', serious: false }])
const prompts = ['葡萄可以吃嗎？', '洋蔥呢？', '跑輪要幾公分？', '墊料要多深？', '就醫資訊在哪一頁', '軟便要不要看醫生？']

async function ask(text) {
  const content = (text || message.value).trim()
  if (!content || waiting.value) return
  message.value = ''
  log.value.push({ role: 'me', text: content })
  waiting.value = true
  await nextTick()
  box.value?.scrollTo({ top: 99999 })
  try {
    const res = await api('/ai/chat', { method: 'POST', body: { message: content } })
    log.value.push({
      role: 'hammy',
      text: res.data.answer,
      serious: res.data.serious,
      links: res.data.links || [],
      label: res.data.label,
    })
  } catch (error) {
    log.value.push({ role: 'hammy', text: error.message, serious: true, links: [] })
  } finally {
    waiting.value = false
  }
}
</script>

<template>
  <main id="main" class="wrap section">
    <p class="kicker">湯圓</p>
    <h1>問湯圓</h1>
    <HammyCharacter expression="curious" style="width:120px" />
    <p class="banner">湯圓會用站內已查證的食物、指南和來源回答。模型連不上時，改回同一套規則式答案。健康問題不診斷、不開藥。</p>
    <div ref="box" class="chat-log" style="max-height:420px">
      <article v-for="(item, index) in log" :key="index" class="bubble" :class="item.role">
        <p v-if="item.label">{{ item.label }}</p>
        <p>{{ item.text }}</p>
        <p v-for="link in item.links || []" :key="link.href"><RouterLink :to="link.href">{{ link.label }}</RouterLink></p>
      </article>
    </div>
    <div class="chip-row" style="margin:12px 0">
      <button v-for="prompt in prompts" :key="prompt" class="chip" type="button" @click="ask(prompt)">{{ prompt }}</button>
    </div>
    <form class="field" @submit.prevent="ask()">
      <label>問題
        <input v-model="message" maxlength="500" placeholder="用站內資料能回答的問題" />
      </label>
      <button class="btn btn-primary" type="submit" :disabled="waiting">送出</button>
    </form>
  </main>
</template>
