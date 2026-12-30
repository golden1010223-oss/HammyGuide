<script setup>
import HolidayTrim from './HolidayTrim.vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Icon from '@/components/base/Icon.vue'
import AccountPanel from '@/components/layout/AccountPanel.vue'
import ThemePicker from '@/components/layout/ThemePicker.vue'
import { useAccount } from '@/stores/account'
import { useSettings } from '@/stores/settings'
import { useUi } from '@/stores/ui'

const open = ref(false)
const accountOpen = ref(false)
const badge = computed(() => account.session?.displayName || account.session?.account || '鼠')
const initial = computed(() => badge.value.slice(0, 1).toUpperCase())
const route = useRoute()
const settings = useSettings()
const account = useAccount()
const ui = useUi()

watch(() => route.fullPath, () => { open.value = false })

const links = [
  ['/', '鼠窩', 'cage'],
  ['/foods', '飲食百科', 'bowl'],
  ['/care', '新手指南', 'book'],
  ['/health-check', '健康檢查', 'heart'],
  ['/vets', '就醫資訊', 'cross'],
  ['/hammy', '問湯圓', 'chat'],
]
</script>

<template>
  <header class="site-header">
    <HolidayTrim v-if="settings.festive" class="compact" />
    <RouterLink class="logo" to="/">HammyGuide</RouterLink>
    <nav class="nav" aria-label="主要">
      <RouterLink v-for="[to, label] in links" :key="to" :to="to">{{ label }}</RouterLink>
    </nav>
    <div class="header-actions">
      <button v-if="account.signedIn" class="member-btn" aria-label="會員帳號" :class="{ 'member-btn-compact': account.isAdmin }" type="button" @click="accountOpen = true">
        <span class="member-avatar" aria-hidden="true">{{ initial }}</span>
        <span class="member-name">{{ badge }}</span>
      </button>
      <button v-else class="account-link btn btn-soft btn-sm" type="button" @click="ui.loginOpen = true">登入</button>
      <button v-if="account.isAdmin" class="admin-entry" type="button" @click="ui.adminOpen = true">
        <Icon name="shield" :size="16" />
        <span>管理後台</span>
      </button>
      <ThemePicker />
      <button class="icon-btn" type="button" aria-label="開啟設定" @click="settings.panel = !settings.panel">
        <Icon name="settings" />
      </button>
      <button class="icon-btn menu-toggle" type="button" :aria-expanded="open" aria-controls="mobile-nav" aria-label="開啟選單" @click="open = !open">
        <Icon :name="open ? 'close' : 'menu'" />
      </button>
    </div>
  </header>
  <nav v-if="open" id="mobile-nav" class="mobile-nav" aria-label="手機選單">
    <RouterLink v-for="[to, label, icon] in links" :key="to" :to="to">
      <Icon :name="icon" :size="20" /> {{ label }}
    </RouterLink>
    <RouterLink to="/login"><Icon name="user" :size="20" /> 帳號</RouterLink>
    <RouterLink to="/supplies">用品怎麼挑</RouterLink>
    <RouterLink to="/about">關於豆花與鼠餅</RouterLink>
    <RouterLink to="/sources">資料來源</RouterLink>
  </nav>
  <AccountPanel :open="accountOpen" @close="accountOpen = false" />
</template>
