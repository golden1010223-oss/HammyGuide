<script setup>
import { nextTick, ref,watch } from 'vue'
import { api } from '@/api/http.js'
import { useAccount } from '@/stores/account'
import { personality } from '@/features/habitat/mind.js'
import HammyCharacter from './HammyCharacter.vue'

const props = defineProps({ open: Boolean })
const emit = defineEmits(['close'])
const message = ref('')
const account=useAccount()
const topic=ref('')
let turn=0
const log = ref([{ role: 'hammy', text: '我是湯圓！想聊你的鼠寶，還是問問怎麼照顧牠？', serious: false }])
const waiting = ref(false)
const box = ref(null)

const prompts = ['牠的個性？', '跑輪要多大？', '葡萄能吃嗎？', '就醫資訊在哪？']
watch(()=>account.pet?.care?.seed,()=>{
  turn++
  waiting.value=false
  log.value=log.value.slice(0,1)
  topic.value=''
})

async function ask(text) {
  const content = (text || message.value).trim()
  if (!content || waiting.value) return
  const id=++turn
  message.value = ''
  log.value.push({ role: 'me', text: content })
  waiting.value = true
  await nextTick()
  box.value?.scrollTo({ top: 9999 })
  try {
    if(/個性|性格/.test(content) && content.length<16 && !/藥|血|生病|呼吸|腹瀉|不吃|受傷/.test(content)){
      const pet=account.pet
      const nature=personality(pet?.care?.seed)
      const text=pet?.care?.seed ? pet.name+'是「'+nature.label+'」。'+nature.habit+' 點「鼠寶」可以看牠的小心聲。' : '領養後，我就能告訴你牠的個性。'
      log.value.push({role:'hammy',text})
      topic.value=''
      return
    }
    const res = await api('/ai/chat', { method: 'POST', body: { message: content, species:account.pet?.speciesSlug, topic:topic.value||undefined } })
    if(id!==turn)return
    topic.value=res.data.topic||''
    log.value.push({ role: 'hammy', text: res.data.answer, serious: res.data.serious, links: res.data.links, label: res.data.label })
  } catch (error) {
    if(id!==turn)return
    log.value.push({ role: 'hammy', text: error.message || '現在連不到資料。', serious: true })
  } finally {
    if(id===turn){waiting.value = false;await nextTick();box.value?.scrollTo({top:box.value.scrollHeight})}
  }
}
</script>

<template>
  <Transition name="ios-sheet">
    <section v-if="open" class="chat panel" role="dialog" aria-label="問問湯圓">
    <header style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <strong>問問湯圓</strong>
      <button class="btn btn-ghost btn-sm" type="button" @click="emit('close')">關閉</button>
    </header>
    <p class="banner">照護回答依站內資料，不能取代獸醫。</p>
    <div ref="box" class="chat-log">
      <article v-for="(item, index) in log" :key="index" class="bubble" :class="item.role === 'me' ? 'me' : ''">
        <HammyCharacter v-if="item.role === 'hammy'" :expression="item.serious ? 'serious' : 'happy'" style="width:42px" />
        <p>{{ item.text }}</p>
        <p v-if="item.label" style="font-size:13px">{{ item.label }}</p>
        <p v-for="link in item.links || []" :key="link.href"><RouterLink :to="link.href" @click="emit('close')">{{ link.label }}</RouterLink></p>
      </article>
      <p v-if="waiting">湯圓正在想…</p>
    </div>
    <div class="chip-row">
      <button :disabled="waiting" v-for="prompt in prompts" :key="prompt" class="chip" type="button" @click="ask(prompt)">{{ prompt }}</button>
    </div>
    <form class="chat-form" @submit.prevent="ask()">
      <label class="sr" for="hammy-q">問湯圓</label>
      <input id="hammy-q" v-model="message" type="text" maxlength="500" placeholder="例如：墊料要多深？" />
      <button class="btn btn-primary btn-sm" type="submit" :disabled="waiting || !message.trim()">送出</button>
    </form>
    </section>
  </Transition>
</template>
