<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { choiceForSlug } from '@/data/speciesGuide.js'
import { growthLabel } from '@shared/habitat/supplies.js'
import { trustStage } from '@/features/habitat/behavior.js'
import { useAccount } from '@/stores/account'
import { useSettings } from '@/stores/settings'
import { useUi } from '@/stores/ui'

const account = useAccount()
const settings = useSettings()
const ui = useUi()
const router = useRouter()

const displayName = ref(account.session?.displayName || '')
const accountName = ref(account.session?.account || '')
const profileNote = ref('')
const profileError = ref('')
const profileBusy = ref(false)

const passwordOpen = ref(false)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)
const passwordNote = ref('')
const passwordError = ref('')
const passwordBusy = ref(false)


const deleteStep = ref(0)
const deletePassword = ref('')
const actionNote = ref('')
const actionError = ref('')

const colors = [
  ['system', '跟隨系統'],
  ['cream', '奶油'],
  ['sage', '鼠尾草'],
  ['pink', '粉紅'],
  ['night', '深色'],
]

const label = computed(() => account.session?.displayName || account.session?.account || '')
const initial = computed(() => label.value.slice(0, 1).toUpperCase() || '鼠')
const roleText = computed(() => (account.isAdmin ? '🛡️ 管理員' : '一般會員'))
const primary = computed(() => Boolean(account.session?.primary))
const choice = computed(() => choiceForSlug(account.pet?.speciesSlug, account.pet?.choiceId))
const cage = computed(() => account.pet?.layout?.cage || null)
const trust = computed(() => account.pet?.care?.trust)
const trustText = computed(() => {
  if (trust.value == null) return '—'
  return `${trust.value} · ${trustStage(trust.value).label}`
})
const selectedColor = computed(() => (settings.followSystem ? 'system' : settings.color))

watch(() => account.session, (session) => {
  displayName.value = session?.displayName || ''
  accountName.value = session?.account || ''
}, { deep: true })

async function saveProfile() {
  profileBusy.value = true
  profileNote.value = ''
  profileError.value = ''
  try {
    await account.updateProfile({
      displayName: displayName.value,
      account: primary.value ? undefined : accountName.value,
    })
    profileNote.value = '已儲存，上方帳號會一起更新。'
  } catch (err) {
    profileError.value = err.message || '這次沒有存成功'
  } finally {
    profileBusy.value = false
  }
}

async function savePassword() {
  passwordNote.value = ''
  passwordError.value = ''
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = '兩次新密碼不一樣。'
    return
  }
  passwordBusy.value = true
  try {
    await account.changePassword(currentPassword.value, newPassword.value)
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordNote.value = '密碼已更新。'
  } catch (err) {
    passwordError.value = err.message || '密碼沒有改成功'
  } finally {
    passwordBusy.value = false
  }
}

function exportSave() {
  const payload = {
    account: account.session?.account || '',
    displayName: account.session?.displayName || '',
    pet: account.pet || null,
    exportedAt: new Date().toISOString(),
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `hammyguide-${account.session?.account || 'save'}.json`
  link.click()
  URL.revokeObjectURL(url)
  actionNote.value = '存檔已下載。'
}

function replayGuide() {
  try { localStorage.removeItem('hammyguide.guide.v1') } catch { /* ignore */ }
  router.push('/')
}

function resetHabitat() {
  router.push({path:'/',query:{reset:String(Date.now())}})
}

async function deleteAccount() {
  actionError.value = ''
  if (deleteStep.value < 1) {
    deleteStep.value = 1
    return
  }
  try {
    await account.deleteOwnAccount(deletePassword.value)
    router.push('/login')
  } catch (err) {
    actionError.value = err.message || '帳號沒有刪成功'
  }
}

function logout() {
  account.logout()
}
</script>

<template>
  <div class="account-center">
    <section class="account-card">
      <p class="kicker">帳號中心</p>
      <div class="profile-head">
        <span class="profile-avatar" aria-hidden="true">{{ initial }}</span>
        <div>
          <h1>{{ label }}</h1>
          <p class="role-badge" :data-role="account.session?.role">{{ roleText }}</p>
        </div>
      </div>
      <p class="account-lead">登入帳號 {{ account.session?.account }}</p>
      <label class="field">顯示名稱
        <input v-model="displayName" maxlength="40" autocomplete="nickname" placeholder="例如豆花的家人">
      </label>
      <label class="field">帳號名稱
        <input v-model="accountName" maxlength="80" autocomplete="username" :disabled="primary">
      </label>
      <p v-if="primary" class="hint">主要管理員帳號名稱固定，顯示名稱仍可修改。</p>
      <p v-if="profileError" class="note bad" role="alert">{{ profileError }}</p>
      <p v-else-if="profileNote" class="note ok">{{ profileNote }}</p>
      <button class="btn btn-primary" type="button" :disabled="profileBusy" @click="saveProfile">儲存基本資料</button>
      <button v-if="account.isAdmin" class="btn btn-soft admin-shortcut" type="button" @click="ui.adminOpen = true">🛡️ 開啟管理後台</button>
    </section>

    <section class="account-card">
      <button class="fold" type="button" :aria-expanded="passwordOpen" @click="passwordOpen = !passwordOpen">
        <span>修改密碼</span>
        <span aria-hidden="true">{{ passwordOpen ? '收合' : '展開' }}</span>
      </button>
      <div v-if="passwordOpen" class="fold-body">
        <label class="field secret">目前密碼
          <span class="secret-box">
            <input v-model="currentPassword" :type="showCurrent ? 'text' : 'password'" autocomplete="current-password">
            <button class="eye" type="button" :aria-pressed="showCurrent" :aria-label="showCurrent ? '隱藏目前密碼' : '顯示目前密碼'" @click="showCurrent = !showCurrent">{{ showCurrent ? '隱藏' : '顯示' }}</button>
          </span>
        </label>
        <label class="field secret">新密碼
          <span class="secret-box">
            <input v-model="newPassword" :type="showNew ? 'text' : 'password'" autocomplete="new-password">
            <button class="eye" type="button" :aria-pressed="showNew" :aria-label="showNew ? '隱藏新密碼' : '顯示新密碼'" @click="showNew = !showNew">{{ showNew ? '隱藏' : '顯示' }}</button>
          </span>
        </label>
        <label class="field secret">確認新密碼
          <span class="secret-box">
            <input v-model="confirmPassword" :type="showConfirm ? 'text' : 'password'" autocomplete="new-password">
            <button class="eye" type="button" :aria-pressed="showConfirm" :aria-label="showConfirm ? '隱藏確認密碼' : '顯示確認密碼'" @click="showConfirm = !showConfirm">{{ showConfirm ? '隱藏' : '顯示' }}</button>
          </span>
        </label>
        <p class="hint">至少 6 個字，不要用太常見的密碼。</p>
        <p v-if="passwordError" class="note bad" role="alert">{{ passwordError }}</p>
        <p v-else-if="passwordNote" class="note ok">{{ passwordNote }}</p>
        <button class="btn btn-primary" type="button" :disabled="passwordBusy" @click="savePassword">更新密碼</button>
      </div>
    </section>

    <section class="account-card">
      <p class="kicker">鼠寶與存檔</p>
      <h2>{{ account.pet?.name || '尚未領養' }}</h2>
      <dl v-if="account.pet?.name">
        <div><dt>種類</dt><dd>{{ choice?.label || '—' }}</dd></div>
        <div><dt>成長</dt><dd>{{ growthLabel(account.pet?.care?.carePoints) }}</dd></div>
        <div><dt>親人度</dt><dd>{{ trustText }}</dd></div>
        <div><dt>籠子</dt><dd>{{ cage ? `${cage.lengthCm}×${cage.widthCm}×${cage.heightCm} cm` : '—' }}</dd></div>
      </dl>
      <p v-else class="account-lead">還沒有綁定的鼠寶。可以先回鼠窩試玩。</p>
      <div class="action-grid">
        <RouterLink class="btn btn-primary" to="/">回鼠窩</RouterLink>
        <button class="btn btn-soft" type="button" @click="replayGuide">重看新手教學</button>
        <button class="btn btn-soft" type="button" @click="exportSave">匯出鼠窩存檔</button>
        <button class="btn btn-soft" type="button" @click="resetHabitat">申請重新領養</button>
      </div>

      <p v-if="actionNote" class="note ok">{{ actionNote }}</p>
    </section>

    <section class="account-card">
      <p class="kicker">介面偏好</p>
      <p class="pref-label">主題色</p>
      <div class="chip-row" role="radiogroup" aria-label="主題色">
        <button
          v-for="[id, name] in colors"
          :key="id"
          class="chip"
          :class="{ on: selectedColor === id }"
          type="button"
          role="radio"
          :aria-checked="selectedColor === id"
          @click="settings.choose(id)"
        >{{ name }}</button>
      </div>
      <label class="toggle"><input v-model="settings.snow" type="checkbox"> 下雪特效</label>
      <label class="toggle"><input v-model="settings.festive" type="checkbox"> 節慶掛飾</label>
      <label class="toggle"><input :checked="settings.motion === 'reduced'" type="checkbox" @change="settings.motion = $event.target.checked ? 'reduced' : 'full'"> 減少動態</label>
    </section>

    <section class="account-card">
      <p class="kicker">帳號操作</p>
      <button class="btn btn-soft" type="button" @click="logout">登出</button>
      <template v-if="!primary">
        <button class="btn btn-soft danger" type="button" @click="deleteAccount">{{ deleteStep ? '確認刪除我的帳號' : '刪除我的帳號' }}</button>
        <label v-if="deleteStep" class="field">輸入目前密碼確認
          <input v-model="deletePassword" type="password" autocomplete="current-password">
        </label>
        <p v-if="deleteStep" class="hint">刪除後這個帳號和鼠寶存檔都會拿掉。</p>
      </template>
      <p v-else class="hint">主要管理員帳號會留著，不能從這裡刪除。</p>
      <p v-if="actionError" class="note bad" role="alert">{{ actionError }}</p>
    </section>
  </div>
</template>

<style scoped>
.account-center {
  width: min(420px, 100%);
  display: grid;
  gap: 12px;
  padding-bottom: 12px;
}
.account-card {
  padding: 18px;
  border-radius: 24px;
  background: var(--c-surface);
  color: var(--c-ink);
  border: 1px solid var(--c-line);
  box-shadow: var(--sh-3);
  display: grid;
  gap: 10px;
}
.account-card h1, .account-card h2 { margin: 0; }
.account-card h1 { font-size: 26px; }
.account-card h2 { font-size: 22px; }
.profile-head { display: flex; align-items: center; gap: 12px; }
.profile-avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #f3d2a8;
  color: #5a3218;
  font-weight: 800;
  font-size: 22px;
  flex: none;
}
.role-badge {
  display: inline-flex;
  margin: 4px 0 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: #e7eee4;
  color: #2f4a38;
}
.role-badge[data-role='admin'] { background: #f3d2a8; color: #6a3b22; }
.account-lead, .hint { margin: 0; color: var(--c-muted); }
.field { display: grid; gap: 6px; margin: 0; font-weight: 800; }
.account-card input:not([type='checkbox']) {
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border: 1.5px solid var(--c-line);
  border-radius: 14px;
  background: var(--c-surface);
  color: var(--c-ink);
  -webkit-text-fill-color: var(--c-ink);
  caret-color: var(--c-ink);
  font: inherit;
}
.account-card input:disabled { opacity: 0.72; }
.account-card input:not([type='checkbox']):-webkit-autofill,
.account-card input:not([type='checkbox']):-webkit-autofill:hover,
.account-card input:not([type='checkbox']):-webkit-autofill:focus,
.account-card input:not([type='checkbox']):-webkit-autofill:active {
  -webkit-text-fill-color: var(--c-ink) !important;
  caret-color: var(--c-ink);
  box-shadow: 0 0 0 1000px var(--c-surface) inset !important;
  transition: background-color 9999s ease-out;
}
.secret-box { position: relative; display: block; }
.secret-box input { padding-right: 68px; }
.eye {
  position: absolute;
  right: 4px;
  top: 4px;
  min-width: 56px;
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: var(--c-surface);
  color: var(--c-ink);
  font-weight: 800;
}
.fold {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 800;
  font-size: 20px;
}
.fold-body { display: grid; gap: 10px; }
.note { margin: 0; font-weight: 800; }
.note.ok { color: var(--c-safe); }
.note.bad { color: var(--c-avoid); }
.admin-shortcut { width: 100%; }
dl { margin: 0; display: grid; gap: 8px; }
dl div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--c-surface) 70%, var(--c-line));
}
dt { color: var(--c-muted); }
dd { margin: 0; font-weight: 800; text-align: right; }
.action-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.action-grid .btn { width: 100%; min-height: 44px; padding: 0 10px; font-size: 15px; }
.pref-label { margin: 0; font-weight: 800; }
.chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  min-height: 40px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1.5px solid var(--c-line);
  background: transparent;
  color: inherit;
  font-weight: 800;
}
.chip.on { background: #f3d2a8; color: #5a3218; border-color: #c9843a; }
.toggle { display: flex; align-items: center; gap: 10px; min-height: 40px; font-weight: 800; }
.toggle input { width: 22px; height: 22px; flex: none; margin: 0; }
.danger { color: #8a2f24; }
html[data-theme='night'] .profile-avatar,
html[data-theme='night'] .role-badge[data-role='admin'],
html[data-theme='night'] .chip.on { background: #8a5a32; color: #fff4e4; }
html[data-theme='night'] .role-badge { background: #31485c; color: #fff8ef; }
html[data-theme='night'] .account-card input:not([type='checkbox']),
html[data-theme='night'] .eye { background: #243140; color: #fff8ef; -webkit-text-fill-color: #fff8ef; }
@media (max-width: 420px) {
  .action-grid { grid-template-columns: 1fr; }
}
</style>
