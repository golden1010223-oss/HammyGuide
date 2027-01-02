<script setup>
import {useDaily} from '@/features/habitat/daily.js'
import '@/styles/diary.css'
import { newSeed, personality, thoughts } from '@/features/habitat/mind.js'
import HolidayTrim from '@/components/layout/HolidayTrim.vue'
import { computed, nextTick, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ITEM_CATALOG } from '@shared/habitat/catalog.js'
import { minimumScale, restoreSize, SUPPLY_CATEGORIES, SUPPLY_STYLES, SWAPPABLE_TYPES, growthLabel, growthStage, styleForItem } from '@shared/habitat/supplies.js'
import { TRUST_START, clampTrust, pettingResponse, trustStage } from '@/features/habitat/behavior.js'
import { evaluateLayout } from '@shared/habitat/evaluate.js'
import { isOutOfBounds, overlaps } from '@shared/habitat/geometry.js'
import { api } from '@/api/http.js'
import { choiceForSlug, speciesChoices } from '@/data/speciesGuide.js'
import { celebrateAt } from '@/features/habitat/celebrate.js'
import HabitatStudio from '@/features/habitat/HabitatStudio.vue'
import ItemThumb from '@/features/habitat/ItemThumb.vue'
import { BOWL_FOODS, ROOM_BACKGROUNDS } from '@/features/habitat/models.js'
import AccountPanel from '@/components/layout/AccountPanel.vue'
import {dimensions,validLayout,validItem,constrain,headroom} from '@shared/habitat/bounds.js'
import {canLift,deck,seat,grounded,followSupport} from '@shared/habitat/levels.js'
import {cleanName,hasStaple} from '@shared/habitat/routine.js'
import {depths,setDepth} from '@shared/habitat/substrate.js'
import { bedLayers } from '@/features/habitat/bedding.js'
import { wheelSizes, sizedWheel } from '@/features/habitat/wheel.js'
import Icon from '@/components/base/Icon.vue'
import ThemePicker from '@/components/layout/ThemePicker.vue'
import { useAccount } from '@/stores/account'
import { useSettings } from '@/stores/settings'
import { useToast } from '@/stores/toast'
import { useUi } from '@/stores/ui'

const draftKey = () => 'hammyguide.habitat.draft.v1.'+(account.session?.id||'guest')
const GUIDE_KEY = 'hammyguide.guide.v1'
const route = useRoute()
const router = useRouter()
const settings = useSettings()
const toast = useToast()
const account = useAccount()
let inRoom=true
const owner=account.session?.id||'guest'
const sameOwner=()=>owner===(account.session?.id||'guest')
const seed=ref(account.pet?.care?.seed || newSeed())
const nature=computed(()=>personality(seed.value))
const intent=ref({choice:'',mode:''})
watch(()=>account.pet?.care?.seed, value=>{
  if(value && value!==seed.value){seed.value=value;intent.value={}}
})
const ui = useUi()
const statusOpen = ref(false)
const accountOpen = ref(false)
const speciesList = ref([])
const speciesSlug = ref('syrian')
const choiceId = ref('syrian')
const name = ref('我的鼠窩')
const layerNames={wood:'木屑',pellet:'硬紙粒',fluff:'軟紙棉'}
const cage = ref({ lengthCm: 100, widthCm: 50, heightCm: 50, beddingDepthCm: 25, cageType: 'glass' })
const items = ref([])
const selectedId = ref('')
const shareId = ref('')
const editToken = ref('')
const saving = ref(false)
const error = ref('')
const studio = ref(null)
const board = ref(null)
const viewMode = ref('3d')
const cameraName = ref('persp')
const tray = ref(false)
const cagePanel = ref(false)
const dockOpen = ref(false)
const supplyTab = ref('hideouts')
const mode = ref('move')
const dragGhost = ref(null)
const past = ref([])
const future = ref([])
const ready = ref(false)
const sceneReady = ref(false)
const adoptName = ref('')
const validName=computed(()=>cleanName(adoptName.value))
const adoptChoice = ref('syrian')
const adoptCage = ref('120×60×60')
const tutorial = ref('adopt')
const setupStep = ref(0)
const adoptStep = ref(1)
function goToCage(event){
  if(validName.value && !event?.isComposing)adoptStep.value=2
}
const arrangeMode = ref(false)
const careOpen = ref(false)
const hamOpen = ref(false)
const guideStep = ref(0)
const guideDone = ref(false)
const guideSpot = ref({ show: false, left: 0, top: 0, width: 0, height: 0 })
const carePoints = ref(0)
const trust = ref(TRUST_START)
const petMode = ref(false)
const pets = ref(0)
const bg = ref('cream')
const foodOpen = ref(false)
const dishId=ref('')
const menu=ref([])
const meal=ref([])
const mealMission=ref(false)
const chosenDish=computed(()=>items.value.find(i=>i.uid===dishId.value && i.type==='foodBowl'&&!i.dying))
const menuSpecies=ref('')
const roomDegrees=ref(200+Math.floor(Math.random()*11))
let degreeTimer
function drift(){
  const step=roomDegrees.value===200?1:roomDegrees.value===210?-1:Math.random()<.5?-1:1
  roomDegrees.value+=step
}
const ingredientName=id=>BOWL_FOODS.find(x=>x.id===id)?.label||menu.value.find(x=>x.slug===id)?.name.zhTW||chosenDish.value?.props?.labels?.[id]||id
function addIngredient(id){
  if(meal.value.includes(id))meal.value=meal.value.filter(i=>i!==id)
  else if(meal.value.length<4)meal.value.push(id)
}
const cheer = ref('')
const portrait = ref(false)
const questOpen = ref(false)
const careFx = ref('')

const lastPetAt = ref(0)
let fxTimer = 0
let seq = 1
let dragBackup = ''
let editBackup = ''
let removeTimer = 0
let petTimer = 0

const cageTypes = [
  ['glass', '玻璃缸'],
  ['bin', '整理箱'],
  ['box', '壓克力箱'],
]
const presets = [
  { label: '100×50×50', lengthCm: 100, widthCm: 50, heightCm: 50, beddingDepthCm: 25 },
  { label: '120×60×60', lengthCm: 120, widthCm: 60, heightCm: 60, beddingDepthCm: 25 },
  { label: '200×80×60', lengthCm: 200, widthCm: 80, heightCm: 60, beddingDepthCm: 30 },
  { label: '200×60×60', lengthCm: 200, widthCm: 60, heightCm: 60, beddingDepthCm: 30 },
]
const modes = [
  ['move', '移動'],
  ['rotate', '旋轉'],
  ['scale', '縮放'],
]
const setupGoals = [
  { type: 'waterBottle', title: '放水壺', line: '水壺掛在籠壁，鼠寶隨時喝得到。' },
  { type: 'foodBowl', title: '放食盆', line: '放好食盆後，再選今天吃什麼。' },
  { type: 'food', title: '選食物', line: '主食放穀物。小黃瓜、水煮蛋、紅蘿蔔都只能少量。' },
  { type: 'wheel', title: '放跑輪', line: '跑輪要夠大，跑起來背才不會彎。' },
  { type: 'hide', title: '放躲避屋', line: '有一個安靜的小屋，鼠寶才敢休息。' },
  { type: 'sandBath', title: '放浴沙尿盆', line: '細沙可以滾一滾，也能當廁所。' },
]

const species = computed(() => speciesList.value.find((item) => item.slug === speciesSlug.value) || null)
const fine=ref(false)
watch([selectedId,arrangeMode,dockOpen],()=>fine.value=false)
const selected = computed(() => items.value.find((item) => item.uid === selectedId.value) || null)
const previewing = computed(() => tutorial.value === 'adopt' || !account.pet)
const lessons=[
  null,
  {title:'一鼠一籠',line:'取好名字，選一個寬敞的家。'},
  {title:'每天換清水',line:'放水碗或水壺，讓牠伸頭就喝得到。',tab:'water',action:'選飲水器'},
  {title:'先放主食',line:'點食盆配餐，吃剩的鮮食要收走。',tab:'bowls',action:'選食盆'},
  {title:'留一個安靜角落',line:'放躲避屋，鋪厚墊料讓牠挖洞。',tab:'hideouts',action:'選躲避屋'},
  {title:'跑起來背要平',line:'選實心跑輪，再看輪徑提示。',tab:'wheels',action:'挑跑輪'},
  {title:'等牠自己靠近',line:'醒著再摸，躲開就先停手。',action:'知道了'},
  {title:'給牠一盆浴砂',line:'放無香、低粉塵浴砂，別用水洗澡。',tab:'sandbaths',action:'選浴砂盆'},
  {title:'只清髒的地方',line:'到「照顧」鏟起髒砂。保留乾淨巢材，讓牠聞到熟悉氣味。',action:'練習鏟砂'},
  {title:'讓牠找食、磨牙',line:'放安全啃木，留出活動空間。',tab:'toys',action:'選玩具'},
  {title:'每天看一眼',line:'避開日曬，用溫度計看室溫。若不吃或精神差，儘快找特寵獸醫。',action:'我學會了'}
]
const guideOn=computed(()=>!!lessons[guideStep.value]&&!guideDone.value)
const guideCopy=computed(()=>lessons[guideStep.value]||{})
const hasLessonItem=computed(()=>items.value.some(i=>!i.dying&&styleForItem(i)?.category===guideCopy.value.tab))
function doLesson(){
  if(guideStep.value>=6&&!guideCopy.value.tab){
    const step=guideStep.value
    advanceGuide(step+1)
    if(step===8)cleanSand()
    if(step===10)openDay('tasks')
    return
  }
  if(guideStep.value===3&&bowl.value&&(!arrangeMode.value||!hasStaple(bowl.value.props?.foods)))return onBowl(bowl.value.uid)
  if(arrangeMode.value&&hasLessonItem.value)return finishArrange()
  enterArrange()
}
const previewCoat = computed(() => (previewing.value ? adoptChoice.value : choiceId.value))
const choice = computed(() => choiceForSlug(speciesSlug.value, previewCoat.value))
const featuredSpecies = speciesChoices.filter((entry) => entry.kind === '物種' || entry.primary)
const coatChoices = computed(() => {
  const picked = speciesChoices.find((entry) => entry.id === (previewing.value ? adoptChoice.value : choiceId.value)) || speciesChoices[0]
  return speciesChoices.filter((entry) => entry.slug === picked.slug)
})
function sourcedCageLine(slug) {
  return (slug==='syrian'?'黃金鼠':'侏儒鼠')+' · 預留墊料深度，再確認跑輪頂端低於籠頂。'
}
const cageLine = computed(() => sourcedCageLine(choice.value?.slug || speciesSlug.value))
const adoptCageLine = computed(() => {
  const picked = speciesChoices.find((entry) => entry.id === adoptChoice.value)
  return sourcedCageLine(picked?.slug || 'syrian')
})
const evaluation = computed(() => {
  if (!species.value) return null
  try { return evaluateLayout({ cage: cage.value, items: items.value.filter((item) => !item.dying), species: species.value }) }
  catch (err) { return { error: err.message, checks: [], score: 0, complete: false } }
})
const badIds = computed(() => new Set([...(evaluation.value?.outOfBounds || []), ...(evaluation.value?.collisions || []).flat()]))
const party = computed(() => {
  if (!evaluation.value || evaluation.value.error) return false
  const types = new Set(items.value.filter((item) => !item.dying).map((item) => item.type))
  const hasHide = types.has('hide') || types.has('multiChamber')
  const bowl = items.value.find((item) => item.type === 'foodBowl' && !item.dying && item.props?.food)
  return hasHide && types.has('wheel') && types.has('sandBath') && types.has('waterBottle') && types.has('foodBowl') && !!bowl?.props?.food && badIds.value.size === 0
})
const levelPct = { good: 100, ok: 76, warn: 46, bad: 16, unknown: 34 }
const meters = computed(() => {
  const checks = evaluation.value?.checks || []
  const by = Object.fromEntries(checks.map((check) => [check.code, check]))
  const worse = (a, b) => {
    const rank = { bad: 0, warn: 1, unknown: 2, ok: 3, good: 4 }
    if (!a) return b
    if (!b) return a
    return (rank[a.level] ?? 2) <= (rank[b.level] ?? 2) ? a : b
  }
  const rows = [
    ['空間', by.floor],
    ['墊料', by.bedding],
    ['跑輪', by.wheel],
    ['躲避', by.hide],
    ['飲水/飲食', worse(by.water, by.food)],
  ]
  return rows.map(([label, check]) => ({
    label,
    level: check?.level || 'unknown',
    pct: levelPct[check?.level] ?? 30,
  }))
})
const ageMonths = computed(() => (carePoints.value >= 70 ? 3 : carePoints.value >= 31 ? 2 : 1))
const ageLabel = computed(() => growthLabel(carePoints.value))
const stageId = computed(() => growthStage(carePoints.value))
const coatSwatch = {
  syrian: '#e0a15a',
  'syrian-cream': '#f3ddb8',
  'syrian-white': '#f7f3ee',
  'syrian-black': '#3a312c',
  'syrian-panda': '#2f2a28',
  poli: '#d49258',
  'winter-white': '#d9d2c8',
  pudding: '#f0d27a',
  silver: '#f4f1eb',
  lilac: '#cbb6cc',
  campbell: '#c9a27c',
  'campbell-black': '#4a3b34',
  'campbell-white': '#f7f4ef',
  roborovski: '#e2c39a',
  'robo-white': '#faf7f2',
}
const carePct = computed(() => Math.min(100, carePoints.value))
const trustInfo = computed(() => trustStage(trust.value))
const trustStyle = computed(() => ({ '--trust': `${trust.value}%` }))
const setupGoal = computed(() => setupGoals[setupStep.value] || null)
const bowls=computed(()=>items.value.filter(i=>i.type==='foodBowl'&&!i.dying))
const bowl=computed(()=>bowls.value.find(i=>i.props?.food&&!i.props?.elevationCm)||bowls.value.find(i=>i.props?.food)||bowls.value[0]||null)
const speech = computed(() => {
  if (!account.pet) return ''
  if (cheer.value) return cheer.value
  const checks = evaluation.value?.checks || []
  const level = (code) => checks.find((check) => check.code === code)?.level
  if (level('water') === 'bad') return '需要水壺喔！'
  if (level('food') === 'bad') return '肚子餓了，放個食盆吧'
  if (bowl.value && !bowl.value.props?.food) return '食盆空空的，放點吃的吧'
  if (level('hide') === 'bad') return '想有個躲避屋'
  if (level('wheel') === 'bad') {
    const hasWheel = items.value.some((item) => item.type === 'wheel' && !item.dying)
    return hasWheel ? '跑輪再大一點，跑起來背才不會彎' : '想跑跑，放個跑輪吧'
  }
  if (level('bedding') === 'good') return '墊料夠厚好舒服～'
  if (ageMonths.value < 2) return `${account.pet.name} 還是小幼鼠`
  return `${account.pet.name} 在逛鼠窩`
})
const petTitle = computed(() => account.pet ? account.pet.name : (adoptName.value || '鼠窩養成'))
const speciesLabel = computed(() => choice.value?.label || '黃金鼠')
const ringStyle = computed(() => ({ '--pct': String(carePct.value) }))
const careDots = computed(() => {
  const checks = evaluation.value?.checks || []
  const level = (code) => checks.find((check) => check.code === code)?.level || 'unknown'
  return [
    ['心情', party.value ? 'good' : level('hide')],
    ['飢餓', bowl.value?.props?.food ? 'good' : level('food')],
    ['飲水', level('water')],
    ['清潔', level('bedding')],
  ]
})
const highlightType = computed(() => {
  if (tutorial.value !== 'setup' || !setupGoal.value) return ''
  if (setupGoal.value.type === 'food') return 'foodBowl'
  return setupGoal.value.type
})

function checkPortrait() {
  portrait.value = window.innerHeight > window.innerWidth && window.innerWidth <= 900
}

function dump() {
  return JSON.stringify(items.value.map(({ pop, dying, snap, ...rest }) => rest))
}

function pushHistory(snapshot) {
  past.value.push(snapshot)
  if (past.value.length > 50) past.value.shift()
  future.value = []
}

function remember() {
  pushHistory(dump())
}

function undo() {
  if (!past.value.length) return
  future.value.push(dump())
  items.value = JSON.parse(past.value.pop())
  if (selectedId.value && !items.value.some((item) => item.uid === selectedId.value)) selectedId.value = ''
}

function redo() {
  if (!future.value.length) return
  past.value.push(dump())
  items.value = JSON.parse(future.value.pop())
  if (selectedId.value && !items.value.some((item) => item.uid === selectedId.value)) selectedId.value = ''
}

function onDragStart() {
  dragBackup = dump()
}

function settle(){
  for(const i of items.value){
    if(i.dying||i.props?.supportId)continue
    if(!canLift(i)&& (i.props?.elevationCm||i.props?.rollDeg||i.props?.pitchDeg))Object.assign(i,grounded(i))
    constrain(i,cage.value)
  }
  checkDecks()
}
const blocked=computed(()=>items.value.find(i=>!i.dying&&!validItem(i,cage.value,items.value)))
const minHeight=computed(()=>Math.ceil(cage.value.beddingDepthCm+Math.max(12,...items.value.filter(i=>!i.dying).map(i=>(i.props?.elevationCm||0)+dimensions(i).h))))
function raiseRoof(){
  cage.value={...cage.value,heightCm:Math.min(400,Math.max(minHeight.value+1,60))}
  adoptCage.value=''
  settle()
}
const canSave=()=>validLayout(cage.value,items.value)
function alignPiece(key,value){
  const i=selected.value
  if(!i)return
  if(key==='yaw')onTurn({uid:i.uid,rotationDeg:Number(value)})
  else if(canLift(i)){
    if(i.props.supportId){
      const up=i.props.elevationCm
      Object.assign(i,grounded(i))
      i.props.elevationCm=up
    }
    i.props[key]=Number(value)
  }
  settle()
}
function onDragEnd() {
  settle()
  if (dragBackup && dragBackup !== dump()) pushHistory(dragBackup)
  dragBackup = ''
  if(canSave())queuePetSave()
}

function typingTarget(event) {
  const tag = event.target?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable
}

function onKey(event) {
  if(!inRoom||sheet.value||document.querySelector('dialog[open]'))return
  if (typingTarget(event)) return
  const key = event.key.toLowerCase()
  if ((event.ctrlKey || event.metaKey) && key === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if ((event.ctrlKey || event.metaKey) && key === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (!arrangeMode.value) return
  if (key === 'w') { event.preventDefault(); mode.value = 'move' }
  if (key === 'e') { event.preventDefault(); mode.value = 'rotate' }
  if (key === 'r') {
    event.preventDefault()
    if(selected.value?.type==='wheel')showSizes(selectedId.value)
    else mode.value = 'scale'
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    removeSelected()
  }
}

function snap(value) {
  return Math.round(Number(value) || 0)
}

function snapBottle(entry, x, y) {
  const L = cage.value.lengthCm
  const W = cage.value.widthCm
  const hw = entry.wCm / 2
  const hd = entry.dCm / 2
  const options = [
    { x: hw, y, rotationDeg: -90, dist: Math.abs(x - hw) },
    { x: L - hw, y, rotationDeg: 90, dist: Math.abs(x - (L - hw)) },
    { x, y: hd, rotationDeg: 0, dist: Math.abs(y - hd) },
    { x, y: W - hd, rotationDeg: 180, dist: Math.abs(y - (W - hd)) },
  ]
  options.sort((a, b) => a.dist - b.dist)
  const best = options[0]
  return { xCm: snap(best.x), yCm: snap(best.y), rotationDeg: best.rotationDeg }
}

function freeSpot(entry) {
  const obstacles=items.value.filter(i=>i.uid!==entry.uid)
  const L = Number(cage.value.lengthCm) || 1
  const W = Number(cage.value.widthCm) || 1
  const showcase = {
    waterBottle: { xCm: L * 0.46, yCm: W * 0.22 },
    foodBowl: { xCm: L * 0.34, yCm: W * 0.72 },
    wheel: { xCm: L * 0.74, yCm: W * 0.42 },
    hide: { xCm: L * 0.28, yCm: W * 0.32 },
    sandBath: { xCm: L * 0.56, yCm: W * 0.7 },
  }[entry.type]
  if (showcase && tutorial.value === 'setup') {
    const ghost = { ...entry, xCm: snap(showcase.xCm), yCm: snap(showcase.yCm), rotationDeg: 0, uid: 'new', layer: entry.layer || 'object' }
    const hit = obstacles.some((other) => !other.dying && (other.layer || 'object') === ghost.layer && overlaps(ghost, other))
    if (!hit && !isOutOfBounds(ghost, L, W)) return { xCm: ghost.xCm, yCm: ghost.yCm, rotationDeg: ghost.rotationDeg }
  }
  const spots = []
  const clampSpot = (x, y) => ({
    xCm: Math.min(L - entry.wCm / 2 - 0.5, Math.max(entry.wCm / 2 + 0.5, x)),
    yCm: Math.min(W - entry.dCm / 2 - 0.5, Math.max(entry.dCm / 2 + 0.5, y)),
  })
  if (entry.type === 'waterBottle') {
    for (const ratio of [0.22, 0.34, 0.46]) spots.push(clampSpot(L * 0.46, W * ratio))
  } else {
    for (const yRatio of [0.38, 0.62, 0.5, 0.28]) {
      for (const xRatio of [0.32, 0.62, 0.46, 0.78]) spots.push(clampSpot(L * xRatio, W * yRatio))
    }
  }
  for (let y = entry.dCm / 2 + 1; y <= W - entry.dCm / 2 - 1; y += 4) {
    for (let x = entry.wCm / 2 + 1; x <= L - entry.wCm / 2 - 1; x += 4) spots.push(clampSpot(x, y))
  }
  for (const spot of spots) {
    const ghost = { ...entry, xCm: snap(spot.xCm), yCm: snap(spot.yCm), rotationDeg: 0, uid: 'new', layer: entry.layer || 'object' }
    if (isOutOfBounds(ghost, L, W)) continue
    const hit = obstacles.some((other) => !other.dying && (other.layer || 'object') === ghost.layer && overlaps(ghost, other))
    if (!hit) return { xCm: ghost.xCm, yCm: ghost.yCm, rotationDeg: 0 }
  }
  return {
    xCm: snap(Math.min(L - entry.wCm / 2, Math.max(entry.wCm / 2, L / 2))),
    yCm: snap(Math.min(W - entry.dCm / 2, Math.max(entry.dCm / 2, W / 2))),
    rotationDeg: 0,
  }
}

function normalizeCage(c){
  const saved={cageType:'glass',beddingDepthCm:20,...c}
  if(saved.cageType==='wire')saved.cageType='glass'
  return {...saved,...depths(saved)}
}
const axes=[['lengthCm','長',100],['widthCm','寬',50],['heightCm','高',50]]
const depthFields=[['woodDepthCm','木屑'],['paperDepthCm','紙棉']]
function changeDimension(key,min,input){
  const floor=key==='heightCm'?Math.max(min,Math.ceil(cage.value.beddingDepthCm+1)):min
  cage.value[key]=Math.min(400,Math.max(floor,Math.round(+input.value||floor)))
  input.value=cage.value[key]
  adoptCage.value=''
  settle()
}
function changeDepth(key,input){
  cage.value=setDepth(cage.value,key,input.value)
  input.value=cage.value[key]
  settle()
}
const layers=computed(()=>bedLayers(cage.value))
const wheelMin=computed(()=>species.value?.husbandry?.wheelDiameterCm?.minimum)
const wheelPanel=ref(false)
function selectPiece(uid) {
  selectedId.value=uid
  wheelPanel.value=false
  if(selected.value?.type==='wheel' && mode.value==='scale')mode.value='move'
}
function showSizes(uid) {
  selectPiece(uid)
  if(selected.value?.type!=='wheel')return
  wheelPanel.value=true
  supplyTab.value='wheels'
  dockOpen.value=true
}
function changeWheel(cm) {
  const item=selected.value
  if(item?.type!=='wheel'||!wheelSizes.includes(cm))return
  if(item.props?.diameterCm===cm && item.scale===1)return
  remember()
  const {wCm,dCm,hCm,base,props}=sizedWheel(styleForItem(item),cm)
  Object.assign(item,{wCm,dCm,hCm,base,scale:1,props:{...item.props,...props}})
  settle()
}

function addItem(entry, point) {
  if(entry.type==='wheel'){
    const old=!point && items.value.find(i=>!i.dying && i.type==='wheel')?.props?.diameterCm
    const cm=wheelSizes.includes(old)?old:wheelSizes.find(n=>n>=(wheelMin.value||21))||27
    entry=sizedWheel(entry,cm)
  }
  remember()
  if (SWAPPABLE_TYPES.has(entry.type)) {
    const existing = items.value.find((item) => !item.dying && (item.type === entry.type || ((entry.type === 'hide' || entry.type === 'multiChamber' || entry.type === 'tunnel') && (item.type === 'hide' || item.type === 'multiChamber' || item.type === 'tunnel'))))
    if (existing && !point && entry.type!=='foodBowl' && !(entry.type==='waterBottle'&&entry.props?.style!==existing.props?.style)) {
      existing.type = entry.type
      existing.label = entry.label
      existing.wCm = entry.wCm
      existing.dCm = entry.dCm
      existing.hCm = entry.hCm
      existing.props = { ...(existing.props || {}), ...(entry.props || {}) }
      existing.base = { wCm: entry.wCm, dCm: entry.dCm, hCm: entry.hCm, diameterCm: entry.props?.diameterCm }
      existing.scale = 1
      settle()
      if(entry.type==='wheel')showSizes(existing.uid)
      else selectPiece(tutorial.value === 'setup' ? '' : existing.uid)
      if (entry.type === 'foodBowl') onBowl(existing.uid)
      checkSetup()
      noteGuidePlace(entry.type)
      return
    }
  }
  const spot = point ? { xCm: snap(point.xCm), yCm: snap(point.yCm), rotationDeg: 0 } : freeSpot(entry)
  const bottle = entry.type === 'waterBottle' && entry.props?.style !== 'water-stand-bottle' && entry.props?.style !== 'water-ceramic-dish'
    ? snapBottle(entry, spot.xCm, spot.yCm)
    : null
  let uid
  do {uid = entry.type+'-'+seq++} while(items.value.some(i=>i.uid===uid))
  items.value.push({
    uid,
    type: entry.type,
    label: entry.label,
    layer: entry.layer,
    xCm: bottle ? bottle.xCm : spot.xCm,
    yCm: bottle ? bottle.yCm : spot.yCm,
    wCm: entry.wCm,
    dCm: entry.dCm,
    hCm: entry.hCm,
    rotationDeg: bottle ? bottle.rotationDeg : (spot.rotationDeg || 0),
    props: { ...(entry.props || {}) },
    discouraged: !!entry.discouraged,
    scale: 1,
    base: { wCm: entry.wCm, dCm: entry.dCm, hCm: entry.hCm, diameterCm: entry.props?.diameterCm },
  })
  settle()
  if(entry.type==='wheel')showSizes(uid)
  else selectPiece(tutorial.value === 'setup' ? '' : uid)
  if (entry.type === 'foodBowl') onBowl(uid)
  checkSetup()
  noteGuidePlace(entry.type)
}

let ignoreMouseClickUntil=0
function pickCard(event,entry) {
  if (event.detail && performance.now()<ignoreMouseClickUntil) return
  addItem(entry)
}
function onCardPointerDown(event, entry) {
  if (event.button !== 0 || event.pointerType === "touch") return
  event.preventDefault()
  const startX = event.clientX
  const startY = event.clientY
  let moved = false
  const move = (ev) => {
    if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) {
      moved = true
      dragGhost.value = { label: entry.label, type: entry.type, style: entry.id || entry.props?.style || '', x: ev.clientX, y: ev.clientY }
    }
  }
  const up = (ev) => {
    window.removeEventListener('pointercancel',cancel)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    dragGhost.value = null
    if (!moved || viewMode.value !== '3d') return
    ignoreMouseClickUntil=performance.now()+100
    const hit = studio.value?.beddingPoint(ev.clientX, ev.clientY)
    if (hit) addItem(entry, hit)
    else addItem(entry)
    tray.value = false
  }
  const cancel=()=>{
    window.removeEventListener('pointermove',move)
    window.removeEventListener('pointerup',up)
    window.removeEventListener('pointercancel',cancel)
    dragGhost.value=null
  }
  window.addEventListener('pointercancel',cancel)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

// A supported item keeps its local offset when the shelf moves or turns.
const supports=computed(()=>items.value.filter(i=>deck(i)))
function floorItem(item) {
  const clean=grounded(item)
  Object.assign(item,clean,freeSpot({...clean,uid:item.uid}))
}
function syncDeck(host) {
  for(const child of items.value.filter(i=>i.props?.supportId===host.uid)){
    const next=followSupport(child,host,cage.value,items.value)
    if(next)Object.assign(child,next)
    else floorItem(child)
  }
}
function checkDecks(){
  for(const i of items.value){
    if(!i.props?.supportId)continue
    const host=items.value.find(o=>o.uid===i.props.supportId)
    const next=followSupport(i,host,cage.value,items.value)
    if(next)Object.assign(i,next)
    else floorItem(i)
  }
}
watch([()=>cage.value.beddingDepthCm,()=>cage.value.heightCm,()=>cage.value.lengthCm,()=>cage.value.widthCm,()=>items.value],settle,{deep:false})
function liftTo(id){
  const item=selected.value
  if(!canLift(item))return
  remember()
  if(id==='free'){alignPiece('elevationCm',Math.min(headroom(item,cage.value),item.props.elevationCm||2));return}
  if(!id){floorItem(item);settle();return}
  const host=items.value.find(o=>o.uid===id)
  if(!host)return
  const next=seat({...item,rotationDeg:host.rotationDeg||0},host,cage.value,items.value)
  if(!next){showFx('空間不足，試著縮小用品或換大平台');return}
  Object.assign(item,next)
  mode.value='move'
  dockOpen.value=false
  showFx(deck(host).label+' · '+next.props.elevationCm.toFixed(1)+' cm')
}
function onStudioMove(payload) {
  const item = items.value.find((entry) => entry.uid === payload.uid)
  if (!item) return
  if(payload.placement){Object.assign(item,payload.placement);return}
  if(item.props?.supportId)Object.assign(item,grounded(item))
  item.xCm = payload.xCm
  item.yCm = payload.yCm
  if (payload.rotationDeg != null) item.rotationDeg = payload.rotationDeg
  syncDeck(item)
}

function onTurn(payload) {
  const item = items.value.find((entry) => entry.uid === payload.uid)
  if (!item) return
  item.rotationDeg = payload.rotationDeg
  if(item.props?.supportId){
    const host=items.value.find(o=>o.uid===item.props.supportId)
    if(!host)return floorItem(item)
    item.props.seatAngle=item.rotationDeg-(host.rotationDeg||0)
    syncDeck(host)
  }else syncDeck(item)
}

function onScale(payload) {
  const item = items.value.find((entry) => entry.uid === payload.uid)
  if (!item || item.type==='wheel') return
  if (!item.base) item.base = { wCm: item.wCm/(item.scale||1), dCm: item.dCm/(item.scale||1), hCm: item.hCm/(item.scale||1), diameterCm: item.props?.diameterCm }
  const scale = Math.min(1.4, Math.max(minimumScale(item), payload.scale))
  item.scale = scale
  item.wCm = Math.round(item.base.wCm * scale * 10) / 10
  item.dCm = Math.round(item.base.dCm * scale * 10) / 10
  item.hCm = Math.round((item.base.hCm || 0) * scale * 10) / 10
  if(item.props?.supportId)checkDecks()
  else syncDeck(item)

}

function removeSelected() {
  const item = selected.value
  if (!item) return
  remember()
  if (settings.effectiveMotion === 'reduced') {
    items.value = items.value.filter((entry) => entry.uid !== item.uid)
    selectedId.value = ''
    return
  }
  item.dying = true
  syncDeck(item)
  const uid = item.uid
  window.clearTimeout(removeTimer)
  removeTimer = window.setTimeout(() => {
    const current = items.value.find((entry) => entry.uid === uid)
    if (!current?.dying) return
    items.value = items.value.filter((entry) => entry.uid !== uid)
    if (selectedId.value === uid) selectedId.value = ''
  }, 240)
}

function applyPreset(preset) {
  cage.value = { ...cage.value, ...preset, ...depths(preset) }
}

function setView(next) {
  cameraName.value = next
  viewMode.value = '3d'
  if (next === 'close') studio.value?.focusClose?.()
  else studio.value?.view(next)
}

function payload() {
  return {
    name: name.value,
    species: speciesSlug.value,
    cage: { ...cage.value },
    items: items.value.filter((item) => !item.dying).map((item) => ({
      uid: item.uid,
      type: item.type,
      layer: item.layer,
      xCm: item.xCm,
      yCm: item.yCm,
      wCm: item.wCm,
      dCm: item.dCm,
      hCm: item.hCm || 0,
      rotationDeg: item.rotationDeg || 0,
      props: {...item.props, modelScale:item.scale||1},
    })),
  }
}

// Upgrade legacy footprints on load, trying the nearest clear spot with
// the owner's original rotation first. Existing supports follow via settle().
function fitRestoredHomes(saved){
  const {lengthCm:L,widthCm:W}=cage.value
  for(const home of items.value){
    const old=saved.find(s=>s.uid===home.uid)
    if(!old||!styleForItem(home)?.sourceSize||Math.abs(home.wCm-old.wCm)<.01)continue
    constrain(home,cage.value)
    const other=items.value.filter(o=>o!==home&&!o.dying&&!o.props?.supportId&&o.layer!=='zone')
    const open=i=>!other.some(o=>overlaps(i,o,0))
    if(open(home))continue
    let best,dist=Infinity
    for(const rotationDeg of [home.rotationDeg||0,0,90]){
      const trial={...home,rotationDeg}
      const {w,d}=dimensions(trial)
      for(let x=w/2;x<=L-w/2;x+=2)for(let y=d/2;y<=W-d/2;y+=2){
        const delta=(x-home.xCm)**2+(y-home.yCm)**2
        if(delta>=dist)continue
        trial.xCm=x;trial.yCm=y
        if(open(trial)){dist=delta;best={xCm:x,yCm:y,rotationDeg}}
      }
      if(best)break
    }
    if(best)Object.assign(home,best)
    else toast.push('躲避屋已放大，請調整周圍用品的位置。')
  }
  settle()
}
function applyLayout(data) {
  if (!data) return
  if (data.name) name.value = data.name
  if (data.species) speciesSlug.value = account.pet?.speciesSlug||data.species
  if (data.cage) cage.value = normalizeCage(data.cage)
  if (data.trust != null) trust.value = clampTrust(data.trust)
  if (Array.isArray(data.items)) {
    items.value = data.items.map((item) => ({
      ...restoreSize(item),
      label: styleForItem(item)?.label || ITEM_CATALOG.find((entry) => entry.type === item.type)?.label || item.label || item.type,
    }))
    fitRestoredHomes(data.items)
  }
}

function restoreDraft() {
  try {
    const raw = localStorage.getItem(draftKey())
    if (!raw) return
    applyLayout(JSON.parse(raw))
  } catch { /* ignore a broken draft */ }
}

function careState() {
  return {
    daily:JSON.parse(JSON.stringify(life.value)),
    seed:seed.value,
    hint: speech.value,
    ageMonths: ageMonths.value,
    carePoints: carePoints.value,
    trust: trust.value,
    tutorial: tutorial.value,
    setupStep: setupStep.value,
    pets: pets.value,
    bg: bg.value,
  }
}

function applyCare(care = {}) {
  daily.restore(care.daily)
  if(care.seed)seed.value=care.seed
  if (care.carePoints != null) carePoints.value = care.carePoints
  else if (care.ageMonths >= 3) carePoints.value = Math.max(carePoints.value, 85)
  else if (care.ageMonths >= 2) carePoints.value = Math.max(carePoints.value, 50)
  if (care.trust != null) trust.value = clampTrust(care.trust)
  if (care.tutorial) tutorial.value = care.tutorial
  if (care.setupStep != null) setupStep.value = care.setupStep
  if (care.pets != null) pets.value = care.pets
  if (care.bg) bg.value = care.bg
}

function applyPet() {
  const pet = account.pet
  if (!pet) return
  if (pet.speciesSlug) speciesSlug.value = pet.speciesSlug
  if (pet.choiceId) choiceId.value = pet.choiceId
  if (pet.name) name.value = `${pet.name}的鼠窩`
  if (pet.layout?.cage) applyLayout(pet.layout)
  applyCare(pet.care || {})
  if (tutorial.value === 'adopt') tutorial.value = pet.care?.tutorial || 'setup'
}

function showFx(text) {
  careFx.value = text
  window.clearTimeout(fxTimer)
  fxTimer = window.setTimeout(() => { careFx.value = '' }, 1100)
}

function bumpCare(amount) {
  if (previewing.value || amount <= 0) return
  carePoints.value = Math.min(100, carePoints.value + amount)
  showFx(`+${amount}%`)
}

const tameAt = { dodge: 0, sniff: 0, stroke: 0, feed: 0, water: 0 }
function bumpTrust(amount, reason = 'care') {
  if (previewing.value || amount <= 0) return
  const now = Date.now()
  const wait = reason === 'dodge' ? 4000 : reason === 'stroke' ? 1200 : reason === 'sniff' ? 4500 : 800
  if (now - (tameAt[reason] || 0) < wait) return
  tameAt[reason] = now
  const before = trustStage(trust.value).id
  trust.value = clampTrust(trust.value + amount)
  const after = trustStage(trust.value)
  showFx(`親人度 +${amount}`)
  if (after.id !== before) toast.push(`✨ 鼠寶進入${after.label}`)
}

function checkSetup() {
  if (tutorial.value !== 'setup') return
  const types = new Set(items.value.filter((item) => !item.dying).map((item) => item.type))
  const goal = setupGoals[setupStep.value]
  if (!goal) return
  const done = goal.type === 'food'
    ? !!bowl.value?.props?.food
    : goal.type === 'hide'
      ? types.has('hide') || types.has('multiChamber')
      : types.has(goal.type)
  if (!done) return
  cheer.value = `${goal.title}完成！${goal.line}`
  celebrate()
  bumpCare(5)
  window.setTimeout(() => { cheer.value = '' }, 1800)
  if (setupStep.value >= setupGoals.length - 1) {
    tutorial.value = 'grow'
  } else {
    setupStep.value += 1
    if (setupGoals[setupStep.value]?.type === 'food') onBowl(bowl.value?.uid)
  }
}

const cooling = ref(false)
let feedTimer
function beginFeeding(uid) {
  if (cooling.value || previewing.value) return false
  cooling.value = true
  feedTimer = window.setTimeout(() => { cooling.value = false }, 2800)
  const before = trust.value, growth = carePoints.value
  bumpCare(5)
  bumpTrust(8, 'feed')
  showFx('成長 +' + (carePoints.value-growth) + ' · 親人度 +' + (trust.value-before))
  studio.value?.seekFood?.(uid)
  return true
}
function serveMeal(clear=false){
  const dish=chosenDish.value
  if(!dish)return
  const foods=clear?[]:[...meal.value]
  const labels=Object.fromEntries(foods.map(id=>[id,ingredientName(id)]))
  remember()
  dish.props={...dish.props,food:foods[0]||'',foods,labels}
  foodOpen.value=false
  const mission=mealMission.value
  mealMission.value=false
  if(!foods.length){showFx('食盆已清空');return}
  if(hasStaple(foods))daily.complete('meal')
  if(dish.props.elevationCm)showFx('已配餐，移到墊料上就能餵食')
  else if(arrangeMode.value||!beginFeeding(dish.uid))showFx('已放入 '+Object.values(labels).join('、'))
  checkSetup()
  if(hasStaple(foods)){
    showFx(dish.props.elevationCm?'✓ 已補充主食，請確認鼠寶能靠近食盆':'✓ 補充主食完成')
    if(mission&&!guideOn.value)openDay('tasks')
    if(guideStep.value===3&&!arrangeMode.value)advanceGuide(4)
  }else showFx('配菜已放好。每日任務還需要顆粒飼料。')
}

function previewSpecies(id) {
  if(account.pet)return
  const picked = speciesChoices.find((entry) => entry.id === id) || speciesChoices[0]
  adoptChoice.value = picked.id
  choiceId.value = picked.id
  speciesSlug.value = picked.slug
  // Preserve the chosen orbit when swapping coats.
}

function previewCoatPick(id) {
  previewSpecies(id)
}

function previewCage(label) {
  adoptCage.value = label
  const preset = presets.find((row) => row.label === label) || presets[0]
  applyPreset(preset)
  nextTick(() => studio.value?.view?.('persp'))
}

function refreshWater() {
  const bottle = items.value.find(i=>i.type==='waterBottle'&&!i.dying&&!i.props?.elevationCm)||items.value.find(i=>i.type==='waterBottle'&&!i.dying)
  if (!bottle){enterArrange();supplyTab.value='water';showFx('放好飲水器後，回任務按換水');return}
  bottle.props = { ...(bottle.props || {}), water: 1 }
  daily.complete('water')
  if(bottle.props.elevationCm){showFx('✓ 換水完成，記得確認鼠寶喝得到');return}
  bumpCare(5)
  bumpTrust(5, 'water')
  studio.value?.seekDrink?.()
  cheer.value = '水換好了，亮晶晶。'
  window.setTimeout(() => { cheer.value = '' }, 1600)
}

const daily=useDaily({studio,nature,trust,ready,previewing,arrangeMode,trigger(key){
  if(key==='event'||key==='sand')bumpCare(4)
  // Save at the end of this interaction, after bowl and care watchers have run.
  nextTick(saveNow)
}})
const {life,feeling,mood,message,sound,volume,sheet,scene,tasks}=daily
const finished=computed(()=>tasks.value.filter(t=>t.done).length)
function taskLabel(t){
  if(t.done&&!t.active)return '已完成'
  if(!t.active)return '等待中'
  if(t.done)return t.id==='sand'?'再清理':'新事件'
  const need={meal:'foodBowl',water:'waterBottle',sand:'sandBath'}[t.id]
  if(need&&!items.value.some(i=>!i.dying&&i.type===need))return '去放置'
  return {water:'換水',meal:'去配餐',sand:'去鏟砂',event:'看一看'}[t.id]
}
const panelTitle=computed(()=>({tasks:'每日照護任務',event:'觀察鼠寶',sand:'鏟浴砂',rename:'替鼠寶改名',reset:'重新領養'})[sheet.value])
const newName=ref(''),reason=ref(''),confirmed=ref(false),busyReset=ref(false),resetError=ref('')
function openDay(kind){
  if(!account.pet||busyReset.value)return
  daily.tick()
  hamOpen.value=careOpen.value=statusOpen.value=ui.drawerOpen=false
  reason.value=resetError.value=''
  confirmed.value=false
  newName.value=account.pet.name
  sheet.value=kind
}
function closeDay(){if(!busyReset.value)sheet.value=''}
function renamePet(){
  newName.value=cleanName(newName.value)
  if(!newName.value||!account.pet)return
  if(!canSave())return toast.push('先調整超出籠子的用品')
  name.value=newName.value+'的鼠窩'
  account.adopt({...account.pet,name:newName.value,care:careState(),layout:payload()})
  closeDay()
  daily.express(1,'以後叫我'+newName.value+'！')
}
async function confirmReset(){
  if(!reason.value||!confirmed.value||busyReset.value)return
  busyReset.value=true
  clearTimeout(petTimer)
  petTimer=0
  try{
    if(await account.releasePet(reason.value))resetGame()
    else resetError.value='存檔已更新，請重新整理。'
  }catch(e){resetError.value='重設失敗，已保留原本存檔。'+e.message}
  finally{busyReset.value=false}
}
function requestReset(){
  if(account.pet)openDay('reset')
  if(route.query.reset)router.replace({path:route.path,query:{...route.query,reset:undefined}})
}
function runTask(id){
  closeDay()
  if(id==='sand')cleanSand()
  if(id==='water'){refreshWater();if(life.value.water&&items.value.some(i=>!i.dying&&i.type==='waterBottle'))openDay('tasks')}
  if(id==='meal')feedTreat(true)
  if(id==='event'&&scene.value)openDay('event')
}
function scoop(id){
  const list=life.value.clumps
  if(!list.includes(id))return
  list.splice(list.indexOf(id),1)
  if(!list.length){
    const sand=items.value.find(i=>i.type==='sandBath'&&!i.dying)
    if(sand)sand.props={...sand.props,clean:Date.now()}
    daily.complete('sand')
    if(!guideOn.value)openDay('tasks')
  }
}
function sweep(e){
  if(!e.buttons)return
  const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-clump]')
  if(el)scoop(Number(el.dataset.clump))
}
watch(life,()=>{if(!busyReset.value&&inRoom)queuePetSave()},{deep:true})
watch(()=>life.value.caseId,id=>{if(id>=0&&account.pet&&!previewing.value&&!guideOn.value)showFx('有新的觀察任務')})


function cleanSand() {
  const sand = items.value.find((item) => item.type === 'sandBath' && !item.dying)
  if(!sand){if(guideOn.value)startGuide(7);enterArrange();supplyTab.value='sandbaths';showFx('先放一個浴砂盆');return}
  openDay('sand')
}
function resetGame() {
  daily.clear()
  mealMission.value=false
  past.value=[];future.value=[]
  window.clearTimeout(petTimer)
  petTimer=0
  localStorage.removeItem(draftKey())
  items.value = []
  selectedId.value = ''
  carePoints.value = 0
  trust.value = TRUST_START
  petMode.value = false
  pets.value = 0
  tutorial.value = 'adopt'
  setupStep.value = 0
  adoptStep.value = 1
  arrangeMode.value = false
  careOpen.value = false
  hamOpen.value = false
  foodOpen.value = false

  cagePanel.value = false
  guideDone.value = false
  try { localStorage.removeItem(GUIDE_KEY) } catch { /* ignore */ }
  startGuide(1)
  adoptName.value = ''
  adoptChoice.value = 'syrian'
  choiceId.value = 'syrian'
  speciesSlug.value = 'syrian'
  previewCage('120×60×60')
  cheer.value = ''
  careFx.value = ''
}

async function adoptPet() {
  if(account.pet||!validName.value)return
  daily.clear()
  const picked = speciesChoices.find((entry) => entry.id === adoptChoice.value) || speciesChoices[0]
  const petName = validName.value
  speciesSlug.value = picked.slug
  choiceId.value = picked.id
  name.value = `${petName}的鼠窩`
  carePoints.value = 0
  trust.value = TRUST_START
  petMode.value = false
  tutorial.value = 'grow'
  setupStep.value = 0
  adoptStep.value = 1
  items.value = []
  startGuide(2)
  seed.value=newSeed()
  intent.value={}
  await account.adopt({
    name: petName,
    choiceId: picked.id,
    speciesSlug: picked.slug,
    care: careState(),
    layout: payload(),
  },true)
}

function readGuideDone() {
  try { return localStorage.getItem(GUIDE_KEY) === 'done' } catch { return false }
}

function writeGuideDone() {
  guideDone.value = true
  guideStep.value = 0
  try { localStorage.setItem(GUIDE_KEY, 'done') } catch { /* ignore quota */ }
}

function measureGuide() {
  if(!inRoom)return
  if (!guideOn.value || guideStep.value === 1) {
    guideSpot.value = { ...guideSpot.value, show: false }
    return
  }
  if(guideStep.value>6&&!guideCopy.value.tab){guideSpot.value.show=false;return}
  const key = guideStep.value === 6 ? 'pet' : arrangeMode.value?'finish':'arrange'
  const el = document.querySelector(`[data-guide="${key}"]`)
  if (!el) {
    guideSpot.value = { ...guideSpot.value, show: false }
    return
  }
  const rect = el.getBoundingClientRect()
  guideSpot.value = {
    show: true,
    left: rect.left - 8,
    top: rect.top - 8,
    width: rect.width + 16,
    height: rect.height + 16,
  }
}

function startGuide(step) {
  if (guideDone.value) return
  guideStep.value = step
  nextTick(measureGuide)
}

function skipTutorial() {
  tutorial.value = 'grow'
  foodOpen.value = false
  arrangeMode.value = false
  careOpen.value = false
  writeGuideDone()
}

function replayTutorial() {
  guideDone.value = false
  try { localStorage.removeItem(GUIDE_KEY) } catch { /* ignore */ }
  tutorial.value = account.pet ? 'grow' : 'adopt'
  setupStep.value = 0
  adoptStep.value = 1
  arrangeMode.value = false
  careOpen.value = false
  hamOpen.value = false
  startGuide(account.pet ? 2 : 1)
  ui.drawerOpen = false
}

function advanceGuide(next) {
  if (!guideOn.value) return
  if (next >= lessons.length) {
    writeGuideDone()
    showFx('教學完成 ✓')
    cheer.value = '🎉 新手教學完成！'
    window.setTimeout(() => { if (cheer.value.startsWith('🎉')) cheer.value = '' }, 2200)
    return
  }
  guideStep.value = next
  nextTick(measureGuide)
}

function noteGuidePlace(type) {
  if(canLift(selected.value)||deck(selected.value))dockOpen.value=false
  if ((guideOn.value && type!=='wheel')||type==='sandBath') dockOpen.value = false
}

function enterArrange() {
  fine.value=false
  wheelPanel.value=false
  if(guideOn.value && guideCopy.value.tab)supplyTab.value=guideCopy.value.tab
  arrangeMode.value = true
  dockOpen.value = true
  careOpen.value = false
  hamOpen.value = false
  petMode.value = false
  mode.value = 'move'
  nextTick(measureGuide)
}

async function finishArrange() {
  if(!canSave()){dockOpen.value=false;showFx('用品超出籠子，請調整後再儲存');return}
  arrangeMode.value = false
  dockOpen.value = false
  cagePanel.value = false
  selectedId.value = ''
  const saving=saveNow()
  if(saving)saving.then(status=>showFx(status==='cloud'?'✓ 佈置已同步到帳號':status==='offline'?'僅存此裝置，請檢查連線再儲存':'佈置已存到此裝置'))
  if (guideOn.value && hasLessonItem.value && (guideStep.value!==3||hasStaple(bowl.value?.props?.foods))) advanceGuide(guideStep.value+1)
}

function feedTreat(mission=false) {
  mealMission.value=mission===true
  careOpen.value = false
  if(!bowl.value){enterArrange();supplyTab.value='bowls';showFx('先選一個食盆，再放入主食');return}
  onBowl(bowl.value.uid)
}

function openCare() {
  careOpen.value = !careOpen.value
  hamOpen.value = false
  arrangeMode.value = false
  nextTick(measureGuide)
}

function openHam() {
  hamOpen.value = !hamOpen.value
  careOpen.value = false
  arrangeMode.value = false
}

function saveNow() {
  window.clearTimeout(petTimer)
  petTimer = 0
  if (busyReset.value || !sameOwner() || !account.pet || !ready.value || previewing.value || !canSave() || dragBackup || route.params.shareId) return
  return account.adopt({ ...account.pet, speciesSlug:speciesSlug.value,
    choiceId:choiceId.value, care:careState(), layout:payload() })
}
function queuePetSave() {
  if (!account.pet || !ready.value||busyReset.value||route.params.shareId) return
  window.clearTimeout(petTimer)
  petTimer = window.setTimeout(saveNow, 500)
}

async function save() {
  if(!canSave()){showFx('請將用品移回籠內');return}
  saving.value = true
  error.value = ''
  try {
    if (shareId.value && editToken.value) {
      await api(`/layouts/${shareId.value}`, { method: 'PUT', body: payload(), headers: { 'x-edit-token': editToken.value } })
      toast.push('已更新這份配置')
    } else {
      const res = await api('/layouts', { method: 'POST', body: payload() })
      shareId.value = res.data.shareId
      editToken.value = res.data.editToken
      sessionStorage.setItem(`hammyguide.layout.${shareId.value}`, editToken.value)
      router.replace(`/habitat/${shareId.value}`)
      toast.push('已儲存。編輯憑證留在這台瀏覽器。')
    }
    queuePetSave()
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

async function loadShare(id) {
  if (!id) return
  try {
    const res = await api(`/layouts/${id}`)
    const row = res.data
    shareId.value = row.shareId
    editToken.value = sessionStorage.getItem(`hammyguide.layout.${row.shareId}`) || ''
    name.value = row.name
    speciesSlug.value = account.pet?.speciesSlug||row.species
    if(account.pet)choiceId.value=account.pet.choiceId
    cage.value = normalizeCage(row.cage)
    items.value = row.items.map((item) => ({
      ...restoreSize(item),
      label: styleForItem(item)?.label || ITEM_CATALOG.find((entry) => entry.type === item.type)?.label || item.type,
    }))
    fitRestoredHomes(row.items)
    selectedId.value = items.value[0]?.uid || ''
  } catch (err) {
    error.value = err.message
  }
}

async function celebrate() {
  if (settings.effectiveMotion === 'reduced') return
  const el = studio.value?.$el?.querySelector?.('.studio') || studio.value?.$el
  await celebrateAt(Number(el?.dataset?.hamx), Number(el?.dataset?.hamy))
}

function onPetTap() {
  careOpen.value = false
  hamOpen.value = false
  if (petMode.value) {
    petMode.value = false
    setView('persp')
    return
  }
  const reaction = pettingResponse(trust.value, petTitle.value)
  if (guideStep.value === 6) advanceGuide(7)
  const wary = reaction.stage === 'wary'
  // A shy hamster always answers a hand by running for cover; an annoyed one is left alone.
  if(!daily.touch(wary)&&!wary){petMode.value=false;return}
  studio.value?.reactToPet?.(reaction.message)
  petMode.value = !wary
  // Move in for a cuddle. Stay back when it bolts, so you can see where it hides.
  setView(wary ? 'persp' : 'close')
  cheer.value = reaction.message
  // The scene already displays the reaction.
  window.setTimeout(() => { if (cheer.value === reaction.message) cheer.value = '' }, 4200)
  if (reaction.bond > 0) bumpTrust(reaction.bond, reaction.reason)
}

function onCallTap(shy = false) {
  if(!daily.touch(shy===true))return
  if(shy!==true)studio.value?.callHamster()
  pets.value += 1
  const now = Date.now()
  if (now - lastPetAt.value > 4000) {
    lastPetAt.value = now
    bumpCare(5)
  } else {
    showFx('♥')
  }
}

function onTame(event) {
  bumpTrust(event?.amount || 0, event?.reason || 'care')
}

function playWheel() {
  studio.value?.seekWheel?.()
}

async function onBowl(uid){
  dishId.value=uid
  const dish=chosenDish.value
  if(!dish)return
  const p=dish.props||{}
  meal.value=Array.isArray(p.foods)?p.foods.slice(0,4):p.food?[p.food]:[]
  if((mealMission.value||guideStep.value===3)&&!hasStaple(meal.value)&&meal.value.length<4)meal.value.unshift('pellets')
  dockOpen.value=false
  careOpen.value=false
  foodOpen.value=true
  const slug=speciesSlug.value
  if(menuSpecies.value===slug)return
  menu.value=[]
  try{
    const rows=(await api('/foods?limit=80&species='+encodeURIComponent(slug))).data
    if(slug!==speciesSlug.value)return
    menu.value=rows.filter(f=>(f.displaySafety||f.safety)==='safe'&&!['boiled-egg',...BOWL_FOODS.map(i=>i.id)].includes(f.slug))
    menuSpecies.value=slug
  }catch{ /* Offline users keep the built-in menu. */ }
}

watch([dockOpen,supplyTab],async ([visible])=>{
  if(!visible)return
  await nextTick()
  const tab=document.querySelector('.supply-dock .supply-tab[aria-selected="true"]')
  if(tab)tab.parentElement.scrollLeft=tab.offsetLeft-(tab.parentElement.clientWidth-tab.offsetWidth)/2
})
watch([items, tutorial, setupStep], () => { if (ready.value) checkSetup() }, { deep: true })
watch(() => route.query.reset, (value) => { if (value && ready.value && (route.path==='/'||route.path==='/habitat')) requestReset() })
watch(() => account.pet, (pet, prev) => {
  if (!ready.value || !sameOwner()) return
  if (prev && !pet && !busyReset.value) resetGame()
  else if (pet && (!prev || prev.name !== pet.name || prev.care?.seed !== pet.care?.seed)) applyPet()
})
watch(stageId, (next, prev) => {
  if (!ready.value || !prev || next === prev) return
  cheer.value = next === 'juvenile' ? '長大成亞成鼠啦！' : '已經是成年鼠了～'
  toast.push(next === 'juvenile' ? '✨ 鼠寶長成 2 個月亞成鼠' : '✨ 鼠寶已經是成年鼠')
  window.setTimeout(() => { cheer.value = '' }, 2200)
  celebrate()
  studio.value?.burstHearts?.()
})
watch(tutorial, (value) => {
  questOpen.value = false
  if (value === 'setup' && window.innerWidth >= 900) dockOpen.value = false
})
watch([guideStep, arrangeMode, careOpen], () => { nextTick(measureGuide) })
// Each shared layout is keyed and loaded once on mount.
watch([name, speciesSlug, choiceId, cage, items, ageMonths, carePoints, trust, tutorial, setupStep, bg], () => {
  if (!ready.value || !sameOwner()||!canSave()||dragBackup||route.params.shareId) return
  if(!account.pet)return
  localStorage.setItem(draftKey(), JSON.stringify({
    name: name.value,
    species: speciesSlug.value,
    cage: cage.value,
    trust: trust.value,
    items: items.value.filter((item) => !item.dying).map(({ pop, dying, snap, ...rest }) => rest),
  }))
  queuePetSave()
}, { deep: true })

function flushChanges(){if(inRoom&&petTimer)saveNow()}
onMounted(async () => {
  window.addEventListener('pagehide',flushChanges)
  degreeTimer=window.setInterval(drift,18000)
  checkPortrait()
  window.addEventListener('resize', checkPortrait)
  window.addEventListener('resize', measureGuide)
  window.addEventListener('keydown', onKey)
  dockOpen.value = false
  if (route.params.shareId) await loadShare(route.params.shareId)
  else {
    restoreDraft()
    applyPet()
  }
  settle()
  if (!account.pet) {
    if(!route.params.shareId)previewCage(adoptCage.value)
    tutorial.value = 'adopt'
    const saved = choiceForSlug(speciesSlug.value, choiceId.value) || speciesChoices[0]
    adoptChoice.value = choiceId.value = saved.id
    speciesSlug.value = saved.slug
  }
  guideDone.value = readGuideDone()
  if (!guideDone.value) startGuide(account.pet ? 2 : 1)
  ready.value = true
  if(account.pet && !account.pet.care?.seed && !route.params.shareId)queuePetSave()
  if (route.query.reset) requestReset()
  try { speciesList.value = (await api('/species')).data } catch (err) { error.value = err.message }
})
onDeactivated(()=>{
  inRoom=false
  if(petTimer)saveNow()
  careOpen.value=hamOpen.value=statusOpen.value=false
  petMode.value=false
})
onActivated(()=>{
  if(inRoom)return
  inRoom=true
  checkPortrait()
  nextTick(measureGuide)
})
onUnmounted(() => {
  window.removeEventListener('pagehide',flushChanges)
  window.clearInterval(degreeTimer)
  window.removeEventListener('resize', checkPortrait)
  window.removeEventListener('resize', measureGuide)
  window.removeEventListener('keydown', onKey)
  if (petTimer) saveNow()
  window.clearTimeout(fxTimer)
  window.clearTimeout(feedTimer)
})
</script>

<template>
  <main id="main" class="hab-page" :class="{ adopting: previewing, arranging: arrangeMode, guiding: guideOn, 'scene-ready': sceneReady }">
    <div class="hab-stage">
      <HolidayTrim v-if="settings.festive" />
      <div v-show="viewMode === '3d'" class="studio-host">
      <HabitatStudio
        ref="studio"
        :cage="cage"
        :items="items"
        :bad-ids="[...badIds]"
        :selected-id="selectedId"
        :celebrate="party && tutorial === 'grow'"
        :motion="settings.effectiveMotion"
        :festive="settings.festive"
        :mode="mode"
        :speech="speech"
        :coat="previewCoat"
        :age-months="ageMonths"
        :growth-pct="carePct"
        :bg="bg"
        :pet-mode="petMode"
        :seed="seed"
        @intent="intent=$event"
        :trust="trust"
        :preview="previewing"
        :arrange="arrangeMode"
        @select="selectPiece" @wheelpick="showSizes"
        @move="onStudioMove"
        @turn="onTurn"
        @scale="onScale"
        @dragstart="onDragStart"
        @dragend="onDragEnd"
        @pet="onCallTap"
        @bowl="onBowl"
        @tame="onTame"
        @ready="sceneReady = true"
      />
      </div>
      <div v-show="viewMode === '2d'" class="board">
        <div ref="board" class="cage" :style="{ aspectRatio: `${cage.lengthCm} / ${Math.max(cage.widthCm, 1)}` }">
          <button
            v-for="item in items.filter((entry) => !entry.dying)"
            :key="item.uid"
            class="piece"
            :class="{ zone: item.layer === 'zone', selected: item.uid === selectedId, bad: badIds.has(item.uid) }"
            :style="{
              left: `${(item.xCm / cage.lengthCm) * 100}%`,
              top: `${(item.yCm / cage.widthCm) * 100}%`,
              width: `${(item.wCm / cage.lengthCm) * 100}%`,
              height: `${(item.dCm / cage.widthCm) * 100}%`,
              transform: `translate(-50%, -50%) rotate(${item.rotationDeg || 0}deg)`,
            }"
            type="button"
            @click="item.type==='wheel'?showSizes(item.uid):selectPiece(item.uid)"
          ><span class="piece-face">{{ item.label }}</span></button>
        </div>
      </div>

      <div class="game-hud" :class="{ adopting: previewing, 'admin-on': account.isAdmin }">
        <div class="hud-stack" :class="{ adopting: previewing }">
        <div v-if="sceneReady && guideOn && previewing" class="guide-banner" role="status">
          <div class="guide-banner-copy">
            <p class="kicker">教學 {{ guideStep }}/{{lessons.length-1}}</p>
            <strong>{{ guideCopy.title }}</strong>
            <p>{{ guideCopy.line }}</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" @click="skipTutorial">略過教學</button>
        </div>
        <button v-if="sceneReady && !previewing" class="pet-pill" type="button" :aria-expanded="statusOpen" @click="statusOpen = !statusOpen">
          <span class="growth-ring" :style="ringStyle" aria-hidden="true"><b>{{ carePct }}</b></span>
          <span class="pet-copy">
            <strong>{{ petTitle }} <span class="day-mood" :data-mood="mood">{{feeling}}</span></strong>
            <small class="room-reading"><em>{{ speciesLabel }}</em> <span>模擬 {{ (roomDegrees/10).toFixed(1) }}°C</span></small>
            <small class="pet-stage">{{ ageLabel }}</small>
            <small class="trust-line"><b>{{ trustInfo.label }}</b> 親人度 {{ trust }}</small>
            <i class="trust-meter" :style="trustStyle" aria-hidden="true" />
          </span>
          <span class="care-dots" aria-hidden="true">
            <i v-for="[label, level] in careDots" :key="label" :data-level="level" :title="label" />
          </span>
        </button>
        <Transition name="ios-pop">
        <div v-if="statusOpen" class="pet-pop" role="dialog" aria-label="鼠寶狀態">
          <p v-for="meter in meters" :key="meter.label"><span>{{ meter.label }}</span><b :data-level="meter.level">{{ meter.level === 'good' ? '剛好' : meter.level === 'ok' ? '還可以' : meter.level === 'warn' ? '再留意' : '先補上' }}</b></p>
          <p><span>模擬室溫</span><b>{{ (roomDegrees/10).toFixed(1) }}°C</b></p>
          <p>真實鼠窩請用溫度計，避開直曬。</p>
          <p><span>個性</span><b>{{ nature.label }}</b></p>
          <p><span>成長</span><b>{{ carePct }}%</b></p>
          <p><span>親人度</span><b>{{ trust }} · {{ trustInfo.label }}</b></p>
        </div>
        </Transition>
        <Transition name="ios-sheet" mode="out-in">
      <div v-if="sceneReady && previewing" key="adopt" class="adopt quest-card adopt-wizard" role="dialog" aria-label="領養鼠寶">
        <p class="kicker">領養鼠寶 · {{ adoptStep }}/2</p>
        <h2>{{ adoptStep === 1 ? '先認識你的鼠寶' : '選一個舒服的籠子' }}</h2>
        <template v-if="adoptStep === 1">
          <label class="field">名字
            <input v-model="adoptName" maxlength="12" required aria-label="倉鼠名字" placeholder="請先取名字（必填）" @keydown.enter.prevent="goToCage($event)" />
          </label>
          <p class="adopt-label">品種</p>
          <div class="chip-grid species-grid">
            <button v-for="entry in featuredSpecies" :key="entry.id" class="chip swatch-chip" type="button" :aria-pressed="speciesSlug === entry.slug" @click="previewSpecies(entry.id)"><i class="coat-dot" :style="{ background: coatSwatch[entry.id] }" />{{ entry.label }}</button>
          </div>
          <p class="adopt-label">毛色</p>
          <div class="chip-grid">
            <button v-for="entry in coatChoices" :key="entry.id" class="chip swatch-chip" type="button" :aria-pressed="previewCoat === entry.id" @click="previewCoatPick(entry.id)"><i class="coat-dot" :style="{ background: coatSwatch[entry.id] }" />{{ entry.label }}</button>
          </div>
          <div class="hab-actions wizard-actions">
            <button class="btn btn-primary btn-sm" type="button" data-guide="adopt-next" :disabled="!validName" @click="goToCage()">下一步：選籠子 →</button>
          </div>
        </template>
        <template v-else>
          <p class="species-note">{{ adoptCageLine }}</p>
          <p class="adopt-label">籠子尺寸</p>
          <div class="chip-grid cage-grid">
            <button v-for="preset in presets" :key="preset.label" class="chip" type="button" :aria-pressed="adoptCage === preset.label" @click="previewCage(preset.label)">
              {{ preset.label }}<small v-if="preset.label === '120×60×60'">推薦</small>
            </button>
          </div>
<div class="dimension-fields"><label v-for="[key,label,min] in axes" :key="key">{{label}} cm<input type="number" :aria-label="'籠子'+label+'度'" :min="min" max="400" :value="cage[key]" @change="changeDimension(key,min,$event.target)"></label></div>
          <div class="hab-actions wizard-actions pair">
            <button class="btn btn-soft btn-sm" type="button" @click="adoptStep = 1">上一步</button>
            <button class="btn btn-primary btn-sm" type="button" @click="adoptPet">完成領養，進入鼠窩 ✨</button>
          </div>
        </template>
      </div>
        </Transition>
        </div>
        <div class="icon-cluster">
          <button v-if="account.signedIn" class="hud-icon" type="button" aria-label="會員帳號" @click="accountOpen = true">{{ (account.session.displayName || account.session.account || '鼠').slice(0, 1) }}</button>
          <button v-else class="hud-icon" type="button" aria-label="登入" @click="ui.loginOpen = true"><Icon name="user" :size="18" /></button>
          <button v-if="account.isAdmin" class="admin-entry habitat-admin" type="button" @click="ui.adminOpen = true">
            <Icon name="shield" :size="15" />
            <span>管理後台</span>
          </button>
          <ThemePicker />
          <button v-if="sceneReady" class="hud-icon" type="button" aria-label="重設鏡頭" @click="setView('persp')"><Icon name="cage" :size="18" /></button>
          <button v-if="sceneReady&&!previewing" class="hud-icon music-key" type="button" :aria-pressed="sound" :aria-label="sound?'關閉音樂':'開啟音樂'" @click="daily.toggleSound">{{sound?'♫':'♩'}}<i v-if="!sound">╱</i></button>
          <button v-if="sceneReady&&!previewing" type="button" class="hud-icon diary-key" @click="openDay('tasks')">任務 <b>{{tasks.filter(t=>!t.done).length}}</b></button>
          <button v-if="sceneReady" class="hud-icon hud-replay" type="button" @click="replayTutorial">重看教學</button>
          <button class="hud-icon" type="button" aria-label="打開選單" :aria-expanded="ui.drawerOpen" @click="ui.drawerOpen = !ui.drawerOpen"><Icon name="menu" :size="18" /></button>
        </div>
      </div>

      <div v-if="sceneReady && !previewing && !arrangeMode" class="hud hud-tools play-dock care-dock">
        <button class="btn btn-ghost btn-sm care-action" type="button" data-guide="pet" :aria-pressed="petMode" @click="onPetTap">🤚 摸摸牠</button>
        <button class="btn btn-ghost btn-sm" type="button" data-guide="care" :aria-pressed="careOpen" @click="openCare">🌻 照顧</button>
        <button class="btn btn-ghost btn-sm" type="button" data-guide="arrange" @click="enterArrange">🏠 佈置</button>
        <button class="btn btn-ghost btn-sm" type="button" :aria-pressed="hamOpen" @click="openHam">🐹 鼠寶</button>
      </div>
      <div v-else-if="sceneReady && arrangeMode" class="hud hud-tools play-dock edit-dock">
        <button class="btn btn-ghost btn-sm" type="button" @click="dockOpen = !dockOpen">用品清單</button>
        <button class="btn btn-ghost btn-sm" type="button" @click="cagePanel = !cagePanel">換籠子</button>
        <button v-for="[id, label] in modes" v-show="id!=='scale'||selected?.type!=='wheel'" :key="id" class="btn btn-ghost btn-sm" type="button" :aria-pressed="mode === id" @click="mode = id">{{ label }}</button>
        <button v-if="selected" class="btn btn-soft btn-sm" type="button" :aria-pressed="fine" @click="fine=!fine">{{canLift(selected)?'高度與角度':'角度'}}</button>
        <label v-if="canLift(selected)" class="deck-control">
          <span>高度</span>
          <select aria-label="放置高度" :value="selected.props?.supportId||(selected.props?.elevationCm?'free':'')" @change="liftTo($event.target.value);$event.target.value=selected.props?.supportId||(selected.props?.elevationCm?'free':'')">
            <option value="">墊料上</option>
            <option value="free">自由高度</option>
            <option v-for="(host,i) in supports" :key="host.uid" :value="host.uid">{{ deck(host).label }} {{Number(deck(host).height.toFixed(1))}}cm{{i?' #'+(i+1):''}}</option>
            <option disabled v-if="!supports.length">先放雙層平台屋或高腳平台</option>
          </select>
        </label>
        <button v-if="selected?.type==='foodBowl'" class="btn btn-ghost btn-sm meal-edit" type="button" @click="onBowl(selected.uid)">配餐</button>
        <button v-if="selected?.type==='wheel'" type="button" class="btn btn-ghost btn-sm" @click="showSizes(selected.uid)">輪徑 {{selected.props?.diameterCm}} cm</button>
        <button class="btn btn-primary btn-sm" type="button" data-guide="finish" :disabled="!!blocked" @click="finishArrange">完成儲存</button>
      </div>
      <section v-if="fine&&selected&&arrangeMode&&!dockOpen" class="fine-tools" aria-label="微調用品">
        <header><b>{{ selected.label }}</b><button type="button" @click="fine=false">收起</button></header>
        <label>轉向<input type="range" min="-180" max="180" :value="((selected.rotationDeg||0)+540)%360-180" @pointerdown="remember" @input="alignPiece('yaw',$event.target.value)"><output>{{Math.round(((selected.rotationDeg||0)+540)%360-180)}}°</output></label>
        <template v-if="canLift(selected)">
          <label>拉高<input type="range" min="0" :max="Math.floor(headroom(selected,cage)*10)/10" step=".1" :value="selected.props.elevationCm||0" @pointerdown="remember" @input="alignPiece('elevationCm',$event.target.value)"><output>{{Number(selected.props.elevationCm||0).toFixed(1)}} cm</output></label>
          <label v-for="[key,label] in [['pitchDeg','前後傾'],['rollDeg','左右傾']]" :key="key">{{label}}<input type="range" min="-90" max="90" :value="selected.props[key]||0" @pointerdown="remember" @input="alignPiece(key,$event.target.value)"><output>{{selected.props[key]||0}}°</output></label>
          <small>自由調整用於佈置。實際飼養請平放在穩固處。</small>
          <button type="button" @click="remember();floorItem(selected);settle()">放回墊料並擺正</button>
        </template>
      </section>
      <p v-if="arrangeMode&&blocked&&!dockOpen" class="bounds-warning" role="alert">{{ blocked.label }} 超出籠子
        <button v-if="minHeight>cage.heightCm&&minHeight<400" class="btn btn-sm btn-soft" type="button" @click="raiseRoof">加高到 {{Math.max(minHeight+1,60)}} cm</button>
        <span v-else>，請縮小用品或換大籠。</span>
      </p>
      <p v-if="careFx" class="care-fx">{{ careFx }}</p>

      <div v-if="sceneReady && !previewing" class="hud hud-bg" aria-label="背景色">
        <button v-for="row in ROOM_BACKGROUNDS" :key="row.id" class="bg-dot" type="button" :aria-pressed="bg === row.id" :title="row.label" :style="{ background: '#' + row.wall.toString(16).padStart(6, '0') }" @click="bg = row.id" />
      </div>

      <p v-if="portrait" class="land-hint">橫放螢幕畫面更大</p>
      <p v-if="error" class="banner hud-error">{{ error }}</p>
    </div>

    <Transition name="ios-sheet">
    <div v-if="careOpen" class="panel care-sheet" role="dialog" aria-label="照顧">
      <strong>照顧鼠寶</strong>
      <div class="daily-buttons"><button class="btn btn-soft btn-sm" @click="openDay('tasks')">照護任務</button><button class="btn btn-soft btn-sm" @click="careOpen=false;cleanSand()">鏟浴砂</button></div>
      <div class="care-sheet-grid">
        <button class="btn btn-soft btn-sm" type="button" :disabled="cooling" @click="feedTreat">{{ cooling ? "正在吃點心…" : "選擇食物" }}</button>
        <button class="btn btn-soft btn-sm" type="button" @click="refreshWater(); careOpen = false">換水</button>
        <button class="btn btn-soft btn-sm" type="button" @click="playWheel(); careOpen = false">玩滾輪</button>
        <button class="btn btn-soft btn-sm" type="button" @click="onCallTap(); careOpen = false">叫牠過來</button>
        <button class="btn btn-soft btn-sm" type="button" @click="setView('close'); careOpen = false">近看特寫</button>
        <button v-for="[action,text] in [['listen','沙沙聲'],['groom','理理毛'],['dig','挖個洞']]" :key="action" class="btn btn-soft btn-sm" type="button" @click="careOpen=false;studio?.invite(action)">{{text}}</button>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" @click="careOpen = false">收起</button>
    </div>
    </Transition>

    <Transition name="ios-sheet">
    <div v-if="hamOpen" class="panel ham-sheet" role="dialog" aria-label="鼠寶">
      <strong>{{ petTitle }} · {{feeling}}</strong>
      <p v-if="message">「{{message}}」</p>
      <p>{{ speciesLabel }} · {{ ageLabel }}</p>
      <p>月齡隨照護進度變化，體型為遊戲示意。</p>
      <p>成長 {{ carePct }}% · 親人度 {{ trust }} · {{ trustInfo.label }}</p>
      <div class="mood-note">
        <b>{{ nature.label }}</b>
        <span>{{ nature.habit }}</span>
        <div v-if="intent.choice" :key="intent.choice" class="inner-voice">
          <small>{{ intent.mode==='qwen'?'Qwen3':'本機行為' }} · 小心聲</small>
          {{ thoughts[intent.choice] }}
        </div>
      </div>
      <div class="care-sheet-grid">
        <button class="btn btn-soft btn-sm" type="button" @click="openDay('rename')">改名字</button>
        <button class="btn btn-soft btn-sm" type="button" @click="cleanSand(); hamOpen = false">鏟浴砂</button>
        <button class="btn btn-ghost btn-sm" type="button" @click="requestReset">從頭開始</button>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" @click="hamOpen = false">收起</button>
    </div>
    </Transition>

    <Transition name="ios-sheet">
    <aside v-if="dockOpen && arrangeMode" class="hab-dock supply-dock" :class="{ open: dockOpen }" aria-label="用品佈置選單">
      <div class="supply-head">
        <strong>{{ guideOn&&guideCopy.tab ? guideCopy.title : '用品佈置' }}</strong>
        <button class="btn btn-primary btn-sm compact-save" type="button" :disabled="!!blocked" @click="finishArrange">完成儲存</button>
        <button class="btn btn-ghost btn-sm" type="button" @click="dockOpen = false">收起</button>
      </div>
      <div class="supply-tabs" role="tablist">
        <button class="supply-tab" type="button" role="tab" :aria-selected="supplyTab==='bed'" @click="wheelPanel=false;supplyTab='bed'">墊料</button>
        <button
          v-for="tab in SUPPLY_CATEGORIES"
          :key="tab.id"
          class="supply-tab"
          type="button"
          role="tab"
          :aria-selected="supplyTab === tab.id"
          @click="wheelPanel=false;supplyTab = tab.id"
        ><span aria-hidden="true">{{ tab.icon }}</span>{{ tab.label }}</button>
        <button class="supply-tab" type="button" role="tab" :aria-selected="supplyTab === 'all'" @click="wheelPanel=false;supplyTab = 'all'">全部 {{SUPPLY_STYLES.length}}</button>
      </div>
      <section v-if="wheelPanel && selected?.type==='wheel' && supplyTab==='wheels'" class="wheel-size-picker">
        <div class="wheel-heading"><ItemThumb type="wheel" :style-id="selected.props?.style" />
          <strong>{{selected.label}}</strong>
          <button type="button" @click="wheelPanel=false">換款式</button>
        </div>
        <div class="wheel-sizes" role="group" aria-label="跑輪直徑">
          <button v-for="cm in wheelSizes" :key="cm" type="button" :aria-pressed="selected.props?.diameterCm===cm" @click="changeWheel(cm)">{{cm}} <small>cm</small></button>
        </div>
        <p v-if="wheelMin" :class="{undersized:selected.props?.diameterCm<wheelMin}" role="status">{{speciesLabel}} · 本站建議至少 {{wheelMin}} cm{{selected.props?.diameterCm<wheelMin?'，目前偏小':''}}</p>
      </section>
      <section v-else-if="supplyTab==='bed'" class="bedding-editor">
        <strong>分層墊料</strong><div class="dimension-fields"><label v-for="[key,label] in depthFields" :key="key">{{label}} cm<input type="number" step="0.1" min="0" :aria-label="label+'厚度'" :max="Math.min(200,cage.heightCm-1)" :value="depths(cage)[key]" @change="changeDepth(key,$event.target)"></label><span>合計<br><b>{{cage.beddingDepthCm}} cm</b></span></div>
        <div class="bed-cut" v-if="layers.length" aria-live="polite">
          <span v-for="[key,h] in layers" :key="key" :class="[key,{pastel:key==='fluff'&&cage.paperColor==='pastel'}]" :style="{flexGrow:h}">{{layerNames[key]}}　{{+h.toFixed(1)}} cm</span>
        </div>
        <p v-else>輸入木屑和紙棉的厚度就能鋪上墊料。</p>
        <div class="bed-actions">
          <button v-for="[id,text] in [['fluff','原色紙棉'],['pastel','繽紛紙棉']]" :key="id" type="button" :aria-pressed="(cage.paperColor||'fluff')===id" @click="cage.paperColor=id">{{text}}</button>
          <button type="button" :aria-pressed="!!cage.paperPellets" @click="cage.paperPellets=!cage.paperPellets">{{cage.paperPellets?'✓':'＋'}} 硬紙粒</button>
        </div>
      </section>
      <div v-else class="supply-grid" :key="supplyTab">
        <template v-for="tab in SUPPLY_CATEGORIES.filter(t=>supplyTab==='all'||t.id===supplyTab)" :key="tab.id">
          <p v-if="supplyTab === 'all'" class="supply-group">{{ tab.icon }} {{ tab.label }}</p>
          <button
            v-for="entry in SUPPLY_STYLES.filter((row) => row.category === tab.id)"
            v-show="supplyTab === 'all' || supplyTab === tab.id"
            :key="entry.id"
            class="lib-card"
            :class="{ glow: highlightType === entry.type }"
            type="button"
            :data-type="entry.type"
            :data-style="entry.id"
            @pointerdown="onCardPointerDown($event, entry)"
            @click="pickCard($event,entry)"
          >
            <ItemThumb :type="entry.type" :style-id="entry.id" />
            <span>{{ entry.label }}</span>
          </button>
        </template>
      </div>
    </aside>
    </Transition>

    <Transition name="ios-sheet">
    <div v-if="cagePanel" class="panel hab-cage-panel">
      <div class="bed-heading"><strong>調整籠子</strong><button type="button" class="chip" @click="cagePanel=false">收起</button></div>
      <div class="chip-row">
        <button v-for="preset in presets" :key="preset.label" class="chip" type="button" :aria-pressed="adoptCage === preset.label" @click="previewCage(preset.label)">{{ preset.label }}</button>
      </div>
      <div class="chip-row">
        <button v-for="[id, label] in cageTypes" :key="id" class="chip" type="button" :aria-pressed="cage.cageType === id" @click="cage.cageType = id">{{ label }}</button>
      </div>
<div class="dimension-fields"><label v-for="[key,label,min] in axes" :key="key">{{label}} cm<input type="number" :aria-label="'籠子'+label+'度'" :min="min" max="400" :value="cage[key]" @change="changeDimension(key,min,$event.target)"></label></div><div class="dimension-fields"><label v-for="[key,label] in depthFields" :key="key">{{label}} cm<input type="number" step="0.1" min="0" :aria-label="label+'厚度'" :max="Math.min(200,cage.heightCm-1)" :value="depths(cage)[key]" @change="changeDepth(key,$event.target)"></label><span>合計<br><b>{{cage.beddingDepthCm}} cm</b></span></div>
      <div class="hab-actions">
        <button class="btn btn-ghost btn-sm" type="button" :disabled="!past.length" @click="undo">上一步</button>
        <button class="btn btn-ghost btn-sm" type="button" :disabled="!future.length" @click="redo">下一步</button>
        <button v-if="selected" class="btn btn-ghost btn-sm" type="button" @click="removeSelected">刪除用品</button>
      </div>
    </div>
    </Transition>

    <Transition name="ios-sheet">
    <div v-if="foodOpen && chosenDish" class="panel food-pick meal-sheet" role="dialog" aria-label="選食物" @keydown.esc="foodOpen=false;mealMission=false">
      <div class="meal-head"><strong>{{ chosenDish.label }} · 配餐</strong><button class="btn btn-ghost btn-sm" @click="foodOpen=false;mealMission=false">取消</button></div>
      <select v-if="bowls.length>1" :value="dishId" aria-label="切換食盆" @change="onBowl($event.target.value)">
        <option v-for="(i,index) in bowls" :key="i.uid" :value="i.uid">{{ index+1 }} · {{ i.label }} · {{i.props.supportId?'上層':'墊料'}}</option>
      </select>
      <p role="status">{{hasStaple(meal)?'✓ 已選主食，按「放入食盆」即可完成任務':meal.length===4?'請移除一樣配菜，留一格給主食。':'每日任務需要顆粒飼料，配菜可另外選。'}}</p>
      <div class="meal-grid">
        <button v-for="food in BOWL_FOODS" :key="food.id" class="chip" type="button" :disabled="meal.length>=4&&!meal.includes(food.id)" :aria-pressed="meal.includes(food.id)" @click="addIngredient(food.id)">{{food.id==='pellets'?'顆粒飼料 · 主食':food.label}}</button>
      </div>
      <select v-if="menu.length" aria-label="更多食材" :disabled="meal.length>=4" @change="if($event.target.value)addIngredient($event.target.value);$event.target.value=''">
        <option value="">更多食材 · 從飲食百科選</option>
        <option v-for="f in menu" :key="f.slug" :disabled="meal.includes(f.slug)" :value="f.slug">{{f.name.zhTW}}</option>
      </select>
      <div class="meal-list"><span>{{meal.length}} / 4</span>
        <button v-for="id in meal" :key="id" @click="addIngredient(id)" :aria-label="'移除'+ingredientName(id)">{{ingredientName(id)}} ×</button>
      </div>
      <div class="hab-actions"><button class="btn btn-ghost btn-sm" @click="serveMeal(true)">清空食盆</button>
        <button class="btn btn-primary btn-sm" :disabled="!meal.length||(mealMission&&!hasStaple(meal))" @click="serveMeal()">放入食盆</button></div>
    </div>
    </Transition>

    <Transition name="ios-drawer">
    <aside v-if="ui.drawerOpen" class="guide-drawer" aria-label="照護選單">
      <button class="drawer-close" type="button" @click="ui.drawerOpen = false">關閉</button>
      <p class="kicker">接回家前</p>
      <RouterLink to="/care/checklist">準備清單</RouterLink>
      <RouterLink to="/supplies">用品挑選</RouterLink>
      <p class="kicker">日常照護</p>
      <RouterLink to="/care">照護指南</RouterLink>
      <RouterLink to="/foods">飲食百科</RouterLink>
      <RouterLink to="/hammy">AI 湯圓</RouterLink>
      <p class="kicker">身體不舒服時</p>
      <RouterLink to="/health-check">症狀初步評估</RouterLink>
      <RouterLink to="/vets">查詢動物醫院</RouterLink>
      <p class="kicker">認識網站</p>
      <RouterLink to="/sources">資料來源</RouterLink>
      <RouterLink to="/about">豆花與鼠餅</RouterLink>
      <button class="btn btn-soft btn-sm" type="button" @click="replayTutorial">重看教學</button>
    </aside>
    </Transition>
    <div v-if="sceneReady && guideOn && !previewing && !dockOpen && !careOpen && !foodOpen&&!sheet&&!hamOpen&&!fine" class="guide-layer" aria-live="polite">
      <div v-if="guideSpot.show" class="guide-ring" :style="{ width: guideSpot.width + 'px', height: guideSpot.height + 'px', transform: 'translate3d(' + guideSpot.left + 'px, ' + guideSpot.top + 'px, 0)' }" />
      <div class="guide-card" role="dialog" aria-label="新手教學">
        <p class="kicker">教學 {{ guideStep }}/{{lessons.length-1}}</p>
        <strong>{{ guideCopy.title }}</strong>
        <p>{{ arrangeMode&&hasLessonItem ? '拖曳調整位置，再按完成儲存。' : guideCopy.line }}</p>
        <div class="guide-actions">
          <button class="btn btn-ghost btn-sm" type="button" @click="skipTutorial">略過教學</button>
          <button v-if="guideCopy.tab" class="btn btn-ghost btn-sm" @click="advanceGuide(guideStep+1)">下一步</button>
          <button class="btn btn-primary btn-sm" @click="doLesson">{{guideStep===3&&bowl&&!hasStaple(bowl.props?.foods)?'去配餐':arrangeMode&&hasLessonItem?'完成儲存':guideStep===3&&bowl?'去配餐':guideCopy.action}}</button>
        </div>
      </div>
    </div>

    <div v-if="sheet" class="day-cover" @click.self="closeDay" @keydown.esc.stop="closeDay">
      <section class="day-card" role="dialog" aria-modal="true" :aria-label="panelTitle">
        <header><h2>{{panelTitle}}</h2><button class="day-close" type="button" @click="closeDay" aria-label="關閉視窗">×</button></header>
        <template v-if="sheet==='tasks'">
          <p class="day-intro" role="status">{{finished===4?'四項都完成了，讓鼠寶休息一下吧！':petTitle+' · '+feeling}}　{{finished}} / 4</p>
          <progress class="day-meter" :value="finished" max="4" aria-label="任務進度"></progress>
          <button class="day-task" v-for="task in tasks" :key="task.id" type="button" @click="runTask(task.id)" :disabled="!task.active" :class="{achieved:task.done}">
            <span>{{task.done?'✓':({water:'💧',meal:'🌾',sand:'🪣',event:'🐾'})[task.id]}}</span>
            <span><b>{{task.title}}</b><small v-if="task.done">{{task.time}} 完成 · {{task.remaining}} 後更新</small><small v-if="task.active||!task.done">{{task.tip}}</small></span><b>{{taskLabel(task)}}</b>
          </button>
          <small>完成後保留 24 小時。新髒砂和觀察事件可隨時處理，不會扣掉已完成的進度。</small>
          <div class="audio-line"><button class="btn btn-soft btn-sm" @click="daily.toggleSound">{{sound?'關閉音樂':'開啟音樂'}}</button><input aria-label="音量" v-model.number="volume" type="range" min="0" max="1" step=".05"></div>
        </template>
        <template v-if="sheet==='sand'">
          <p>點一下或滑過深色砂塊，把髒砂鏟出來。</p>
          <div class="sand-box" @pointermove="sweep">
            <button v-for="id in life.clumps" class="sand-clump" :key="id" :style="{left:[16,47,81,29,63,85][id]+'%',top:[24,30,19,68,70,64][id]+'%'}" :aria-label="'鏟起髒砂 '+(id+1)" :data-clump="id" @pointerdown.prevent="scoop(id)" @click="scoop(id)"><i/></button>
            <strong v-if="!life.clumps.length">✓ 浴砂乾淨了</strong>
          </div>
          <footer><span>還有 {{life.clumps.length}} 塊</span><button class="btn btn-primary btn-sm" @click="openDay('tasks')">回任務</button></footer>
        </template>
        <template v-if="sheet==='event'&&scene">
          <p class="day-intro">鼠窩小事件 · 遊戲情境</p>
          <h3>{{scene.title}}</h3><p>{{scene.line}}</p>
          <div class="day-tip">{{scene.tip}}</div>
          <RouterLink v-if="life.caseId===0" to="/vets">查看就醫資訊</RouterLink>
          <footer><button class="btn btn-primary" @click="daily.complete('event');openDay('tasks')">{{scene.answer}}</button></footer>
        </template>
        <form v-if="sheet==='rename'" @submit.prevent="renamePet">
          <p>品種和毛色在領養後固定，名字可以改。</p>
          <label>新名字<input v-model.trim="newName" maxlength="20" required autocomplete="off"></label>
          <footer><button class="btn btn-primary" :disabled="!cleanName(newName)">儲存名字</button></footer>
        </form>
        <form v-if="sheet==='reset'" @submit.prevent="confirmReset">
          <p>重新領養會清除「{{petTitle}}」和鼠窩進度，無法復原。</p>
          <label>為什麼想重新領養？
            <select v-model="reason" required><option value="" disabled>請選一個原因</option><option value="mistake">領養時選錯了</option><option value="practice">想再練習一次</option><option value="new">想認識另一個品種</option><option value="other">其他原因</option></select>
          </label>
          <small>只記錄所選原因。只想改名字，可以保留進度。</small>
          <p><label><input type="checkbox" v-model="confirmed"> 我了解會失去現在的鼠寶與存檔</label></p>
          <footer><button type="button" class="btn btn-primary" @click="closeDay">繼續照顧</button><button class="btn btn-ghost" :disabled="!reason||!confirmed||busyReset">確認重新領養</button></footer>
          <p v-if="resetError" role="alert">{{resetError}}</p>
        </form>
      </section>
    </div>

    <AccountPanel :open="accountOpen" @close="accountOpen = false" />

    <Teleport to="body">
      <div v-if="dragGhost" class="lib-ghost" :style="{ left: dragGhost.x + 'px', top: dragGhost.y + 'px' }">
        <ItemThumb :type="dragGhost.type" :style-id="dragGhost.style" />
        {{ dragGhost.label }}
      </div>
    </Teleport>
  </main>
</template>
