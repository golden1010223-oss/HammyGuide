import { enabled, resolveTopic } from './companion.js'
import { generateText } from 'ai'
import { answerFaq } from './faq.js'
import { Article, Food, Source, Species } from './models.js'

const MODEL = process.env.AI_GATEWAY_MODEL || 'google/gemini-3.5-flash-lite'

export function gatewayConfigured() {
  // On Vercel the OIDC token arrives per request in x-vercel-oidc-token, not as an env var.
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || process.env.VERCEL)
}

function mentions(text, words) {
  const hay = String(text || '')
  return words.some((word) => word && hay.toLowerCase().includes(String(word).toLowerCase()))
}

async function contextFor(message) {
  const q = String(message || '')
  const [foods, articles, species, sources] = await Promise.all([
    Food.find().select('slug name safety feedingMethod portion cautions sourceCodes sourceConflict').lean(),
    Article.find().select('slug title summary keywords').lean(),
    Species.find().select('slug names summary husbandry').lean(),
    Source.find().select('code title organization').lean(),
  ])
  const foodHits = foods.filter((food) => {
    const names = [food.name?.zhTW, food.name?.en, ...(food.name?.aliases || [])]
    return mentions(q, names) || (/幾克|多少克|食量|主食|飼料|鼠糧|餵多少|食物/.test(q) && food.slug === 'pellets')
  }).slice(0, 6)
  const articleHits = articles.filter((article) => {
    return mentions(q, [article.title, ...(article.keywords || [])]) || (/食|飼料|克/.test(q) && article.slug === 'feeding')
  }).slice(0, 3)
  return {
    question: q,
    foods: foodHits.map((food) => ({
      name: food.name?.zhTW,
      safety: food.safety,
      feedingMethod: food.feedingMethod,
      portion: food.portion?.text || null,
      conflict: food.sourceConflict?.summary || null,
      cautions: food.cautions || [],
      sourceCodes: food.sourceCodes || [],
    })),
    articles: articleHits.map((article) => ({ title: article.title, slug: article.slug, summary: article.summary })),
    species: species.map((item) => ({
      slug: item.slug,
      name: item.names?.zhTW?.[0],
      summary: item.summary,
      wheelCm: item.husbandry?.wheelDiameterCm || null,
    })),
    sources: sources.map((source) => ({ code: source.code, organization: source.organization, title: source.title })),
  }
}

function fallback(data, reason) {
  return {
    ...data,
    ai: 'faq',
    mode: 'faq',
    label: reason,
  }
}

export async function answerQuestion(body) {
  const ruled = await answerFaq(body)
  if(ruled.serious || ruled.foods?.length) return ruled
  if(enabled()){
    const match=await resolveTopic(body)
    if(!match)return fallback(ruled,'站內資料')
    // A generic word (e.g. 多大) must not eclipse a more specific interpretation.
    const found=await answerFaq({...body,message:match.message})
    const specific=/跑輪|滾輪|墊料|幾克|多少克|食量|主食|飼料|合養|一起養|壽命|溫度|濕度|在哪一頁/.test(body.message)
    const answer=(specific && !found.serious)?ruled:found
    if(match.topic==='wheel' && answer===found){
      const target=['黃金鼠','一線鼠','三線鼠','老公公鼠'].find(label=>body.message.includes(label))
      const line=target&&found.answer.split('。').find(row=>row.startsWith(target+'：'))
      if(line)answer.answer=line+'。'+found.answer.slice(found.answer.indexOf('跑面要實心'))
    }
    return {...answer,topic:match.topic,mode:'qwen',ai:'qwen',label:'Qwen3 理解問題 · 站內資料'}
  }
  if (!gatewayConfigured()) {
    return fallback(ruled, '站內資料')
  }
  try {
    const context = await contextFor(body.message)
    const result = await generateText({
      model: MODEL,
      maxOutputTokens: 380,
      temperature: 0.2,
      timeout: { totalMs: 12000 },
      instructions: [
        '你是湯圓，用繁體中文、溫暖短句回答倉鼠新手。',
        '站內頁面只有這些：新手指南 /care、飲食百科 /foods、健康檢查 /health-check、就醫資訊 /vets、鼠窩配置器 /habitat、問湯圓 /hammy、資料來源 /sources。使用者問東西在哪一頁，就指向這些路徑，不要編新的頁面。',
        '只能使用下面 JSON 裡已經寫出的事實與數字。沒有寫出的克數、尺寸、藥品、價格、診所，一律說站內沒有查到，不要補一個聽起來合理的數字。',
        '若資料寫「只有這個來源給出比例」，必須把這句保留下來。使用者如果給了體重，可以只依那個比例做算術，並註明不是其他來源的共識。',
        '回答要點出機構名稱，例如 PDSA、RSPCA、Blue Cross、TVT、台灣愛鼠協會。',
        '健康問題不能診斷、不能開藥、不能給劑量。水樣腹瀉、精神很差、呼吸困難、出血，要直接請對方聯繫能看倉鼠的獸醫。',
        '不要提到你是語言模型。最多六句。',
      ].join('\n'),
      prompt: JSON.stringify(context),
    })
    const answer = String(result.text || '').trim()
    if (!answer) return fallback(ruled, '模型沒有寫出回答，改用站內已查證資料。')
    const codes = [...new Set([...(ruled.sourceCodes || []), ...context.foods.flatMap((food) => food.sourceCodes || [])])].slice(0, 8)
    return {
      mode: 'gateway',
      ai: 'gateway',
      model: MODEL,
      label: '',
      serious: ruled.serious,
      answer,
      links: ruled.links,
      foods: ruled.foods,
      sourceCodes: codes,
    }
  } catch (error) {
    console.error('ai gateway failed', error?.message || error)
    return fallback(ruled, '模型暫時沒有回應，改用站內已查證資料。')
  }
}
