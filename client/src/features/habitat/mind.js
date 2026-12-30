// A pet keeps its seed across coats, ages, page changes and account saves.
export function newSeed(){
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('')
}
const styles=[
  ['風一樣的小腳丫','跑完一圈，還想再來一圈。'],
  ['好奇探險家','新味道都得湊近聞聞。'],
  ['勇敢小隊長','喜歡走到小屋外面看看。'],
  ['愛漂亮的小毛球','睡醒總想把鬍鬚理整齊。'],
  ['慢熟小糯米','喜歡窩在熟悉的角落。'],
]
export function personality(seed){
  const bytes=String(seed||'80808080').slice(0,8).match(/[0-9a-f]{2}/gi)
  const traits=bytes?.length===4?bytes.map(b=>Math.round(parseInt(b,16)*100/255)):[50,50,50,50]
  const scores=[...traits,100-traits[2]]
  const [label,habit]=styles[scores.indexOf(Math.max(...scores))]
  return {label,habit,traits}
}
export const thoughts={
  walk:'想去那邊散散步。',sniff:'咦？聞到什麼了？',wheel:'小腳丫，跑起來！',
  food:'肚子咕嚕咕嚕。',water:'想喝一小口水。',hide:'想回小屋窩一下。',rest:'讓我瞇一下嘛…',
  groom:'鬍鬚要梳整齊。',scratch:'鼻尖有點癢。',dig:'下面會不會有寶藏？',sand:'去沙裡滾一圈！'
}
const limit=n=>Math.round(Math.min(100,Math.max(0,n)))
export function createMind(seed){
  const {traits}=personality(seed)
  const [active,curious,bold,tidy]=traits
  let energy=72,hunger=30,thirst=22
  const recent=[], blocked=new Map()
  function sense(available,trust){
    const weights={
      wheel:active*.87+energy*.4,walk:curious*.43+bold*.4+22,sniff:curious*.74+20,
      scratch:tidy*.52+16,groom:tidy*.9+10,rest:110-energy,hide:122-bold*.75-energy*.55,
      dig:curious*.6+36,sand:tidy*.76+25,food:hunger*1.3,water:thirst*1.35
    }
    const choices=available.filter(c=>!blocked.has(c)&&c!==recent[0]&&
      !(energy<12 && !['rest','hide','food','water'].includes(c)) &&
      !(energy<22 && ['wheel','dig'].includes(c)) && !(c==='food'&&hunger<18) && !(c==='water'&&thirst<18))
    const score=c=>weights[c]*(recent.includes(c)?.38:1)+Math.random()*46
    const ranking=choices.map(c=>[c,score(c)]).sort((a,b)=>b[1]-a[1]).map(([c])=>c)
    return {choices:ranking.length?ranking:['rest'],traits,energy,hunger,thirst,trust:limit(trust),recent:recent.slice(),blocked:[...blocked.keys()]}
  }
  function note(action){
    energy=limit(energy+({rest:34,hide:28,food:11,wheel:-31,dig:-19,walk:-9}[action]??-4))
    hunger=action==='food'?0:limit(hunger+7)
    thirst=action==='water'?0:limit(thirst+(action==='wheel'?24:8))
    recent.unshift(action)
    if(recent.length>4)recent.pop()
    for(const [act,n] of blocked)if(n<=1)blocked.delete(act);else blocked.set(act,n-1)
  }
  function avoid(action){if(thoughts[action]&&action!=='rest')blocked.set(action,3)}
  return {sense,note,avoid}
}
