// The model chooses intent only. No generated code, positions or user identifiers.
export const enabled=()=>Boolean(process.env.HAMMY_AI_URL)
export async function choose(prompt,choices) {
  if(!enabled())return null
  try {
    const url=new URL(process.env.HAMMY_AI_URL)
    const token=process.env.HAMMY_AI_TOKEN
    if(url.hostname!=='127.0.0.1' && (url.protocol!=='https:' || !token))return null
    const r=await fetch(url,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(5500),
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:JSON.stringify({prompt,choices})
    })
    if(!r.ok)return null
    const {choice}=await r.json()
    return choices.includes(choice)?choice:null
  }catch{return null}
}

export const activities=['walk','sniff','groom','scratch','dig','hide','wheel','food','water','sand','rest']
export async function decide({choices,traits,energy,hunger,thirst,recent,blocked,trust}){
  const choice=await choose([
    '你是籠內的一隻小倉鼠。依你的性格和當下需要，挑一件現在最想做的事。請避開重複，不能選被擋住的動作。',
    '以下數值 0 到 100。活力、好奇心、膽量、愛乾淨程度各為 '+traits.join('、')+'。',
    '當前體力 '+energy+'，飢餓 '+hunger+'，口渴 '+thirst+'，親人度 '+trust+'。',
    '剛做過 '+(recent.join('、')||'無')+'。碰撞或受阻 '+(blocked.join('、')||'無')+'。',
    'walk 散步，sniff 聞聞，groom 洗臉，scratch 揉鼻，dig 挖洞，hide 回窩，wheel 跑輪，food 吃東西，water 喝水，sand 沙浴，rest 休息。'
  ].join('\n'),choices.filter(c=>!blocked.includes(c)))
  return {choice,mode:choice?'qwen':'local',configured:enabled()}
}

// Resolve ambiguous wording and short follow-ups to a verified topic.
const topics={
  wheel:'跑輪',bedding:'墊料',cage:'籠子',alone:'合養',climate:'溫度',life:'壽命',
  feeding:'主食',care:'清潔',handling:'抱法',newhome:'適應',health:'呼吸困難',
  hello:'你好',vet:'就醫資訊在哪一頁',unknown:'不相關或沒有確定資料'
}
export async function resolveTopic(body) {
  const pick=await choose('你是倉鼠問答助理湯圓。將最新問題分類，若是追問則考慮上個主題。提到生病、藥物或受傷選 health。特定食物、無關或不明問題選 unknown。\n'
    +JSON.stringify(topics)+'\n前一個主題 '+(topics[body.topic]||'無')+'\n問題 '+JSON.stringify(body.message.slice(0,360)),Object.keys(topics))
  return pick && pick!=='unknown'?{topic:pick,message:topics[pick]}:null
}
