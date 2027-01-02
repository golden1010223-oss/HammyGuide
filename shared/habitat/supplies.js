/** v3 habitat supplies. Sizes are the model bounds in centimetres. */

const cm = (metres) => Math.round(metres * 1000) / 10

// Keep the source dimensions for procedural joinery. Catalogue, pickers,
// persisted envelopes and collision checks all use the enlarged footprint.
const housing={
  'birch-sleepy':2.1, 'birch-terrace':1.4, 'birch-loft':1.95,
  'birch-cottage':1.9, 'birch-balcony':1.7, 'birch-steps':1.75,
  'birch-platform':1.75, 'birch-duplex':1.7, 'birch-meadow':1.95,
  'birch-ladder':1.75, 'hideout-birch-chamber':1.38,
  'hideout-mushroom':1.32,'hideout-bear-ceramic':1.55,'hideout-cork-tunnel':1.22,
  // Toys and baths an adult Syrian (about 15 cm) has to fit under, on or in.
  'birch-arch':1.45,'birch-barrel':1.35,'toy-wooden-seesaw':1.4,'toy-wooden-swing':1.25,
  'toy-bendy-bridge':1.3,'sandbath-acrylic-lid':1.25,'sandbath-ceramic-cloud':1.4,
  'sandbath-corner-wood':1.2,'decor-millet-sprays':1.2
}
export function minimumScale(item){
  return housing[item?.props?.style] ? 1 : .7
}
export function restoreSize(item){
  const style=styleForItem(item)
  const saved=item.scale??item.props?.modelScale??1
  if(!style?.sourceSize)return {...item,scale:saved}
  const scale=Math.min(1.4,Math.max(1,Number(saved)||1))
  const base={wCm:style.wCm,dCm:style.dCm,hCm:style.hCm}
  const sized=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,Math.round(v*scale*10)/10]))
  return {...item,...sized,base,scale,props:{...item.props,style:style.id,modelScale:scale}}
}
function supply(entry) {
  const [x, y, z] = entry.metres
  const k=housing[entry.id]||1
  return {
    id: entry.id,
    type: entry.type,
    category: entry.category,
    label: entry.label,
    icon: entry.icon,
    layer: 'object',
    ...(k===1?{}:{sourceSize:{wCm:cm(x),dCm:cm(z),hCm:cm(y)}}),
    wCm: cm(x*k),
    dCm: cm(z*k),
    hCm: cm(y*k),
    props: {
      style: entry.id,
      ...(entry.props || {}),
    },
  }
}

export const SUPPLY_CATEGORIES = [
  { id: 'hideouts', label: '躲避屋', icon: '🏠' },
  { id: 'wheels', label: '靜音跑輪', icon: '🎡' },
  { id: 'bowls', label: '食盆', icon: '🥣' },
  { id: 'water', label: '飲水器', icon: '💧' },
  { id: 'sandbaths', label: '浴沙盆', icon: '🏖️' },
  { id: 'toys', label: '玩具與造景', icon: '🧸' },
]

// Hand-built birch collection, in centimetres. No external textures.
const timber=[
  ['sleepy','睫毛小屋',10,8.5,8],
  ['terrace','雙層平台屋',28,14,23],
  ['loft','雙層露台別墅',14,12.5,13],
  ['cottage','小矮屋',13.5,8,8.5],
  ['balcony','圍欄別墅',17.5,14,14],
  ['steps','階梯別墅',18,14,14.8],
  ['platform','跳台別墅',14.5,14,15.5],
  ['duplex','複式別墅',17.5,14,10],
  ['meadow','雙峰小屋',14,8,9.5],
  ['ladder','小築大屋',15.5,14,8.5],
  ['arch','原木拱梯',14,8,7,'bridge'],
  ['puzzle','彩色翻翻方塊',12,8,6,'chew'],
  ['barrel','蹺蹺桶',17,8.5,6,'bridge'],
].map(([key,label,w,h,d,type='hide'])=>supply({id:'birch-'+key,type,
  category:type==='hide'?'hideouts':'toys',label,icon:type==='hide'?'🏠':'🧸',
  metres:[w/100,h/100,d/100]}))

export const SUPPLY_STYLES = [
  ...timber,
  supply({ id: 'hideout-birch-chamber', type: 'multiChamber', category: 'hideouts', label: '白樺多室迷宮屋', icon: '🏡', metres: [0.252, 0.118, 0.182] }),
  supply({ id: 'hideout-mushroom', type: 'hide', category: 'hideouts', label: '陶瓷蘑菇屋', icon: '🍄', metres: [0.196, 0.178, 0.196] }),
  supply({ id: 'hideout-bear-ceramic', type: 'hide', category: 'hideouts', label: '陶瓷熊耳洞', icon: '🐻', metres: [0.1554, 0.1079, 0.153] }),
  supply({ id: 'hideout-cork-tunnel', type: 'tunnel', category: 'hideouts', label: '軟木樹洞隧道', icon: '🪵', metres: [0.2, 0.1165, 0.1173] }),
  supply({ id: 'hideout-coconut', type: 'hide', category: 'hideouts', label: '椰殼小窩', icon: '🥥', metres: [0.21, 0.155, 0.2] }),
  supply({ id: 'hideout-log-cabin', type: 'hide', category: 'hideouts', label: '苔蘚圓木小屋', icon: '🛖', metres: [0.27, 0.19, 0.225] }),
  supply({ id: 'hideout-hay-tunnel', type: 'tunnel', category: 'hideouts', label: '牧草編織隧道', icon: '🌾', metres: [0.26, 0.135, 0.135] }),
  supply({ id: 'wheel-acrylic-clear', type: 'wheel', category: 'wheels', label: '透明壓克力跑輪', icon: '⚪', metres: [0.193, 0.2175, 0.115], props: { diameterCm: 19, solidSurface: true, closedBack: true } }),
  supply({ id: 'wheel-birch-wood', type: 'wheel', category: 'wheels', label: '白樺軟木跑輪', icon: '🟤', metres: [0.193, 0.218, 0.1052], props: { diameterCm: 19, solidSurface: true, closedBack: true } }),
  supply({ id: 'wheel-pastel-mint', type: 'wheel', category: 'wheels', label: '莫蘭迪綠跑輪', icon: '🟢', metres: [0.193, 0.2175, 0.144], props: { diameterCm: 19, solidSurface: true, closedBack: true } }),
  supply({ id: 'wheel-peach-large', type: 'wheel', category: 'wheels', label: '蜜桃大跑輪', icon: '🍑', metres: [0.237, 0.267, 0.177], props: { diameterCm: 23.3, solidSurface: true, closedBack: true } }),
  supply({ id: 'bowl-ceramic-flower', type: 'foodBowl', category: 'bowls', label: '陶瓷花瓣碗', icon: '🌸', metres: [0.092, 0.0353, 0.0861] }),
  supply({ id: 'bowl-ceramic-carrot', type: 'foodBowl', category: 'bowls', label: '陶瓷紅蘿蔔碗', icon: '🥕', metres: [0.0986, 0.0384, 0.092] }),
  supply({ id: 'bowl-birch-dish', type: 'foodBowl', category: 'bowls', label: '白樺木淺盆', icon: '🍽️', metres: [0.098, 0.0348, 0.098] }),
  supply({ id: 'bowl-terracotta', type: 'foodBowl', category: 'bowls', label: '陶土貓掌碗', icon: '🐾', metres: [0.102, 0.0335, 0.102] }),
  supply({ id: 'water-stand-bottle', type: 'waterBottle', category: 'water', label: '白樺立架玻璃水壺', icon: '🧴', metres: [0.1, 0.19, 0.115] }),
  supply({ id: 'water-ceramic-dish', type: 'waterBottle', category: 'water', label: '陶瓷小水碗', icon: '🥛', metres: [0.076, 0.028, 0.076] }),
  supply({ id: 'sandbath-acrylic-lid', type: 'sandBath', category: 'sandbaths', label: '壓克力木蓋防噴盒', icon: '📦', metres: [0.216, 0.088, 0.151] }),
  supply({ id: 'sandbath-ceramic-cloud', type: 'sandBath', category: 'sandbaths', label: '陶瓷雲朵浴盆', icon: '☁️', metres: [0.174, 0.052, 0.14] }),
  supply({ id: 'sandbath-corner-wood', type: 'sandBath', category: 'sandbaths', label: '轉角木框沙浴盆', icon: '📐', metres: [0.202, 0.088, 0.202] }),
  supply({ id: 'sandbath-terracotta', type: 'sandBath', category: 'sandbaths', label: '陶土圓沙盆', icon: '🏺', metres: [0.243, 0.067, 0.243] }),
  supply({ id: 'toy-bendy-bridge', type: 'bridge', category: 'toys', label: '白樺彎曲拱橋', icon: '🌉', metres: [0.1588, 0.0759, 0.1112] }),
  supply({ id: 'toy-wooden-seesaw', type: 'bridge', category: 'toys', label: '原木翹翹板', icon: '🪀', metres: [0.1939, 0.0678, 0.066] }),
  supply({ id: 'toy-platform-ladder', type: 'bridge', category: 'toys', label: '高腳平台爬梯', icon: '🪜', metres: [0.21, 0.0969, 0.2444] }),
  supply({ id: 'decor-millet-sprays', type: 'plant', category: 'toys', label: '黃金穗豐容造景', icon: '🌾', metres: [0.1285, 0.1651, 0.1115] }),
  supply({ id: 'toy-chew-sticks', type: 'chew', category: 'toys', label: '蘋果木啃咬棒', icon: '🍎', metres: [0.1241, 0.0454, 0.078] }),
  supply({ id: 'toy-willow-ball', type: 'chew', category: 'toys', label: '天然藤編覓食球', icon: '⚽', metres: [0.0916, 0.0952, 0.0952] }),
  supply({ id: 'toy-wooden-swing', type: 'bridge', category: 'toys', label: '原木小鞦韆', icon: '🪑', metres: [0.167, 0.1396, 0.1003] }),
  supply({ id: 'toy-herb-pot', type: 'plant', category: 'toys', label: '花草覓食小盆栽', icon: '🪴', metres: [0.08, 0.0938, 0.08] }),
  supply({ id: 'toy-rope-bridge', type: 'bridge', category: 'toys', label: '麻繩吊橋', icon: '🌁', metres: [0.28, 0.1, 0.1] }),
  supply({ id: 'toy-stump-steps', type: 'bridge', category: 'toys', label: '樹樁跳台', icon: '🪵', metres: [0.24, 0.083, 0.12] }),
  supply({ id: 'toy-sprout-tray', type: 'plant', category: 'toys', label: '小麥草盆', icon: '🌱', metres: [0.17, 0.095, 0.12] }),
  supply({ id: 'toy-forage-board', type: 'chew', category: 'toys', label: '覓食益智板', icon: '🧩', metres: [0.19, 0.037, 0.14] }),
  supply({ id: 'decor-moss-stones', type: 'plant', category: 'toys', label: '苔蘚石堆', icon: '🪨', metres: [0.17, 0.072, 0.12] }),
  supply({ id: 'decor-dried-flowers', type: 'plant', category: 'toys', label: '乾燥花陶瓶', icon: '💐', metres: [0.115, 0.185, 0.115] }),
]

const DEFAULT_STYLE = {
  wheel: 'wheel-acrylic-clear',
  hide: 'hideout-mushroom',
  multiChamber: 'hideout-birch-chamber',
  tunnel: 'hideout-cork-tunnel',
  foodBowl: 'bowl-ceramic-flower',
  waterBottle: 'water-stand-bottle',
  sandBath: 'sandbath-ceramic-cloud',
  bridge: 'toy-bendy-bridge',
  chew: 'toy-chew-sticks',
  plant: 'toy-herb-pot',
}

export const SWAPPABLE_TYPES = new Set(['wheel', 'hide', 'multiChamber', 'tunnel', 'foodBowl', 'waterBottle', 'sandBath'])

export function supplyById(id) {
  return SUPPLY_STYLES.find((entry) => entry.id === id) || null
}

export function defaultSupply(type) {
  return supplyById(DEFAULT_STYLE[type]) || null
}

export function styleForItem(item) {
  return supplyById(item?.props?.style) || defaultSupply(item?.type)
}

export function growthStage(pct) {
  const value = Number(pct) || 0
  if (value >= 70) return 'adult'
  if (value >= 31) return 'juvenile'
  return 'baby'
}

export function growthLabel(pct) {
  const stage = growthStage(pct)
  if (stage === 'adult') return '3 個月以上成鼠'
  if (stage === 'juvenile') return '2 個月亞成鼠'
  return '1 個月幼鼠'
}

