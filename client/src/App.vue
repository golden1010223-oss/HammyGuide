<script setup>

import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import TurnDevice from './components/layout/TurnDevice.vue'
import AppFooter from '@/components/layout/AppFooter.vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import FeltTabBar from '@/components/layout/FeltTabBar.vue'
import SettingsPanel from '@/components/layout/SettingsPanel.vue'
import AdminPanel from '@/components/layout/AdminPanel.vue'
import LoginView from '@/views/LoginView.vue'
import { useUi } from '@/stores/ui'
import HammyCharacter from '@/components/hammy/HammyCharacter.vue'
import HammyChat from '@/components/hammy/HammyChat.vue'
import SnowField from '@/components/hammy/SnowField.vue'
import { installMotion } from '@/motion/install.js'
import { useAccount } from '@/stores/account'
import { useSettings } from '@/stores/settings'
import { useToast } from '@/stores/toast'

const route = useRoute()
const settings = useSettings()
const toast = useToast()
const account = useAccount()
const ui = useUi()
const chat = ref(false)
const expression = ref('happy')
const showTop = ref(false)
const walked = ref(0)
const game = computed(() => route.path === '/' || route.path.startsWith('/habitat'))
// The two personal routes represent the same 3D room. Never reuse it for
// a shared layout or a different signed-in user.
const pageKey = computed(() => game.value && !route.params.shareId ? 'my-room' : route.path)
const roomOwner = ref(account.session?.id || 'guest')
const cacheNames = computed(()=>roomOwner.value===(account.session?.id||'guest') ? 'HabitatView' : 'NoCachedRoom')
watch([game,()=>account.session?.id],([inRoom,id])=>{
  if(inRoom)roomOwner.value=id||'guest'
})
const hideHammy = computed(() => route.path === '/login' || ui.loginOpen)
watch(() => account.isAdmin, (admin) => { if (!admin) ui.adminOpen = false })
watch(() => route.fullPath, () => { ui.drawerOpen = false })

function toggleChat() {
  chat.value = !chat.value
  expression.value = chat.value ? 'talk' : 'happy'
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  walked.value = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0
  showTop.value = window.scrollY > window.innerHeight * 0.8
}

function toTop() {
  window.scrollTo({ top: 0, behavior: settings.effectiveMotion === 'reduced' ? 'auto' : 'smooth' })
}

onMounted(() => {
  installMotion(settings)
  window.addEventListener('scroll', onScroll, { passive: true })
  account.refreshSession()
  if (account.signedIn) account.pullPet()
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <a class="skip" href="#main">跳到主要內容</a>
  <div v-if="!game" class="walk-bar" aria-hidden="true"><i :style="{ width: walked + '%' }" /></div>
  <TurnDevice />
  <AppHeader v-if="!game" />
  <FeltTabBar />

  <nav v-if="!game && route.path !== '/login'" class="crumbs wrap" aria-label="路徑">
    <RouterLink to="/">鼠窩</RouterLink>
    <span aria-hidden="true">/</span>
    <span>{{ route.meta.title }}</span>
  </nav>
  <div class="page-stage">
    <RouterView v-slot="{ Component }">
      <Transition name="page">
        <KeepAlive :include="cacheNames" :max="1">
          <component :is="Component" :key="game ? roomOwner + pageKey : pageKey" />
        </KeepAlive>
      </Transition>
    </RouterView>
  </div>
  <AppFooter v-if="!game && route.path !== '/login'" />
  <SnowField :active="settings.snow && settings.effectiveMotion !== 'reduced'" />
  <Transition name="ios-modal">
  <div v-if="ui.loginOpen" class="login-modal" role="dialog" aria-modal="true" aria-label="登入">
    <button class="login-scrim" type="button" aria-label="關閉登入" @click="ui.loginOpen = false" />
    <div class="login-sheet">
      <button class="login-close" type="button" @click="ui.loginOpen = false">關閉</button>
      <LoginView />
    </div>
  </div>
  </Transition>
  <button v-if="showTop && !chat && !game" class="to-top" type="button" aria-label="回到頂端" @click="toTop">↑</button>
  <button v-if="!hideHammy" class="float-hammy" type="button" :aria-expanded="chat" :aria-label="chat ? '關閉湯圓問答' : '問問湯圓'" @click="toggleChat">
    <HammyCharacter :expression="route.meta.calm ? 'serious' : expression" label="湯圓" />
  </button>
  <HammyChat :open="chat" @close="chat = false; expression = 'happy'" />
  <AdminPanel />
  <SettingsPanel />
  <div class="toast-stack" aria-live="polite">
    <p v-for="item in toast.items" :key="item.id" class="toast">{{ item.message }}</p>
  </div>
</template>
