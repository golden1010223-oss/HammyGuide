const bedding = {
  minimum: 20,
  recommended: 25,
  poorBelow: 4,
  sourceRefs: ['S05', 'S08', 'S01', 'S06', 'S11'],
  notes: [
    { label: 'Blue Cross、TVT', value: '至少 20 cm', sources: ['S05', 'S08'] },
    { label: 'PDSA', value: '至少 25 cm', sources: ['S01'] },
    { label: 'MSD', value: '40–80 cm 有助黃金鼠福利', sources: ['S06'] },
    { label: '台灣愛鼠協會', value: '至少 4 cm，10 cm 以上較佳', sources: ['S11'] },
  ],
}

const height = { minimum: 50, sourceRefs: ['S05', 'S08'] }

const floorSyrian = {
  minimum: 5000,
  recommended: 10000,
  sourceRefs: ['S05', 'S08', 'S01', 'S12', 'S10', 'S11'],
  bands: [
    { maxExclusive: 600, level: 'bad', detail: '低於臺北市動物保護處指南的單隻最低 600 cm²。', sources: ['S10'] },
    { maxExclusive: 5000, level: 'warn', detail: '高於臺北市指南的 600 cm²，但低於 TVT、Blue Cross 與 PDSA 引用的 100×50 cm（5,000 cm²）。台灣愛鼠協會對黃金鼠寫至少 2,400 cm²（4,800 以上較佳），仍低於 5,000。本站評分以 100×50 cm 為主。', sources: ['S10', 'S11', 'S05', 'S08', 'S01'] },
    { maxExclusive: 10000, level: 'good', detail: '已達到 100×50 cm。Fischer 等人 2007 的研究認為至少 10,000 cm² 福利較佳（研究的是雌黃金鼠，並配有 30 cm 跑輪）。', sources: ['S05', 'S08', 'S01', 'S12'] },
    { maxExclusive: null, level: 'good', detail: '已達到 100×50 cm，也達到研究中福利較佳的 10,000 cm²。', sources: ['S12', 'S05'] },
  ],
}

const floorDwarf = {
  minimum: 5000,
  recommended: 5000,
  sourceRefs: ['S05', 'S11', 'S10'],
  bands: [
    { maxExclusive: 600, level: 'bad', detail: '低於臺北市指南的單隻最低 600 cm²。', sources: ['S10'] },
    { maxExclusive: 5000, level: 'warn', detail: 'Blue Cross 對所有倉鼠建議至少 100×50 cm。台灣愛鼠協會對侏儒倉鼠寫至少 1,500 cm²（2,400 以上較佳），低於 Blue Cross。多數組織沒有另訂較小的侏儒標準，本站評分以 100×50 cm 為主。', sources: ['S05', 'S11', 'S10'] },
    { maxExclusive: null, level: 'good', detail: '已達到 Blue Cross 對所有倉鼠建議的 100×50 cm。10,000 cm² 的研究對象是黃金鼠，不直接換算到侏儒倉鼠。', sources: ['S05'] },
  ],
}

const floorChinese = {
  minimum: 5000,
  recommended: 5000,
  sourceRefs: ['S05', 'S10'],
  bands: [
    { maxExclusive: 600, level: 'bad', detail: '低於臺北市指南的單隻最低 600 cm²。', sources: ['S10'] },
    { maxExclusive: 5000, level: 'warn', detail: '低於 Blue Cross 對所有倉鼠建議的 100×50 cm。沒有查到只適用於中國倉鼠、而且可以取代這個數字的底面積。', sources: ['S05', 'S10'] },
    { maxExclusive: null, level: 'good', detail: '已達到 Blue Cross 對所有倉鼠建議的 100×50 cm。', sources: ['S05'] },
  ],
}

const wheelSyrian = {
  minimum: 30,
  alternates: [
    { label: 'TVT', cm: 25, op: 'gt', sources: ['S08'] },
    { label: '台灣愛鼠協會', cm: 21, op: 'gte', sources: ['S11'] },
  ],
  sourceRefs: ['S01', 'S08', 'S11', 'S05'],
}

const wheelDwarf = {
  minimum: 20,
  alternates: [{ label: '台灣愛鼠協會', cm: 17, op: 'gte', sources: ['S11'] }],
  sourceRefs: ['S01', 'S11', 'S05'],
}

const wheelChinese = {
  minimum: null,
  alternates: [],
  unknownDetail: '沒有查到中國倉鼠專用的跑輪直徑。PDSA 只區分侏儒至少 20 cm、黃金鼠至少 30 cm。Blue Cross 的原則是跑動時背部不彎、頭不抬。',
  sourceRefs: ['S01', 'S05'],
}

const temperature = {
  min: 18,
  max: 21,
  sourceRefs: ['S01', 'S10', 'S11', 'S06'],
  notes: [
    { label: 'PDSA', value: '18–21°C；過熱可能中暑，過冷可能進入 torpor', sources: ['S01'] },
    { label: '臺北市', value: '18–27°C，避免陽光直射', sources: ['S10'] },
    { label: '台灣愛鼠協會', value: '20–28°C，不超過 30°C；濕度 50–75%', sources: ['S11'] },
    { label: 'MSD', value: '低於 5°C 可能冬眠', sources: ['S06'] },
  ],
}

export const species = [
  {
    slug: 'syrian',
    scientificName: 'Mesocricetus auratus',
    names: { zhTW: ['黃金鼠', '敘利亞倉鼠'], en: ['Syrian hamster', 'Golden hamster'] },
    group: 'syrian',
    lifespanText: 'PDSA 與 MSD：大約 2–3 年。TVT：1.5–3 年。RSPCA 對倉鼠整體寫通常可達約 2 年。',
    social: { text: 'PDSA：敘利亞倉鼠在野外獨居，放在一起會打架。RSPCA：不應合養。本站預設一籠一隻。', sourceCodes: ['S01', 'S02', 'S11'] },
    summary: '體型最大的常見寵物倉鼠。作者的黃金鼠叫豆花。',
    star: {
      name: '豆花',
      note: '豆花是作者飼養的黃金鼠。照片是家裡的生活紀錄，不是建議籠的尺寸示範，也不代表某一項用品合格。',
      photoIds: ['douhua-09', 'douhua-07', 'douhua-01', 'douhua-05'],
    },
    photoIds: ['douhua-09', 'douhua-07', 'douhua-05', 'douhua-04', 'douhua-03'],
    husbandry: {
      floorAreaCm2: floorSyrian,
      beddingDepthCm: bedding,
      wheelDiameterCm: wheelSyrian,
      cageHeightCm: height,
      temperatureC: temperature,
      sandBath: 'recommended',
      weightText: 'MSD：成體大約 110–140 g。',
    },
    status: 'reviewed',
  },
  {
    slug: 'campbell',
    scientificName: 'Phodopus campbelli',
    names: { zhTW: ['一線鼠', '坎貝爾侏儒倉鼠'], en: ["Campbell's dwarf hamster"] },
    group: 'dwarf',
    lifespanText: 'PDSA：倉鼠大約 2–3 年，體型較小的種類往往比黃金鼠短。沒有查到只適用於一線鼠的壽命數字。',
    social: { text: '來源不一致。PDSA 認為包含俄羅斯侏儒在內都不應合養；RSPCA 認為侏儒倉鼠在適當條件下可以；台灣愛鼠協會建議一籠一鼠。本站預設一籠一隻。', sourceCodes: ['S01', 'S02', 'S11', 'S09'] },
    summary: '侏儒倉鼠的一種。PDSA 說俄羅斯侏儒特別容易糖尿病，含糖食物要少。',
    photoIds: [],
    husbandry: {
      floorAreaCm2: floorDwarf,
      beddingDepthCm: bedding,
      wheelDiameterCm: wheelDwarf,
      cageHeightCm: height,
      temperatureC: temperature,
      sandBath: 'optional',
      weightText: 'MSD：侏儒倉鼠體重低於 100 g。沒有查到一線鼠的單獨體重區間。',
    },
    status: 'reviewed',
  },
  {
    slug: 'winter-white',
    scientificName: 'Phodopus sungorus',
    names: { zhTW: ['三線鼠', '冬白', '布丁鼠', '銀狐', '加卡利亞倉鼠'], en: ['Winter White dwarf hamster', 'Djungarian hamster'] },
    group: 'dwarf',
    lifespanText: '沒有查到只適用於三線鼠的壽命數字。倉鼠整體大約 2–3 年（PDSA），RSPCA 寫通常可達約 2 年。',
    social: { text: '與其他侏儒倉鼠一樣，合養的來源不一致。本站預設一籠一隻，並在畫面上並列不同組織的說法。', sourceCodes: ['S01', 'S02', 'S11', 'S09'] },
    summary: '灰色的侏儒倉鼠，有一條深色背線。作者的三線鼠叫鼠餅。',
    star: {
      name: '鼠餅',
      note: '鼠餅是作者飼養的三線鼠（冬白侏儒倉鼠）。照片是生活紀錄，不是標準飼養環境的示範。',
      photoIds: ['shubing-04', 'shubing-05', 'shubing-01', 'shubing-03'],
    },
    photoIds: ['shubing-04', 'shubing-05', 'shubing-06', 'shubing-01'],
    husbandry: {
      floorAreaCm2: floorDwarf,
      beddingDepthCm: bedding,
      wheelDiameterCm: wheelDwarf,
      cageHeightCm: height,
      temperatureC: temperature,
      sandBath: 'optional',
      weightText: 'MSD：侏儒倉鼠體重低於 100 g。沒有查到三線鼠的單獨體重區間。',
    },
    status: 'reviewed',
  },
  {
    slug: 'roborovski',
    scientificName: 'Phodopus roborovskii',
    names: { zhTW: ['老公公鼠', '羅伯羅夫斯基倉鼠', '小毛足鼠'], en: ['Roborovski hamster'] },
    group: 'dwarf',
    lifespanText: '沒有查到只適用於老公公鼠的壽命數字。',
    social: { text: 'Blue Cross：若羅伯羅夫斯基倉鼠打架，必須永久分開。加上其他來源對合養的分歧，本站預設一籠一隻。', sourceCodes: ['S05', 'S01', 'S02', 'S11'] },
    summary: '體型最小的常見寵物倉鼠。動作很快。本站沒有這個品種的專屬底面積研究。',
    photoIds: [],
    husbandry: {
      floorAreaCm2: floorDwarf,
      beddingDepthCm: bedding,
      wheelDiameterCm: wheelDwarf,
      cageHeightCm: height,
      temperatureC: temperature,
      sandBath: 'optional',
      weightText: '沒有查到老公公鼠的單獨體重數字。MSD 只寫侏儒倉鼠低於 100 g。',
    },
    status: 'reviewed',
  },
]
