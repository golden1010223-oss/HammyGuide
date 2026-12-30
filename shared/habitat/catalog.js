/** Illustrative default sizes, not retail standards. Users should type their own measurements. */
export const ITEM_CATALOG = [
  {
    type: 'wheel',
    label: '跑輪',
    layer: 'object',
    wCm: 30,
    dCm: 12,
    hCm: 30,
    props: { diameterCm: 30, solidSurface: true, closedBack: true },
  },
  { type: 'hide', label: '躲避屋', layer: 'object', wCm: 16, dCm: 14, hCm: 12 },
  { type: 'multiChamber', label: '多室屋', layer: 'object', wCm: 22, dCm: 16, hCm: 12 },
  { type: 'sandBath', label: '浴沙尿盆', layer: 'object', wCm: 16, dCm: 14, hCm: 10 },
  { type: 'waterBottle', label: '水壺', layer: 'object', wCm: 8, dCm: 8, hCm: 16 },
  { type: 'foodBowl', label: '食盆', layer: 'object', wCm: 8, dCm: 8, hCm: 4 },
  { type: 'bridge', label: '木橋', layer: 'object', wCm: 18, dCm: 8, hCm: 8 },
  { type: 'tunnel', label: '隧道', layer: 'object', wCm: 16, dCm: 8, hCm: 8 },
  { type: 'chew', label: '磨牙用品', layer: 'object', wCm: 8, dCm: 6, hCm: 6 },
  { type: 'digZone', label: '深挖區', layer: 'zone', wCm: 30, dCm: 20, hCm: 0 },
  { type: 'forageZone', label: '覓食區', layer: 'zone', wCm: 20, dCm: 16, hCm: 0 },
  { type: 'plant', label: '裝飾草', layer: 'object', wCm: 8, dCm: 8, hCm: 12 },
  { type: 'plasticTube', label: '塑膠管道', layer: 'object', discouraged: true, wCm: 20, dCm: 8, hCm: 8 },
  { type: 'hamsterBall', label: '倉鼠球', layer: 'object', discouraged: true, wCm: 18, dCm: 18, hCm: 18 },
]

export function catalogEntry(type) {
  return ITEM_CATALOG.find((item) => item.type === type) || null
}

export const SCORE_WEIGHTS = {
  floor: 20,
  bedding: 14,
  height: 8,
  wheel: 16,
  wheelSurface: 6,
  hide: 10,
  water: 8,
  food: 8,
  sand: 4,
  dig: 3,
  forage: 3,
  geometry: 10,
}

export const WEIGHT_NOTE = '總分權重是這個專題的設計決定，用來把各項檢查收成一個數字，不是科學測量值。'
