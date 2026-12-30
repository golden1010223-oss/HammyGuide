<script setup>
import { computed, ref, watch } from 'vue'
import { choiceForSlug } from '@/data/speciesGuide.js'
import { growthLabel } from '@shared/habitat/supplies.js'
import Icon from '@/components/base/Icon.vue'
import { useAccount } from '@/stores/account'
import { useUi } from '@/stores/ui'

const account = useAccount()
const ui = useUi()
const query = ref('')
const users = ref([])
const metrics = ref({ accounts: 0, adopted: 0, admins: 0 })
const loading = ref(false)
const error = ref('')
const pending = ref(null)
const busyId = ref('')
const editing = ref(null)
const draftName = ref('')
const draftPassword = ref('')
const note = ref('')

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return users.value
  return users.value.filter((user) => {
    const hay = [user.account, user.displayName, user.email, user.pet?.name].filter(Boolean).join(' ').toLowerCase()
    return hay.includes(needle)
  })
})

function speciesText(pet) {
  return choiceForSlug(pet?.speciesSlug, pet?.choiceId)?.label || pet?.speciesSlug || '—'
}

function cageText(pet) {
  const cage = pet?.cage
  if (!cage?.lengthCm) return '—'
  return `${cage.lengthCm}×${cage.widthCm || '—'}×${cage.heightCm || '—'} cm`
}

function whenText(user) {
  const value = user.updatedAt || user.createdAt
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('zh-TW', { hour12: false })
}

function ask(user, action) {
  pending.value = { id: user.id, action }
  editing.value = null
  error.value = ''
  note.value = ''
}

function startEdit(user, field) {
  pending.value = null
  editing.value = { id: user.id, field }
  draftName.value = user.displayName || ''
  draftPassword.value = ''
  error.value = ''
  note.value = ''
}

function cancelEdit() {
  editing.value = null
  draftPassword.value = ''
}

function cancelAsk() {
  pending.value = null
}

async function load() {
  if (!account.isAdmin) return
  loading.value = true
  error.value = ''
  try {
    const data = await account.listUsers()
    users.value = data.users || []
    metrics.value = data.metrics || { accounts: users.value.length, adopted: 0, admins: 0 }
  } catch (err) {
    error.value = err.message || '暫時無法載入帳號'
  } finally {
    loading.value = false
  }
}

async function confirmAsk(user) {
  const action = pending.value?.action
  if (!action || pending.value?.id !== user.id) return
  busyId.value = user.id
  error.value = ''
  try {
    if (action === 'reset') await account.updateUser(user.id, { resetPet: true })
    if (action === 'promote') await account.updateUser(user.id, { role: 'admin' })
    if (action === 'demote') await account.updateUser(user.id, { role: 'member' })
    if (action === 'delete') {
      await account.deleteUser(user.id)
      if (account.session?.account === user.account) {
        account.logout()
        ui.adminOpen = false
      }
    }
    pending.value = null
    note.value = action === 'reset' ? '鼠窩已重設。' : '帳號已更新。'
    if (account.isAdmin) await load()
  } catch (err) {
    error.value = err.message || '這次沒有改成功'
  } finally {
    busyId.value = ''
  }
}

async function saveEdit(user) {
  const field = editing.value?.field
  if (!field || editing.value?.id !== user.id) return
  busyId.value = user.id
  error.value = ''
  note.value = ''
  try {
    if (field === 'name') await account.updateUser(user.id, { displayName: draftName.value })
    if (field === 'password') await account.updateUser(user.id, { password: draftPassword.value })
    editing.value = null
    draftPassword.value = ''
    note.value = field === 'password' ? '密碼已重設。' : '顯示名稱已更新。'
    if (account.isAdmin) await load()
  } catch (err) {
    error.value = err.message || '這次沒有改成功'
  } finally {
    busyId.value = ''
  }
}

watch(() => ui.adminOpen, (open) => {
  if (open) {
    query.value = ''
    pending.value = null
    editing.value = null
    note.value = ''
    load()
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="ios-modal">
      <div v-if="ui.adminOpen && account.isAdmin" class="admin-scrim" @click.self="ui.adminOpen = false">
        <section class="admin-panel" role="dialog" aria-modal="true" aria-label="管理後台">
          <header class="admin-head">
            <div>
              <p class="kicker">管理員</p>
              <h2>管理後台</h2>
            </div>
            <button class="icon-btn" type="button" aria-label="關閉管理後台" @click="ui.adminOpen = false">
              <Icon name="close" />
            </button>
          </header>

          <div class="admin-metrics" aria-label="帳號摘要">
            <article>
              <span>總帳號數</span>
              <strong>{{ metrics.accounts }}</strong>
            </article>
            <article>
              <span>已領養鼠寶數</span>
              <strong>{{ metrics.adopted }}</strong>
            </article>
            <article>
              <span>管理員數</span>
              <strong>{{ metrics.admins }}</strong>
            </article>
          </div>

          <label class="admin-search">
            <span>搜尋帳號或鼠寶</span>
            <input v-model="query" type="search" placeholder="帳號、Email 或鼠寶名字" autocomplete="off">
          </label>

          <p v-if="error" class="admin-error" role="alert">{{ error }}</p>
          <p v-else-if="note" class="admin-note">{{ note }}</p>
          <p v-else-if="loading" class="admin-empty">正在讀取已儲存的帳號…</p>
          <p v-else-if="!filtered.length" class="admin-empty">沒有符合的帳號。</p>

          <ul v-else class="admin-list">
            <li v-for="user in filtered" :key="user.id" class="admin-card">
              <div class="admin-card-top">
                <strong>{{ user.displayName || user.account }}</strong>
                <span class="role-badge" :data-role="user.role">{{ user.role === 'admin' ? '管理員' : '會員' }}</span>
              </div>
              <p v-if="user.displayName" class="admin-time">帳號 {{ user.account }}</p>
              <p v-if="user.pet?.name" class="admin-pet">
                {{ user.pet.name }} · {{ speciesText(user.pet) }} · {{ growthLabel(user.pet.carePoints) }} · {{ cageText(user.pet) }}
              </p>
              <p v-else class="admin-pet">尚未領養</p>
              <p class="admin-time">更新 {{ whenText(user) }}</p>

              <div v-if="editing?.id === user.id" class="admin-confirm">
                <label v-if="editing.field === 'name'" class="admin-edit">
                  <span>顯示名稱</span>
                  <input v-model="draftName" maxlength="40" autocomplete="off">
                </label>
                <label v-else class="admin-edit">
                  <span>新密碼</span>
                  <input v-model="draftPassword" type="password" maxlength="80" autocomplete="new-password" placeholder="至少 6 個字">
                </label>
                <div class="admin-actions">
                  <button class="btn btn-soft btn-sm" type="button" @click="cancelEdit">取消</button>
                  <button class="btn btn-primary btn-sm" type="button" :disabled="busyId === user.id" @click="saveEdit(user)">儲存</button>
                </div>
              </div>
              <div v-else-if="pending?.id === user.id" class="admin-confirm">
                <p v-if="pending.action === 'reset'">確定重設 {{ user.account }} 的鼠窩？</p>
                <p v-else-if="pending.action === 'promote'">確定把 {{ user.account }} 設為管理員？</p>
                <p v-else-if="pending.action === 'demote'">確定把 {{ user.account }} 降為會員？</p>
                <p v-else>確定刪除 {{ user.account }}？</p>
                <div class="admin-actions">
                  <button class="btn btn-soft btn-sm" type="button" @click="cancelAsk">取消</button>
                  <button class="btn btn-primary btn-sm" type="button" :disabled="busyId === user.id" @click="confirmAsk(user)">確認</button>
                </div>
              </div>
              <div v-else class="admin-actions">
                <button class="btn btn-soft btn-sm" type="button" @click="startEdit(user, 'name')">修改顯示名稱</button>
                <button
                  v-if="!user.primary"
                  class="btn btn-soft btn-sm"
                  type="button"
                  @click="startEdit(user, 'password')"
                >重設密碼</button>
                <button class="btn btn-soft btn-sm" type="button" @click="ask(user, 'reset')">重設鼠窩</button>
                <button
                  v-if="!user.primary && user.role !== 'admin'"
                  class="btn btn-soft btn-sm"
                  type="button"
                  @click="ask(user, 'promote')"
                >設為管理員</button>
                <button
                  v-if="!user.primary && user.role === 'admin'"
                  class="btn btn-soft btn-sm"
                  type="button"
                  @click="ask(user, 'demote')"
                >降為會員</button>
                <button
                  v-if="!user.primary"
                  class="btn btn-soft btn-sm admin-danger"
                  type="button"
                  @click="ask(user, 'delete')"
                >刪除帳號</button>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.admin-scrim {
  position: fixed;
  inset: 0;
  z-index: 86;
  background: rgba(42, 33, 28, 0.42);
  display: grid;
  align-items: end;
  justify-items: center;
  padding: 12px 12px calc(104px + env(safe-area-inset-bottom));
}
.admin-panel {
  width: min(720px, 100%);
  max-height: min(78dvh, 720px);
  overflow: auto;
  padding: 16px 16px 18px;
  border-radius: 24px;
  background: #fffdf8;
  color: #2a211c;
  border: 1px solid #c4a484;
  box-shadow: 0 18px 40px rgba(64, 51, 43, 0.18);
  display: grid;
  gap: 12px;
}
.admin-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.admin-head h2 { margin: 0; }
.admin-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.admin-metrics article {
  padding: 10px 8px;
  border-radius: 16px;
  background: #f4efe6;
  display: grid;
  gap: 4px;
  text-align: center;
}
.admin-metrics span { color: #5c4e45; font-size: 12px; font-weight: 700; }
.admin-metrics strong { font-size: 22px; }
.admin-search { display: grid; gap: 6px; font-weight: 800; }
.admin-search input {
  min-height: 44px;
  border-radius: 14px;
  border: 1px solid #c4a484;
  background: #fffaf3;
  color: inherit;
  padding: 0 12px;
  font: inherit;
}
.admin-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.admin-card {
  padding: 12px;
  border-radius: 18px;
  background: #f7f1e7;
  display: grid;
  gap: 6px;
}
.admin-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.role-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: #e7eee4;
  color: #2f4a38;
}
.role-badge[data-role='admin'] { background: #f3d2a8; color: #6a3b22; }
.admin-pet, .admin-time, .admin-empty, .admin-error, .admin-confirm p { margin: 0; }
.admin-time { color: #5c4e45; font-size: 12px; }
.admin-error { color: #8a2f24; font-weight: 800; }
.admin-note { margin: 0; color: #2f4a38; font-weight: 800; }
.admin-edit { display: grid; gap: 6px; font-weight: 800; }
.admin-edit input {
  min-height: 44px;
  border-radius: 14px;
  border: 1px solid #c4a484;
  background: #fffaf3;
  color: inherit;
  padding: 0 12px;
  font: inherit;
}
.admin-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.admin-danger { color: #8a2f24; }
.admin-confirm { display: grid; gap: 8px; padding-top: 4px; }
html[data-theme='night'] .admin-panel { background: #1c2836; color: #fff8ef; border-color: #e4b48a; }
html[data-theme='night'] .admin-metrics article,
html[data-theme='night'] .admin-card { background: #243444; }
html[data-theme='night'] .admin-metrics span,
html[data-theme='night'] .admin-time { color: #d7cdc2; }
html[data-theme='night'] .admin-search input,
html[data-theme='night'] .admin-edit input { background: #182230; border-color: #e4b48a; color: #fff8ef; }
html[data-theme='night'] .admin-note { color: #d7f0d2; }
html[data-theme='night'] .role-badge { background: #31485c; color: #fff8ef; }
html[data-theme='night'] .role-badge[data-role='admin'] { background: #8a5a32; color: #fff4e4; }

@media (min-width: 900px) {
  .admin-scrim {
    align-items: stretch;
    justify-items: end;
    padding: 78px 16px 104px;
  }
  .admin-panel {
    width: min(440px, 100%);
    max-height: calc(100dvh - 182px);
    border-radius: 28px;
  }
}
</style>
