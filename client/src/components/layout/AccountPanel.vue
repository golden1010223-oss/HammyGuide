<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { choiceForSlug } from '@/data/speciesGuide.js'
import { growthLabel } from '@shared/habitat/supplies.js'
import { trustStage } from '@/features/habitat/behavior.js'
import { useAccount } from '@/stores/account'
import { useUi } from '@/stores/ui'

const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close'])
const account = useAccount()
const ui = useUi()
const router = useRouter()
const choice = computed(() => choiceForSlug(account.pet?.speciesSlug, account.pet?.choiceId))
const cage = computed(() => account.pet?.layout?.cage || null)
const label = computed(() => account.session?.displayName || account.session?.account || '')
const trust = computed(() => account.pet?.care?.trust)

function logout() {
  account.logout()
  emit('close')
}

function openSettings() {
  emit('close')
  router.push('/login')
}

function openAdmin() {
  emit('close')
  ui.adminOpen = true
}
</script>

<template>
  <Teleport to="body">
    <Transition name="ios-modal">
    <div v-if="open" class="account-scrim" @click.self="emit('close')">
      <section class="account-panel" role="dialog" aria-label="帳號管理">
        <p class="kicker">帳號中心</p>
        <h2>{{ label }}</h2>
        <p class="account-name">{{ account.session?.role === 'admin' ? '🛡️ 管理員' : '一般會員' }} · {{ account.session?.account }}</p>
        <dl>
          <div>
            <dt>鼠寶</dt>
            <dd>{{ account.pet?.name || '尚未領養' }}</dd>
          </div>
          <div>
            <dt>種類</dt>
            <dd>{{ choice?.label || '—' }}</dd>
          </div>
          <div>
            <dt>成長</dt>
            <dd>{{ account.pet?.name ? growthLabel(account.pet?.care?.carePoints) : '—' }}</dd>
          </div>
          <div>
            <dt>親人度</dt>
            <dd>{{ trust == null ? '—' : `${trust} · ${trustStage(trust).label}` }}</dd>
          </div>
          <div>
            <dt>籠子</dt>
            <dd>{{ cage ? `${cage.lengthCm}×${cage.widthCm}×${cage.heightCm} cm` : '—' }}</dd>
          </div>
        </dl>
        <div class="account-actions">
          <button class="btn btn-primary btn-sm" type="button" @click="openSettings">帳號設定</button>
          <RouterLink class="btn btn-soft btn-sm" to="/" @click="emit('close')">回鼠窩</RouterLink>
          <button v-if="account.isAdmin" class="btn btn-soft btn-sm" type="button" @click="openAdmin">🛡️ 管理後台</button>
          <button class="btn btn-soft btn-sm" type="button" @click="logout">登出</button>
        </div>
      </section>
    </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.account-scrim {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(42, 33, 28, 0.38);
  display: grid;
  place-items: center;
  padding: 16px 16px calc(96px + env(safe-area-inset-bottom));
}
.account-panel {
  width: min(380px, 100%);
  max-height: min(78dvh, 640px);
  overflow: auto;
  padding: 18px;
  border-radius: 24px;
  background: #fffdf8;
  color: #2a211c;
  border: 1px solid #c4a484;
  box-shadow: 0 18px 40px rgba(64, 51, 43, 0.18);
  display: grid;
  gap: 10px;
}
.account-panel h2 { margin: 0; }
.account-name { margin: 0; font-weight: 800; }
dl { margin: 0; display: grid; gap: 8px; }
dl div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 10px; border-radius: 12px; background: #f4efe6; }
dt { color: #5c4e45; }
dd { margin: 0; font-weight: 800; }
.account-actions { display: flex; flex-wrap: wrap; gap: 8px; }
html[data-theme='night'] .account-panel { background: #1c2836; color: #fff8ef; border-color: #e4b48a; }
html[data-theme='night'] dl div { background: #243444; }
html[data-theme='night'] dt { color: #d7cdc2; }
</style>
