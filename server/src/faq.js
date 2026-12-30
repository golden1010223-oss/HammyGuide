import { Article, Food, Species } from './models.js'

const HEALTH = /受傷|生病|藥物|劑量|流膿|腫瘤|骨折|血便|抽搐|腹瀉|拉肚子|軟便|濕尾|濕黏|精神不振|不動|呼吸|出血|流血|不吃|眼睛|眼球|中暑|太冷|冬眠|torpor|傷口/

function foodPayload(food) {
  return {
    slug: food.slug,
    name: food.name.zhTW,
    safety: food.safety,
    summary: food.sourceConflict?.hasConflict
      ? `${food.feedingMethod} ${food.sourceConflict.summary}`
      : food.feedingMethod || food.cautions?.[0] || '',
    sourceCodes: food.sourceCodes || [],
  }
}

export async function answerFaq({ message, species }) {
  const q = String(message || '').trim()
  if (!q) {
    const error = new Error('請輸入問題')
    error.status = 400
    throw error
  }

  const base = {
    mode: 'faq',
    ai: 'faq',
    label: '這則回答來自站內已查證資料。',
    serious: false,
    links: [],
    foods: [],
    sourceCodes: [],
  }

  if (/^(你是誰|你叫什麼|嗨|你好|哈囉)[！!？?。]*$/.test(q)) {
    return {
      ...base,
      answer: '嗨，我是湯圓！我可以依照站內已查證的資料聊飲食、空間和照顧。想找頁面的話，新手指南、飲食百科、健康檢查、就醫資訊、鼠窩配置器都在上方選單。',
      links: [
        { href: '/care', label: '新手指南' },
        { href: '/foods', label: '飲食百科' },
        { href: '/health-check', label: '健康檢查' },
        { href: '/vets', label: '就醫資訊' },
        { href: '/habitat', label: '鼠窩配置器' },
      ],
    }
  }

  if (!HEALTH.test(q) && (/在哪一頁|哪一頁|哪個頁|就醫資訊在哪|怎麼找到|頁面在|導覽/.test(q) || (/在哪/.test(q) && /頁|功能|選單/.test(q)))) {
    const pages = [
      ['新手指南', '/care', /指南|飼養|照顧/],
      ['飲食百科', '/foods', /飲食|食物|能不能吃/],
      ['健康檢查', '/health-check', /健康|評估/],
      ['就醫資訊', '/vets', /就醫|醫院|獸醫/],
      ['鼠窩配置器', '/habitat', /配置|籠子|空間/],
      ['問湯圓', '/hammy', /湯圓|問答/],
    ]
    const hit = pages.find((page) => page[2].test(q))
    if (hit) {
      return { ...base, answer: `去「${hit[0]}」這頁就可以。`, links: [{ href: hit[1], label: hit[0] }] }
    }
    return {
      ...base,
      answer: '站上主要是：新手指南、飲食百科、健康檢查、就醫資訊、鼠窩配置器，還有我這一頁。',
      links: pages.map(([label, href]) => ({ href, label })),
    }
  }

  if (HEALTH.test(q)) {
    return {
      ...base,
      serious: true,
      answer: '這個問題和健康有關。我不能診斷，也不能提供藥物或劑量。若是水樣腹瀉、尾部濕黏、明顯精神不振、呼吸困難或出血，請盡快聯繫能診治倉鼠的獸醫，不要用「剛到新家」或「剛換飼料」來延後。',
      sourceCodes: ['S01', 'S04', 'S07', 'S08'],
      links: [
        { href: '/health-check', label: '開啟健康初步評估' },
        { href: '/vets', label: '看就醫資訊' },
      ],
    }
  }

  if (/幾克|多少克|食量|主食|飼料|鼠糧|餵多少|喂多少/.test(q)) {
    return {
      ...base,
      answer: '台灣愛鼠協會寫主食大約是體重的十分之一，而且只有這個來源給出比例。若照這個比例，50 克大約是 5 克；PDSA、RSPCA 與 TVT 沒有給出同樣的每日克數，所以 5 克不是各來源的共識。請同時看飼料包裝。新鮮蔬果與香草，PDSA 寫每天合計約一至兩茶匙，不是每一樣各兩茶匙。',
      sourceCodes: ['S11', 'S01', 'S04'],
      links: [{ href: '/foods/pellets', label: '看顆粒飼料' }, { href: '/care/feeding', label: '看飲食章' }],
    }
  }

  if (/跑輪|滾輪/.test(q)) {
    const all = await Species.find().lean()
    const lines = all.map((item) => {
      const min = item.husbandry?.wheelDiameterCm?.minimum
      return `${item.names.zhTW[0]}：${min ? `本站採用至少 ${min} cm` : '沒有查到專屬直徑'}`
    })
    return {
      ...base,
      answer: `${lines.join('。')}。跑面要實心。Blue Cross 的原則是跑動時背部不彎、頭不抬。TVT 對黃金鼠寫大於 25 cm，台灣愛鼠協會的數字更低，飲食與空間頁會把分歧並列。`,
      sourceCodes: ['S01', 'S05', 'S08', 'S11'],
      links: [{ href: '/care/equipment', label: '看跑輪與墊料' }],
    }
  }

  if (/墊料|木屑|棉花/.test(q)) {
    return {
      ...base,
      answer: '墊料要能挖洞。本站評分以至少 20 cm 為基本、25 cm 為較佳。紙製墊料可用；棉絮、香料、粉塵大的木屑和碎報紙不合適。MSD 提到 40–80 cm 對黃金鼠福利更好，台灣愛鼠協會的數字則低很多。',
      sourceCodes: ['S01', 'S05', 'S08', 'S06', 'S11', 'S03'],
      links: [{ href: '/care/equipment', label: '看設備章' }],
    }
  }

  if (/籠|底面積|多大|空間/.test(q)) {
    return {
      ...base,
      answer: 'TVT、Blue Cross 與 PDSA 引用的底面積是 100×50 cm，本站評分以這個較嚴格的數字為通過線。台灣愛鼠協會對侏儒倉鼠寫至少 30×50 cm（1,500 cm²，2,400 以上較佳），黃金鼠至少 40×60 cm（2,400 cm²，4,800 以上較佳）。臺北市指南的單隻 600 cm² 低很多，不當成建議值。',
      sourceCodes: ['S05', 'S08', 'S01', 'S10', 'S12'],
      links: [{ href: '/habitat', label: '打開空間配置器' }, { href: '/care/environment', label: '看空間章' }],
    }
  }

  if (/合養|一起養|同伴|寂寞|單獨/.test(q)) {
    return {
      ...base,
      answer: '預設是一籠一隻。PDSA 認為包含俄羅斯侏儒在內都不應合養；RSPCA 認為侏儒倉鼠在適當條件下可以；台灣愛鼠協會建議一籠一鼠。黃金鼠在 PDSA 與 RSPCA 的頁面上都不應合養。',
      sourceCodes: ['S01', 'S02', 'S11', 'S09', 'S05'],
      links: [{ href: '/care/species', label: '看品種差異' }],
    }
  }

  if (/溫度|幾度|濕度|中暑|冷氣/.test(q)) {
    return {
      ...base,
      answer: 'PDSA 的範圍是 18–21°C。太熱可能中暑，太冷可能進入 torpor。臺北市指南寫 18–27°C，台灣愛鼠協會寫 20–28°C 且不要超過 30°C。濕度只有台灣愛鼠協會寫出 50–75%。',
      sourceCodes: ['S01', 'S10', 'S11', 'S06'],
      links: [{ href: '/care/temperature', label: '看溫度章' }],
    }
  }

  if (/壽命|活多久|能活/.test(q)) {
    return {
      ...base,
      answer: 'PDSA、MSD 與臺北市指南大約是 2–3 年。RSPCA 寫通常可達約 2 年，TVT 對黃金鼠寫 1.5–3 年。',
      sourceCodes: ['S01', 'S06', 'S10', 'S02', 'S08'],
    }
  }

  const foods = await Food.find().lean()
  const wanted = (species || '').toLowerCase()
  const hits = foods.filter((food) => {
    const names = [food.name.zhTW, food.name.en, ...(food.name.aliases || [])].filter(Boolean)
    return names.some((name) => q.toLowerCase().includes(String(name).toLowerCase()))
  }).slice(0, 3)

  if (hits.length) {
    const first = hits[0]
    const override = (first.safetyBySpecies || []).find((row) => row.species === wanted)
    const safety = override?.safety || first.safety
    const extra = override?.note ? `對你選的品種：${override.note}` : ''
    return {
      ...base,
      answer: `${first.name.zhTW}在本站標為「${labelOf(safety)}」。${first.feedingMethod || ''} ${first.sourceConflict?.summary || ''} ${extra}`.trim(),
      foods: hits.map(foodPayload),
      sourceCodes: first.sourceCodes || [],
      links: [{ href: `/foods/${first.slug}`, label: `看${first.name.zhTW}的詳細資料` }],
    }
  }

  const articles = await Article.find().lean()
  const article = articles.find((item) => (item.keywords || []).some((word) => q.includes(word)) || q.includes(item.title))
  if (article) {
    return {
      ...base,
      answer: article.summary,
      sourceCodes: [...new Set(article.blocks.flatMap((block) => block.sourceCodes || []))].slice(0, 6),
      links: [{ href: `/care/${article.slug}`, label: article.title }],
    }
  }

  return {
    ...base,
    answer: '我在站內已查證的資料裡沒有對上這個問題。我不會為了把話說完而編一個答案。可以換個食物名稱或照顧關鍵字，或直接問能看倉鼠的獸醫。',
    sourceCodes: [],
    links: [{ href: '/sources', label: '看資料來源' }],
  }
}

function labelOf(safety) {
  return { safe: '適當餵食', caution: '需限制或注意', avoid: '不適合', unknown: '資料不足' }[safety] || '資料不足'
}
