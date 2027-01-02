<script setup>
import { holidayRoom } from './holiday.js'
import { onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue'
import {minimumScale,growthStage} from '@shared/habitat/supplies.js'
import {sizeAt} from '@shared/habitat/growth.js'
import {dimensions} from '@shared/habitat/bounds.js'
import {canLift,deck,seat,grounded} from '@shared/habitat/levels.js'
import { isOutOfBounds, overlaps, pointInItem } from '@shared/habitat/geometry.js'
import { applyStudioEnvironment, loadedModel, getModel, makeHamster, preloadHabitat } from './assets.js'
import { bedTexture } from './bedding.js'
import { createTerrain, pressKey } from './terrain.js'
import { createBurrow, footing, planBurrow } from './burrow.js'
import { denSpots, roomFor, walkIn } from './den.js'
import { buildHamster, buildProp, buildRoom, buildTank, disposeObject, ROOM_BACKGROUNDS } from './models.js'
import { BEHAVIOR_LABEL, trustStage } from './behavior.js'
import { runningPose } from './wheel.js'
import { api } from '@/api/http.js'
import {createMind,thoughts} from './mind.js'
import { approach,clearance } from './approach.js'
import { divePose, surfacePose } from './movement.js'
import { captureRig, lerpAngle, poseHamster, stepLength } from './rig.js'

const props = defineProps({
  cage: { type: Object, required: true },
  items: { type: Array, required: true },
  badIds: { type: Array, default: () => [] },
  selectedId: { type: String, default: '' },
  celebrate: { type: Boolean, default: false },
  festive: Boolean,
  seed: String,
  motion: { type: String, default: 'full' },
  mode: { type: String, default: 'move' },
  speech: { type: String, default: '' },
  coat: { type: String, default: 'syrian' },
  ageMonths: { type: Number, default: 1 },
  growthPct: { type: Number, default: 0 },
  bg: { type: String, default: 'cream' },
  petMode: { type: Boolean, default: false },
  trust: { type: Number, default: 15 },
  preview: Boolean,
  arrange: { type: Boolean, default: true },
})
const emit = defineEmits(['intent','select', 'move', 'turn', 'scale', 'wheelpick', 'dragstart', 'dragend', 'pet', 'bowl', 'behavior', 'tame', 'bubble', 'ready'])
const host = ref(null)
const loading = ref(true)
const loadLeaving = ref(false)
let sceneReady = false
let loadTimer = 0
const hoverBed = ref(false)
const tipX = ref(0)
const tipY = ref(0)
const speechStyle = ref({ left: '50%', top: '18%' })
const hearts = ref([])
const statusText = ref('')
const bubbleText = ref('')
const hand = ref({ visible: false, x: 0, y: 0, tilt: -18, stroking: false })

let THREE
let renderer
let scene
let camera
let controls
let itemGroup
let tankGroup
let roomGroup
let hamster
let hamsterJob = 0
let raycaster
let pointer
let plane
let outline
let handle
let moveGizmo
let scaleGizmo
let ghost
let sun
let themeObserver
let frame = 0
let background=false
let backgroundTimer=0
let lastWidth=0,lastHeight=0,lastRatio=0
let disposed = false
let partyUntil = 0
let careFxGroup = null
let careFxAt = 0
let dragging = null
let resizeObserver
let activeView = 'persp'
let userMoved = false
const clock = { last: 0 }
const ham = {
  state: 'idle', timer: 1.4, toX: 12, toZ: 12, sniff: 0, goal: '', yaw: -.6 + Math.random()*1.2,
  handX: 0, handZ: 0, handOn: false, stroking: false, stroke: 0, lastX: 0, lastY: 0,
  lastFlee: 0, lastSniff: 0, lastPet: 0, bubbleUntil: 0, petTap: false, petNote: '',
}

function beddingY() {
  const height = Number(props.cage.heightCm) || 0
  const depth = Number(props.cage.beddingDepthCm) || 0
  return Math.min(Math.max(depth, 0), Math.max(height - 0.5, 0))
}

// Loose bedding: the local offset above or below the average depth.
let terrain=createTerrain(props.cage,props.items)
let pressed=pressKey(props.items)
let burrow=null, soil=null
const burrowKey=()=>'hammy.burrow.'+(props.seed||'guest')
function loadBurrow() {
  try { return JSON.parse(localStorage.getItem(burrowKey())) } catch { return null }
}
let warren=loadBurrow()
function saveBurrow() {
  if(props.preview||!warren)return
  try { localStorage.setItem(burrowKey(),JSON.stringify(warren)) } catch { /* Private browsing: keep it for this visit only. */ }
}
const burrowReady=()=>!!burrow?.plan&&burrow.reach>=burrow.full
const groundItems=()=>burrow?.plan?[...props.items,burrow.plan.press]:props.items
// Put a remembered burrow back. Furniture standing on it hides it until moved.
function restoreBurrow() {
  if(!THREE||!scene||props.preview)return
  if(!burrow){
    burrow=createBurrow(THREE,()=>soil??=bedTexture(THREE,'pellet'))
    scene.add(burrow.group)
  }
  const plan=warren&&planBurrow(props.cage,props.items,warren.scale,warren)
  if(plan&&plan.x===warren.x&&plan.dir===warren.dir){
    const now=burrow.plan
    if(now&&now.x===plan.x&&now.dir===plan.dir&&now.bed===plan.bed&&now.z===plan.z&&now.r===plan.r)return
    burrow.set(plan);burrow.reach=warren.reach;burrow.stash=warren.stash
  }else if(burrow.plan){
    burrow.set(null)
  }
  if(ham.state==='tunnel'&&!burrow.plan)surfaceNow()
}
function surfaceNow() {
  ham.trip=ham.home=null
  ham.state='idle';ham.timer=1;ham.pose=''
  hamster.rotation.x=0
  setBehavior('idle')
}
function settleBedding(force=false) {
  const key=pressKey(props.items)
  if(!force&&key===pressed)return
  pressed=key
  restoreBurrow()
  terrain=createTerrain(props.cage,groundItems())
  if(!force)tankGroup?.userData.settle?.(groundItems())
}
// Animation code works on a level floor. The slope is laid over the finished pose
// and lifted off again before the next frame.
function liftGround() {
  if(!ham.ground)return
  hamster.position.y-=ham.ground.y
  hamster.rotation.x-=ham.ground.pitch
  hamster.rotation.z-=ham.ground.roll
  ham.ground=null
}
function layGround(dt) {
  const spot=terrain.support(hamster.position.x,hamster.position.z,hamster.rotation.y,hamster.scale.x)
  const buried=ham.state==='burrow'||ham.state==='dig'||ham.state==='peek'
  let on=buried?.5:1
  if(ham.state==='den'||ham.state==='tunnel')on=ham.level
  if(ham.state==='wheel')on=1-THREE.MathUtils.smoothstep(Math.min(6.1-ham.timer,ham.timer),0,.44)
  const ease=ham.slope?1-Math.exp(-dt*11):1
  ham.slope??={pitch:0,roll:0}
  ham.slope.pitch+=(spot.pitch*on-ham.slope.pitch)*ease
  ham.slope.roll+=(spot.roll*on-ham.slope.roll)*ease
  ham.ground={y:spot.y*(buried?1:on),pitch:ham.slope.pitch,roll:ham.slope.roll}
  hamster.position.y+=ham.ground.y
  hamster.rotation.x+=ham.ground.pitch
  hamster.rotation.z+=ham.ground.roll
}

function surfaceY(item) {
  return beddingY()+(Number(item?.props?.elevationCm)||0)
}

function cageBox() {
  const L = Number(props.cage.lengthCm) || 10
  const W = Number(props.cage.widthCm) || 10
  const H = Number(props.cage.heightCm) || 10
  return new THREE.Box3(new THREE.Vector3(-14, -18, -16), new THREE.Vector3(L + 18, H + 8, W + 20))
}

function view(name) {
  if (!camera || !controls || !THREE) return
  activeView = props.preview ? 'close' : name || 'persp'
  camera.clearViewOffset()
  userMoved = false
  const box = cageBox()
  const center = box.getCenter(new THREE.Vector3())
  center.y = Math.max(beddingY() + 8, 12)
  const sphere = box.getBoundingSphere(new THREE.Sphere())
  const dirs = {
    persp: new THREE.Vector3(0.92, 0.58, 1.12),
    top: new THREE.Vector3(0.05, 1, 0.14),
    front: new THREE.Vector3(0.02, 0.28, 1),
    close: new THREE.Vector3(0.42, 0.32, 0.85),
  }
  const dir = (dirs[activeView] || dirs.persp).clone().normalize()
  const fov = THREE.MathUtils.degToRad(camera.fov)
  const aspect = Math.max(camera.aspect || 1, 0.35)
  const fitHeight = sphere.radius / Math.sin(fov / 2)
  const fitWidth = sphere.radius / Math.sin(Math.atan(Math.tan(fov / 2) * aspect))
  let dist = Math.max(fitHeight, fitWidth) * (activeView === 'close' ? 0.34 : 0.62)
  if (activeView === 'persp' || activeView === 'close') {
    const hx = hamster?.position.x ?? props.cage.lengthCm * 0.5
    const hz = hamster?.position.z ?? props.cage.widthCm * 0.64
    if (activeView === 'close') {
      const size = hamster?.scale.x || 1
      const w = host.value.clientWidth, h = host.value.clientHeight
      center.set(hx, beddingY() + 3.8*size, hz + .6*size)
      dist = size * Math.max(23, 20 / aspect)
      if (props.preview) {
        const small = w <= 900 && !(w>h && h<=510)
        const panel = Math.min(470, w*.43)
        const topSpace = Math.max(130, Math.min(300, h*.32))
        dist = size * (small ? 17*h/topSpace : Math.max(21, 24*h/(w-panel)))
        camera.setViewOffset(w,h,small?0:-panel*.5,small?h*.5-(topSpace*.5+36):0,w,h)
      }
      dir.set(.28, .21, 1).normalize()
    } else {
      center.set(props.cage.lengthCm * 0.5, beddingY() * 0.72, props.cage.widthCm * 0.5)
      dist = Math.min(Math.max(props.cage.lengthCm * 1.34, 140), 205)
      dir.set(0.25, 0.59, 1.08).normalize()
      // Keep both ends reachable on phones, with space below for the tools.
      if(aspect<1.2 || props.cage.lengthCm>135){
        dir.set(.11,.63,1.08).normalize()
        const span=Number(props.cage.lengthCm)+.12*props.cage.widthCm+4
        dist=Math.max(dist,span/(2*Math.tan(fov/2)*aspect)+props.cage.widthCm*.55+props.cage.heightCm*.36)
        if(aspect<.85){
          const w=host.value.clientWidth,h=host.value.clientHeight
          camera.setViewOffset(w,h,0,h*.07,w,h)
        }
      }
    }
  }
  camera.position.copy(center).addScaledVector(dir, dist)
  camera.near = Math.max(0.4, dist / 100)
  camera.far = Math.max(dist * 14, 800)
  camera.updateProjectionMatrix()
  controls.target.copy(center)
  controls.minDistance = activeView==='close' ? 7 : Math.max(sphere.radius * 0.22, 12)
  controls.maxDistance = dist * 3
  controls.update()
  if (props.preview && hamster) {
    ham.yaw = -.32
    hamster.rotation.y = ham.yaw
  }
  if (host.value) host.value.dataset.view = activeView
}

function beddingPoint(clientX, clientY) {
  if (!renderer || !camera || !plane) return null
  const rect = renderer.domElement.getBoundingClientRect()
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null
  pointerOf(clientX, clientY)
  raycaster.setFromCamera(pointer, camera)
  plane.set(new THREE.Vector3(0, 1, 0), -beddingY())
  const point = new THREE.Vector3()
  if (!raycaster.ray.intersectPlane(plane, point)) return null
  return { xCm: Math.round(point.x), yCm: Math.round(point.z) }
}

function pulseCareFx(kind, now) {
  if (!THREE || !scene || !hamster || props.motion === 'reduced') return
  if (now - careFxAt < 180) return
  careFxAt = now
  if (!careFxGroup) {
    careFxGroup = new THREE.Group()
    scene.add(careFxGroup)
  }
  const drop = kind === 'drink'
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(drop ? 0.28 : 0.22, 8, 6),
    new THREE.MeshStandardMaterial({
      color: drop ? 0x8fd4ea : 0xf0c36a,
      roughness: 0.28,
      transparent: true,
      opacity: 0.92,
      emissive: drop ? 0x3a8eaa : 0xc4844a,
      emissiveIntensity: 0.25,
    }),
  )
  mesh.position.set(
    hamster.position.x + (Math.random() - 0.5) * 1.6,
    hamster.position.y + 5.4 + Math.random() * 0.8,
    hamster.position.z + 1.4 + Math.random() * 0.8,
  )
  mesh.userData.life = 1
  mesh.userData.vy = drop ? 1.6 : 2.2
  careFxGroup.add(mesh)
}

function updateCareFx(dt) {
  if (!careFxGroup) return
  for (const mesh of [...careFxGroup.children]) {
    mesh.userData.life -= dt * 1.35
    mesh.position.y += mesh.userData.vy * dt
    mesh.material.opacity = Math.max(mesh.userData.life, 0)
    if (mesh.userData.life <= 0) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}

function burstHearts(glyph = '♥') {
  const id = Date.now()
  hearts.value = [0, 1, 2].map((n) => ({ id: id + n, x: 42 + n * 10, delay: n * 80, glyph }))
  window.setTimeout(() => { hearts.value = [] }, 1200)
}

function setBehavior(state) {
  const label = BEHAVIOR_LABEL[state] || ''
  if (statusText.value !== label) {
    statusText.value = label
    emit('behavior', label)
  }
}

function say(text, ms = 1800) {
  bubbleText.value = text
  ham.bubbleUntil = performance.now() + ms
  emit('bubble', text)
}

let burrowMound = null
let crumbGroup = null

function mobileGpu() {
  return window.innerWidth <= 768 || window.matchMedia('(pointer: coarse)').matches
}

function pixelCap() {
  return Math.min(window.devicePixelRatio || 1, mobileGpu() ? 1.5 : 2)
}

function ensureBurrowBits() {
  if (!THREE || !scene) return
  if (!burrowMound) {
    burrowMound = new THREE.Group()
    burrowMound.name = 'burrowMound'
    const tex = bedTexture(THREE,props.cage.paperColor==='pastel'?'pastel':'fluff')
    tex.repeat.set(2.8, 2.8)
    const moundMat = (tint) => new THREE.MeshStandardMaterial({
      color: tint,
      map: tex,
      roughness: 0.98,
      metalness: 0,
    })
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.15, 1.05, 12, 28), moundMat(0xfff8ec))
    rim.rotation.x = Math.PI / 2
    rim.scale.set(1.05, 0.92, 0.62)
    rim.position.set(0, 0.05, 0.05)
    rim.receiveShadow = true
    rim.castShadow = true
    burrowMound.add(rim)
    const tones = [0xfff8ed, 0xfdfbf6, 0xf7f3e8, 0xf6eee2, 0xfffaf1]
    for (let index = 0; index < 22; index += 1) {
      const angle = (index / 22) * Math.PI * 2 + (index % 3) * 0.08
      const radius = 2.55 + (index % 4) * 0.28
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), moundMat(tones[index % tones.length]))
      puff.position.set(Math.cos(angle) * radius, 0.55 + (index % 3) * 0.16, Math.sin(angle) * radius * 0.86)
      const wide = 1.15 + (index % 3) * 0.12
      puff.scale.set(wide, 1.15 + (index % 2) * 0.12, wide * 0.92)
      puff.rotation.y = angle
      puff.castShadow = true
      puff.receiveShadow = true
      burrowMound.add(puff)
    }
    burrowMound.visible = false
    scene.add(burrowMound)
  }
  if (!crumbGroup) {
    crumbGroup = new THREE.Group()
    scene.add(crumbGroup)
  }
}

function puffCrumbs() {
  if (!hamster || props.motion === 'reduced') return
  ensureBurrowBits()
  for (let i = 0; i < 5; i += 1) {
    const bit = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 + Math.random() * 0.25, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0xe8c992, roughness: 1 }),
    )
    bit.position.set(
      hamster.position.x + (Math.random() - 0.5) * 4,
      beddingY() + 0.4 + terrain.height(hamster.position.x, hamster.position.z),
      hamster.position.z + (Math.random() - 0.5) * 4,
    )
    bit.userData.vy = 4 + Math.random() * 5
    bit.userData.life = 0.55
    crumbGroup.add(bit)
  }
}

function updateCrumbs(dt) {
  if (!crumbGroup) return
  for (const bit of [...crumbGroup.children]) {
    bit.userData.life -= dt
    bit.userData.vy -= 14 * dt
    bit.position.y += bit.userData.vy * dt
    if (bit.userData.life <= 0) {
      crumbGroup.remove(bit)
      bit.geometry.dispose()
      bit.material.dispose()
    }
  }
}

function showMound(on) {
  ensureBurrowBits()
  if (!burrowMound || !hamster) return
  burrowMound.visible = on
  if (on) burrowMound.position.set(hamster.position.x, beddingY() + 0.15 + terrain.height(hamster.position.x, hamster.position.z), hamster.position.z + 0.05)
}

function burrowed() {
  return ['dig','burrow','peek','den','tunnel'].includes(ham.state)
}

function hamsterHeight() {
  if (!hamster || !THREE) return 10
  const box = new THREE.Box3().setFromObject(hamster)
  return Math.max(box.max.y - box.min.y, 6)
}

function sinkDepth(kind) {
  const height = hamsterHeight()
  const bed = beddingY()
  const room = Math.max(bed - 0.8, 0.6)
  const want = kind === 'dig' ? height * 0.22 : kind === 'peek' ? Math.max(height - 3.1, height * 0.58) : Math.max(height - 0.7, height * 0.86)
  return Math.min(want, room)
}

function popOut(after = null) {
  if (!hamster) return
  if (after) ham.afterExit = after
  if (ham.state === 'peek') return
  if (ham.state === 'den') { ham.home.phase='out'; return }
  if (ham.state === 'tunnel') {
    if(ham.trip.phase==='rest'||ham.trip.phase==='turn')ham.trip.turned=true
    ham.trip.phase='out';ham.trip.fast=true
    return
  }
  ham.exitDuration = props.motion === 'reduced' ? .65 : 2.45
  liftGround()
  hamster.rotation.z=0
  ham.exitStart = hamster.position.clone()
  ham.exitDepth = Math.max(0,beddingY()-hamster.position.y)
  ham.exitYaw = hamster.rotation.y
  ham.state = 'peek'
  ham.timer = ham.exitDuration
  ham.goal = ''
  setBehavior('peek')
  say('從墊料裡探出頭來了')
}

function burrowNow(reason = 'idle') {
  if(queueWheelExit(()=>burrowNow(reason)))return
  if (!hamster || burrowed()) return
  ham.afterExit = null
  if(startTunnel(reason))return
  ham.depth = sinkDepth('burrow')
  if(ham.depth<Math.max(1.4,hamster.scale.x*3)){
    ham.state='sniff';ham.timer=1.5;ham.goal='';setBehavior('sniff')
    say('這裡的墊料有點淺，先聞聞看。');return
  }
  ham.entry=hamster.position.clone()
  ham.yaw=hamster.rotation.y
  ham.diveTime=props.motion==='reduced'?.9:1.72
  ham.state = 'dig'
  ham.timer = ham.diveTime
  ham.goal = 'burrow'
  ham.burrowReason = reason
  setBehavior('dig')
  puffCrumbs()
  if (ham.petNote && reason === 'hide') say(ham.petNote, 4200)
  else say(reason === 'hide' ? '鑽進厚墊料躲起來了 🕳️' : '在厚墊料裡挖隧道～')
}

function callHamster() {
  if(queueWheelExit(callHamster))return
  if (!hamster) return
  if (burrowed()) return popOut(callHamster)
  ham.state = 'come'
  ham.toX = THREE.MathUtils.clamp(props.cage.lengthCm * 0.46, 8, Math.max(props.cage.lengthCm - 8, 9))
  ham.toZ = THREE.MathUtils.clamp(props.cage.widthCm * 0.58, 8, Math.max(props.cage.widthCm - 10, 9))
  ham.timer = 5
  ham.goal = 'come'
  setBehavior('come')
}

// ---- Shelter: walk-in houses and the burrow along the front glass ----
function findDen() {
  const scale=hamster.scale.x,here=hamster.position,doors=[]
  for(const item of props.items){
    if(!walkIn(item))continue
    const spots=denSpots(item,scale)
    for(const side of spots.through?['front','back']:['front']){
      const door=spots[side]
      if(roomFor(door,props.cage,scale))doors.push({uid:item.uid,side,door,gap:Math.hypot(door.x-here.x,door.z-here.z)})
    }
  }
  doors.sort((a,b)=>a.gap-b.gap)
  return doors.slice(0,5).find(({door})=>{
    const end=approach(here,door,props.items,props.cage,scale,'hide').at(-1)||here
    return Math.hypot(end.x-door.x,end.z-door.z)<.5
  })||null
}
function runTo(goal,spot,fast) {
  ham.goal=goal
  ham.toX=spot.x
  ham.toZ=spot.z
  ham.route=null
  ham.state=fast?'flee':'walk'
  ham.timer=8
  setBehavior(ham.state)
}
// Head for the burrow or the nearest house with a free doorway.
function goHome(fast) {
  if(burrowReady()&&Math.random()<(fast?.35:.5)&&startTunnel(fast?'hide':'rest'))return true
  const den=findDen()
  if(!den)return burrowReady()&&startTunnel(fast?'hide':'rest')
  ham.home={...den,phase:'in',fast}
  runTo('hide',den.door,fast)
  return true
}
function runForCover() {
  if(!hamster)return
  if(queueWheelExit(runForCover))return
  if(burrowed())return
  if(!goHome(true)){
    // No home within reach: bolt to the corner farthest from the hand.
    const L=props.cage.lengthCm,W=props.cage.widthCm,m=Math.max(8,8.2*hamster.scale.x)
    const from=ham.handOn?{x:ham.handX,z:ham.handZ}:hamster.position
    const far=p=>Math.hypot(p.x-from.x,p.z-from.z)
    const corner=[[m,m],[L-m,m],[m,W-m],[L-m,W-m]].map(([x,z])=>({x,z})).sort((a,b)=>far(b)-far(a))
      .find(p=>{
        const end=approach(hamster.position,p,props.items,props.cage,hamster.scale.x,'flee').at(-1)
        return end&&Math.hypot(end.x-p.x,end.z-p.z)<1
      })
    runTo('flee',corner||randomHamsterPoint(),true)
  }
  if(ham.petNote)say(ham.petNote,4200)
}
function stayHidden() {
  const spot=ham.state==='den'?ham.home:ham.trip
  spot.rest=Math.max(spot.rest||0,5)
  say('先讓我躲一下嘛…',2600)
}
const slide=(spot,speed,dt)=>{
  const dx=spot.x-hamster.position.x,dz=spot.z-hamster.position.z,d=Math.hypot(dx,dz)
  const step=Math.min(d,speed*dt*Math.max(0,Math.cos(ham.yaw-hamster.rotation.y)))
  if(d>.01){hamster.position.x+=dx/d*step;hamster.position.z+=dz/d*step}
  return d-step<.06
}
function enterDen() {
  const home=ham.home,item=props.items.find(i=>i.uid===home?.uid&&walkIn(i))
  ham.goal=''
  ham.route=null
  const door=item&&denSpots(item,hamster.scale.x)[home.side]
  if(!door||Math.hypot(door.x-hamster.position.x,door.z-hamster.position.z)>1){surfaceNow();return}
  home.phase='in'
  ham.state='den'
  ham.level=1
  setBehavior('hide')
}
function updateDen(dt) {
  const home=ham.home,item=props.items.find(i=>i.uid===home?.uid&&walkIn(i))
  if(!item)return surfaceNow()
  const spots=denSpots(item,hamster.scale.x),door=spots[home.side]
  const face=(from,to)=>{ham.yaw=Math.atan2(to.x-from.x,to.z-from.z)}
  ham.pose='walk'
  if(home.phase==='in'){
    face(door,spots.inside)
    if(slide(spots.inside,home.fast?24:9,dt)){
      home.phase='stay'
      home.rest=home.fast?6+Math.random()*3:5+Math.random()*4
      home.peeking=false
    }
  }else if(home.phase==='stay'){
    home.rest-=dt
    // Look out of the doorway before deciding whether it is safe.
    const look=!spots.through&&home.rest<2.4
    if(!spots.through)face(spots.inside,door)
    const settled=slide(look?spots.peek:spots.inside,4,dt)
    ham.pose=look?(settled?'sniff':'walk'):'hide'
    if(look&&!home.peeking){home.peeking=true;if(home.fast)say('外面安全了嗎？',2200)}
    if(home.rest<=0){
      if(trustStage(props.trust).id==='wary'&&ham.handOn&&props.petMode){home.rest=4;home.peeking=false}
      else home.phase='out'
    }
  }else{
    const other=home.side==='front'?'back':'front'
    if(spots.through&&!home.exit)home.exit=roomFor(spots[other],props.cage,hamster.scale.x)?other:home.side
    const way=spots[home.exit||home.side]
    face(spots.inside,way)
    if(slide(way,ham.afterExit?16:9,dt)){
      const after=ham.afterExit
      ham.afterExit=null
      surfaceNow()
      after?.()
      return
    }
  }
  const span=Math.hypot(spots.inside.x-door.x,spots.inside.z-door.z)||1
  const deep=1-Math.min(1,Math.hypot(hamster.position.x-spots.inside.x,hamster.position.z-spots.inside.z)/span)
  ham.level=1-THREE.MathUtils.smoothstep(deep,.1,.4)
  hamster.position.y=beddingY()+spots.floor*(item.scale||1)*THREE.MathUtils.smoothstep(deep,.18,.5)
}
// Each dig lengthens one lasting burrow. Once finished it holds a nest and a larder.
function startTunnel(reason) {
  if(!hamster||props.preview||!THREE)return false
  if(!burrow?.plan){
    const scale=hamster.scale.x/sizeAt(props.growthPct)
    const plan=planBurrow(props.cage,props.items,scale)
    if(!plan)return false
    warren={x:plan.x,dir:plan.dir,scale,reach:0,stash:warren?.stash||0}
    restoreBurrow()
    terrain=createTerrain(props.cage,groundItems())
    tankGroup?.userData.settle?.(groundItems())
  }
  const gate=burrow.plan?.feet[0]
  if(!gate)return false
  const end=approach(hamster.position,gate,props.items,props.cage,hamster.scale.x,'burrow').at(-1)||hamster.position
  if(Math.hypot(end.x-gate.x,end.z-gate.z)>.5)return false
  ham.trip={reason,s:0,phase:'in',fast:reason==='hide',limit:Math.min(burrow.full,burrow.reach+3.7),rest:0}
  runTo('burrow',gate,reason==='hide')
  if(reason==='store')say('把種子塞進頰囊，帶回糧倉！',2600)
  return true
}
function enterTunnel() {
  const gate=burrow?.plan?.feet[0]
  ham.goal=''
  ham.route=null
  if(!gate||!ham.trip||Math.hypot(gate.x-hamster.position.x,gate.z-hamster.position.z)>1){surfaceNow();return}
  ham.state='tunnel'
  ham.level=1
  const done=burrowReady()
  setBehavior(done?(ham.trip.reason==='store'?'store':'nest'):'dig')
  if(!done)say(burrow.reach?'繼續把隧道挖長一點～':'開始挖我的地下小窩！')
}
function updateTunnel(dt) {
  const trip=ham.trip,plan=burrow?.plan
  if(!trip||!plan)return surfaceNow()
  const scale=hamster.scale.x,end=plan.length
  ham.pose='walk'
  let spot=footing(plan,trip.s)
  if(trip.phase==='in'){
    const ahead=footing(plan,Math.min(end,trip.s+7.6*scale))
    const need=trip.s+7.6*scale>=end?burrow.full:Math.max(0,ahead.node-1+.5)
    const aligned=Math.max(0,Math.cos(spot.yaw-hamster.rotation.y))
    if(need>burrow.reach+.01){
      // Claw the soil away a little ahead of the nose, then step into the gap.
      ham.pose='dig'
      burrow.reach=Math.min(need,burrow.reach+dt*1.15)
      trip.dug=true
      if(Math.random()<.1)puffCrumbs()
      if(burrow.reach>=trip.limit&&trip.limit<burrow.full){
        trip.phase='out'
        say('今天先挖到這裡，下次再繼續。',2600)
      }
    }else trip.s=Math.min(end,trip.s+dt*aligned*(trip.fast?24:trip.dug?7:10))
    if(trip.s>=end){
      trip.phase='rest';trip.turned=true
      trip.rest=trip.reason==='hide'?7:trip.reason==='store'?3.4:8
      if(trip.dug)say('地下小窩完工！可以睡覺，還能藏種子。',4200)
      else if(trip.reason==='store'){
        warren.stash=Math.min(18,warren.stash+3);burrow.stash=warren.stash
        say(`糧倉裡有 ${warren.stash} 顆種子了。`,3000)
      }
      setBehavior(trip.reason==='store'?'store':'nest')
    }
  }else if(trip.phase==='rest'){
    trip.rest-=dt
    ham.pose=trip.reason==='store'&&trip.rest>1?'sniff':'rest'
    if(trip.rest<=0)trip.phase='out'
  }else{
    const along=Math.max(0,Math.cos(spot.yaw+(trip.turned?Math.PI:0)-hamster.rotation.y))
    trip.s=Math.max(0,trip.s-dt*along*(trip.turned?(trip.fast?16:10):7))
    if(trip.s<=0){
      warren.reach=burrow.reach
      saveBurrow()
      const after=ham.afterExit
      ham.afterExit=null
      surfaceNow()
      after?.()
      return
    }
  }
  spot=footing(plan,trip.s)
  ham.yaw=spot.yaw+(trip.turned?Math.PI:0)
  ham.level=1-THREE.MathUtils.smoothstep(spot.node,0,1)
  hamster.position.set(spot.x,spot.y,spot.z)
  const facing=Math.cos(ham.yaw-hamster.rotation.y)
  ham.lean=(ham.lean||0)+(spot.pitch*(trip.turned?-1:1)*facing-(ham.lean||0))*(1-Math.exp(-dt*9))
  hamster.rotation.x=ham.lean
}

function reactToPet(message = '') {
  if(queueWheelExit(()=>reactToPet(message)))return
  if (!hamster) return
  ham.petNote = message || ''
  const shy = trustStage(props.trust).id === 'wary'
  if (shy && ham.state === 'den') { stayHidden(); return }
  if (shy && ham.state === 'tunnel' && ham.trip.phase !== 'out') { stayHidden(); return }
  if (burrowed()) return popOut(() => reactToPet(message))
  if (message) say(message, 4200)
  const stage = trustStage(props.trust).id
  if (stage === 'wary') {
    ham.state = 'startle'
    ham.timer = 0.2
    ham.goal = ''
    setBehavior('startle')
    return
  }
  if (stage === 'familiar') {
    ham.state = 'sniff'
    ham.timer = 1.5
    ham.goal = 'hand'
    setBehavior('sniff')
    return
  }
  ham.state = 'come'
  ham.goal = 'cuddle'
  ham.toX = THREE.MathUtils.clamp(props.cage.lengthCm * 0.48, 8, Math.max(props.cage.lengthCm - 8, 9))
  ham.toZ = THREE.MathUtils.clamp(props.cage.widthCm * 0.62, 8, Math.max(props.cage.widthCm - 10, 9))
  ham.timer = 4
  setBehavior('come')
}

function seekFood(uid) {
  if(queueWheelExit(()=>seekFood(uid)))return
  if (!hamster) return
  if (burrowed()) return popOut(()=>seekFood(uid))
  const bowl = props.items.find(o=>o.uid===uid && !o.dying && o.type==='foodBowl') || findItem('foodBowl')
  if(bowl?.props?.elevationCm)return
  if (!bowl) {
    ham.state = 'eat'
    ham.timer = 2.6
    ham.goal = 'food'
    setBehavior('eat')
    burstHearts('✦')
    return
  }
  ham.goal = 'food'
  ham.toX = bowl.xCm
  ham.toZ = bowl.yCm
  ham.state = 'seek'
  ham.timer = 6
  setBehavior('seek')
}

function seekDrink() {
  if(queueWheelExit(seekDrink))return
  if (!hamster) return
  if (burrowed()) return popOut(seekDrink)
  const water = findItem('waterBottle')
  if (!water) {
    if(props.items.some(i=>i.type==='waterBottle'&&i.props?.elevationCm))return
    ham.state = 'drink'
    ham.timer = 2.4
    ham.goal = 'water'
    setBehavior('drink')
    burstHearts('💧')
    return
  }
  const spot = drinkSpot(water)
  ham.goal = 'water'
  ham.toX = spot.x
  ham.toZ = spot.z
  ham.state = 'seek'
  ham.timer = 6
  setBehavior('seek')
}

// Finish stepping down before starting an action on the bedding.
function queueWheelExit(next) {
  if (ham.state!=='wheel') return false
  ham.afterWheel=next
  if(ham.timer<5.46)ham.timer=Math.min(ham.timer,.64)
  return true
}

function seekWheel() {
  if (!hamster || ham.state==='wheel') return
  if (burrowed()) return popOut(seekWheel)
  const wheel = findItem('wheel')
  if (!wheel) {
    say('還沒有跑輪喔')
    return
  }
  const spot = wheelSpot(wheel)
  ham.goal = 'wheel'
  ham.toX = spot.x
  ham.toZ = spot.z
  ham.state = 'seek'
  ham.timer = 6
  setBehavior('run')
}

function focusClose() { view('close') }
function focusHamster() { view('close') }

function invite(action){
  if(!hamster||props.preview||props.arrangeMode)return
  if(queueWheelExit(()=>invite(action)))return
  if(burrowed())return popOut(()=>invite(action))
  if(action==='dig')return burrowNow('play')
  if(ham.state==='eat'||ham.state==='drink'||ham.state==='rest')return say('等我忙完再一起玩吧。')
  ham.goal='';ham.route=null;ham.timer=action==='groom'?3.4:2.8
  ham.state=action;setBehavior(action)
  say(action==='groom'?'用小手整理一下臉頰。':'聽到沙沙聲了！')
}
defineExpose({ invite, say, view, beddingPoint, callHamster, focusClose, focusHamster, seekFood, seekDrink, seekWheel, burstHearts, burrowNow, reactToPet })

function paint(group, item) {
  const bad = (dragging?.uid === item.uid && dragging.bad) || props.badIds.includes(item.uid)
  const active = dragging?.uid === item.uid
  group.traverse((node) => {
    if (!node.material?.emissive || node.userData.pick) return
    node.material.emissive.set(bad ? 0xa33b32 : 0x2f7d4a)
    node.material.emissiveIntensity = active ? 0.5 : 0
  })
}

function place(group, item) {
  if (dragging?.uid === item.uid) {
    paint(group, item)
    return
  }
  const rad=Math.PI/180
  const pitch=(item.props?.pitchDeg||0)*rad,roll=(item.props?.rollDeg||0)*rad
  group.rotation.set(pitch,-(item.rotationDeg||0)*rad,roll,'YXZ')
  const centre=new THREE.Vector3(0,item.hCm/2||0,0).applyQuaternion(group.quaternion)
  group.position.set(item.xCm-centre.x,surfaceY(item)+dimensions(item).h/2-centre.y,item.yCm-centre.z)
  group.userData.scale = item.scale || 1
  group.scale.setScalar(group.userData.scale)
  paint(group, item)
}

function addPicker(group, item) {
  if(deck(item))return // A box across the open shelf would intercept taps on its contents.
  const span = group.userData.span || { w: item.wCm, d: item.dCm, h: 6 }
  const h = Math.max(span.h || 0, 4)
  const pick = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(item.wCm, 2), h, Math.max(item.dCm, 2)),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  )
  pick.position.y = h / 2
  pick.userData.pick = true
  group.add(pick)
}

function buildItem(item) {
  const scale=item.scale||1
  const original=scale===1?item:{...item,wCm:item.wCm/scale,dCm:item.dCm/scale,hCm:item.hCm/scale}
  const model=buildProp(THREE,original)
  // Fit real geometry (including sloping roofs and food) inside the saved
  // local envelope. Mesh pivots and rounded catalogue sizes can differ.
  const group=new THREE.Group()
  group.userData={...model.userData}
  delete model.userData.uid
  const box=new THREE.Box3().setFromObject(model)
  const size=box.getSize(new THREE.Vector3()),centre=box.getCenter(new THREE.Vector3())
  const sx=Math.min(1,original.wCm/(size.x||1)),sy=Math.min(1,(original.hCm||size.y)/(size.y||1))
  const sz=Math.min(1,original.dCm/(size.z||1))
  model.scale.multiply(new THREE.Vector3(sx,sy,sz))
  model.position.set(-centre.x*sx,-box.min.y*sy,-centre.z*sz)
  if(group.userData.track){
    const {radius,base,offset}=group.userData.track
    group.userData.track={radius:radius*sy,base:(base-box.min.y)*sy,offset:(offset-centre.z)*sz}
  }
  group.add(model)
  addPicker(group, original)
  group.userData.isWheel = item.type === 'wheel'
  place(group, item)
  return group
}

function itemKey(item) {
  return `${loadedModel(item.props?.style)}:${item.type}:${item.props?.style || ''}:${item.wCm}:${item.dCm}:${item.hCm}:${item.props?.diameterCm || ''}:${item.props?.foods?.join?.(',') || item.props?.food || ''}:${item.props?.water ?? ''}:${item.props?.clean || ''}`
}

function syncItems() {
  if (!itemGroup) return
  settleBedding()
  const seen = new Set()
  for (const item of props.items) {
    seen.add(item.uid)
    const key = itemKey(item)
    let group = itemGroup.children.find((child) => child.userData.uid === item.uid)
    if (group && group.userData.key !== key && dragging?.uid !== item.uid) {
      group.removeFromParent()
      disposeObject(group)
      group = null
    }
    if (!group) {
      getModel(item.props?.style)?.then(ok=>{if(ok&&!disposed)syncItems()})
      group = buildItem(item)
      group.userData.key = key
      itemGroup.add(group)
    } else {
      place(group, item)
    }
    if (item.dying && group.userData.fade == null) group.userData.fade = 1
  }
  for (const child of [...itemGroup.children]) {
    if (!seen.has(child.userData.uid)) {
      child.removeFromParent()
      disposeObject(child)
    }
  }
}

async function rebuildHamster() {
  if (!scene || !THREE) return
  const job = ++hamsterJob
  const x = hamster?.position.x ?? Math.max((Number(props.cage.lengthCm) || 100) * 0.48, 14)
  const z = hamster?.position.z ?? Math.max((Number(props.cage.widthCm) || 50) * 0.66, 12)
  if (!sceneReady) loading.value = true
  const built = await makeHamster(props.coat, props.growthPct, mobileGpu() ? 11 : 20)
  if (disposed || job !== hamsterJob) {
    if (built?.group) disposeObject(built.group)
    return
  }
  if (hamster) {
    hamster.removeFromParent()
    disposeObject(hamster)
  }
  if (built?.group) {
    hamster = built.group
    hamster.userData.rig = captureRig(hamster)
    poseHamster(hamster.userData.rig,'idle',1/60,0,true)
  } else {
    hamster = buildHamster(THREE, props.coat, props.ageMonths)
  }
  ham.ground=ham.slope=null
  // Yaw first, so pitch and roll stay with the animal whichever way it faces.
  hamster.rotation.order='YXZ'
  hamster.position.set(x, beddingY(), z)
  hamster.rotation.y = ham.yaw
  keepHamsterInside()
  scene.add(hamster)
  if (sceneReady) loading.value = false
  if (!userMoved) view(activeView)
}

function faceToward(x, z) {
  if (!hamster) return
  const dx = x - hamster.position.x
  const dz = z - hamster.position.z
  if (Math.hypot(dx, dz) < 0.04) return
  const forward = hamster.userData.forward || 'x'
  if (forward === 'z') ham.yaw = Math.atan2(dx, dz)
  else if (forward === '-z') ham.yaw = Math.atan2(-dx, -dz)
  else if (forward === '-x') ham.yaw = Math.atan2(-dz, -dx)
  else ham.yaw = Math.atan2(dz, dx)
}

function applyBackground() {
  if (!scene || !THREE) return
  const look = ROOM_BACKGROUNDS.find((row) => row.id === props.bg) || ROOM_BACKGROUNDS[0]
  const night = document.documentElement.dataset.theme === 'night' || look.id === 'night'
  scene.background = new THREE.Color(look.wall)
  if (renderer) renderer.toneMappingExposure = night ? .99 : 1.04
  if (roomGroup?.userData.wall) roomGroup.userData.wall.material.color.set(look.wall)
  if (roomGroup?.userData.floor) roomGroup.userData.floor.material.color.set(look.floor)
}

function buildRoomScene() {
  if (!scene) return
  if (roomGroup) {
    roomGroup.removeFromParent()
    disposeObject(roomGroup)
  }
  roomGroup = buildRoom(THREE, props.cage, props.bg, props.festive)
  if(props.festive)roomGroup.add(holidayRoom(THREE,props.cage.lengthCm,props.cage.widthCm))
  scene.add(roomGroup)
  applyBackground()
}

function buildCage() {
  if (!scene) return
  if (tankGroup) {
    tankGroup.removeFromParent()
    disposeObject(tankGroup)
  }
  settleBedding(true)
  tankGroup = buildTank(THREE, props.cage, groundItems())
  tankGroup.traverse(n=>{ if(burrow&&/^(beddingTop|bedding-|PaperFlakes)/.test(n.name))burrow.cut(n.material) })
  scene.add(tankGroup)
  buildRoomScene()
  const span = Math.max(props.cage.lengthCm, props.cage.widthCm, props.cage.heightCm, 40)
  if (sun) {
    sun.position.set(props.cage.lengthCm * 0.15, span * 1.8, props.cage.widthCm + span * 0.9)
    sun.target.position.set(props.cage.lengthCm / 2, beddingY() * 0.4, props.cage.widthCm / 2)
    sun.target.updateMatrixWorld()
    const reach = span * 1.45
    sun.shadow.camera.left = -reach
    sun.shadow.camera.right = reach
    sun.shadow.camera.top = reach
    sun.shadow.camera.bottom = -reach
    sun.shadow.camera.near = 8
    sun.shadow.camera.far = span * 6
    sun.shadow.camera.updateProjectionMatrix()
  }
  view(activeView)
}

function pointerOf(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
}

function hitPlane(event,height=beddingY()) {
  pointerOf(event.clientX, event.clientY)
  raycaster.setFromCamera(pointer, camera)
  plane.set(new THREE.Vector3(0, 1, 0), -height)
  const point = new THREE.Vector3()
  if (!raycaster.ray.intersectPlane(plane, point)) return null
  return point
}

function rootOf(object) {
  let node = object
  while (node) {
    if (node.userData?.uid) return node
    node = node.parent
  }
  return null
}

function selectedGroup() {
  return itemGroup?.children.find((child) => child.userData.uid === props.selectedId) || null
}

function pick(event) {
  pointerOf(event.clientX, event.clientY)
  raycaster.setFromCamera(pointer, camera)
  const group = selectedGroup()
  if (group && props.mode === 'rotate' && handle?.visible) {
    const handleHits = raycaster.intersectObject(handle, true)
    if (handleHits.length) return { kind: 'rotate', mesh: group, uid: group.userData.uid }
  }
  if (group && props.mode === 'scale' && scaleGizmo?.visible) {
    const scaleHits = raycaster.intersectObject(scaleGizmo, true)
    if (scaleHits.length) return { kind: 'scale', mesh: group, uid: group.userData.uid }
  }
  if (group && props.mode === 'move' && moveGizmo?.visible) {
    const moveHits = raycaster.intersectObject(moveGizmo, true)
    if (moveHits.length) return { kind: 'item', mesh: group, uid: group.userData.uid }
  }
  const hamHits = hamster ? raycaster.intersectObject(hamster, true) : []
  const hits = raycaster.intersectObjects(itemGroup.children, true)
  let itemHit = null
  for (const hit of hits) {
    const found = rootOf(hit.object)
    if (!found) continue
    itemHit = { hit, found }
    break
  }
  if (hamHits.length && (!itemHit || hamHits[0].distance <= itemHit.hit.distance + 0.8)) {
    return { kind: 'hamster' }
  }
  if (itemHit) {
    if (props.mode === 'rotate') return { kind: 'rotate', mesh: itemHit.found, uid: itemHit.found.userData.uid }
    if (props.mode === 'scale' && !itemHit.found.userData.isWheel) return { kind: 'scale', mesh: itemHit.found, uid: itemHit.found.userData.uid }
    return { kind: 'item', mesh: itemHit.found, uid: itemHit.found.userData.uid }
  }
  return null
}

function snapBottle(x, z, item) {
  const L = props.cage.lengthCm
  const W = props.cage.widthCm
  const hw = item.wCm / 2
  const hd = item.dCm / 2
  const options = [
    { x: hw, z, rotationDeg: -90, dist: Math.abs(x - hw) },
    { x: L - hw, z, rotationDeg: 90, dist: Math.abs(x - (L - hw)) },
    { x, z: hd, rotationDeg: 0, dist: Math.abs(z - hd) },
    { x, z: W - hd, rotationDeg: 180, dist: Math.abs(z - (W - hd)) },
  ]
  options.sort((a, b) => a.dist - b.dist)
  const best = options[0]
  return { x: Math.round(best.x), z: Math.round(best.z), rotationDeg: best.rotationDeg }
}

function placementBad(item, x, z, rotationDeg) {
  const ghostItem = { ...item, xCm: x, yCm: z, rotationDeg: rotationDeg ?? item.rotationDeg ?? 0 }
  if (isOutOfBounds(ghostItem, props.cage.lengthCm, props.cage.widthCm)) return true
  return props.items.some((other) => {
    if (other.uid === item.uid || other.dying || other.props?.supportId===item.uid) return false
    if ((other.layer || 'object') !== (item.layer || 'object')) return false
    return overlaps(ghostItem, other)
  })
}

function trackHand(event) {
  if (!host.value || !renderer) return
  const rect = host.value.getBoundingClientRect()
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom
  hand.value.visible = (props.petMode || ham.stroking) && inside
  hand.value.x = event.clientX - rect.left
  hand.value.y = event.clientY - rect.top
  const dx = event.clientX - (ham.lastX || event.clientX)
  const dy = event.clientY - (ham.lastY || event.clientY)
  ham.handSpeed = Math.hypot(dx, dy)
  hand.value.tilt = Math.max(-32, Math.min(18, -18 + dx * 0.35))
  ham.lastX = event.clientX
  ham.lastY = event.clientY
  const point = hitPlane(event)
  if (point) {
    ham.handX = point.x
    ham.handZ = point.z
    ham.handOn = inside
  } else {
    ham.handOn = false
  }
}

function strokeHamster(event) {
  if (!hamster || !ham.stroking) return
  const speed = ham.handSpeed || 0
  ham.stroke += speed
  const stage = trustStage(props.trust).id
  const dist = Math.hypot(ham.handX - hamster.position.x, ham.handZ - hamster.position.z)
  const now = performance.now()
  if (stage === 'wary') {
    if (dist < 22) reactToHand(now)
    return
  }
  if (dist > 14 && !pick(event)) return
  if (stage === 'familiar' && speed > 28) {
    const dx = hamster.position.x - ham.handX
    const dz = hamster.position.z - ham.handZ
    const len = Math.hypot(dx, dz) || 1
    hamster.position.x += (dx / len) * 1.4
    hamster.position.z += (dz / len) * 1.4
    say('慢一點點…')
    return
  }
  if (ham.stroke < 18) return
  ham.stroke = 0
  ham.state = stage === 'close' ? 'cuddle' : 'pet'
  ham.timer = stage === 'close' ? 1.8 : 1.2
  ham.goal = 'hand'
  setBehavior(ham.state)
  burstHearts(stage === 'close' ? '♥' : '✦')
  if (now - ham.lastPet > 1400) {
    ham.lastPet = now
    emit('tame', { amount: stage === 'close' ? 2 : 1, reason: 'stroke' })
  }
}

function beginStroke(event) {
  event.stopImmediatePropagation()
  event.preventDefault()
  trackHand(event)
  ham.stroking = true
  ham.stroke = 0
  ham.petTap = !props.petMode
  hand.value.visible = true
  hand.value.stroking = true
  renderer.domElement.setPointerCapture?.(event.pointerId)
  if (controls) controls.enabled = false
  strokeHamster(event)
}

let bowlTap=null
function onDown(event) {
  bowlTap=null
  if(props.preview) return
  if (!renderer || (event.pointerType === 'mouse' && event.button !== 0) || event.altKey) return
  if (props.petMode) {
    beginStroke(event)
    return
  }
  const found = pick(event)
  if (!found) return
  event.stopImmediatePropagation()
  event.preventDefault()
  if (found.kind === 'hamster') {
    beginStroke(event)
    return
  }
  if (!props.arrange) {
    if(props.items.some(i=>i.uid===found.uid && i.type==='foodBowl')){
      bowlTap={uid:found.uid,x:event.clientX,y:event.clientY,pointer:event.pointerId}
    }
    return
  }
  renderer.domElement.setPointerCapture?.(event.pointerId)
  controls.enabled = false
  const item = props.items.find((entry) => entry.uid === found.uid)
  const point = hitPlane(event,surfaceY(item))
  dragging = {
    ...found,
    pointerX:event.clientX,pointerY:event.clientY,
    bad: false,
    moved: false,
    rotationDeg: item?.rotationDeg || 0,
    scale: item?.scale || 1,
    startDist: point && found.mesh ? Math.hypot(point.x - found.mesh.position.x, point.z - found.mesh.position.z) || 1 : 1,
    offX: point ? found.mesh.position.x - point.x : 0,
    offZ: point ? found.mesh.position.z - point.z : 0,
  }
  emit('select', found.uid)
  emit('dragstart', found.uid)
}

function onMove(event) {
  if(background)return
  if (props.petMode || ham.stroking) {
    hoverBed.value = false
    trackHand(event)
    if (ham.stroking) strokeHamster(event)
    return
  }
  if (!dragging) {
    hoverBedding(event)
    return
  }
  if(!dragging.moved &&
     Math.hypot(event.clientX-dragging.pointerX,event.clientY-dragging.pointerY)<5)return
  hoverBed.value = false
  const item = props.items.find((entry) => entry.uid === dragging.uid)
  const point = hitPlane(event,item?.props?.supportId?beddingY():surfaceY(item))
  if (!point) return
  if (!item) return
  if (dragging.kind === 'rotate') {
    const ang = Math.atan2(point.x - dragging.mesh.position.x, point.z - dragging.mesh.position.z)
    let deg = (-ang * 180) / Math.PI
    deg = ((deg % 360) + 360) % 360
    dragging.rotationDeg = deg
    dragging.mesh.rotation.y = -((deg * Math.PI) / 180)
    dragging.moved = true
    emit('turn', { uid: dragging.uid, rotationDeg: Math.round(deg * 10) / 10 })
    return
  }
  if (dragging.kind === 'scale') {
    const dist = Math.hypot(point.x - dragging.mesh.position.x, point.z - dragging.mesh.position.z) || 1
    const next = Math.min(1.4, Math.max(minimumScale(props.items.find(i=>i.uid===dragging.uid)), (dragging.scale || 1) * (dist / dragging.startDist)))
    dragging.scale = next
    dragging.startDist = dist
    dragging.moved = true
    dragging.mesh.scale.setScalar(next)
    emit('scale', { uid: dragging.uid, scale: next })
    return
  }
  const raised=item.props?.elevationCm>0&&!item.props.supportId
  if(canLift(item)&&!raised){
    for(const host of props.items){
      const pad=deck(host)
      if(!pad)continue
      const p=hitPlane(event,beddingY()+pad.height)
      if(!p||!pointInItem(p.x,p.z,host))continue
      const next=seat(item,host,props.cage,props.items,{xCm:p.x+dragging.offX,yCm:p.z+dragging.offZ})
      if(!next)continue
      dragging.mesh.position.set(next.xCm,surfaceY(next),next.yCm)
      dragging.moved=true
      dragging.bad=false
      emit('move',{uid:item.uid,placement:next})
      return
    }
    dragging.mesh.position.y=beddingY()
  }
  let x = Math.round(point.x + dragging.offX)
  let z = Math.round(point.z + dragging.offZ)
  let rotationDeg = item.rotationDeg || 0
  if (item.type === 'waterBottle' && item.props?.style !== 'water-stand-bottle' && item.props?.style !== 'water-ceramic-dish') {
    const snapped = snapBottle(x, z, item)
    x = snapped.x
    z = snapped.z
    rotationDeg = snapped.rotationDeg
    dragging.mesh.rotation.y = -((rotationDeg * Math.PI) / 180)
  }
  dragging.mesh.position.x = x
  dragging.mesh.position.z = z
  dragging.bad = placementBad(raised?item:grounded(item), x, z, rotationDeg)
  dragging.moved = true
  paint(dragging.mesh, { ...item, uid: item.uid })
  emit('move', { uid: dragging.uid, xCm: x, yCm: z, rotationDeg: item.type === 'waterBottle' && item.props?.style !== 'water-stand-bottle' && item.props?.style !== 'water-ceramic-dish' ? rotationDeg : undefined })
}

function onLeave() {
  hoverBed.value = false
  if (!ham.stroking) {
    hand.value.visible = false
    ham.handOn = false
  }
}

function onUp(event) {
  if(bowlTap && event?.pointerId===bowlTap.pointer){
    if(event.type==='pointerup' && Math.hypot(event.clientX-bowlTap.x,event.clientY-bowlTap.y)<7)emit('bowl',bowlTap.uid)
    bowlTap=null
  }
  if (ham.stroking) {
    const tapped = ham.petTap && ham.stroke < 10
    ham.stroking = false
    ham.petTap = false
    hand.value.stroking = false
    if (!props.petMode) hand.value.visible = false
    if (controls) controls.enabled = !props.petMode
    if (tapped) {
      // A shy hamster is not called over when touched. It bolts.
      const shy=trustStage(props.trust).id==='wary'
      if(shy)reactToPet('被摸了一下，嚇得躲起來了！')
      else callHamster()
      emit('pet',shy)
    }
    return
  }
  if (!dragging) return
  if (!dragging.moved && dragging.mesh?.userData.isWheel) emit('wheelpick',dragging.uid)
  dragging = null
  if (controls) controls.enabled = true
  if (ghost) ghost.visible = false
  emit('dragend')
  syncItems()
}

function hoverBedding(event) {
  if (!props.arrange || event.target !== renderer?.domElement) { hoverBed.value=false; return }
  const top = tankGroup?.userData?.beddingTop
  if (!top || !host.value) {
    hoverBed.value = false
    return
  }
  pointerOf(event.clientX, event.clientY)
  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObject(top, false)
  hoverBed.value = hits.length > 0
  const tipW = 240
  const tipH = 56
  const reserve = window.innerWidth <= 900 || window.innerHeight <= 520 ? 156 : 148
  const maxX = window.innerWidth - tipW - 8
  const maxY = window.innerHeight - reserve - tipH
  let x = event.clientX + 14
  let y = event.clientY + 16
  if (x > maxX) x = event.clientX - tipW - 8
  if (y > maxY) y = event.clientY - tipH - 12
  tipX.value = Math.max(8, Math.min(x, maxX))
  tipY.value = Math.max(8, Math.min(y, Math.max(8, maxY)))
}

function onDbl(event) {
  const found = pick(event)
  if (!found || !controls || found.kind === 'hamster') return
  const item = props.items.find((entry) => entry.uid === found.uid)
  if (!item) return
  controls.target.set(item.xCm, surfaceY(item) + 6, item.yCm)
  const offset = camera.position.clone().sub(controls.target)
  const dist = Math.max(22, Math.min(offset.length(), 70))
  if (offset.length() > 0.01) camera.position.copy(controls.target).add(offset.setLength(dist))
}

function onContext(event) {
  event.preventDefault()
}

function onWheel(event) {
  event.preventDefault()
}

function onResize() {
  if (background || !renderer || !host.value?.isConnected || !camera || !host.value.clientWidth) return
  const width = host.value.clientWidth || 320
  const height = Math.max(host.value.clientHeight || 0, 220)
  const ratio=pixelCap()
  if(width===lastWidth && height===lastHeight && ratio===lastRatio)return
  lastWidth=width
  lastHeight=height
  lastRatio=ratio
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
  renderer.setSize(width, height, false)
  if (!userMoved) view(activeView)
}

function clampTarget() {
  if (!controls) return
  const L = props.cage.lengthCm
  const W = props.cage.widthCm
  const H = props.cage.heightCm
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -L * 0.25, L * 1.25)
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, -8, H + 12)
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -W * 0.4, W * 1.4)
}

function updateHelpers() {
  const group = selectedGroup()
  const hideAll = () => {
    if (outline) outline.visible = false
    if (handle) handle.visible = false
    if (moveGizmo) moveGizmo.visible = false
    if (scaleGizmo) scaleGizmo.visible = false
    if (ghost) ghost.visible = false
  }
  if (!props.arrange || !group || !outline) {
    hideAll()
    return
  }
  const item = props.items.find((entry) => entry.uid === props.selectedId)
  const base=group.userData.span
  const span=base ? {w:base.w*group.scale.x,d:base.d*group.scale.z,h:base.h*group.scale.y} : {w:item?.wCm||8,d:item?.dCm||8,h:8}
  const bad = props.badIds.includes(props.selectedId) || !!dragging?.bad
  outline.visible = true
  outline.scale.set(Math.max(span.w, 2) + 0.8, Math.max(span.h, 3) + 0.6, Math.max(span.d, 2) + 0.8)
  outline.position.set(group.position.x, group.position.y + outline.scale.y / 2, group.position.z)
  outline.quaternion.copy(group.quaternion)
  outline.position.copy(group.position).add(new THREE.Vector3(0,(item?.hCm||0)*.5,0).applyQuaternion(group.quaternion))
  outline.material.color.set(bad ? 0xc4473a : 0x2f6b45)
  const radius = Math.max(span.w, span.d) * 0.55 + 2
  handle.visible = props.mode === 'rotate'
  handle.scale.setScalar(radius)
  handle.position.set(group.position.x, group.position.y + Math.max(span.h, 3) + 1.4, group.position.z)
  if (moveGizmo) {
    moveGizmo.visible = props.mode === 'move'
    moveGizmo.position.set(group.position.x, group.position.y + 0.4, group.position.z)
    moveGizmo.scale.setScalar(Math.max(radius * 0.7, 4))
  }
  if (scaleGizmo) {
    scaleGizmo.visible = props.mode === 'scale' && !group.userData.isWheel
    scaleGizmo.position.set(group.position.x, group.position.y + 0.6, group.position.z)
    scaleGizmo.rotation.y = group.rotation.y
    scaleGizmo.scale.set(Math.max(span.w, 4) * 0.62, 1, Math.max(span.d, 4) * 0.62)
  }
  if (ghost) {
    ghost.visible = !!dragging && dragging.kind === 'item'
    ghost.position.set(group.position.x, group.position.y + 0.25, group.position.z)
    ghost.scale.setScalar(Math.max(span.w, span.d))
    ghost.material.color.set(bad ? 0xc4473a : 0x2f7d4a)
  }
}

function updateMotion(dt) {
  if (!itemGroup) return
  for (const group of itemGroup.children) {
    if (group.userData.fade != null) {
      group.userData.fade = Math.max(0, group.userData.fade - dt * 4.6)
      const scale = Math.max(group.userData.fade, 0.02)
      group.scale.setScalar(scale)
      continue
    }
    if (dragging?.uid!==group.userData.uid && group.scale.x !== (group.userData.scale || 1)) {
      group.scale.setScalar(group.userData.scale || 1)
    }
  }
}

function randomHamsterPoint() {
  const L = props.cage.lengthCm
  const W = props.cage.widthCm
  for (let i = 0; i < 10; i += 1) {
    const x = 6 + Math.random() * Math.max(L - 12, 1)
    const z = 6 + Math.random() * Math.max(W - 12, 1)
    const blocked = props.items.some((item) => item.layer !== 'zone' && !item.dying && pointInItem(x, z, item))
    if (!blocked) return { x, z }
  }
  return { x: 8, z: 8 }
}

function findItem(type) {
  if(type==='foodBowl')return props.items.find(i=>i.type===type&&!i.dying&&i.props?.food&&!i.props.elevationCm)||null
  return props.items.find(item=>item.type===type&&!item.dying&&!item.props?.elevationCm)||null
}

function spinWheels(dt) {
  if (!itemGroup) return
  const running = ham.state === 'wheel' || ham.state === 'wheelRun'
  for (const group of itemGroup.children) {
    if (group.userData.type !== 'wheel') continue
    group.traverse((node) => {
      if (!node.userData.spin) return
      const axis = node.userData.spin === true ? 'z' : node.userData.spin
      const drive=running && group.userData.uid===findItem('wheel')?.uid ? (ham.beltSpeed||0) : 0
      const rate=drive
      node.userData.speed=((node.userData.speed||0)-rate)*Math.exp(-dt*7)+rate
      node.rotation[axis]-=dt*node.userData.speed
    })
  }
}

function walkToward(dt, speed) {
  const key=[ham.goal,ham.toX,ham.toZ].join(':')
  if(key!==ham.routeKey || !ham.route){
    ham.gaitSpeed=0
    ham.routeKey=key
    ham.route=approach(hamster.position,{x:ham.toX,z:ham.toZ},props.items,props.cage,hamster.scale.x,ham.goal)
    if(ham.route.length)ham.timer=Math.max(ham.timer,Math.hypot(ham.toX-hamster.position.x,ham.toZ-hamster.position.z)/speed+2)
  }
  const dest=ham.route[0]
  if(!dest){
    ham.route=null
    mind.avoid(ham.goal||'walk')
    plan=null
    if(ham.goal==='wheel'||ham.goal==='sand')ham.goal=''
    return true
  }
  const dx=dest.x-hamster.position.x,dz=dest.z-hamster.position.z
  const dist=Math.hypot(dx,dz)
  if(dist<=.12){
    ham.route.shift()
    if(ham.route.length)return false
    ham.route=null
    if(ham.goal==='food')faceToward(ham.toX,ham.toZ)
    if((ham.goal==='wheel'||ham.goal==='sand') && Math.hypot(ham.toX-hamster.position.x,ham.toZ-hamster.position.z)>1.5)ham.goal=''
    return true
  }
  faceToward(dest.x,dest.z)
  const angle=ham.yaw-hamster.rotation.y
  ham.gaitSpeed+=(speed-ham.gaitSpeed)*(1-Math.exp(-14*dt))
  const pace=ham.route.length===1?Math.min(ham.gaitSpeed,dist*6+1.5):ham.gaitSpeed
  const stride=Math.min(dist,pace*dt*Math.max(0,Math.cos(angle)))
  const x=hamster.position.x+dx/dist*stride, z=hamster.position.z+dz/dist*stride
  // Sweep the centre on long frames. A prop moved during the trip can invalidate a route.
  const radius=3.76*hamster.scale.x
  for(const prop of props.items){
    if(prop.dying||prop.layer==='zone'||(prop.type==='sandBath'&&ham.goal==='sand'))continue
    const startGap=clearance(hamster.position.x,hamster.position.z,prop)
    const steps=Math.max(1,Math.ceil(stride/.8))
    for(let i=1;i<=steps;i++){
      const gap=clearance(hamster.position.x+(x-hamster.position.x)*i/steps,hamster.position.z+(z-hamster.position.z)*i/steps,prop)
      if(gap<radius && gap<startGap-.001){
        obstructed(ham.goal||'walk')
        return false
      }
    }
  }
  hamster.position.x=x
  hamster.position.z=z
  if (hamster.userData.rigged) {
    const running = ham.state === 'run' || ham.state === 'flee' || ham.state === 'come'
    hamster.position.y = beddingY()
    hamster.rotation.z = 0
    return false
  }
  const step = performance.now() / 90
  const bob = Math.abs(Math.sin(step)) * 0.42
  hamster.position.y = beddingY() + bob
  hamster.rotation.z = Math.sin(step) * 0.06
  const paws = hamster.userData.paws || []
  paws.forEach((paw, index) => {
    paw.position.y = 0.38 + Math.max(0, Math.sin(step + index * 1.6)) * 0.05
    paw.rotation.x = Math.sin(step + index * 1.6) * 0.22
  })
  if (hamster.userData.tail) hamster.userData.tail.rotation.z = Math.sin(step * 0.7) * 0.18
  return false
}

function idleLife() {
  if (hamster?.userData?.rigged) return
  const t = performance.now()
  if (hamster.userData.body) {
    const breath = 1 + Math.sin(t / 420) * 0.025
    hamster.userData.body.scale.y = 0.98 * breath
  }
  if (hamster.userData.earL) hamster.userData.earL.rotation.z = Math.sin(t / 700) * 0.08
  if (hamster.userData.earR) hamster.userData.earR.rotation.z = Math.sin(t / 760 + 1) * 0.08
}

function wheelTrack(wheel){
  const model=itemGroup?.children.find(g=>g.userData.uid===wheel.uid)
  return runningPose(wheel,model?.userData.track,hamster.scale.x)
}

function wheelSpot(wheel) {
  const track=wheelTrack(wheel)
  const front=(wheel.dCm || 12)*.5+hamster.scale.x*4.6
  return {
    x:THREE.MathUtils.clamp(track.x+track.frontX*front,6,props.cage.lengthCm-6),
    z:THREE.MathUtils.clamp(track.z+track.frontZ*front,6,props.cage.widthCm-10),
  }
}

function leaveWheel() {
  hamster.userData.rig.track=null
  hamster.position.y=beddingY()
}

function drinkSpot(water) {
  const dish = water.props?.style === 'water-ceramic-dish'
  const toward = water.yCm < props.cage.widthCm * 0.5 ? 1 : -1
  return {
    x: THREE.MathUtils.clamp(water.xCm, 8, Math.max(props.cage.lengthCm - 8, 9)),
    z: THREE.MathUtils.clamp(water.yCm + toward * (dish ? 4.4 : 5.5), 6, Math.max(props.cage.widthCm - 10, 7)),
    dish,
  }
}

function beginDrink() {
  const water = findItem('waterBottle')
  ham.state = water?.props?.style === 'water-ceramic-dish' ? 'drinkDish' : 'drink'
  ham.timer = 2.8
  setBehavior('drink')
  burstHearts('💧')
}

function reactToHand(now) {
  if (!hamster || !ham.handOn || burrowed() || previewLocked()) return
  const stage = trustStage(props.trust).id
  const dist = Math.hypot(ham.handX - hamster.position.x, ham.handZ - hamster.position.z)
  if (stage === 'wary') {
    if (dist < 20 && ham.state !== 'flee' && !burrowed() && now - ham.lastFlee > 1600) {
      ham.lastFlee = now
      ham.petNote=''
      runForCover()
      say(Math.random() < 0.5 ? '！？還不熟…躲開了' : '先餵點零食讓我熟悉味道吧')
      emit('tame', { amount: 0, reason: 'dodge' })
    }
    return
  }
  if (stage === 'familiar') {
    if (dist < 16 && !ham.stroking && ham.state !== 'flee' && ham.state !== 'sniff' && ham.state !== 'eat' && ham.state !== 'drink' && ham.state !== 'drinkDish' && ham.state !== 'wheel') {
      faceToward(ham.handX, ham.handZ)
      ham.state = 'sniff'
      ham.timer = 1.4
      ham.goal = 'hand'
      setBehavior('sniff')
      if (now - ham.lastSniff > 5000) {
        ham.lastSniff = now
        say('聞聞看你的手…')
        emit('tame', { amount: 5, reason: 'sniff' })
      }
    }
    return
  }
  if (dist < 26 && !ham.stroking && (ham.state === 'idle' || ham.state === 'walk' || ham.state === 'sniff')) {
    ham.goal = 'hand'
    ham.toX = ham.handX
    ham.toZ = ham.handZ
    ham.state = 'come'
    ham.timer = 3
    setBehavior('pet')
  }
}

function previewLocked() {
  return props.preview
}

function finishSeek() {
  if (ham.goal === 'wheel') {
    ham.state = 'wheel'
    ham.timer = 6.1
    ham.afterWheel=null
    ham.wheelEntry=hamster.position.clone()
    setBehavior('wheel')
  } else if (ham.goal === 'hide') {
    enterDen()
  } else if (ham.goal === 'burrow') {
    enterTunnel()
  } else if (ham.goal === 'food') {
    ham.state = 'eat'
    ham.timer = 2.8
    setBehavior('eat')
    burstHearts('✦')
  } else if (ham.goal === 'water') {
    beginDrink()
  } else if (ham.goal === 'sand') {
    ham.state = 'bath'
    ham.timer = 2.4
    setBehavior('scratch')
    burstHearts('💧')
  } else if (ham.goal === 'hand') {
    ham.state = 'pet'
    ham.timer = 1.6
    setBehavior('pet')
  } else {
    ham.state = 'sniff'
    ham.timer = 1.2
    setBehavior('sniff')
  }
}

let mind=createMind(props.seed)
let pending=null,plan=null,nextQuery=0
watch(()=>props.seed,seed=>{
  if(burrowed())surfaceNow()
  warren=loadBurrow()
  burrow?.set(null)
  settleBedding()
  if(THREE&&tankGroup){restoreBurrow();terrain=createTerrain(props.cage,groundItems());tankGroup.userData.settle?.(groundItems())}
  mind=createMind(seed)
  pending?.abort()
  plan=null
  nextQuery=0
})
function sense(){
  const choices=['walk','rest','sniff','scratch','groom']
  if(findItem('wheel')) choices.push('wheel')
  if(burrowReady()||props.items.some(walkIn)) choices.push('hide')
  if(findItem('foodBowl')?.props?.food) choices.push('food')
  if(findItem('waterBottle')) choices.push('water')
  if(findItem('sandBath')) choices.push('sand')
  if(beddingY()>=12) choices.push('dig')
  return mind.sense(choices,props.trust)
}
// Plan in the background. Never pause rendering or take over a user action.
function planAhead(now){
  if(pending || plan || now<nextQuery || props.preview || props.arrange || document.hidden || props.petMode)return
  const controller=new AbortController()
  pending=controller
  nextQuery=now+6200
  const deadline=window.setTimeout(()=>controller.abort(),6200)
  api('/ai/intent',{method:'POST',body:sense(),signal:controller.signal})
    .then(({data})=>{
      if(controller.signal.aborted || disposed)return
      if(data.choice)plan={choice:data.choice,expires:performance.now()+18000}
      else nextQuery=performance.now()+(data.configured?8000:60000)
    }).catch(()=>{nextQuery=performance.now()+15000})
    .finally(()=>{window.clearTimeout(deadline);if(pending===controller)pending=null})
}
function obstructed(action){
  mind.avoid(action)
  plan=null
  pending?.abort()
  ham.goal=''
  ham.route=null
  ham.state='idle'
  ham.timer=.65
  setBehavior('idle')
}
function chooseIdleAction() {
  if(props.arrange || props.preview){ham.timer=.7;return}
  if(ham.state==='idle' && props.motion!=='reduced' && Math.random()<.3){
    ham.state=['listen','stretch','shake','yawn'][Math.floor(Math.random()*4)]
    ham.timer={listen:1.7,stretch:1.7,shake:.85,yawn:2.3}[ham.state]
    setBehavior(ham.state)
    return
  }
  const input=sense()
  const planned=plan && plan.expires>performance.now() && input.choices.includes(plan.choice)
  const choice=planned?plan.choice:input.choices[0]
  plan=null
  mind.note(choice)
  emit('intent',{choice,mode:planned?'qwen':'local'})
  if((planned || Math.random()<.28) && !bubbleText.value && performance.now()>(ham.nextThought||0)){ham.nextThought=performance.now()+14500;say(thoughts[choice],2400)}
  const wheel = findItem('wheel')
  const bowl = findItem('foodBowl')
  const water = findItem('waterBottle')
  const sand = findItem('sandBath')
  if(choice==='sniff'||choice==='rest'){
    ham.state=choice
    ham.timer=choice==='rest'?4.6:1.65
    setBehavior(choice)
  } else if (choice==='wheel') {

    const spot = wheelSpot(wheel)
    ham.goal = 'wheel'
    ham.toX = spot.x
    ham.toZ = spot.z
    ham.state = 'run'
    ham.timer = 6
    setBehavior('run')
  } else if (choice==='food') {
    ham.goal = 'food'
    ham.toX = bowl.xCm
    ham.toZ = bowl.yCm
    ham.state = 'walk'
    ham.timer = 6
    setBehavior('walk')
  } else if (choice==='water') {
    const spot = drinkSpot(water)
    ham.goal = 'water'
    ham.toX = spot.x
    ham.toZ = spot.z
    ham.state = 'walk'
    ham.timer = 6
    setBehavior('walk')
  } else if (choice==='groom') {
    ham.state = 'groom'
    ham.timer = 3.1
    setBehavior('groom')
  } else if (choice==='scratch') {
    ham.state = 'scratch'
    ham.timer = 2.4
    if (hamster.userData.rig) hamster.userData.rig.scratchSide = Math.random() < 0.5 ? -1 : 1
    setBehavior('scratch')
  } else if (choice==='hide') {
    if(!goHome(false)){mind.avoid('hide');ham.timer=.5}
  } else if (choice==='dig') {
    burrowNow('idle')
  } else if (choice==='sand') {
    ham.goal = 'sand'
    ham.toX = sand.xCm
    ham.toZ = sand.yCm
    ham.state = 'walk'
    ham.timer = 5
    setBehavior('walk')
  } else {
    const next = randomHamsterPoint()
    ham.toX = next.x
    ham.toZ = next.z
    ham.goal = ''
    ham.state = Math.random() < 0.28 ? 'run' : 'walk'
    ham.timer = 4
    setBehavior(ham.state)
  }
}

function updateHamster(dt) {
  if (!hamster) return
  const bed = beddingY()
  const L = props.cage.lengthCm
  const W = props.cage.widthCm
  const now = performance.now()
  liftGround()
  if (props.preview) {
    hamster.position.y=bed
    poseHamster(hamster.userData.rig,'idle',dt,now,props.motion==='reduced')
    layGround(dt)
    return
  }
  if (ham.bubbleUntil && now > ham.bubbleUntil) bubbleText.value = ''
  if (props.celebrate && props.motion !== 'reduced' && now < partyUntil) {
    hamster.position.y = bed + Math.abs(Math.sin(now / 150)) * 0.7
    if (!hamster.userData.rigged) hamster.rotation.y += dt * 2.4
    poseHamster(hamster.userData.rig, 'hop', dt, now, props.motion === 'reduced')
    layGround(dt)
    placeSpeech()
    return
  }
  if (!burrowed()) {hamster.position.y = bed; hamster.rotation.x=0; if (ham.state!=='bath') hamster.rotation.z=0}
  if(!['come','walk','seek','run','flee'].includes(ham.state))ham.route=null
  planAhead(now)
  idleLife()
  updateCrumbs(dt)
  if (props.motion !== 'reduced') reactToHand(now)
  ham.timer -= dt
  if (ham.state === 'come') {
    if (walkToward(dt, 16) || ham.timer <= 0) {
      const close = trustStage(props.trust).id === 'close'
      ham.state = close ? (ham.goal === 'cuddle' ? 'cuddle' : 'pet') : 'hop'
      ham.timer = ham.state === 'cuddle' ? 2.4 : ham.state === 'pet' ? 1.5 : 0.7
      if (ham.state === 'hop') burstHearts()
      if (ham.state === 'cuddle') burstHearts('♥')
      setBehavior(ham.state === 'hop' ? 'come' : ham.state)
    }
  } else if (ham.state === 'hop') {
    hamster.position.y = bed + Math.abs(Math.sin((0.7 - ham.timer) * 14)) * 1.8
    if (ham.timer <= 0) {
      ham.state = 'idle'
      ham.timer = 1.1
      hamster.position.y = bed
      setBehavior('idle')
    }
  } else if (ham.state === 'wheel') {
    const wheel = findItem('wheel')
    if (!wheel || ham.timer <= 0) {
      leaveWheel()
      ham.state = 'idle'
      ham.timer = 1
      setBehavior('idle')
      const next=ham.afterWheel
      ham.afterWheel=null
      next?.()
    } else {
      const track=wheelTrack(wheel)
      if(ham.afterWheel && ham.timer<5.46)ham.timer=Math.min(ham.timer,.64)
      const elapsed=6.1-ham.timer
      const smooth=THREE.MathUtils.smoothstep
      const enter=smooth(elapsed,0,.64), stay=smooth(ham.timer,0,.64)
      const mix=enter*stay
      const entry=ham.wheelEntry||hamster.position
      hamster.position.x=entry.x+(track.x-entry.x)*mix
      hamster.position.z=entry.z+(track.z-entry.z)*mix
      const lift=smooth(Math.min(elapsed,ham.timer),0,.44)
      const hop=props.motion==='reduced'?0:Math.sin(Math.PI*mix)*.65
      hamster.position.y=bed+track.height*lift+hop
      const run=smooth(Math.min(elapsed,ham.timer),.34,1.08)
      const pivot=smooth(Math.min(elapsed,ham.timer),.06,.62)
      ham.yaw=track.yaw+(1-pivot)*(ham.timer<1 ? -Math.PI/2 : Math.PI/2)
      hamster.rotation.z=0
      track.rate=1.3+run*(props.motion==='reduced'?1.1:2.8)
      hamster.userData.rig.track=track
      ham.beltSpeed=run*track.rate*stepLength(hamster.userData.rig)/track.radius
    }
  } else if (ham.state === 'dig') {
    const progress=1-ham.timer/ham.diveTime
    const move=divePose(progress,ham.depth,hamster.scale.x,props.motion==='reduced')
    const x=ham.entry.x+move.forward*Math.sin(ham.yaw),z=ham.entry.z+move.forward*Math.cos(ham.yaw)
    if(props.items.every(item=>item.dying||item.layer==='zone'||clearance(x,z,item)>7.5*hamster.scale.x)){
      hamster.position.x=x;hamster.position.z=z
    }
    hamster.position.y=bed+move.y
    hamster.rotation.x=move.pitch
    hamster.rotation.z=move.bank
    if(progress<.66&&Math.random()<.13&&props.motion!=='reduced')puffCrumbs()
    if (ham.timer <= 0) {
      ham.state = 'burrow'
      ham.timer = ham.burrowReason === 'hide' ? 5.4 : 4.6
      hamster.position.y = bed - ham.depth
      showMound(true)
      setBehavior('burrow')
      say(ham.burrowReason === 'hide' ? '鑽進厚墊料躲起來了 🕳️' : '躲在墊料裡探頭偷看 👀')
    }
  } else if (ham.state === 'burrow') {
    hamster.position.y = bed - ham.depth
    showMound(true)
    if (ham.timer <= 0) popOut()
  } else if (ham.state === 'peek') {
    const p = Math.min(1,1-ham.timer/ham.exitDuration)
    const pose=surfacePose(p,ham.exitDepth,hamster.scale.x)
    hamster.userData.rig.exitPose=pose
    const forward=props.motion==='reduced'?pose.forward*.35:pose.forward
    hamster.position.set(ham.exitStart.x+forward*Math.sin(ham.exitYaw),
      bed+pose.y,ham.exitStart.z+forward*Math.cos(ham.exitYaw))
    hamster.rotation.x=pose.pitch
    ham.yaw=ham.exitYaw
    if (burrowMound) burrowMound.scale.setScalar(pose.rim)
    if (p===1) {
      showMound(false)
      burrowMound?.scale.setScalar(1)
      hamster.rotation.x=0
      ham.state='idle'
      ham.timer=1
      setBehavior('idle')
      const after=ham.afterExit
      ham.afterExit=null
      after?.()
    }
  } else if (ham.state === 'hide' || ham.state === 'rest') {
    hamster.position.y = bed
    if (ham.timer <= 0) {
      ham.state = 'idle'
      ham.timer = 0.8
      setBehavior('idle')
    }
  } else if (ham.state === 'den') {
    updateDen(dt)
  } else if (ham.state === 'tunnel') {
    updateTunnel(dt)
  } else if (ham.state === 'startle') {
    if (ham.timer <= 0) runForCover()
  } else if (ham.state === 'cuddle') {
    if (ham.timer <= 0) {
      ham.state = 'idle'
      ham.timer = 0.9
      setBehavior('idle')
    }
  } else if (ham.state === 'groom' || ham.state === 'scratch' || ham.state === 'eat' || ham.state === 'drink' || ham.state === 'drinkDish' || ham.state === 'pet') {
    if (ham.state === 'pet' && ham.handOn) faceToward(ham.handX, ham.handZ)
    else if (ham.state === 'drink' || ham.state === 'drinkDish') {
      const water = findItem('waterBottle')
      if (water) faceToward(water.xCm, water.yCm)
    }
    if (ham.state === 'eat' || ham.state === 'drink' || ham.state === 'drinkDish') pulseCareFx(ham.state === 'eat' ? 'eat' : 'drink', now)
    if (ham.timer <= 0 && ham.state==='eat' && burrowReady() && warren.stash<18 && Math.random()<.65 && startTunnel('store')) {
      // Off to the larder with full cheeks.
    } else if (ham.timer <= 0) {
      const afterPet = ham.state === 'pet' && trustStage(props.trust).id === 'close' && Math.random() < 0.55
      ham.state = afterPet ? 'groom' : 'idle'
      ham.timer = afterPet ? 2.1 : 0.8
      setBehavior(ham.state)
    }
  } else if (ham.state === 'bath') {
    if (ham.timer <= 0) {
      ham.state = 'idle'
      ham.timer = 1
      hamster.rotation.z = 0
      setBehavior('idle')
    } else {
      hamster.rotation.z = Math.sin(now / 140) * 0.35
      hamster.position.y = bed + 0.4 + Math.abs(Math.sin(now / 120)) * 0.3
    }
  } else if (ham.state === 'walk' || ham.state === 'seek' || ham.state === 'run' || ham.state === 'flee') {
    const speed = ham.state === 'flee' ? 30 : ham.state === 'run' ? 18 : ham.state === 'seek' ? 11 : 7.5
    const arrived=walkToward(dt,speed)
    if (arrived || ham.timer <= 0) {
      if(!arrived){ham.goal='';ham.route=null}
      if (ham.state === 'flee') {
        if(ham.goal==='hide')enterDen()
        else if(ham.goal==='burrow')enterTunnel()
        else{ham.state='idle';ham.timer=1.2;setBehavior('startle')}
      } else if (ham.goal) finishSeek()
      else {
        ham.state = 'sniff'
        ham.timer = 1.1
        setBehavior('sniff')
      }
    }
  } else if (ham.state === 'sniff') {
    ham.sniff += dt
    if (ham.goal === 'hand' && ham.handOn) faceToward(ham.handX, ham.handZ)
    if (ham.timer <= 0) {
      if (ham.goal==='hand' && !ham.stroking && trustStage(props.trust).id==='familiar' && Math.random()<.35 && goHome(true)) say('今天先這樣，我回窩裡囉。')
      else if (props.petMode && trustStage(props.trust).id === 'familiar') {
        ham.state = 'pet'
        ham.timer = 1.3
        setBehavior('pet')
      } else {
        ham.state = 'idle'
        ham.timer = 0.7 + Math.random() * 1.1
        setBehavior('idle')
      }
    }
  } else if (ham.timer <= 0) {
    chooseIdleAction()
  }
  if (hamster.userData.rigged) {
    hamster.rotation.y = lerpAngle(hamster.rotation.y, ham.yaw, 1 - Math.exp(-dt * 9.2))
    hamster.userData.rig.lookTurn = .34*Math.sin(ham.yaw-hamster.rotation.y)
    poseHamster(hamster.userData.rig, burrowed()&&ham.pose||ham.state, dt, now, props.motion === 'reduced')
    if(hamster.userData.rig.contact && ['scratch','groom','eat'].includes(ham.state)){
      obstructed(ham.state==='eat'?'food':ham.state)
    }
  }
  if (ham.state !== 'bath' && !hamster.userData.rigged) hamster.rotation.z *= 0.85
  keepHamsterInside()
  layGround(dt)
  spinWheels(dt)
  updateCareFx(dt)
  placeSpeech()
}

function keepHamsterInside(){
  if(!hamster||props.preview)return
  const {lengthCm:L,widthCm:W}=props.cage
  const scale=hamster.scale.x
  const a=hamster.rotation.y
  const side=4.25*scale,nose=8.15*scale
  const x=Math.min(L/2,Math.hypot(side*Math.cos(a),nose*Math.sin(a))+.3)
  const z=Math.min(W/2,Math.hypot(side*Math.sin(a),nose*Math.cos(a))+.3)
  hamster.position.x=THREE.MathUtils.clamp(hamster.position.x,x,L-x)
  hamster.position.z=THREE.MathUtils.clamp(hamster.position.z,z,W-z)
}
function placeSpeech() {
  if(background||(!props.speech&&!bubbleText.value&&!hearts.value.length))return
  if (!hamster || !camera || !host.value || !renderer) return
  const mark = hamster.position.clone()
  mark.y += 10.4 * (hamster.scale.x || 1)
  mark.project(camera)
  const rect = renderer.domElement.getBoundingClientRect()
  const hostRect = host.value.getBoundingClientRect()
  const px = rect.left + (mark.x * 0.5 + 0.5) * rect.width - hostRect.left
  const py = rect.top + (-mark.y * 0.5 + 0.5) * rect.height - hostRect.top
  speechStyle.value = {
    left: `${Math.min(hostRect.width - 24, Math.max(24, px))}px`,
    top: `${Math.min(hostRect.height - 24, Math.max(18, py))}px`,
  }
}

let publishedAt=-Infinity
function publish(now) {
  if(!dragging && now-publishedAt<100)return
  publishedAt=now
  const el = host.value
  if (!el || !renderer || !camera) return
  el.dataset.ready = '1'
  el.dataset.bed = beddingY().toFixed(2)
  el.dataset.mode = props.mode
  const group = selectedGroup()
  if (!group) {
    delete el.dataset.selx
    delete el.dataset.sely
    delete el.dataset.itemy
    delete el.dataset.foot
    delete el.dataset.contact
  } else {
    const item = props.items.find((entry) => entry.uid === props.selectedId)
    const span = group.userData.span || { h: 6 }
    const projected = group.position.clone()
    projected.y += Math.max(span.h || 6, 4) * 0.45
    projected.project(camera)
    const rect = renderer.domElement.getBoundingClientRect()
    el.dataset.selx = String(Math.round(rect.left + (projected.x * 0.5 + 0.5) * rect.width))
    el.dataset.sely = String(Math.round(rect.top + (-projected.y * 0.5 + 0.5) * rect.height))
    el.dataset.itemy = group.position.y.toFixed(2)
    el.dataset.foot = (group.position.y - beddingY()).toFixed(2)
    el.dataset.contact = item?.props?.supportId ? 'platform' : item?.props?.elevationCm ? 'raised' :
      item?.type==='waterBottle' && item.props?.style!=='water-ceramic-dish' ? 'wall' : 'bedding'
  }
  if (hamster) {
    const mark = hamster.position.clone()
    mark.y += 4
    mark.project(camera)
    const rect = renderer.domElement.getBoundingClientRect()
    const px = rect.left + (mark.x * 0.5 + 0.5) * rect.width
    const py = rect.top + (-mark.y * 0.5 + 0.5) * rect.height
    el.dataset.hamx = String(Math.min(1, Math.max(0, px / window.innerWidth)))
    el.dataset.hamy = String(Math.min(1, Math.max(0, py / window.innerHeight)))
    el.dataset.behavior = ham.state
    el.dataset.yaw = ham.yaw.toFixed(3)
  }
}

function followClose(dt) {
  if (props.preview || activeView !== 'close' || userMoved || !camera || !controls || !hamster || !THREE) return
  const desired = new THREE.Vector3(hamster.position.x, (ham.state==='tunnel'?hamster.position.y:beddingY()) + 3.8*hamster.scale.x, hamster.position.z + .6*hamster.scale.x)
  const delta = desired.sub(controls.target)
  if (delta.lengthSq() < 0.0004) return
  delta.multiplyScalar(1-Math.exp(-9*dt))
  controls.target.add(delta)
  camera.position.add(delta)
}

// Off screen, advance behaviour, AI, contacts and gait without submitting
// WebGL work or reading layout from the detached canvas.
function backgroundStep(){
  if(disposed||!background)return
  const now=performance.now()
  const dt=Math.max(0,Math.min(.25,(now-(clock.last||now))/1000))
  clock.last=now
  if(!props.preview){
    if(hamster?.userData.rig)hamster.userData.rig.offscreen=true
    updateMotion(dt)
    updateHamster(dt)
  }
  backgroundTimer=window.setTimeout(backgroundStep,100)
}
let loopReady=false
onDeactivated(()=>{
  background=true
  cancelAnimationFrame(frame)
  onLeave()
  if(loopReady)backgroundTimer=window.setTimeout(backgroundStep,120)
})
onActivated(()=>{
  if(!background)return
  background=false
  window.clearTimeout(backgroundTimer)
  if(!loopReady||disposed)return
  // The animal may have crossed the cage during a visit to another page.
  if(activeView==='close' && !userMoved && hamster && controls && camera && !props.preview){
    const desired=new THREE.Vector3(hamster.position.x,beddingY()+3.8*hamster.scale.x,hamster.position.z+.6*hamster.scale.x)
    camera.position.add(desired.clone().sub(controls.target))
    controls.target.copy(desired)
  }
  clock.last=performance.now()
  frame=requestAnimationFrame(now=>{onResize();loop(now)})
})
function loop(now) {
  if (disposed || background) return
  const dt = Math.max(0,Math.min((now - (clock.last || now)) / 1000, 0.065))
  clock.last = now
  if(hamster?.userData.rig)hamster.userData.rig.offscreen=false
  controls?.update()
  clampTarget()
  updateHelpers()
  updateMotion(dt)
  updateHamster(dt)
  followClose(dt)
  const rails=tankGroup?.userData.rails
  if(rails && camera && controls){
    const dx=camera.position.x-controls.target.x, dz=camera.position.z-controls.target.z
    const dist=Math.hypot(dx,dz,camera.position.y-controls.target.y)||1
    ;[-dz,dz,-dx,dx].forEach((toward,i)=>{
      const fade=THREE.MathUtils.smoothstep(toward/dist,.44,.76)
      rails[i].material.opacity=(rails[i].userData.edgeOpacity??1)*(1-.93*fade)
    })
  }
  if(hamster?.userData.coat){
    const far=camera.position.distanceTo(hamster.position)/hamster.scale.x
    hamster.userData.coat.detail(22-far*.07)
  }
  publish(now)
  renderer?.render(scene, camera)
  frame = requestAnimationFrame(loop)
}

function arrow(color, axis) {
  const g = new THREE.Group()
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1, 8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
  )
  const head = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.32, 10),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
  )
  if (axis === 'x') {
    shaft.rotation.z = Math.PI / 2
    shaft.position.x = 0.5
    head.rotation.z = -Math.PI / 2
    head.position.x = 1.1
  } else {
    shaft.rotation.x = Math.PI / 2
    shaft.position.z = 0.5
    head.rotation.x = Math.PI / 2
    head.position.z = 1.1
  }
  g.add(shaft, head)
  return g
}

async function init() {
  THREE = await import('three')
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js')
  if (disposed || !host.value) return
  const width = host.value.clientWidth || 360
  const height = Math.max(host.value.clientHeight || 0, 220)
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(38, width / height, 0.4, 4000)
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = mobileGpu() ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  renderer.setPixelRatio(pixelCap())
  renderer.setSize(width, height, false)
  host.value.appendChild(renderer.domElement)
  try {
    await preloadHabitat(THREE, renderer,props.items)
    applyStudioEnvironment(scene)
  } catch (err) {
    console.error(err)
  }
  if (disposed || !host.value) return
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.maxPolarAngle = Math.PI * 0.49
  controls.minPolarAngle = 0.06
  controls.enableZoom = true
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }
  controls.addEventListener('start', () => { userMoved = true })
  scene.add(new THREE.AmbientLight(0xfff4e6, 0.22))
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0xe0c6af, .88))
  const fill = new THREE.DirectionalLight(0xfffaf4, .82)
  fill.position.set(-40, 36, 18)
  scene.add(fill)
  const rim = new THREE.DirectionalLight(0xffe5c2, .88)
  rim.position.set(18, 28, -36)
  scene.add(rim)
  sun = new THREE.DirectionalLight(0xfff2dd, 1.85)
  sun.castShadow = true
  const shadowRes = mobileGpu() ? 768 : 1536
  sun.shadow.mapSize.set(shadowRes, shadowRes)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.06
  scene.add(sun)
  scene.add(sun.target)
  applyBackground()
  themeObserver = new MutationObserver(applyBackground)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  itemGroup = new THREE.Group()
  scene.add(itemGroup)
  await rebuildHamster()
  if (disposed) return
  outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0x2f6b45 }),
  )
  outline.visible = false
  scene.add(outline)
  handle = new THREE.Group()
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.08, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xc4844a, emissive: 0xc4844a, emissiveIntensity: 0.25, roughness: 0.4 }),
  )
  ring.rotation.x = -Math.PI / 2
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff6ea }),
  )
  knob.position.set(1, 0, 0)
  handle.add(ring, knob)
  handle.visible = false
  scene.add(handle)
  moveGizmo = new THREE.Group()
  moveGizmo.add(arrow(0xd2654a, 'x'), arrow(0x3d7ea6, 'z'))
  moveGizmo.visible = false
  scene.add(moveGizmo)
  scaleGizmo = new THREE.Group()
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.35 }),
    )
    cube.position.set(x, 0.2, z)
    scaleGizmo.add(cube)
  }
  scaleGizmo.visible = false
  scene.add(scaleGizmo)
  ghost = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.5, 32),
    new THREE.MeshBasicMaterial({ color: 0x2f7d4a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  )
  ghost.rotation.x = -Math.PI / 2
  ghost.visible = false
  scene.add(ghost)
  raycaster = new THREE.Raycaster()
  pointer = new THREE.Vector2()
  plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  buildCage()
  for (const child of [...itemGroup.children]) {
    child.removeFromParent()
    disposeObject(child)
  }
  syncItems()
  onResize()
  renderer.render(scene, camera)
  sceneReady = true
  // Decorative room assets need not block the first usable frame.
  if(!navigator.connection?.saveData){
    window.setTimeout(async()=>{
      for(const id of ['duck','plant']){
        if(disposed)return
        await getModel(id)
      }
      if(!disposed)buildRoomScene()
    },1800)
  }
  loadLeaving.value = true
  emit('ready')
  window.clearTimeout(loadTimer)
  loadTimer = window.setTimeout(() => {
    loading.value = false
    loadLeaving.value = false
  }, 180)
  renderer.domElement.addEventListener('contextmenu', onContext)
  renderer.domElement.addEventListener('pointerleave', onLeave)
  renderer.domElement.addEventListener('pointerdown', onDown, true)
  renderer.domElement.addEventListener('dblclick', onDbl)
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false })
  host.value.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  window.addEventListener('blur', onUp)
  resizeObserver = new ResizeObserver(() => onResize())
  resizeObserver.observe(host.value)
  loopReady=true
  if(background)backgroundStep()
  else loop(performance.now())
}

watch(() => [props.cage.lengthCm, props.cage.widthCm, props.cage.heightCm, props.cage.beddingDepthCm, props.cage.cageType,
  props.cage.woodDepthCm,props.cage.paperDepthCm,props.cage.woodPercent,props.cage.paperPellets,props.cage.paperColor], () => {
  if(burrowMound){burrowMound.removeFromParent();disposeObject(burrowMound);burrowMound=null}
  buildCage()
  syncItems()
})
watch(() => props.items, () => { ham.route=null;syncItems() }, { deep: true })
watch(() => [props.badIds, props.selectedId], () => syncItems())
watch(() => props.coat, rebuildHamster)
watch(() => props.growthPct, pct => {
  if(!hamster?.userData.malt)return
  hamster.scale.setScalar(hamster.userData.look.scale*sizeAt(pct))
  hamster.userData.stage=growthStage(pct)
  ham.route=null
  keepHamsterInside()
})
watch(() => props.preview, on => { if(sceneReady) view(on?'close':'persp') })
watch(() => [props.bg,props.festive], () => {
  buildRoomScene()
})
watch(() => props.celebrate, (on) => {
  if (on) partyUntil = performance.now() + 1800
})
watch(() => props.petMode, (on) => {
  if (controls) controls.enabled = !on
  if (!on) {
    hand.value.visible = false
    hand.value.stroking = false
    ham.handOn = false
    ham.stroking = false
  }
})

onMounted(init)
onUnmounted(() => {
  disposed = true
  window.clearTimeout(backgroundTimer)
  pending?.abort()
  window.clearTimeout(loadTimer)
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onUp)
  window.removeEventListener('blur', onUp)
  renderer?.domElement?.removeEventListener('contextmenu', onContext)
  renderer?.domElement?.removeEventListener('pointerleave', onLeave)
  renderer?.domElement?.removeEventListener('pointerdown', onDown, true)
  renderer?.domElement?.removeEventListener('dblclick', onDbl)
  renderer?.domElement?.removeEventListener('wheel', onWheel)
  host.value?.removeEventListener('wheel', onWheel)
  themeObserver?.disconnect()
  controls?.dispose()
  if (careFxGroup) {
    careFxGroup.removeFromParent()
    disposeObject(careFxGroup)
    careFxGroup = null
  }
  disposeObject(scene)
  scene?.environment?.dispose?.()
  renderer?.dispose()
})
</script>

<template>
  <div ref="host" class="studio" :class="{ 'pet-mode': petMode }">
    <div v-if="loading" class="habitat-load" :class="{ out: loadLeaving }" role="status" aria-live="polite">
      <i class="habitat-load-spin" aria-hidden="true" />
      <p>正在準備鼠窩與鼠寶…</p>
    </div>
    <p v-if="bubbleText" class="ham-speech" :style="speechStyle">{{ bubbleText }}</p>
    <p v-else-if="speech" class="ham-speech" :style="speechStyle">{{ speech }}</p>
    <p v-if="statusText && !bubbleText && !speech && !preview && !arrange" class="ham-status">{{ statusText }}</p>
    <span
      v-for="heart in hearts"
      :key="heart.id"
      class="ham-heart"
      :style="{ ...speechStyle, animationDelay: `${heart.delay}ms`, marginLeft: `${heart.x - 52}px` }"
    >{{ heart.glyph || '♥' }}</span>
    <div
      v-if="hand.visible"
      class="pet-hand"
      :class="{ stroking: hand.stroking }"
      :style="{ left: `${hand.x}px`, top: `${hand.y}px`, transform: `translate(-28%, -18%) rotate(${hand.tilt}deg)` }"
      aria-hidden="true"
    >
      <svg viewBox="0 0 72 78" width="62" height="68">
        <path d="M30 10c3.2 0 5.4 2.2 5.4 6.2V32h2.2V14.4c0-3.2 2.2-5.4 5.2-5.4s5.2 2.2 5.2 5.4V34h2.2V20.2c0-3.1 2.1-5.2 5-5.2s5 2.1 5 5.2v24.4c0 11.2-7.6 20.2-19.4 20.2h-6.2C24.2 64.8 16.6 58 14.4 49.2l-4.2-12.4c-1.1-3.2 1-6.2 4.2-6.2 2.2 0 4.1 1.2 5.1 3.2l3.1 7.4V16.2C22.6 12.2 25.2 10 30 10z" fill="#f7d7bc" stroke="#b87545" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 46c3.4 1.6 8.2 1.8 12.4.2" fill="none" stroke="#e7a3b0" stroke-width="2" stroke-linecap="round"/>
        <circle cx="27" cy="42" r="2.4" fill="#efb0b8"/>
      </svg>
    </div>
  </div>
  <Teleport to="body">
    <p v-if="arrange && hoverBed" class="bed-tip" :style="{ left: tipX + 'px', top: tipY + 'px' }">
      墊料深度 {{ cage.beddingDepthCm }} cm。用品站在這層表面上。
    </p>
  </Teleport>
</template>
