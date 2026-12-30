// Run only on your own deployment. --write-test creates then removes its own temporary test account.
import {build} from 'esbuild'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {supplyById} from '../shared/habitat/supplies.js'
const origin=new URL(process.env.CHECK_ORIGIN||'https://hammyguide-gggg-726a.vercel.app').origin
const call=async (url)=>{
  const start=performance.now()
  const res=await fetch(origin+url,{signal:AbortSignal.timeout(30000)})
  const bytes=Buffer.from(await res.arrayBuffer())
  const ms=Math.round(performance.now()-start)
  assert.equal(res.status,200,url)
  return {bytes,ms}
}
const home=await call('/')
const html=home.bytes.toString(),src=html.match(/\/assets\/index-[^"]+\.js/)[0]
console.log(new Date().toISOString(),origin,'initial HTML',home.ms,'ms',src)
for(const route of ['/care','/care/checklist','/foods','/supplies','/health-check','/vets','/about','/sources','/hammy','/login','/habitat']){
  const r=await call(route);assert.ok(r.bytes.toString().includes(src),route)
  console.log(route,r.ms,'ms')
}
const preview=await call('/actions.html')
assert.ok(preview.bytes.toString().includes('模擬月齡'))
console.log('preview',preview.bytes.length,preview.ms,'ms')
for(const url of html.match(/\/assets\/index-[^"]+\.(?:js|css)/g)){
  const r=await call(url)
  assert.ok(r.bytes.equals(fs.readFileSync('client/dist'+url)),url)
  console.log(url,r.ms,'ms',r.bytes.length)
}
for(const name of ['health','stats','species','foods?limit=80','articles','checklist','products','sources','health-rules']){
  const {bytes,ms}=await call('/api/v1/'+name)
  const {data}=JSON.parse(bytes)
  if(name==='health')assert.equal(data.ok,true)
  else assert.ok(Object.keys(data).length>0)
  console.log(name,ms,'ms',name==='stats'?data:Array.isArray(data)?data.length:'OK')
}
for(const dir of ['assets','models','models/v3/props','models/v3/hamsters','textures/lite','sound']){
  const names=fs.readdirSync('client/dist/'+dir).filter(f=>/\.(glb|webp|mp3|css|js)$/.test(f))
  const results=[]
  for(const f of names){
    const url='/'+dir+'/'+f,r=await call(url)
    assert.ok(r.bytes.equals(fs.readFileSync('client/dist'+url)),f)
    if(f.endsWith('glb'))assert.equal(r.bytes.toString('ascii',0,4),'glTF')
    results.push(r)
  }
  console.log(dir,results.length,results.reduce((a,b)=>a+b.bytes.length,0),'bytes',Math.max(...results.map(x=>x.ms)),'ms max')
}
if(process.argv.includes('--write-test')){
 const {outputFiles}=await build({stdin:{contents:"import{createPinia,setActivePinia}from 'pinia';import{useAccount}from '@/stores/account.js';export const create=()=>{setActivePinia(createPinia());return useAccount()}",resolveDir:process.cwd()},write:false,format:'cjs',platform:'node',bundle:true,alias:{'@':path.resolve('client/src')},define:{'import.meta.env.VITE_API_BASE':JSON.stringify(origin+'/api/v1')}})
 const store=new Map()
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}
 const {createRequire}=await import('node:module')
 const x={exports:{}}
 new Function('module','exports','require',outputFiles[0].text)(x,x.exports,createRequire(import.meta.url))
 const create=x.exports.create
 const id='qa'+randomBytes(7).toString('hex'),key=randomBytes(16).toString('hex')
 let user=create()
 await user.register(id,key)
 console.log('Vue Pinia register OK')
 try{
   const time=Date.now(),dish=supplyById('bowl-birch-dish')
   const layout={name:'驗收鼠窩',species:'syrian',cage:{cageType:'box',lengthCm:200,widthCm:80,heightCm:60,woodDepthCm:14,paperDepthCm:16,beddingDepthCm:30},
    items:[{...dish,uid:'bowl1',xCm:45,yCm:28,props:{...dish.props,food:'pellets',foods:['pellets'],elevationCm:2}}]}
   await user.adopt({choiceId:'syrian',speciesSlug:'syrian',name:'芝麻',care:{daily:{meal:time},carePoints:36},layout},true)
   user.logout();store.clear();user=create();await user.login(id,key)
   assert.equal(user.pet?.name,'芝麻')
   assert.equal(user.pet.care.daily.meal,time)
   assert.equal(user.pet.layout.items[0].props.food,'pellets')
   assert.equal(user.pet.layout.cage.woodDepthCm,14);assert.equal(user.pet.layout.cage.paperDepthCm,16)
   assert.equal(user.pet.layout.cage.widthCm,80)
   assert.equal(user.pet.layout.items[0].props.elevationCm,2)
   console.log('Pinia save, logout, cleared storage, new login, remote pet + elevated meal + depths OK')
   await user.adopt({...user.pet,name:'米糕',care:{...user.pet.care,carePoints:49}})
   const saved=await user.pullPet()
   assert.equal(saved.name,'米糕');assert.equal(saved.care.carePoints,49)
   console.log('PUT update and GET saved progress OK')
 } finally {
   if(user.session?.account!==id)await user.login(id,key)
   assert.equal(user.session.account,id)
   await user.deleteOwnAccount(key)
   console.log('temporary QA account removed')
 }
}
