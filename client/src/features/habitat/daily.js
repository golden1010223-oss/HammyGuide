import {useSettings} from '@/stores/settings'
import {storeToRefs} from 'pinia'
import {core} from '@shared/habitat/core.js'
import {computed,ref,onMounted,onUnmounted,onActivated,onDeactivated,watch} from 'vue'
import {routine} from '@shared/habitat/routine.js'

const scenes=[
  {title:'今天的飼料沒動',line:'情境練習 · 牠不吃東西，精神也很差。',answer:'儘快聯絡特寵獸醫',tip:'記下何時開始異常、吃喝及排泄變化，告訴獸醫。'},
  {title:'窩裡傳出沙沙聲',line:'牠正忙著搬紙棉。',answer:'留給牠安靜的空間',tip:'保留乾淨的巢材，讓牠自己整理小窩。'},
  {title:'藏在角落的小黃瓜',line:'昨天的鮮食還留在角落。',answer:'收走吃剩的鮮食',tip:'找找其他角落有沒有腐壞的食物，不必翻掉整個巢。'},
  {title:'陽光移到籠邊了',line:'窗邊的陽光照到鼠窩。',answer:'避開直曬，確認室溫',tip:'遊戲的溫度是模擬值，實際飼養要用溫度計。'},
  {title:'小耳朵動了一下',line:'牠聽到聲響，躲回了小屋。',answer:'降低音量，等牠出來',tip:'讓牠自己決定什麼時候靠近。'},
]
const tracks=['calm','happy','nervous','angry']
const feelings=['放鬆','開心','緊張','生氣']
const lines=[
  ['我想在窩裡打個盹。','這裡聞起來好熟悉。','去看看角落有什麼？','把小窩理一理。'],
  ['好喜歡這一口！','有你在，真安心。','再跑一圈吧！','今天的小窩好舒服！'],
  ['先讓我躲一下。','我想慢慢聞一聞。','等一下，有聲音。','我想回小窩。'],
  ['先別碰我喔。','讓我自己待一會。','先停一下嘛。','我需要一點空間。']
]
const fresh=()=>({water:0,meal:0,sand:0,event:0,eventUntil:0,clumps:[],sandDue:0,seen:0,caseId:-1})
export function useDaily({studio,nature,trust,ready,previewing,arrangeMode,trigger}){
  const life=ref(fresh()),now=ref(Date.now()),mood=ref(0),message=ref(''),sheet=ref('')
  const {sound}=storeToRefs(useSettings())
  const volume=ref(Number(localStorage.getItem('hammy.volume')||.32))
  const feeling=computed(()=>feelings[mood.value])
  const scene=computed(()=>scenes[life.value.caseId])
  const tasks=computed(()=>routine(life.value,now.value,scene.value))
  let active=true,timer,player,squeak,taps=[],until=0,nextTune=0,unlocked=false
  function stop(){player?.pause();squeak?.pause()}
  function setVolume(){if(player)player.volume=volume.value;if(squeak)squeak.volume=volume.value*.24}
  watch(volume,value=>{localStorage.setItem('hammy.volume',String(value));setVolume()})
  function play(){
    if(!active||!unlocked||document.hidden||!sound.value||previewing.value||document.querySelector('.turn-notice[open]'))return
    stop()
    player=new Audio('/sound/'+tracks[mood.value]+'.mp3')
    setVolume()
    player.play().catch(()=>{unlocked=false})
    nextTune=Date.now()+55000
  }
  function unlock(){if(active&&!unlocked&&!previewing.value){unlocked=true;play()}}
  function toggleSound(){
    unlocked=true
    sound.value=!sound.value
  }
  watch(sound,enabled=>enabled?play():stop())
  function express(index,custom){
    const changed=index!==mood.value
    mood.value=index
    const [energy,curious,bold,tidy]=nature.value.traits
    const i=tidy>72?3:energy>65?2:bold>52||curious>60?1:0
    message.value=custom||lines[index][i]
    studio.value?.say(message.value,3700)
    until=Date.now()+[20000,14500,9500,12500][index]
    if(changed)play()
  }
  function touch(wary=false){
    const t=Date.now()
    taps=taps.filter(at=>t-at<5200)
    taps.push(t)
    const m=core.feeling(taps.length,nature.value.traits[2],trust.value,0)
    express(wary?Math.max(m,2):m)
    if(m===3&&sound.value&&taps.length===3+Math.floor(nature.value.traits[2]/60)){
      squeak=new Audio('/sound/squeak.mp3')
      squeak.currentTime=1
      setVolume()
      squeak.play().catch(()=>{})
    }
    return mood.value<2
  }
  function complete(key){
    const t=Date.now()
    life.value[key]=t
    if(key==='sand')life.value.sandDue=t+Math.round((4+Math.random()*6)*60000)
    if(key==='event'){
      life.value.caseId=-1
      life.value.eventUntil=t+Math.round((3+Math.random()*6)*60000)
      life.value.seen++
    }
    now.value=t
    express(1,({water:'清水換好了！',meal:'聞到主食的香味了。',sand:'又能翻滾了！',event:'謝謝你留意我。'})[key])
    trigger(key)
  }
  function tick(){
    if(!active||document.hidden||!ready.value||previewing.value)return
    const time=now.value=Date.now(),l=life.value
    if(!l.clumps.length && time>=l.sandDue)l.clumps=[0,1,2,3,4].filter(()=>Math.random()>.34).concat(5)
    if(l.caseId<0&&time>=l.eventUntil){
      l.caseId=Math.floor(Math.random()*scenes.length)
      if(!arrangeMode.value&&mood.value===0)express(l.caseId===0||l.caseId===4?2:0,'有件小事，來看看我吧。')
    }
    if(mood.value&&time>=until)express(0)
    if(!arrangeMode.value&&time>=nextTune)play()
  }
  function restore(saved){life.value={...fresh(),...saved};now.value=Date.now()}
  function clear(){restore();stop();sheet.value='';taps=[];mood.value=0;message.value='';unlocked=false}
  function visibility(){if(document.hidden||document.querySelector('.turn-notice[open]'))stop();else tick()}
  onMounted(()=>{
    timer=setInterval(tick,2000)
    document.addEventListener('pointerdown',unlock,true)
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('resize',visibility)
  })
  onActivated(()=>{active=true;tick()})
  onDeactivated(()=>{active=false;stop();sheet.value=''})
  onUnmounted(()=>{stop();clearInterval(timer);document.removeEventListener('pointerdown',unlock,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',visibility)})
  return {life,mood,feeling,message,scene,sheet,tasks,sound,volume,toggleSound,touch,express,restore,clear,complete,tick}
}

