/** Display names and sourced cage lines. Scoring slugs stay syrian / winter-white / campbell / roborovski. */

const SPECIES_PAGE = 'https://rodentscare.org/knowledge/hamster/basic-hamster/%e5%80%89%e9%bc%a0%e7%a8%ae%e9%a1%9e%e4%bb%8b%e7%b4%b9/'
const CARE_PAGE = 'https://rodentscare.org/knowledge/hamster/basic-hamster/%e5%80%89%e9%bc%a0%e9%a3%bc%e9%a4%8a%e5%9f%ba%e6%9c%ac%e5%8a%9f/'
const POLI_PAGE = 'https://www.facebook.com/groups/731125361095286/posts/1658293678378445/'
const LILAC_PAGE = 'https://www.kepuchina.cn/article/articleinfo?ar_id=337471'

const bedding = '墊料：Blue Cross、TVT 至少 20 cm，PDSA 至少 25 cm。台灣愛鼠協會至少 4 cm，10 cm 以上較佳。'
const syrianCage = {
  floor: '底面積：本站評分用 100×50 cm（5,000 cm²；TVT、Blue Cross、PDSA）。台灣愛鼠協會寫黃金鼠至少 40×60 cm（2,400 cm²），60×80 cm（4,800 cm²）以上較佳。',
  bedding,
  wheel: '跑輪：PDSA 至少 30 cm。TVT 大於 25 cm。台灣愛鼠協會至少 21 cm。',
}
const dwarfCage = {
  floor: '底面積：Blue Cross 對所有倉鼠寫至少 100×50 cm，本站評分用這個數字。台灣愛鼠協會寫侏儒至少 30×50 cm（1,500 cm²），40×60 cm（2,400 cm²）以上較佳。',
  bedding,
  wheel: '跑輪：PDSA 的侏儒至少 20 cm。台灣愛鼠協會至少 17 cm。',
}

export const speciesGroups = [
  {
    id: 'syrian',
    title: '黃金鼠',
    scientific: '敘利亞倉鼠 Mesocricetus auratus',
    blurb: '台灣愛鼠協會把黃金鼠、熊鼠寫成同一種敘利亞倉鼠。',
    sources: [
      { label: '愛鼠協會種類頁', href: SPECIES_PAGE },
      { label: '飼養基本功', href: CARE_PAGE },
    ],
    cage: syrianCage,
    choices: [
      { id: 'syrian', slug: 'syrian', label: '黃金鼠', kind: '物種', primary: true },
      { id: 'syrian-cream', slug: 'syrian', label: '奶油', kind: '毛色', note: '外觀毛色，照護數字跟黃金鼠相同。' },
      { id: 'syrian-panda', slug: 'syrian', label: '熊貓', kind: '毛色', note: '外觀毛色，照護數字跟黃金鼠相同。' },
      { id: 'syrian-white', slug: 'syrian', label: '白', kind: '毛色', note: '外觀毛色，照護數字跟黃金鼠相同。' },
      { id: 'syrian-black', slug: 'syrian', label: '黑', kind: '毛色', note: '外觀毛色，照護數字跟黃金鼠相同。' },
      {
        id: 'poli',
        slug: 'syrian',
        label: '波利鼠',
        kind: '花色',
        note: '愛鼠協會種類頁沒有「波利鼠」。公開飼養說明把它寫成黃金鼠的花色，不是另一個物種，所以籠子數字跟黃金鼠相同。',
        sources: [{ label: '鼠寶向前衝的說明', href: POLI_PAGE }],
      },
    ],
  },
  {
    id: 'winter-white',
    title: '三線鼠',
    scientific: '加卡利亞倉鼠 Phodopus sungorus',
    blurb: '台灣愛鼠協會把三線鼠、冬白、楓葉鼠、趴趴鼠放在同一種，並寫布丁鼠是黃色、銀狐是白色。',
    sources: [
      { label: '愛鼠協會種類頁', href: SPECIES_PAGE },
      { label: '飼養基本功', href: CARE_PAGE },
    ],
    cage: dwarfCage,
    choices: [
      { id: 'winter-white', slug: 'winter-white', label: '三線鼠', kind: '物種', primary: true },
      { id: 'pudding', slug: 'winter-white', label: '布丁鼠', kind: '毛色', note: '愛鼠協會寫在加卡利亞倉鼠底下，括號標成黃色。' },
      { id: 'silver', slug: 'winter-white', label: '銀狐', kind: '毛色', note: '愛鼠協會寫在加卡利亞倉鼠底下，括號標成白色。' },
      {
        id: 'lilac',
        slug: 'winter-white',
        label: '紫倉',
        kind: '毛色',
        note: '愛鼠協會種類頁沒有寫紫倉。科普中國把紫倉寫成三線的毛色。照護數字不另訂。',
        sources: [{ label: '科普中國・紫倉', href: LILAC_PAGE }],
      },
    ],
  },
  {
    id: 'campbell',
    title: '一線鼠',
    scientific: '坎貝爾侏儒倉鼠 Phodopus campbelli',
    blurb: '台灣愛鼠協會的俗稱是一線鼠。毛色很多，沒有另訂一套籠子數字。',
    sources: [
      { label: '愛鼠協會種類頁', href: SPECIES_PAGE },
      { label: '飼養基本功', href: CARE_PAGE },
    ],
    cage: dwarfCage,
    choices: [
      { id: 'campbell', slug: 'campbell', label: '一線鼠', kind: '物種', primary: true },
      { id: 'campbell-black', slug: 'campbell', label: '黑', kind: '毛色', note: '外觀毛色，照護數字跟一線鼠相同。' },
      { id: 'campbell-white', slug: 'campbell', label: '白', kind: '毛色', note: '外觀毛色，照護數字跟一線鼠相同。' },
    ],
  },
  {
    id: 'roborovski',
    title: '老公公鼠',
    scientific: '羅伯羅夫斯基倉鼠 Phodopus roborovskii',
    blurb: '台灣愛鼠協會也寫小毛足鼠、小露寶。照護數字用侏儒倉鼠那一組，沒有查到專屬底面積。',
    sources: [
      { label: '愛鼠協會種類頁', href: SPECIES_PAGE },
      { label: '飼養基本功', href: CARE_PAGE },
    ],
    cage: dwarfCage,
    choices: [
      { id: 'roborovski', slug: 'roborovski', label: '老公公鼠', kind: '物種', primary: true },
      { id: 'robo-white', slug: 'roborovski', label: '白', kind: '毛色', note: '外觀毛色，照護數字跟老公公鼠相同。' },
    ],
  },
]

export const speciesChoices = speciesGroups.flatMap((group) => group.choices.map((choice) => ({ ...choice, groupId: group.id })))

export function groupForSlug(slug) {
  return speciesGroups.find((group) => group.id === slug || group.choices.some((choice) => choice.slug === slug)) || speciesGroups[0]
}

export function choiceForSlug(slug, pickedId = '') {
  if (pickedId) {
    const picked = speciesChoices.find((choice) => choice.id === pickedId)
    if (picked && (!slug || picked.slug === slug)) return picked
  }
  return speciesChoices.find((choice) => choice.slug === slug && choice.primary) || speciesChoices.find((choice) => choice.slug === slug) || null
}
