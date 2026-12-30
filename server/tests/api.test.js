import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.OWNER_ADMIN_PASSWORD = crypto.randomUUID()
process.env.ADMIN_PASSWORD = crypto.randomUUID()
delete process.env.MONGODB_URI

const { connectDb, disconnectDb } = await import('../src/db.js')
const { seed } = await import('../seed/seed.js')
const { createApp } = await import('../src/app.js')

let app

beforeAll(async () => {
  await connectDb()
  await seed()
  app = createApp()
})

afterAll(async () => {
  await disconnectDb()
})

describe('API', () => {
  it('exposes the same app from the Vercel function entry', async () => {
    const mod = await import('../../api/index.js')
    const health = await request(mod.default).get('/api/v1/health')
    expect(health.status).toBe(200)
    expect(typeof mod.default).toBe('function')
  })

  it('accepts only bounded movement choices and keeps an offline fallback',async()=>{
    const body={choices:['walk','rest'],traits:[95,12,80,23],energy:64,hunger:42,thirst:35,recent:[],blocked:[],trust:30}
    const good=await request(app).post('/api/v1/ai/intent').send(body)
    expect(good.body.data.mode).toBe('local')
    const bad=await request(app).post('/api/v1/ai/intent').send({...body,choices:['teleport']})
    expect(bad.status).toBe(400)
    const urgent=await request(app).post('/api/v1/ai/chat').send({message:'你好，鼠鼠流血了'})
    expect(urgent.body.data.serious).toBe(true)
  })

  it('registers, logs in, and saves a pet without email verification', async () => {
    const weak = await request(app).post('/api/v1/auth/register').send({ account: 'mina', password: '123456' })
    expect(weak.status).toBe(400)
    const created = await request(app).post('/api/v1/auth/register').send({ account: 'Mina', password: 'bedding-wheel' })
    expect(created.status).toBe(201)
    expect(created.body.data.token).toBeTruthy()
    const token = created.body.data.token
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`)
    expect(me.body.data.user.account).toBe('mina')
    const saved = await request(app).put('/api/v1/pet').set('Authorization', `Bearer ${token}`).send({
      name: '豆花',
      choiceId: 'syrian',
      speciesSlug: 'syrian',
      care: { speech: '墊料夠厚好舒服～' },
      layout: { cage: { lengthCm: 100 } },
    })
    expect(saved.status).toBe(200)
    const pet = await request(app).get('/api/v1/pet').set('Authorization', `Bearer ${token}`)
    expect(pet.body.data.name).toBe('豆花')
    const rejected=await request(app).put('/api/v1/pet').set('Authorization','Bearer '+token)
      .send({...pet.body.data,choiceId:'pudding',newAdoption:true})
    expect(rejected.status).toBe(409)
    const noReason=await request(app).post('/api/v1/pet/reset').set('Authorization','Bearer '+token).send({})
    expect(noReason.status).toBe(400)
    const seed=pet.body.data.care.seed
    expect(seed).toMatch(/^[0-9a-f]{16}$/)
    const changed=await request(app).put('/api/v1/pet').set('Authorization','Bearer '+token)
      .send({...pet.body.data,care:{seed:'0000000000000000'}})
    expect(changed.body.data.care.seed).toBe(seed)
    const rename=await request(app).put('/api/v1/pet').set('Authorization','Bearer '+token).send({...pet.body.data,name:'花生'})
    expect(rename.body.data.name).toBe('花生')
    const layout={cage:{lengthCm:80,widthCm:50,heightCm:50,beddingDepthCm:20},items:[
      {uid:'cup',type:'foodBowl',xCm:79,yCm:20,wCm:9,dCm:9,hCm:3,rotationDeg:45}
    ]}
    const invalid=await request(app).put('/api/v1/pet').set('Authorization','Bearer '+token).send({...pet.body.data,layout})
    expect(invalid.status).toBe(400)
    expect((await request(app).get('/api/v1/pet').set('Authorization','Bearer '+token)).body.data.name).toBe('花生')
    const reset=await request(app).post('/api/v1/pet/reset').set('Authorization','Bearer '+token).send({seed,reason:'practice'})
    expect(reset.status).toBe(200)
    const login = await request(app).post('/api/v1/auth/login').send({ account: 'mina', password: 'bedding-wheel' })
    expect(login.status).toBe(200)
    const bad = await request(app).post('/api/v1/auth/login').send({ account: 'mina', password: 'nope-nope' })
    expect(bad.status).toBe(401)
    expect(login.body.data.user.role).toBe('member')
  })

  it('logs in the built-in admin and blocks members from account management', async () => {
    const reserved = await request(app).post('/api/v1/auth/register').send({ account: 'admin', password: 'bedding-wheel' })
    expect(reserved.status).toBe(409)
    const ownerReserved = await request(app).post('/api/v1/auth/register').send({ account: 'sacn0223', password: 'bedding-wheel' })
    expect(ownerReserved.status).toBe(409)
    const ownerRegister = await request(app).post('/api/v1/auth/register').send({ account: 'sacn0223', password: process.env.OWNER_ADMIN_PASSWORD })
    expect(ownerRegister.status).toBe(409)
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({ account: 'sacn0223', password: process.env.OWNER_ADMIN_PASSWORD })
    expect(ownerLogin.status).toBe(200)
    expect(ownerLogin.body.data.user.role).toBe('admin')
    const adminLogin = await request(app).post('/api/v1/auth/login').send({ account: 'admin', password: process.env.ADMIN_PASSWORD })
    expect(adminLogin.status).toBe(200)
    expect(adminLogin.body.data.user.role).toBe('admin')
    const adminToken = ownerLogin.body.data.token
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${adminToken}`)
    expect(me.body.data.user.role).toBe('admin')
    expect(me.body.data.user.account).toBe('sacn0223')

    const member = await request(app).post('/api/v1/auth/register').send({ account: 'peanut', password: 'bedding-wheel' })
    expect(member.status).toBe(201)
    const memberToken = member.body.data.token
    await request(app).put('/api/v1/pet').set('Authorization', `Bearer ${memberToken}`).send({
      name: '花生',
      choiceId: 'syrian',
      speciesSlug: 'syrian',
      care: { carePoints: 12 },
      layout: { cage: { lengthCm: 100, widthCm: 50, heightCm: 50 } },
    })

    const guest = await request(app).get('/api/v1/admin/users')
    expect(guest.status).toBe(401)
    const denied = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${memberToken}`)
    expect(denied.status).toBe(403)
    const deniedPatch = await request(app).patch(`/api/v1/admin/users/${member.body.data.user.id}`).set('Authorization', `Bearer ${memberToken}`).send({ resetPet: true })
    expect(deniedPatch.status).toBe(403)
    const deniedDelete = await request(app).delete(`/api/v1/admin/users/${member.body.data.user.id}`).set('Authorization', `Bearer ${memberToken}`)
    expect(deniedDelete.status).toBe(403)

    const listed = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${adminToken}`)
    expect(listed.status).toBe(200)
    expect(listed.body.data.metrics.accounts).toBeGreaterThanOrEqual(2)
    expect(listed.body.data.metrics.admins).toBeGreaterThanOrEqual(1)
    const peanut = listed.body.data.users.find((user) => user.account === 'peanut')
    expect(peanut.role).toBe('member')
    expect(peanut.pet.name).toBe('花生')
    expect(listed.body.data.metrics.adopted).toBeGreaterThanOrEqual(1)

    const reset = await request(app).patch(`/api/v1/admin/users/${peanut.id}`).set('Authorization', `Bearer ${adminToken}`).send({ resetPet: true })
    expect(reset.status).toBe(200)
    expect(reset.body.data.user.pet).toBeNull()
    const gonePet = await request(app).get('/api/v1/pet').set('Authorization', `Bearer ${memberToken}`)
    expect(gonePet.body.data).toBeNull()

    const promoted = await request(app).patch(`/api/v1/admin/users/${peanut.id}`).set('Authorization', `Bearer ${adminToken}`).send({ role: 'admin' })
    expect(promoted.body.data.user.role).toBe('admin')
    const demoted = await request(app).patch(`/api/v1/admin/users/${peanut.id}`).set('Authorization', `Bearer ${adminToken}`).send({ role: 'member' })
    expect(demoted.body.data.user.role).toBe('member')

    const primary = listed.body.data.users.find((user) => user.account === 'sacn0223')
    expect(primary.role).toBe('admin')
    expect(primary.primary).toBe(true)
    const protectRole = await request(app).patch(`/api/v1/admin/users/${primary.id}`).set('Authorization', `Bearer ${adminToken}`).send({ role: 'member' })
    expect(protectRole.status).toBe(403)
    const protectDelete = await request(app).delete(`/api/v1/admin/users/${primary.id}`).set('Authorization', `Bearer ${adminToken}`)
    expect(protectDelete.status).toBe(403)
    const legacy = listed.body.data.users.find((user) => user.account === 'admin')
    expect(legacy.primary).toBe(true)
    const protectLegacy = await request(app).delete(`/api/v1/admin/users/${legacy.id}`).set('Authorization', `Bearer ${adminToken}`)
    expect(protectLegacy.status).toBe(403)

    const renamed = await request(app).patch('/api/v1/auth/profile').set('Authorization', `Bearer ${memberToken}`).send({ displayName: '花生爸', account: 'peanut-home' })
    expect(renamed.status).toBe(200)
    expect(renamed.body.data.user.displayName).toBe('花生爸')
    expect(renamed.body.data.user.account).toBe('peanut-home')
    const lockedName = await request(app).patch('/api/v1/auth/profile').set('Authorization', `Bearer ${adminToken}`).send({ account: 'owner-renamed' })
    expect(lockedName.status).toBe(403)
    const ownerName = await request(app).patch('/api/v1/auth/profile').set('Authorization', `Bearer ${adminToken}`).send({ displayName: '倉鼠管理員' })
    expect(ownerName.status).toBe(200)
    expect(ownerName.body.data.user.displayName).toBe('倉鼠管理員')

    const badCurrent = await request(app).patch('/api/v1/auth/password').set('Authorization', `Bearer ${memberToken}`).send({ currentPassword: 'wrong-pass', newPassword: 'wheel-bedding' })
    expect(badCurrent.status).toBe(401)
    const weakNext = await request(app).patch('/api/v1/auth/password').set('Authorization', `Bearer ${memberToken}`).send({ currentPassword: 'bedding-wheel', newPassword: '123456' })
    expect(weakNext.status).toBe(400)
    const changed = await request(app).patch('/api/v1/auth/password').set('Authorization', `Bearer ${memberToken}`).send({ currentPassword: 'bedding-wheel', newPassword: 'wheel-bedding' })
    expect(changed.status).toBe(200)
    expect(changed.body.data.token).toBeTruthy()
    const relogin = await request(app).post('/api/v1/auth/login').send({ account: 'peanut-home', password: 'wheel-bedding' })
    expect(relogin.status).toBe(200)

    const listedAgain = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${adminToken}`)
    const peanutNow = listedAgain.body.data.users.find((user) => user.account === 'peanut-home')
    const adminRename = await request(app).patch(`/api/v1/admin/users/${peanutNow.id}`).set('Authorization', `Bearer ${adminToken}`).send({ displayName: '花生家長' })
    expect(adminRename.status).toBe(200)
    expect(adminRename.body.data.user.displayName).toBe('花生家長')
    const adminWeak = await request(app).patch(`/api/v1/admin/users/${peanutNow.id}`).set('Authorization', `Bearer ${adminToken}`).send({ password: '123456' })
    expect(adminWeak.status).toBe(400)
    const adminReset = await request(app).patch(`/api/v1/admin/users/${peanutNow.id}`).set('Authorization', `Bearer ${adminToken}`).send({ password: 'nest-clean-9' })
    expect(adminReset.status).toBe(200)
    const afterReset = await request(app).post('/api/v1/auth/login').send({ account: 'peanut-home', password: 'nest-clean-9' })
    expect(afterReset.status).toBe(200)
    const primaryReset = await request(app).patch(`/api/v1/admin/users/${primary.id}`).set('Authorization', `Bearer ${adminToken}`).send({ password: 'nest-clean-9' })
    expect(primaryReset.status).toBe(403)

    const removed = await request(app).delete(`/api/v1/admin/users/${peanutNow.id}`).set('Authorization', `Bearer ${adminToken}`)
    expect(removed.status).toBe(200)
    const after = await request(app).get('/api/v1/admin/users').set('Authorization', `Bearer ${adminToken}`)
    expect(after.body.data.users.some((user) => user.account === 'peanut')).toBe(false)
  })

  it('reports health and real counts', async () => {
    const health = await request(app).get('/api/v1/health')
    expect(health.status).toBe(200)
    expect(health.body.data.ok).toBe(true)
    const stats = await request(app).get('/api/v1/stats')
    expect(stats.body.data.sources).toBe(12)
    expect(stats.body.data.foods).toBeGreaterThan(40)
    expect(stats.body.data.articles).toBe(10)
    expect(stats.body.data.clinics).toBe(0)
  })

  it('finds apple quickly and keeps grape unsafe with a conflict', async () => {
    const apple = await request(app).get('/api/v1/foods').query({ q: '蘋果' })
    expect(apple.body.data.some((food) => food.slug === 'apple')).toBe(true)
    const redFruit = await request(app).get('/api/v1/foods').query({ category: 'fruit', safety: 'avoid' })
    expect(redFruit.body.data.map((food) => food.slug)).toEqual(['grape'])
    const grape = await request(app).get('/api/v1/foods/grape')
    expect(grape.body.data.safety).toBe('avoid')
    expect(grape.body.data.sourceConflict.hasConflict).toBe(true)
    expect(grape.body.data.sources.map((source) => source.code).sort()).toEqual(['S04', 'S09'])
  })

  it('does not downgrade watery diarrhoea in a new home', async () => {
    const res = await request(app).post('/api/v1/health-check/evaluate').send({
      stool: 'watery',
      newEnvironment: true,
      dietChange: true,
      activity: 'normal',
      appetite: 'normal',
      breathing: 'normal',
      signs: [],
    })
    expect(res.status).toBe(200)
    expect(res.body.data.urgency).toBe(3)
    expect(res.body.data.redFlag).toBe(true)
    expect(JSON.stringify(res.body)).not.toMatch(/抗生素|mg/)
  })

  it('saves a layout and reloads the same items', async () => {
    const payload = {
      name: '測試籠',
      species: 'syrian',
      cage: { lengthCm: 100, widthCm: 50, heightCm: 60, beddingDepthCm: 25 },
      items: [
        { uid: 'w', type: 'wheel', xCm: 18, yCm: 18, wCm: 30, dCm: 12, hCm: 30, rotationDeg: 0, props: { diameterCm: 30, solidSurface: true, closedBack: true } },
        { uid: 'h', type: 'hide', xCm: 55, yCm: 14, wCm: 16, dCm: 12, hCm: 12, rotationDeg: 0 },
        { uid: 'water', type: 'waterBottle', xCm: 80, yCm: 12, wCm: 8, dCm: 8, hCm: 16, rotationDeg: 0 },
        { uid: 'food', type: 'foodBowl', xCm: 92, yCm: 12, wCm: 8, dCm: 8, hCm: 4, rotationDeg: 0 },
      ],
    }
    const outside=await request(app).post('/api/v1/layouts').send({...payload,items:[{...payload.items[0],xCm:1}]})
    expect(outside.status).toBe(400)
    const created = await request(app).post('/api/v1/layouts').send(payload)
    expect(created.status).toBe(201)
    const loaded = await request(app).get(`/api/v1/layouts/${created.body.data.shareId}`)
    expect(loaded.body.data.items).toHaveLength(4)
    expect(loaded.body.data.cage.lengthCm).toBe(100)
    expect(loaded.body.data.evaluation.checks.find((item) => item.code === 'floor').level).toBe('good')
    const denied = await request(app).put(`/api/v1/layouts/${created.body.data.shareId}`).send(payload)
    expect(denied.status).toBe(401)
  })

  it('returns an empty clinic list and a planned AI answer', async () => {
    const clinics = await request(app).get('/api/v1/clinics').query({ county: '臺北市', treatsHamsters: 'yes' })
    expect(clinics.body.data).toEqual([])
    const chat = await request(app).post('/api/v1/ai/chat').send({ message: '葡萄可以吃嗎？' })
    expect(chat.body.data.mode).toBe('faq')
    expect(chat.body.data.ai).toBe('faq')
    expect(chat.body.data.answer).toMatch(/不適合/)
    expect(chat.body.data.label || '').not.toMatch(/規劃中/)
    const amount = await request(app).post('/api/v1/ai/chat').send({ message: '50克的黃金鼠要放多少克的食物' })
    expect(amount.body.data.answer).toMatch(/十分之一/)
    expect(amount.body.data.answer).toMatch(/5 克/)
    expect(amount.body.data.answer).toMatch(/不是各來源的共識/)
    expect(amount.body.data.answer).not.toMatch(/抗生素|mg/)
  })
})
