import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/api/http.js'

const SESSION = 'hammyguide.account.v1'
const PET = 'hammyguide.pet.v1'
const LOCAL = 'hammyguide.accounts.local.v1'
const WEAK = new Set(['123456', '1234567', '12345678', 'password', 'qwerty', '111111', '000000', 'abc123'])
const isBuiltinAdmin = account => ['admin','sacn0223'].includes(account)
const petKey = session => session?.id ? PET+'.'+session.id : PET

function weakPassword(password) {
  return String(password || '').length < 6 || WEAK.has(String(password || '').toLowerCase())
}

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}

function writeLocal(rows) {
  localStorage.setItem(LOCAL, JSON.stringify(rows))
}

async function digest(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((n) => n.toString(16).padStart(2, '0')).join('')
}

function stamp() {
  return new Date().toISOString()
}

function normalizeRow(row) {
  const account = String(row?.account || '').trim().toLowerCase()
  return {
    id: row?.id || row?.salt || account,
    account,
    salt: row?.salt || '',
    hash: row?.hash || '',
    role: row?.role === 'admin' || isBuiltinAdmin(account) ? 'admin' : 'member',
    displayName: String(row?.displayName || '').trim().slice(0, 40),
    createdAt: row?.createdAt || stamp(),
    updatedAt: row?.updatedAt || row?.createdAt || stamp(),
    pet: row?.pet || null,
  }
}

async function ensureLocalAdmin(rows) {
  return rows.map(normalizeRow)
}

function petSummary(pet) {
  if (!pet?.name) return null
  const cage = pet.layout?.cage
  return {
    name: pet.name || '',
    choiceId: pet.choiceId || '',
    speciesSlug: pet.speciesSlug || '',
    carePoints: pet.care?.carePoints ?? null,
    trust: pet.care?.trust ?? null,
    cage: cage ? {
      lengthCm: cage.lengthCm,
      widthCm: cage.widthCm,
      heightCm: cage.heightCm,
    } : null,
    updatedAt: pet.updatedAt || null,
  }
}

export const useAccount = defineStore('account', () => {
  const session = ref(read(SESSION, null))
  const legacyPet = read(PET, null)
  const pet = ref(read(petKey(session.value), legacyPet))
  if (session.value?.id && legacyPet) {
    localStorage.setItem(petKey(session.value), JSON.stringify(pet.value))
    localStorage.removeItem(PET)
  }
  const signedIn = computed(() => Boolean(session.value?.token))
  const isAdmin = computed(() => session.value?.role === 'admin')

  function saveSession(next) {
    session.value = next
    if (next) localStorage.setItem(SESSION, JSON.stringify(next))
    else localStorage.removeItem(SESSION)
  }

  function rememberLocalPet(next) {
    if (!session.value?.local) return
    const rows = read(LOCAL, []).map(normalizeRow)
    const row = rows.find((item) => item.account === session.value.account)
    if (!row) return
    row.pet = next
    row.updatedAt = stamp()
    writeLocal(rows)
  }

  function savePet(next) {
    pet.value = next
    if (next) localStorage.setItem(petKey(session.value), JSON.stringify(next))
    else localStorage.removeItem(petKey(session.value))
    rememberLocalPet(next)
  }

  function sessionFrom(user, token, local) {
    return {
      account: user.account,
      displayName: user.displayName || '',
      token,
      local,
      role: user.role === 'admin' ? 'admin' : 'member',
      primary: Boolean(user.primary) || isBuiltinAdmin(user.account),
      id: user.id || user.account,
    }
  }

  async function register(account, password) {
    if (weakPassword(password)) {
      const weak = new Error('密碼太短或太常見')
      weak.status = 400
      throw weak
    }
    const result = await api('/auth/register', { method:'POST', body:{account,password}, signal:AbortSignal.timeout(22000) })
    saveSession(sessionFrom(result.data.user,result.data.token,false))
    if (pet.value) {
      savePet(pet.value)
      localStorage.removeItem(PET)
      await pushPet()
    }
    return result.data.user
  }

  async function login(account,password) {
    const result = await api('/auth/login',{method:'POST',body:{account,password},signal:AbortSignal.timeout(22000)})
    const guest = pet.value
    saveSession(sessionFrom(result.data.user,result.data.token,false))
    pet.value = read(petKey(session.value),null)
    const remote = await pullPet()
    if (remote === null && !pet.value && guest) {
      savePet(guest)
      localStorage.removeItem(PET)
      await pushPet()
    }
    return result.data.user
  }

  async function refreshSession() {
    if (!session.value?.token) return session.value
    if (session.value.local) {
      const rows = await ensureLocalAdmin(read(LOCAL, []))
      const row = rows.find((item) => item.account === session.value.account)
      if (row) saveSession(sessionFrom(row, session.value.token, true))
      return session.value
    }
    try {
      const result = await api('/auth/me', { headers: { Authorization: `Bearer ${session.value.token}` } })
      saveSession(sessionFrom(result.data.user, session.value.token, false))
    } catch { /* keep the saved session */ }
    return session.value
  }

  function logout() {
    saveSession(null)
    pet.value = read(PET,null)
  }

  async function updateProfile(body) {
    if (!session.value?.token) {
      const denied = new Error('還沒登入')
      denied.status = 401
      throw denied
    }
    const displayName = body.displayName === undefined ? undefined : String(body.displayName || '').trim().slice(0, 40)
    const nextAccount = body.account === undefined ? undefined : String(body.account || '').trim().toLowerCase()
    if (!session.value.local) {
      try {
        const result = await api('/auth/profile', { method: 'PATCH', headers: authHeaders(), body: { displayName, account: nextAccount } })
        saveSession(sessionFrom(result.data.user, session.value.token, false))
        return result.data.user
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    const row = rows.find((item) => item.account === session.value.account)
    if (!row) {
      const missing = new Error('找不到這個帳號')
      missing.status = 404
      throw missing
    }
    if (displayName !== undefined) row.displayName = displayName
    if (nextAccount && nextAccount !== row.account) {
      if (isBuiltinAdmin(row.account)) {
        const blocked = new Error('主要管理員帳號不能改名')
        blocked.status = 403
        throw blocked
      }
      if (nextAccount.length < 2) {
        const bad = new Error('帳號至少 2 個字')
        bad.status = 400
        throw bad
      }
      if (isBuiltinAdmin(nextAccount) || rows.some((item) => item.account === nextAccount)) {
        const taken = new Error('這個帳號已經有人用了')
        taken.status = 409
        throw taken
      }
      row.account = nextAccount
    }
    row.updatedAt = stamp()
    writeLocal(rows)
    saveSession(sessionFrom(row, session.value.token, true))
    return { account: row.account, displayName: row.displayName, role: row.role, id: row.id, primary: isBuiltinAdmin(row.account) }
  }

  async function changePassword(currentPassword, newPassword) {
    if (!session.value?.token) {
      const denied = new Error('還沒登入')
      denied.status = 401
      throw denied
    }
    if (weakPassword(newPassword)) {
      const weak = new Error('密碼太短或太常見')
      weak.status = 400
      throw weak
    }
    if (!session.value.local) {
      try {
        const result = await api('/auth/password', {
          method: 'PATCH',
          headers: authHeaders(),
          body: { currentPassword, newPassword },
        })
        saveSession(sessionFrom(result.data.user, result.data.token, false))
        return result.data.user
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    const row = rows.find((item) => item.account === session.value.account)
    if (!row || (await digest(currentPassword, row.salt)) !== row.hash) {
      const bad = new Error('目前密碼不對')
      bad.status = 401
      throw bad
    }
    row.salt = crypto.randomUUID()
    row.hash = await digest(newPassword, row.salt)
    row.updatedAt = stamp()
    writeLocal(rows)
    saveSession(sessionFrom(row, `local-${row.salt}`, true))
    return { account: row.account, displayName: row.displayName, role: row.role, id: row.id }
  }

  async function deleteOwnAccount(password) {
    if (!session.value?.token) {
      const denied = new Error('還沒登入')
      denied.status = 401
      throw denied
    }
    if (session.value.primary || isBuiltinAdmin(session.value.account)) {
      const blocked = new Error('主要管理員帳號不能刪除')
      blocked.status = 403
      throw blocked
    }
    if (!session.value.local) {
      try {
        await api('/auth/account', { method: 'DELETE', headers: authHeaders(), body: { password } })
        savePet(null)
        logout()
        return true
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    const row = rows.find((item) => item.account === session.value.account)
    if (!row || (await digest(password, row.salt)) !== row.hash) {
      const bad = new Error('密碼不對')
      bad.status = 401
      throw bad
    }
    writeLocal(rows.filter((item) => item.id !== row.id))
    savePet(null)
    logout()
    return true
  }

  async function releasePet(reason){
    if(!pet.value||!['practice','mistake','new','other'].includes(reason))return false
    const owner=session.value?.token
    if(owner&&!session.value?.local){
      await api('/pet/reset',{method:'POST',headers:{Authorization:'Bearer '+owner},body:{reason,seed:pet.value.care?.seed||''}})
      if(owner!==session.value?.token)return false
    }else localStorage.setItem(petKey(session.value)+'.feedback',reason)
    clearPet()
    return true
  }
  function clearPet() {
    savePet(null)
  }

  async function pullPet() {
    if (!session.value || session.value.local) return pet.value
    const owner = session.value.token
    try {
      const result = await api('/pet', { headers: { Authorization: `Bearer ${session.value.token}` } })
      if (owner !== session.value?.token) return undefined
      if (result.data) {
        savePet(result.data)
        return result.data
      }
      return null
    } catch { return undefined /* unknown remote state; do not overwrite */ }
    return pet.value
  }

  async function pushPet(newAdoption=false) {
    if (!pet.value || !session.value || session.value.local) return 'local'
    try {
      const owner=session.value.token, sent=pet.value
      const result=await api('/pet', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${session.value.token}` },
        body: {...sent,newAdoption},
        keepalive: new Blob([JSON.stringify({...sent,newAdoption})]).size < 60000,
      })
      if(owner===session.value?.token && sent===pet.value && result.data?.care?.seed!==sent.care?.seed)savePet(result.data)
    return 'cloud'
    } catch { return 'offline' }
  }

  async function adopt(next,newAdoption=false) {
    if(pet.value && (pet.value.choiceId!==next.choiceId||pet.value.speciesSlug!==next.speciesSlug))return
    savePet({ ...pet.value, ...next })
    return pushPet(newAdoption)
  }

  function authHeaders() {
    return { Authorization: `Bearer ${session.value?.token || ''}` }
  }

  async function localUsers() {
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    if (session.value?.local && pet.value) {
      const current = rows.find((row) => row.account === session.value.account)
      if (current && !current.pet) current.pet = pet.value
    }
    const users = rows.map((row) => ({
      id: row.id,
      account: row.account,
      displayName: row.displayName || '',
      role: row.role,
      primary: isBuiltinAdmin(row.account),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      pet: petSummary(row.pet),
    }))
    return {
      users,
      metrics: {
        accounts: users.length,
        adopted: users.filter((row) => row.pet?.name).length,
        admins: users.filter((row) => row.role === 'admin').length,
      },
    }
  }

  async function listUsers() {
    if (!isAdmin.value) {
      const denied = new Error('只有管理員可以管理帳號')
      denied.status = 403
      throw denied
    }
    if (!session.value?.local) {
      try {
        const result = await api('/admin/users', { headers: authHeaders() })
        return result.data
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    return localUsers()
  }

  async function updateUser(id, body) {
    if (!session.value?.local) {
      try {
        const result = await api(`/admin/users/${id}`, { method: 'PATCH', headers: authHeaders(), body })
        const updated = result.data.user
        if (body.resetPet && session.value?.account === updated.account) {
          pet.value = null
          localStorage.removeItem(petKey(session.value))
          localStorage.removeItem('hammyguide.habitat.draft.v1')
        }
        if ((body.role || body.displayName !== undefined) && session.value?.account === updated.account) {
          saveSession(sessionFrom(updated, session.value.token, false))
        }
        return updated
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    const row = rows.find((item) => item.id === id || item.account === id)
    if (!row) {
      const missing = new Error('找不到這個帳號')
      missing.status = 404
      throw missing
    }
    if (body.role && isBuiltinAdmin(row.account) && body.role !== 'admin') {
      const blocked = new Error('主要管理員帳號不能降為會員')
      blocked.status = 403
      throw blocked
    }
    if (body.displayName !== undefined) row.displayName = String(body.displayName || '').trim().slice(0, 40)
    if (body.password) {
      if (isBuiltinAdmin(row.account)) {
        const blocked = new Error('主要管理員帳號請用自己的修改密碼')
        blocked.status = 403
        throw blocked
      }
      if (weakPassword(body.password)) {
        const weak = new Error('密碼太短或太常見')
        weak.status = 400
        throw weak
      }
      row.salt = crypto.randomUUID()
      row.hash = await digest(body.password, row.salt)
    }
    if (body.role) row.role = body.role
    if ((body.role || body.displayName !== undefined) && session.value?.account === row.account) {
      saveSession(sessionFrom(row, session.value.token, true))
    }
    if (body.resetPet) {
      row.pet = null
      if (session.value?.account === row.account) {
        pet.value = null
        localStorage.removeItem(PET)
        localStorage.removeItem('hammyguide.habitat.draft.v1')
      }
    }
    row.updatedAt = stamp()
    writeLocal(rows)
    return {
      id: row.id,
      account: row.account,
      displayName: row.displayName || '',
      role: row.role,
      primary: isBuiltinAdmin(row.account),
      pet: petSummary(row.pet),
    }
  }

  async function deleteUser(id) {
    if (!session.value?.local) {
      try {
        await api(`/admin/users/${id}`, { method: 'DELETE', headers: authHeaders() })
        return true
      } catch (error) {
        if (error.status && error.status < 500 && error.status !== 404) throw error
      }
    }
    const rows = await ensureLocalAdmin(read(LOCAL, []))
    const row = rows.find((item) => item.id === id || item.account === id)
    if (!row) {
      const missing = new Error('找不到這個帳號')
      missing.status = 404
      throw missing
    }
    if (isBuiltinAdmin(row.account)) {
      const blocked = new Error('主要管理員帳號不能刪除')
      blocked.status = 403
      throw blocked
    }
    writeLocal(rows.filter((item) => item.id !== row.id))
    if (session.value?.account === row.account) logout()
    return true
  }

  return {
    session,
    pet,
    signedIn,
    isAdmin,
    register,
    login,
    logout,
    adopt,
    pullPet,
    pushPet,
    savePet,
    releasePet,
    refreshSession,
    updateProfile,
    changePassword,
    deleteOwnAccount,
    listUsers,
    updateUser,
    deleteUser,
  }
})
