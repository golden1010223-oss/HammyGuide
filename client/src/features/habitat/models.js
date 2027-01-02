import {monthSize} from '@shared/habitat/growth.js'
import {makeBirch} from './birch.js'
import {isCraft,makeCraft} from './crafts.js'
import {fillBedding} from './bedding.js'
import { measureTrack, prepareWheel } from './wheel.js'
/** Cute vinyl-toy habitat props. Local y = 0 is the contact point on the bedding. */

import { styleForItem } from '@shared/habitat/supplies.js'
import { MODEL_OF, assetsReady, cloneModel, ensureUv2, fitInside, groundModel, oakMaterial, sandMaterial } from './assets.js'

export function disposeObject(root) {
  if (!root) return
  const geos = new Set()
  const mats = new Set()
  root.traverse((node) => {
    if (node.isSkinnedMesh) node.skeleton?.dispose()
    if (node.userData?.shared) {
      if (node.userData.ownedGeometry && node.geometry && !geos.has(node.geometry)) {
        geos.add(node.geometry)
        node.geometry.dispose()
      }
      const owned = Array.isArray(node.material) ? node.material : node.material ? [node.material] : []
      if (node.userData.ownedMaterial) {
        for (const material of owned) {
          if (!material || mats.has(material)) continue
          mats.add(material)
          material.dispose()
        }
      }
      return
    }
    if (node.geometry && !geos.has(node.geometry)) {
      geos.add(node.geometry)
      node.geometry.dispose()
    }
    const list = Array.isArray(node.material) ? node.material : node.material ? [node.material] : []
    for (const material of list) {
      if (!material || mats.has(material)) continue
      mats.add(material)
      if (!material.map?.userData?.shared) material.map?.dispose()
      material.dispose()
    }
  })
}

function standard(THREE, color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04, ...extra })
}

function vinyl(THREE, color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.42,
    clearcoatRoughness: 0.35,
    ...extra,
  })
}

function mesh(THREE, geometry, color, extra) {
  const { physical, ...rest } = extra || {}
  const node = new THREE.Mesh(geometry, physical ? vinyl(THREE, color, rest) : standard(THREE, color, rest))
  node.castShadow = true
  node.receiveShadow = true
  return node
}

function gloss(THREE, geometry, color, extra = {}) {
  return mesh(THREE, geometry, color, { physical: true, ...extra })
}

export const ROOM_BACKGROUNDS = [
  { id: 'cream', label: '奶油白', wall: 0xf6efe4, floor: 0xe7d3b8 },
  { id: 'apricot', label: '暖杏色', wall: 0xf0d7b8, floor: 0xe0c09a },
  { id: 'sage', label: '鼠尾草綠', wall: 0xc5d4c0, floor: 0xd5c4a8 },
  { id: 'peach', label: '蜜桃粉', wall: 0xf3d0c8, floor: 0xe6c8b4 },
  { id: 'night', label: '夜間深藍', wall: 0x1a2740, floor: 0x243044 },
]

export const BOWL_FOODS = [
  { id: 'pellets', label: '顆粒飼料', note: '主食' },
  { id: 'cucumber', label: '小黃瓜', note: '少量蔬果' },
  { id: 'egg', label: '水煮蛋', note: '偶爾一小塊' },
  { id: 'carrot', label: '紅蘿蔔', note: '少量' },
  { id: 'sunflower', label: '葵花籽零食', note: '只能極少量' },
]

function setFoodVisible(root, food) {
  const showSeeds = food === 'pellets' || food === 'sunflower'
  root.traverse((node) => {
    if (node.name === 'seed_mound' || node.name?.startsWith('seeds_')) node.visible = !!food && showSeeds
  })
}

function buildV3Prop(THREE, item, style) {
  const model = assetsReady() ? cloneModel(MODEL_OF[style.id]||style.id) : null
  if (!model) return null
  const group = new THREE.Group()
  // Give the mushroom doorway more clearance without enlarging its cap or footprint.
  if(style.id==='hideout-mushroom'){
    for(const name of ['stem','interior'])model.getObjectByName(name)?.scale.multiply(new THREE.Vector3(1.26,1,1.12))
  }
  // The liner shares its radius with the bark. Draw it in slightly so they never flicker.
  if(style.id==='hideout-cork-tunnel'){
    const liner=model.getObjectByName('wood_inner')
    if(liner){liner.scale.set(1,.95,.95);liner.position.y+=.056*.05;liner.material.side=THREE.DoubleSide}
  }
  if(style.id==='wheel-peach-large'){
    // Keep the grey and wooden parts, and turn only the mint plastic to peach.
    model.traverse(n=>{
      if(!n.isMesh||Array.isArray(n.material))return
      const hsl=n.material.color.getHSL({})
      if(hsl.s<.06||hsl.h<.2)return
      n.material=n.material.clone();n.material.color.set(0xf0b49a);n.userData.ownedMaterial=true
    })
  }
  groundModel(model, style.id==='wheel-peach-large' ? 123 : style.sourceSize ? 100*style.wCm/style.sourceSize.wCm : 100)
  if (item.type === 'wheel') {
    // Preserve older saves which scaled the whole prop.
    prepareWheel(THREE,model,(item.scale||1)===1 ? item.props?.diameterCm : 19)
    group.userData.track=measureTrack(THREE,model)
  }
  if (item.type === 'foodBowl') {
    const foods=Array.isArray(item.props?.foods)?item.props.foods.slice(0,4):[item.props?.food].filter(Boolean)
    setFoodVisible(model,foods.includes('pellets')?'pellets':null)
    const extras=foods.filter(k=>k!=='pellets')
    extras.forEach((id,i)=>{
      const bits=new THREE.Group(),n=extras.length,angle=2*Math.PI*i/n
      const r=n===1?0:1.51,scale=n===1?.88:.58
      addFoodBits(THREE,bits,id,2.5)
      bits.scale.setScalar(scale)
      bits.position.set(r*Math.cos(angle),(foods.includes('pellets')?3.36:2.84)-1.55*scale,r*Math.sin(angle))
      group.add(bits)
    })
  }
  group.add(model)
  group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group)
  const size = box.getSize(new THREE.Vector3())
  group.userData.span = {
    w: Math.max(size.x, item.wCm || 4),
    d: Math.max(size.z, item.dCm || 4),
    h: Math.max(size.y, 3),
  }
  return group
}

function craftProp(THREE,item,style){
  const group=makeCraft(THREE,style)
  if(item.type==='foodBowl'){
    const foods=Array.isArray(item.props?.foods)?item.props.foods.slice(0,4):[item.props?.food].filter(Boolean)
    foods.forEach((id,i)=>{
      const bits=new THREE.Group(),n=foods.length,a=2*Math.PI*i/n,r=n===1?0:1.75,s=n===1?1.05:.62
      addFoodBits(THREE,bits,id,2.5)
      bits.scale.setScalar(s);bits.position.set(r*Math.cos(a),1.75-1.55*s,r*Math.sin(a))
      group.add(bits)
    })
  }
  return group
}

export function buildProp(THREE, item) {
  const style = styleForItem(item)
  if (style) {
    const styled = isCraft(style.id) ? craftProp(THREE,item,style) : style.id.startsWith('birch-') ? makeBirch(THREE,style) : buildV3Prop(THREE, item, style)
    if (styled) {
      styled.userData.uid = item.uid
      styled.userData.type = item.type
      styled.userData.style = style.id
      return styled
    }
  }
  const builders = {
    wheel: buildWheel,
    hide: buildHide,
    multiChamber: buildChambers,
    sandBath: buildSand,
    waterBottle: buildBottle,
    foodBowl: buildBowl,
    bridge: buildBridge,
    tunnel: buildTunnel,
    chew: buildChew,
    digZone: buildDig,
    forageZone: buildForage,
    plant: buildPlant,
    plasticTube: buildTube,
    hamsterBall: buildBall,
  }
  const group = (builders[item.type] || buildHide)(THREE, item)
  if (item.type !== 'tunnel') {
    group.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(group)
    if (box.min.y < -0.02) {
      const lift = -box.min.y
      group.children.forEach((child) => { child.position.y += lift })
    }
  }
  group.userData.uid = item.uid
  group.userData.type = item.type
  if (!group.userData.span) {
    group.userData.span = {
      w: item.wCm,
      d: item.dCm,
      h: Math.max(item.hCm || 0, 4),
    }
  }
  return group
}

function woodMesh(THREE, geometry, fallback) {
  ensureUv2(geometry)
  const oak = oakMaterial()
  if (oak?.map) {
    oak.map = oak.map.clone()
    oak.normalMap = oak.normalMap.clone()
    oak.roughnessMap = oak.roughnessMap.clone()
    oak.map.userData = {}
    oak.normalMap.userData = {}
    oak.roughnessMap.userData = {}
    oak.map.repeat.set(2.4, 2.4)
    oak.normalMap.repeat.set(2.4, 2.4)
    oak.roughnessMap.repeat.set(2.4, 2.4)
  }
  const material = oak || standard(THREE, fallback, { roughness: 0.62 })
  const node = new THREE.Mesh(geometry, material)
  node.castShadow = true
  node.receiveShadow = true
  return node
}

function buildWheel(THREE, item) {
  const g = new THREE.Group()
  const diameter = Math.max(Number(item.props?.diameterCm) || Number(item.wCm) || 30, 8)
  const radius = diameter / 2
  const track = Math.max(Number(item.dCm) || 10, 8)
  const axleY = radius + 2.4
  const wood = 0xc48a52
  const acrylic = 0xf7fbff

  const foot = woodMesh(THREE, new THREE.CylinderGeometry(diameter * 0.2, diameter * 0.24, 1.15, 28), 0xb57a45)
  foot.scale.set(1.35, 1, 0.72)
  foot.position.y = 0.58

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-diameter * 0.28, 1.1, -track * 0.08),
    new THREE.Vector3(-diameter * 0.2, axleY * 0.42, -track * 0.22),
    new THREE.Vector3(-diameter * 0.08, axleY - 0.4, -track * 0.16),
  ])
  const left = woodMesh(THREE, new THREE.TubeGeometry(curve, 18, 0.48, 10, false), wood)
  const curveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(diameter * 0.28, 1.1, -track * 0.08),
    new THREE.Vector3(diameter * 0.2, axleY * 0.42, -track * 0.22),
    new THREE.Vector3(diameter * 0.08, axleY - 0.4, -track * 0.16),
  ])
  const right = woodMesh(THREE, new THREE.TubeGeometry(curveR, 18, 0.48, 10, false), wood)

  const axle = mesh(THREE, new THREE.CylinderGeometry(0.32, 0.32, track * 0.42, 16), 0xd5dde4, { metalness: 0.55, roughness: 0.22 })
  axle.rotation.x = Math.PI / 2
  axle.position.y = axleY

  const spinner = new THREE.Group()
  spinner.position.y = axleY
  spinner.userData.spin = 'z'

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, track * 0.72, 48, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: acrylic,
      transparent: true,
      opacity: 0.28,
      roughness: 0.04,
      metalness: 0,
      transmission: 0.86,
      thickness: 0.55,
      ior: 1.45,
      side: THREE.DoubleSide,
    }),
  )
  drum.rotation.x = Math.PI / 2
  drum.castShadow = true

  const back = gloss(THREE, new THREE.CircleGeometry(radius * 0.9, 48), 0xfff4e4, { roughness: 0.28 })
  back.position.z = -track * 0.36

  const outer = gloss(THREE, new THREE.TorusGeometry(radius * 0.94, 0.62, 16, 64), 0xe7b07a, { roughness: 0.32 })
  const innerRim = gloss(THREE, new THREE.TorusGeometry(radius * 0.86, 0.22, 12, 56), 0xf6d7b4, { roughness: 0.36 })
  innerRim.position.z = track * 0.34

  for (let i = 0; i < 18; i += 1) {
    const rib = gloss(THREE, new THREE.BoxGeometry(0.18, radius * 0.16, track * 0.62), 0xf3e2cc, { roughness: 0.5 })
    const a = (i / 18) * Math.PI * 2
    rib.position.set(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78, 0)
    rib.rotation.z = a
    spinner.add(rib)
  }

  const hub = gloss(THREE, new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, 0.7, 24), 0xf2b7c4, { roughness: 0.28 })
  hub.rotation.x = Math.PI / 2
  hub.position.z = track * 0.02
  const hubDot = gloss(THREE, new THREE.SphereGeometry(radius * 0.07, 16, 12), 0xfff6ea, { roughness: 0.3 })
  hubDot.position.z = track * 0.08

  spinner.add(back, drum, outer, innerRim, hub, hubDot)
  g.add(foot, left, right, axle, spinner)
  g.userData.span = { w: item.wCm, d: item.dCm, h: axleY + radius * 0.98 }
  return g
}

function cabin(THREE, w, d, h, bodyColor, roofColor) {
  const g = new THREE.Group()
  const bodyH = h * 0.5
  const body = gloss(THREE, new THREE.CylinderGeometry(Math.min(w, d) * 0.42, Math.min(w, d) * 0.44, bodyH, 28), bodyColor, { roughness: 0.46 })
  body.scale.set(w / Math.min(w, d) * 0.92, 1, d / Math.min(w, d) * 0.86)
  body.position.y = bodyH / 2
  const shoulder = gloss(THREE, new THREE.SphereGeometry(Math.min(w, d) * 0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), bodyColor, { roughness: 0.46 })
  shoulder.scale.set(w / Math.min(w, d) * 0.92, 0.42, d / Math.min(w, d) * 0.86)
  shoulder.position.y = bodyH

  const roofL = gloss(THREE, new THREE.BoxGeometry(w * 0.62, 0.55, d * 0.92), roofColor, { roughness: 0.42 })
  roofL.position.set(-w * 0.16, bodyH + h * 0.16, 0)
  roofL.rotation.z = 0.48
  const roofR = roofL.clone()
  roofR.position.x = w * 0.16
  roofR.rotation.z = -0.48
  const ridge = gloss(THREE, new THREE.CapsuleGeometry(0.28, d * 0.7, 4, 8), 0xf0d2ae, { roughness: 0.4 })
  ridge.rotation.x = Math.PI / 2
  ridge.position.y = bodyH + h * 0.3

  const eave = gloss(THREE, new THREE.TorusGeometry(Math.min(w, d) * 0.4, 0.28, 10, 28), 0xf0d2ae, { roughness: 0.4 })
  eave.rotation.x = Math.PI / 2
  eave.scale.set((w / Math.min(w, d)) * 1.02, (d / Math.min(w, d)) * 0.96, 1)
  eave.position.y = bodyH + 0.15

  const earL = gloss(THREE, new THREE.SphereGeometry(Math.min(w, d) * 0.08, 14, 12), roofColor, { roughness: 0.44 })
  earL.scale.set(1, 1.15, 0.55)
  earL.position.set(-w * 0.16, bodyH + h * 0.28, 0)
  const earR = earL.clone()
  earR.position.x = w * 0.16

  const doorR = Math.min(w * 0.15, bodyH * 0.36)
  const opening = mesh(THREE, new THREE.CircleGeometry(doorR, 28), 0x24160f, { roughness: 0.96 })
  opening.position.set(0, doorR + 0.55, d * 0.4)
  const throat = mesh(THREE, new THREE.CylinderGeometry(doorR * 0.9, doorR * 0.9, d * 0.34, 22, 1, true), 0x3a261c, { roughness: 0.92, side: THREE.DoubleSide })
  throat.rotation.x = Math.PI / 2
  throat.position.set(0, doorR + 0.55, d * 0.24)
  const arch = gloss(THREE, new THREE.TorusGeometry(doorR + 0.12, 0.26, 10, 28, Math.PI), 0xf3e0c4, { roughness: 0.4 })
  arch.position.set(0, doorR + 0.55, d * 0.41)
  const jambL = gloss(THREE, new THREE.CapsuleGeometry(0.22, doorR + 0.15, 4, 8), 0xe8c9a4, { roughness: 0.46 })
  jambL.position.set(-doorR - 0.05, (doorR + 0.4) / 2, d * 0.41)
  const jambR = jambL.clone()
  jambR.position.x = doorR + 0.05
  const sill = gloss(THREE, new THREE.BoxGeometry(doorR * 2.3, 0.28, 1.15), 0xf6e4cc, { roughness: 0.46 })
  sill.position.set(0, 0.2, d * 0.46)
  const trim = gloss(THREE, new THREE.TorusGeometry(Math.min(w, d) * 0.36, 0.12, 8, 24), 0xd7a56a, { roughness: 0.48 })
  trim.rotation.x = Math.PI / 2
  trim.position.y = 0.35

  g.add(body, shoulder, roofL, roofR, ridge, eave, earL, earR, opening, throat, arch, jambL, jambR, sill, trim)
  return g
}

function buildHide(THREE, item) {
  const g = new THREE.Group()
  const w = item.wCm
  const d = item.dCm
  const h = Math.max(item.hCm || 12, 10)
  const cottage = assetsReady() ? cloneModel('hideout-mushroom') : null
  if (cottage) {
    groundModel(cottage, 100)
    g.add(cottage)
  } else {
    g.add(cabin(THREE, w, d, h, 0xe4bc8c, 0xc9845a))
  }
  g.userData.span = { w, d, h: h * 0.92 }
  return g
}

function buildChambers(THREE, item) {
  const g = new THREE.Group()
  const w = item.wCm
  const d = item.dCm
  const h = Math.max(item.hCm || 12, 10)
  const left = cabin(THREE, w * 0.48, d * 0.9, h, 0xe7c49a, 0xc46b4a)
  left.position.x = -w * 0.24
  const right = cabin(THREE, w * 0.44, d * 0.78, h * 0.88, 0xf0d2aa, 0xb56b45)
  right.position.set(w * 0.26, 0, d * 0.02)
  const hall = gloss(THREE, new THREE.CapsuleGeometry(h * 0.14, w * 0.16, 6, 12), 0xd7b089, { roughness: 0.5 })
  hall.rotation.z = Math.PI / 2
  hall.position.set(0, h * 0.26, 0)
  g.add(left, right, hall)
  g.userData.span = { w, d, h }
  return g
}

function sandTexture(THREE) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e7d2a4'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 900; i += 1) {
    const shade = 170 + Math.floor(Math.random() * 60)
    ctx.fillStyle = `rgba(${shade}, ${shade - 28}, ${shade - 70}, 0.7)`
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  return tex
}

function buildSand(THREE, item) {
  const g = new THREE.Group()
  const r = Math.max(Math.min(item.wCm, item.dCm) / 2, 4.2)
  const dish = gloss(THREE, new THREE.SphereGeometry(r, 36, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), 0xc98462, { roughness: 0.42 })
  dish.position.y = r * 0.42
  const bowl = gloss(THREE, new THREE.CylinderGeometry(r * 0.92, r * 0.78, 1.5, 36), 0xd7a07a, { roughness: 0.4 })
  bowl.position.y = 0.85
  const rim = gloss(THREE, new THREE.TorusGeometry(r * 0.94, 0.38, 12, 40), 0xe2b089, { roughness: 0.38 })
  rim.rotation.x = Math.PI / 2
  rim.position.y = 1.55
  const sandGeo = new THREE.CylinderGeometry(r * 0.8, r * 0.74, 1.15, 32)
  ensureUv2(sandGeo)
  const sandMat = sandMaterial(0xe8c48a) || standard(THREE, 0xe2c08a, { map: sandTexture(THREE), roughness: 0.96 })
  if (sandMat.map) {
    sandMat.map = sandMat.map.clone()
    sandMat.map.userData = {}
    sandMat.map.repeat.set(2.4, 2.4)
    sandMat.map.needsUpdate = true
  }
  const sand = new THREE.Mesh(sandGeo, sandMat)
  sand.position.y = 1.85
  sand.receiveShadow = true
  const mound = mesh(THREE, new THREE.SphereGeometry(r * 0.34, 16, 12), 0xd7b06a, { roughness: 1 })
  mound.scale.y = 0.38
  mound.position.set(r * 0.12, 2.35, -r * 0.08)
  const lip = gloss(THREE, new THREE.SphereGeometry(r * 0.42, 18, 12, 0, Math.PI, 0, Math.PI * 0.5), 0xf8e6dc, { roughness: 0.3 })
  lip.scale.set(1.15, 0.28, 0.55)
  lip.rotation.x = Math.PI
  lip.position.set(0, 1.15, r * 0.72)
  for (let i = 0; i < 6; i += 1) {
    const paw = gloss(THREE, new THREE.SphereGeometry(0.22, 10, 8), 0xe7c2b4, { roughness: 0.4 })
    const a = -0.7 + i * 0.28
    paw.scale.set(1.1, 0.35, 0.8)
    paw.position.set(Math.sin(a) * r * 0.7, 2.42, Math.cos(a) * r * 0.55)
    g.add(paw)
  }
  g.add(dish, bowl, rim, sand, mound, lip)
  g.userData.span = { w: item.wCm, d: item.dCm, h: 3.2 }
  return g
}

function addFoodBits(THREE, g, food, r) {
  const kind = food || 'pellets'
  const top = 1.55
  if (kind === 'cucumber') {
    for (let i = 0; i < 4; i += 1) {
      const slice = gloss(THREE, new THREE.CylinderGeometry(1.15, 1.15, 0.38, 16), 0x6fbf62, { roughness: 0.42 })
      const core = gloss(THREE, new THREE.CylinderGeometry(0.42, 0.42, 0.4, 12), 0xd7efb0, { roughness: 0.4 })
      const x = Math.cos(i * 1.5) * r * 0.28
      const z = Math.sin(i * 1.5) * r * 0.28
      slice.position.set(x, top, z)
      core.position.set(x, top + 0.02, z)
      slice.rotation.z = 0.18
      core.rotation.z = 0.18
      g.add(slice, core)
    }
    return
  }
  if (kind === 'egg') {
    const white = gloss(THREE, new THREE.SphereGeometry(1.15, 16, 12), 0xfff8ee, { roughness: 0.36 })
    white.scale.set(1.25, 0.48, 0.95)
    white.position.set(-0.35, top, 0.1)
    const yolk = gloss(THREE, new THREE.SphereGeometry(0.55, 14, 12), 0xf2c14e, { roughness: 0.32 })
    yolk.position.set(0.7, top + 0.08, -0.12)
    g.add(white, yolk)
    return
  }
  if (kind === 'carrot') {
    for (let i = 0; i < 3; i += 1) {
      const stick = gloss(THREE, new THREE.CapsuleGeometry(0.38, 1.55, 5, 10), 0xe07a32, { roughness: 0.46 })
      stick.rotation.z = 0.7
      stick.rotation.y = i * 0.75
      stick.position.set((i - 1) * 0.85, top + 0.1, (i % 2) * 0.45 - 0.2)
      g.add(stick)
    }
    return
  }
  if (kind === 'sunflower') {
    for (let i = 0; i < 7; i += 1) {
      const seed = gloss(THREE, new THREE.SphereGeometry(0.42, 10, 8), i % 2 ? 0x3d2a22 : 0xf2e2b0, { roughness: 0.5 })
      seed.scale.set(0.72, 0.38, 1.2)
      const a = (i / 7) * Math.PI * 2
      seed.position.set(Math.cos(a) * r * 0.34, top, Math.sin(a) * r * 0.34)
      g.add(seed)
    }
    return
  }
  if(kind!=='pellets'){
    const color=({pumpkin:0xf39f35,banana:0xffde8d,beetroot:0xae3355,apple:0xec6543,sweetcorn:0xffc636,cauliflower:0xf4eac5,mealworm:0xb58356,broccoli:0x468247,tomato:0xdb5536})[kind]||0x87b659
    for(let i=0;i<6;i++){
      const piece=gloss(THREE,new THREE.DodecahedronGeometry(.64),color)
      piece.position.set(Math.cos(i*2.4)*1.1,top+(i%3)*.16,Math.sin(i*2.4)*1.1)
      piece.scale.y=.7
      g.add(piece)
    }
    return
  }
  const pile = mesh(THREE, new THREE.SphereGeometry(r * 0.78, 18, 12), 0x4a280e, { roughness: 0.9 })
  pile.scale.y = 0.48
  pile.position.y = 1.42
  g.add(pile)
  for (let i = 0; i < 14; i += 1) {
    const pellet = gloss(THREE, new THREE.CapsuleGeometry(0.46, 0.95, 4, 8), i % 3 === 0 ? 0x5a3018 : i % 2 ? 0xc4843a : 0x8a4a22, { roughness: 0.5 })
    const a = (i / 14) * Math.PI * 2
    const ring = i < 8 ? 0.42 : 0.18
    pellet.rotation.z = Math.PI / 2
    pellet.rotation.y = a
    pellet.position.set(Math.cos(a) * r * ring, 1.78 + (i % 3) * 0.12, Math.sin(a) * r * ring)
    g.add(pellet)
  }
}

function warmWood(THREE, root, tint = 0xffe0bc) {
  if (!root || !THREE) return
  const warm = new THREE.Color(tint)
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return
    const list = Array.isArray(node.material) ? node.material : [node.material]
    for (const material of list) {
      if (material.color) material.color.multiply(warm)
      material.roughness = Math.min(material.roughness ?? 0.62, 0.7)
      material.needsUpdate = true
    }
  })
}

function buildBowl(THREE, item) {
  const g = new THREE.Group()
  const r = Math.max(Math.min(item.wCm, item.dCm) / 2, 3.4)
  const wooden = assetsReady() ? cloneModel('bowl-birch-dish') : null
  if (wooden) {
    groundModel(wooden, 100)
    g.add(wooden)
    wooden.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(wooden)
    const bowlH = Math.max(box.max.y - box.min.y, 3.2)
    const bowlR = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5
    if (item.props?.food) {
      const bits = new THREE.Group()
      const kind = item.props.food
      if (kind === 'pellets' || !kind) {
        const mound = new THREE.Mesh(
          new THREE.SphereGeometry(bowlR * 0.62, 18, 12),
          new THREE.MeshBasicMaterial({ color: 0x6b3a16 }),
        )
        mound.scale.y = 0.46
        mound.position.y = bowlH * 0.62
        bits.add(mound)
        for (let i = 0; i < 18; i += 1) {
          const seed = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.5, 1.05, 4, 8),
            new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x2c180c : i % 2 ? 0xd0893c : 0x8d4a1c }),
          )
          const a = (i / 18) * Math.PI * 2
          const ring = i < 12 ? 0.38 : 0.18
          seed.rotation.z = Math.PI / 2
          seed.rotation.y = a
          seed.position.set(Math.cos(a) * bowlR * ring, bowlH * 0.74 + (i % 3) * 0.18, Math.sin(a) * bowlR * ring)
          seed.castShadow = true
          bits.add(seed)
        }
      } else {
        addFoodBits(THREE, bits, kind, Math.max(bowlR * 0.7, 2.8))
        bits.position.y = bowlH * 0.42 - 1.2
        bits.scale.setScalar(1.25)
      }
      g.add(bits)
    }
    g.userData.span = { w: Math.max(item.wCm, 10.4), d: Math.max(item.dCm, 10.4), h: bowlH }
    return g
  } else {
    const dish = gloss(THREE, new THREE.SphereGeometry(r, 32, 18, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), 0xfff7f0, { roughness: 0.22 })
    dish.position.y = r * 0.42
    const foot = gloss(THREE, new THREE.CylinderGeometry(r * 0.42, r * 0.5, 0.45, 20), 0xf0d2b4, { roughness: 0.3 })
    foot.position.y = 0.22
    const rim = gloss(THREE, new THREE.TorusGeometry(r * 0.9, 0.22, 12, 36), 0xe8b48a, { roughness: 0.26 })
    rim.rotation.x = Math.PI / 2
    rim.position.y = r * 0.38
    g.add(dish, foot, rim)
    if (item.props?.food) addFoodBits(THREE, g, item.props.food, r)
  }
  g.userData.span = { w: item.wCm, d: item.dCm, h: 3.6 }
  return g
}

function buildBottle(THREE, item) {
  const g = new THREE.Group()
  const h = Math.min(Math.max(item.hCm || 16, 10), 16)
  const level = Math.min(1, Math.max(0.18, Number(item.props?.water ?? 0.72)))
  const stand = gloss(THREE, new THREE.BoxGeometry(2.6, h * 0.62, 0.42), 0xd7a56a, { roughness: 0.46 })
  stand.position.set(0, h * 0.42, -1.35)
  const clip = gloss(THREE, new THREE.TorusGeometry(1.15, 0.16, 10, 20, Math.PI), 0xf4efe6, { roughness: 0.28 })
  clip.rotation.y = Math.PI / 2
  clip.position.set(0, h * 0.58, -0.15)
  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.12, h * 0.62, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0xf4fbff,
      transparent: true,
      opacity: 0.34,
      roughness: 0.04,
      transmission: 0.88,
      thickness: 0.45,
      ior: 1.4,
    }),
  )
  bottle.position.set(0, h * 0.5, 0.15)
  bottle.castShadow = true
  const waterH = h * 0.5 * level
  const water = mesh(THREE, new THREE.CylinderGeometry(0.86, 0.9, waterH, 20), 0x6eb7dc, { transparent: true, opacity: 0.72, roughness: 0.12 })
  water.position.set(0, 1.15 + waterH / 2, 0.15)
  const cap = mesh(THREE, new THREE.CylinderGeometry(0.72, 0.78, 0.7, 16), 0xd5dee6, { metalness: 0.62, roughness: 0.22 })
  cap.position.set(0, h * 0.84, 0.15)
  const spout = mesh(THREE, new THREE.CylinderGeometry(0.16, 0.2, 2.1, 12), 0xc5d0d8, { metalness: 0.7, roughness: 0.2 })
  spout.position.set(0, 1.55, 1.15)
  spout.rotation.x = Math.PI / 2.15
  const tip = mesh(THREE, new THREE.SphereGeometry(0.22, 12, 10), 0xe8eef2, { metalness: 0.65, roughness: 0.18 })
  tip.position.set(0, 1.15, 2.05)
  g.add(stand, clip, bottle, water, cap, spout, tip)
  g.userData.span = { w: Math.min(item.wCm, 6.2), d: Math.min(item.dCm, 6.2), h }
  return g
}

function buildBridge(THREE, item) {
  const g = new THREE.Group()
  const w = item.wCm
  const d = item.dCm
  const h = Math.max(item.hCm || 6, 4)
  const wooden = assetsReady() ? cloneModel('toy-bendy-bridge') : null
  if (wooden) {
    groundModel(wooden, 100)
    g.add(wooden)
    g.userData.span = { w, d, h: Math.max(h, 6) }
    return g
  }
  const steps = 9
  for (let i = 0; i < steps; i += 1) {
    const t = Math.PI * (i / (steps - 1))
    const x = Math.cos(t) * (w * 0.4)
    const y = Math.sin(t) * (h * 0.62) + 0.7
    const plank = gloss(THREE, new THREE.BoxGeometry(w * 0.13, 0.42, d * 0.78), i % 2 ? 0xe0b07a : 0xc99258, { roughness: 0.5 })
    plank.position.set(x, y, 0)
    plank.rotation.z = Math.PI / 2 - t
    g.add(plank)
    const peg = gloss(THREE, new THREE.SphereGeometry(0.16, 8, 8), 0x8a5535, { roughness: 0.5 })
    peg.position.set(x, y + 0.28, d * 0.32)
    g.add(peg)
  }
  const railL = gloss(THREE, new THREE.TorusGeometry(w * 0.4, 0.16, 8, 24, Math.PI), 0xb57a45, { roughness: 0.46 })
  railL.rotation.y = Math.PI / 2
  railL.position.set(0, h * 0.62 + 0.7, d * 0.34)
  const railR = railL.clone()
  railR.position.z = -d * 0.34
  const left = gloss(THREE, new THREE.CylinderGeometry(0.7, 0.9, 1.1, 14), 0xa56b3c, { roughness: 0.5 })
  left.position.set(-w * 0.4, 0.55, 0)
  const right = left.clone()
  right.position.x = w * 0.4
  g.add(railL, railR, left, right)
  g.userData.span = { w, d, h }
  return g
}

function buildTunnel(THREE, item) {
  const g = new THREE.Group()
  const radius = Math.max(Math.min(item.hCm || 8, item.dCm) * 0.4, 2.2)
  const len = Math.max(item.wCm * 0.86, 6)
  const tube = gloss(THREE, new THREE.CylinderGeometry(radius, radius * 0.96, len, 28, 1, true), 0xe4c49a, { side: THREE.DoubleSide, roughness: 0.55 })
  tube.rotation.z = Math.PI / 2
  tube.position.y = radius * 0.72
  const inner = mesh(THREE, new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, len * 0.92, 24, 1, true), 0x5a3b28, { side: THREE.DoubleSide, roughness: 0.9 })
  inner.rotation.z = Math.PI / 2
  inner.position.y = radius * 0.72
  for (const x of [-len * 0.28, 0, len * 0.28]) {
    const band = gloss(THREE, new THREE.TorusGeometry(radius * 1.02, 0.22, 8, 24), 0xc48a4a, { roughness: 0.46 })
    band.rotation.y = Math.PI / 2
    band.position.set(x, radius * 0.72, 0)
    g.add(band)
  }
  const lipL = gloss(THREE, new THREE.TorusGeometry(radius, 0.26, 10, 24), 0xf0d2ae, { roughness: 0.4 })
  lipL.rotation.y = Math.PI / 2
  lipL.position.set(-len / 2, radius * 0.72, 0)
  const lipR = lipL.clone()
  lipR.position.x = len / 2
  g.add(tube, inner, lipL, lipR)
  g.userData.span = { w: item.wCm, d: item.dCm, h: radius * 1.6 }
  return g
}

function buildChew(THREE, item) {
  const g = new THREE.Group()
  const h = Math.max(item.hCm || 6, 5)
  const log = gloss(THREE, new THREE.CapsuleGeometry(1.15, h * 0.55, 6, 12), 0xc48a4a, { roughness: 0.62 })
  log.rotation.z = Math.PI / 2
  log.position.y = 1.2
  const knot = gloss(THREE, new THREE.SphereGeometry(0.42, 12, 10), 0x8a5535, { roughness: 0.6 })
  knot.position.set(0.4, 1.7, 0.7)
  const stick = gloss(THREE, new THREE.CapsuleGeometry(0.38, h * 0.42, 4, 8), 0xe0b07a, { roughness: 0.58 })
  stick.position.set(-1.1, h * 0.42, -0.4)
  stick.rotation.z = 0.35
  g.add(log, knot, stick)
  g.userData.span = { w: item.wCm, d: item.dCm, h }
  return g
}

function buildDig(THREE, item) {
  const g = new THREE.Group()
  const w = item.wCm
  const d = item.dCm
  const h = 4.2
  const soil = mesh(THREE, new THREE.CylinderGeometry(Math.min(w, d) * 0.4, Math.min(w, d) * 0.42, 1.3, 28), 0xc4a06a, { roughness: 1 })
  soil.scale.set(w / Math.min(w, d) * 0.9, 1, d / Math.min(w, d) * 0.9)
  soil.position.y = 0.85
  const rim = gloss(THREE, new THREE.TorusGeometry(Math.min(w, d) * 0.4, 0.28, 10, 28), 0xd7b089, { roughness: 0.5 })
  rim.rotation.x = Math.PI / 2
  rim.scale.set(w / Math.min(w, d) * 0.95, d / Math.min(w, d) * 0.95, 1)
  rim.position.y = 1.45
  const scoop = mesh(THREE, new THREE.SphereGeometry(Math.min(w, d) * 0.16, 14, 10), 0xb08958, { roughness: 1 })
  scoop.scale.y = 0.35
  scoop.position.set(w * 0.08, 1.45, -d * 0.06)
  g.add(soil, rim, scoop)
  g.userData.span = { w, d, h }
  return g
}

function buildForage(THREE, item) {
  const g = new THREE.Group()
  const mat = gloss(THREE, new THREE.CylinderGeometry(Math.min(item.wCm, item.dCm) * 0.32, Math.min(item.wCm, item.dCm) * 0.34, 0.35, 24), 0xd7e4c8, { roughness: 0.7 })
  mat.position.y = 0.18
  g.add(mat)
  for (let i = 0; i < 10; i += 1) {
    const seed = gloss(THREE, new THREE.SphereGeometry(0.28, 10, 8), i % 2 ? 0xd7a15a : 0x8a5535, { roughness: 0.5 })
    seed.scale.set(0.8, 0.45, 1.15)
    const a = (i / 10) * Math.PI * 2
    seed.position.set(Math.cos(a) * item.wCm * 0.18, 0.42, Math.sin(a) * item.dCm * 0.18)
    g.add(seed)
  }
  const leaf = gloss(THREE, new THREE.SphereGeometry(0.55, 10, 8), 0x8faf91, { roughness: 0.6 })
  leaf.scale.set(1.3, 0.25, 0.7)
  leaf.position.set(0.4, 0.4, 0.2)
  g.add(leaf)
  g.userData.span = { w: item.wCm, d: item.dCm, h: 2 }
  return g
}

function buildPlant(THREE, item) {
  const g = new THREE.Group()
  const pot = gloss(THREE, new THREE.CylinderGeometry(2.2, 1.7, 3.3, 16), 0xf3d7b0, { roughness: 0.4 })
  pot.position.y = 1.65
  const soil = mesh(THREE, new THREE.CylinderGeometry(1.95, 1.95, 0.4, 14), 0x6d5344)
  soil.position.y = 3.15
  g.add(pot, soil)
  const leaves = [0x8faf91, 0x6e9468, 0xa8c4a4]
  leaves.forEach((color, i) => {
    const leaf = gloss(THREE, new THREE.SphereGeometry(1.5, 12, 10), color, { roughness: 0.7 })
    leaf.scale.set(0.7, 1.6, 0.45)
    leaf.position.set((i - 1) * 1.15, 6.1, (i - 1) * 0.35)
    leaf.rotation.z = (i - 1) * 0.22
    g.add(leaf)
  })
  g.userData.span = { w: item.wCm, d: item.dCm, h: Math.max(item.hCm || 12, 10) }
  return g
}

function buildTube(THREE, item) {
  const g = new THREE.Group()
  const radius = Math.max(item.hCm * 0.35, 2)
  const tube = gloss(THREE, new THREE.CylinderGeometry(radius, radius, item.wCm * 0.9, 18, 1, true), 0x9ec4d4, { transparent: true, opacity: 0.5, roughness: 0.18, side: THREE.DoubleSide })
  tube.rotation.z = Math.PI / 2
  tube.position.y = radius
  g.add(tube)
  g.userData.span = { w: item.wCm, d: item.dCm, h: radius * 2 }
  return g
}

function buildBall(THREE, item) {
  const g = new THREE.Group()
  const r = Math.max(Math.min(item.wCm, item.dCm) / 2, 4)
  const ball = gloss(THREE, new THREE.SphereGeometry(r, 22, 16), 0xf7c1c1, { transparent: true, opacity: 0.72, roughness: 0.16 })
  ball.position.y = r
  const band = gloss(THREE, new THREE.TorusGeometry(r * 0.98, 0.26, 8, 24), 0xd98a8a)
  band.rotation.x = Math.PI / 2
  band.position.y = r
  g.add(ball, band)
  g.userData.span = { w: item.wCm, d: item.dCm, h: r * 2 }
  return g
}

const COATS = {
  syrian: { fur: 0xe0a15a, belly: 0xf8e6cc, cheek: 0xf0a090, size: 1, stripe: 0, brow: 0 },
  'syrian-cream': { fur: 0xf0d2a4, belly: 0xfff6e8, cheek: 0xf2b4a4, size: 1, stripe: 0, brow: 0 },
  'syrian-white': { fur: 0xf7f3ec, belly: 0xffffff, cheek: 0xf3c0bc, size: 1, stripe: 0, brow: 0 },
  'syrian-black': { fur: 0x3a312c, belly: 0x6a5a50, cheek: 0xc98984, size: 1, stripe: 0, brow: 0 },
  poli: { fur: 0xd49258, belly: 0xf6dcc0, cheek: 0xee9a88, size: 1, stripe: 0, brow: 0 },
  'winter-white': { fur: 0xcfc6bc, belly: 0xf7f4ef, cheek: 0xf0b4b0, size: 0.72, stripe: 0x5a534c, brow: 0 },
  pudding: { fur: 0xf0d27a, belly: 0xfff4d4, cheek: 0xf2b09a, size: 0.72, stripe: 0, brow: 0 },
  silver: { fur: 0xf4f1eb, belly: 0xffffff, cheek: 0xf3c0bc, size: 0.72, stripe: 0xc8c2ba, brow: 0 },
  lilac: { fur: 0xcbb6cc, belly: 0xf3e8f2, cheek: 0xe8b0c0, size: 0.72, stripe: 0x9a849c, brow: 0 },
  campbell: { fur: 0xc9a27c, belly: 0xf0dcc4, cheek: 0xeea898, size: 0.7, stripe: 0x6a5340, brow: 0 },
  'campbell-black': { fur: 0x4a3c34, belly: 0x8a7464, cheek: 0xd09a90, size: 0.7, stripe: 0x2a221c, brow: 0 },
  'campbell-white': { fur: 0xf4efe6, belly: 0xffffff, cheek: 0xf0c0b8, size: 0.7, stripe: 0xd8d0c6, brow: 0 },
  roborovski: { fur: 0xd7b48a, belly: 0xfff6e6, cheek: 0xf2b8a4, size: 0.56, stripe: 0, brow: 0xfff8ee },
  'robo-white': { fur: 0xf6f1e8, belly: 0xffffff, cheek: 0xf3c4bc, size: 0.56, stripe: 0, brow: 0xffffff },
}

export function hamsterAdultScale(choiceId = 'syrian') {
  return (COATS[choiceId] || COATS.syrian).size
}

export function growthScale(ageMonths = 1) {
  return monthSize(ageMonths)
}

function pawMesh(THREE, hand) {
  const paw = new THREE.Group()
  const pad = gloss(THREE, new THREE.SphereGeometry(hand ? 0.62 : 0.78, 14, 12), 0xf6c2be, { roughness: 0.4 })
  pad.scale.set(hand ? 1.05 : 1.25, 0.48, hand ? 0.82 : 0.95)
  paw.add(pad)
  for (const side of [-1, 0, 1]) {
    const toe = gloss(THREE, new THREE.SphereGeometry(hand ? 0.2 : 0.24, 10, 8), 0xf4b4b0, { roughness: 0.4 })
    toe.position.set(hand ? 0.42 : 0.55, -0.02, side * (hand ? 0.28 : 0.34))
    paw.add(toe)
  }
  paw.userData.paw = true
  return paw
}

export function buildHamster(THREE, choiceId = 'syrian', ageMonths = 1) {
  const coat = COATS[choiceId] || COATS.syrian
  const g = new THREE.Group()
  g.name = 'hammy'
  g.userData.hamster = true
  const unit = coat.size * growthScale(ageMonths)
  g.scale.setScalar(unit)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(5.6, 24),
    new THREE.MeshBasicMaterial({ color: 0x6a4528, transparent: true, opacity: 0.22, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.04

  const body = gloss(THREE, new THREE.SphereGeometry(4.15, 36, 28), coat.fur, { roughness: 0.42 })
  body.scale.set(1.28, 0.98, 1.08)
  body.position.set(-0.7, 4.15, 0)
  body.name = 'body'
  const rump = gloss(THREE, new THREE.SphereGeometry(3.35, 28, 20), coat.fur, { roughness: 0.44 })
  rump.scale.set(1.05, 0.92, 1.02)
  rump.position.set(-2.5, 3.9, 0)
  const belly = gloss(THREE, new THREE.SphereGeometry(2.7, 28, 20), coat.belly, { roughness: 0.48 })
  belly.scale.set(1.15, 0.7, 0.92)
  belly.position.set(0.55, 2.85, 0)

  const head = new THREE.Group()
  head.name = 'head'
  head.position.set(3.55, 5.7, 0)
  const cranium = gloss(THREE, new THREE.SphereGeometry(3.15, 36, 28), coat.fur, { roughness: 0.38 })
  cranium.scale.set(1.02, 0.96, 1.04)
  const cheekL = gloss(THREE, new THREE.SphereGeometry(1.45, 20, 16), coat.cheek, { roughness: 0.46 })
  cheekL.scale.set(0.85, 0.78, 1.05)
  cheekL.position.set(1.15, -0.85, 1.85)
  const cheekR = cheekL.clone()
  cheekR.position.z = -1.85
  const muzzle = gloss(THREE, new THREE.SphereGeometry(1.15, 20, 16), coat.belly, { roughness: 0.4 })
  muzzle.scale.set(1.05, 0.78, 0.9)
  muzzle.position.set(2.35, -0.55, 0)
  const nose = gloss(THREE, new THREE.SphereGeometry(0.38, 14, 12), 0xf2a4aa, { roughness: 0.28 })
  nose.scale.set(1.05, 0.82, 1.15)
  nose.position.set(3.35, -0.35, 0)
  const mouth = mesh(THREE, new THREE.TorusGeometry(0.28, 0.045, 8, 16, Math.PI), 0xc47a78, { roughness: 0.4 })
  mouth.rotation.x = Math.PI
  mouth.position.set(3.05, -0.78, 0)

  const eyeL = gloss(THREE, new THREE.SphereGeometry(0.78, 18, 14), 0x1a120e, { roughness: 0.1, clearcoat: 1 })
  eyeL.position.set(2.15, 0.35, 1.28)
  const eyeR = eyeL.clone()
  eyeR.position.z = -1.28
  const shineL = mesh(THREE, new THREE.SphereGeometry(0.24, 10, 8), 0xfffaf4, { roughness: 0.06 })
  shineL.position.set(2.48, 0.58, 1.5)
  const shineR = shineL.clone()
  shineR.position.z = -1.06
  const shineL2 = mesh(THREE, new THREE.SphereGeometry(0.1, 8, 8), 0xfffaf4)
  shineL2.position.set(2.05, 0.12, 1.55)
  const shineR2 = shineL2.clone()
  shineR2.position.z = -1.55

  const earL = new THREE.Group()
  earL.name = 'earL'
  earL.position.set(-0.55, 2.55, 1.45)
  const earOuterL = gloss(THREE, new THREE.SphereGeometry(1.15, 18, 14), coat.fur, { roughness: 0.4 })
  earOuterL.scale.set(0.72, 0.88, 0.5)
  const earInL = gloss(THREE, new THREE.SphereGeometry(0.7, 14, 12), 0xf4b7b4, { roughness: 0.42 })
  earInL.scale.set(0.5, 0.68, 0.22)
  earInL.position.set(0.18, 0.02, 0.16)
  earL.add(earOuterL, earInL)
  const earR = new THREE.Group()
  earR.name = 'earR'
  earR.position.set(-0.55, 2.55, -1.45)
  const earOuterR = earOuterL.clone()
  const earInR = earInL.clone()
  earInR.position.z = -0.16
  earR.add(earOuterR, earInR)

  const whiskers = new THREE.Group()
  for (const side of [1, -1]) {
    for (const [dy, spread] of [[0.18, 0.55], [0, 0.85], [-0.16, 0.62]]) {
      const whisker = mesh(THREE, new THREE.CylinderGeometry(0.028, 0.028, 2.5, 5), 0xf7efe4, { roughness: 0.35 })
      whisker.rotation.z = Math.PI / 2
      whisker.rotation.y = side * 0.48
      whisker.position.set(3.15, -0.4 + dy, side * spread)
      whiskers.add(whisker)
    }
  }

  head.add(cranium, cheekL, cheekR, muzzle, nose, mouth, eyeL, eyeR, shineL, shineR, shineL2, shineR2, earL, earR, whiskers)

  if (coat.stripe) {
    const stripe = gloss(THREE, new THREE.SphereGeometry(1.2, 16, 12), coat.stripe, { roughness: 0.48 })
    stripe.scale.set(3.1, 0.18, 0.28)
    stripe.position.set(-0.2, 7.35, 0)
    g.add(stripe)
    const stripeHead = gloss(THREE, new THREE.SphereGeometry(0.7, 12, 10), coat.stripe, { roughness: 0.48 })
    stripeHead.scale.set(1.6, 0.16, 0.22)
    stripeHead.position.set(0.2, 2.55, 0)
    head.add(stripeHead)
  }
  if (coat.brow) {
    const browL = gloss(THREE, new THREE.SphereGeometry(0.4, 10, 8), coat.brow, { roughness: 0.42 })
    browL.scale.set(1.4, 0.38, 0.7)
    browL.position.set(1.7, 1.05, 1.15)
    const browR = browL.clone()
    browR.position.z = -1.15
    head.add(browL, browR)
  }

  const tail = new THREE.Group()
  const tailA = gloss(THREE, new THREE.SphereGeometry(0.85, 14, 12), coat.belly, { roughness: 0.5 })
  tailA.scale.set(1.15, 0.9, 0.9)
  const tailB = gloss(THREE, new THREE.SphereGeometry(0.55, 12, 10), coat.fur, { roughness: 0.5 })
  tailB.position.set(-0.45, 0.15, 0)
  tail.add(tailA, tailB)
  tail.position.set(-5.55, 3.55, 0)

  const paws = []
  const spots = [
    [1.7, 1.55, true],
    [1.7, -1.55, true],
    [-2.7, 1.45, false],
    [-2.7, -1.45, false],
  ]
  for (const [x, z, hand] of spots) {
    const paw = pawMesh(THREE, hand)
    paw.position.set(x, 0.38, z)
    paws.push(paw)
    g.add(paw)
  }

  g.userData.paws = paws
  g.userData.head = head
  g.userData.body = body
  g.userData.earL = earL
  g.userData.earR = earR
  g.userData.tail = tail
  g.add(shadow, body, rump, belly, head, tail)

  const pick = new THREE.Mesh(
    new THREE.SphereGeometry(7.6, 12, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  )
  pick.position.set(0.4, 4.4, 0)
  pick.userData.hamsterPick = true
  g.add(pick)
  return g
}

export function beddingSideTexture(THREE) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const g = canvas.getContext('2d')
  g.fillStyle = '#d7b07a'
  g.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 28) {
    g.fillStyle = y % 56 === 0 ? 'rgba(196, 146, 88, 0.28)' : 'rgba(232, 196, 142, 0.22)'
    g.fillRect(0, y, 512, 16)
  }
  for (let i = 0; i < 2200; i += 1) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const len = 10 + Math.random() * 28
    const tilt = (Math.random() - 0.5) * 8
    g.strokeStyle = `rgba(${148 + Math.random() * 70}, ${98 + Math.random() * 46}, ${46 + Math.random() * 28}, ${0.35 + Math.random() * 0.4})`
    g.lineWidth = 1.1 + Math.random() * 2.1
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + len, y + tilt)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function beddingTexture(THREE) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const g = canvas.getContext('2d')
  g.fillStyle = '#c4893e'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 1800; i += 1) {
    const x = Math.random() * 512
    const y = Math.random() * 512
    const len = 6 + Math.random() * 24
    const ang = Math.random() * Math.PI
    g.strokeStyle = `rgba(${90 + Math.random() * 70}, ${55 + Math.random() * 40}, ${24 + Math.random() * 20}, ${0.35 + Math.random() * 0.45})`
    g.lineWidth = 1 + Math.random() * 1.5
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.4)
    g.stroke()
  }
  for (let i = 0; i < 240; i += 1) {
    g.fillStyle = `rgba(${120 + Math.random() * 50}, ${78 + Math.random() * 30}, ${32}, 0.45)`
    g.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 7, 1)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function woodTexture(THREE) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const g = canvas.getContext('2d')
  g.fillStyle = '#b7844e'
  g.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 3) {
    g.strokeStyle = `rgba(${90 + (y % 17)}, ${55 + (y % 11)}, 28, 0.28)`
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(80, y + 2, 160, y - 2, 256, y + 1)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.repeat.set(2, 1)
  return tex
}

function glassMaterial(THREE, color, opacity) {
  return new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity: Math.min(opacity, 0.18),
    roughness: 0.03,
    metalness: 0,
    transmission: 0.92,
    thickness: 0.7,
    ior: 1.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
}

function addBeam(THREE, group, w, h, d, x, y, z, color) {
  const geometry = new THREE.BoxGeometry(Math.max(w, 0.4), Math.max(h, 0.4), Math.max(d, 0.4), 1, 1, 1)
  const node = woodMesh(THREE, geometry, color)
  node.position.set(x, y, z)
  group.add(node)
  return node
}

export function buildRoom(THREE, cage, bgId = 'cream', festive = false) {
  const group = new THREE.Group()
  group.name = 'room'
  const L = Math.max(Number(cage.lengthCm) || 10, 10)
  const W = Math.max(Number(cage.widthCm) || 10, 10)
  const look = ROOM_BACKGROUNDS.find((row) => row.id === bgId) || ROOM_BACKGROUNDS[0]
  const night = look.id === 'night'

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(L * 2.4, 220), Math.max(cage.heightCm * 2.6, 140)),
    standard(THREE, look.wall, { roughness: 0.92, metalness: 0 }),
  )
  wall.position.set(L / 2, 48, -28)
  wall.receiveShadow = true
  wall.name = 'wall'
  group.add(wall)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.max(L * 2.6, 240), Math.max(W * 3.2, 180)),
    standard(THREE, look.floor, { roughness: 0.88 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.set(L / 2, -38.4, W / 2 + 8)
  floor.receiveShadow = true
  group.add(floor)

  const frameT = 2.6
  const cageLeft = -frameT / 2
  const cageRight = L + frameT / 2
  const cageGap = 3.2
  const edgeMargin = 5.4
  const tableDepth = W + 32
  const tableTopY = -1.2
  const plankH = 3.6
  const floorY = -38.4
  const cx = L / 2
  const cz = W / 2

  const plant = assetsReady() ? cloneModel('plant') : null
  if (plant) fitInside(plant, 18, 28, 18)
  const fallbackPlant = plant ? null : buildPlant(THREE, { wCm: 10, dCm: 10, hCm: 14 })
  if (fallbackPlant) fallbackPlant.scale.setScalar(1.05)
  const plantProp = plant || fallbackPlant
  const duck = assetsReady() ? cloneModel('duck') : null
  if (duck) {
    fitInside(duck, 8, 9, 9)
    duck.rotation.y = -0.8
  }
  const spanOf = (prop) => {
    if (!prop) return { w: 12, d: 12 }
    prop.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(prop)
    return { w: Math.max(box.max.x - box.min.x, 8), d: Math.max(box.max.z - box.min.z, 8) }
  }
  const plantSpan = spanOf(plantProp)
  const duckSpan = spanOf(duck)
  const wing = Math.max(plantSpan.w, duckSpan.w) + cageGap + edgeMargin
  const tableWidth = Math.max(L + 2 * plantSpan.w + 8, cageRight - cageLeft + wing * 2)
  const plank = woodMesh(THREE, new THREE.BoxGeometry(tableWidth, plankH, tableDepth), 0xc9965c)
  plank.position.set(cx, tableTopY - plankH / 2, cz)
  group.add(plank)

  const legH = Math.max(8, tableTopY - plankH - floorY)
  const legT = Math.max(3.2, Math.min(tableWidth, tableDepth) * 0.045)
  const inset = legT * 1.35
  const legY = floorY + legH / 2
  const legXs = [cx - tableWidth / 2 + inset, cx + tableWidth / 2 - inset]
  const legZs = [cz - tableDepth / 2 + inset, cz + tableDepth / 2 - inset]
  for (const x of legXs) {
    for (const z of legZs) {
      const leg = woodMesh(THREE, new THREE.BoxGeometry(legT, legH, legT), 0xb7844e)
      leg.position.set(x, legY, z)
      group.add(leg)
    }
  }
  const apronY = tableTopY - plankH - 2.1
  const apronH = 3.4
  const apron = woodMesh(THREE, new THREE.BoxGeometry(tableWidth - inset * 1.2, apronH, 2.2), 0xb7844e)
  apron.position.set(cx, apronY, cz - tableDepth / 2 + inset)
  group.add(apron)
  const apronBack = apron.clone()
  apronBack.position.z = cz + tableDepth / 2 - inset
  group.add(apronBack)
  const apronSide = woodMesh(THREE, new THREE.BoxGeometry(2.2, apronH, tableDepth - inset * 1.2), 0xb7844e)
  apronSide.position.set(cx - tableWidth / 2 + inset, apronY, cz)
  group.add(apronSide)
  const apronSideR = apronSide.clone()
  apronSideR.position.x = cx + tableWidth / 2 - inset
  group.add(apronSideR)

  const tableLeft = cx - tableWidth / 2
  const tableRight = cx + tableWidth / 2
  const tableBack = cz - tableDepth / 2
  const tableFront = cz + tableDepth / 2
  const seatShelf = (prop, side, zWant) => {
    if (!prop) return
    group.add(prop)
    prop.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(prop)
    const halfW = Math.max((box.max.x - box.min.x) / 2, 1)
    const halfD = Math.max((box.max.z - box.min.z) / 2, 1)
    const centerX = (box.min.x + box.max.x) / 2
    const centerZ = (box.min.z + box.max.z) / 2
    const outsideX = side < 0 ? cageLeft - cageGap - halfW : cageRight + cageGap + halfW
    const minX = tableLeft + edgeMargin + halfW
    const maxX = tableRight - edgeMargin - halfW
    const targetX = Math.min(maxX, Math.max(minX, outsideX))
    const minZ = tableBack + edgeMargin + halfD
    const maxZ = tableFront - edgeMargin - halfD
    const targetZ = Math.min(maxZ, Math.max(minZ, zWant))
    prop.position.x += targetX - centerX
    prop.position.z += targetZ - centerZ
    prop.updateMatrixWorld(true)
    const seated = new THREE.Box3().setFromObject(prop)
    prop.position.y += tableTopY - seated.min.y
  }

  seatShelf(plantProp, 1, cz + tableDepth / 2 - plantSpan.d / 2 - edgeMargin)
  seatShelf(duck, 1, cz - tableDepth / 2 + duckSpan.d / 2 + edgeMargin)

  const sunPatch = new THREE.Mesh(
    new THREE.CircleGeometry(28, 24),
    new THREE.MeshBasicMaterial({ color: night ? 0x3a4a68 : 0xfff1d2, transparent: true, opacity: night ? 0.18 : 0.28, depthWrite: false }),
  )
  sunPatch.position.set(L * 0.2, 42, -27.6)
  group.add(sunPatch)

  group.userData.wall = wall
  group.userData.floor = floor
  return group
}

export function buildTank(THREE, cage, items = []) {
  const group = new THREE.Group()
  group.name = 'tank'
  const L = Math.max(Number(cage.lengthCm) || 10, 10)
  const W = Math.max(Number(cage.widthCm) || 10, 10)
  const H = Math.max(Number(cage.heightCm) || 10, 10)
  const bed = Math.min(Math.max(Number(cage.beddingDepthCm) || 0, 0), H - 0.5)
  const type = cage.cageType || 'glass'
  const bin=type==='bin', acrylic=type==='box'
  const frame=bin?0x829fae:acrylic?0xe6eef2:0x98c5c2
  const t=bin?1.85:acrylic?1.05:.44
  const edge=(x,y,z,w,h,d)=>{
    const node=mesh(THREE,new THREE.BoxGeometry(w,h,d),frame,{roughness:bin?.48:.17,transparent:true,opacity:bin?.95:acrylic?.76:.48,depthWrite:false})
    node.position.set(x,y,z)
    node.castShadow=false
    node.userData.edgeOpacity=node.material.opacity
    group.add(node)
    return node
  }
  const border=y=>[edge(L/2,y,0,L+t,t,t),edge(L/2,y,W,L+t,t,t),edge(0,y,W/2,t,t,W),edge(L,y,W/2,t,t,W)]
  group.userData.rails=border(H)
  border(0)
  for(const x of [0,L])for(const z of [0,W]){
    edge(x,H/2,z,t*.73,H,t*.73)
    if(acrylic)for(const y of [2,H-2]){
      const pin=mesh(THREE,new THREE.CylinderGeometry(.44,.44,.42,12),0xadbcc4,{metalness:.45,roughness:.35})
      pin.rotation.x=Math.PI/2
      pin.position.set(x===0?2:L-2,y,z)
      group.add(pin)
    }
  }
  if(acrylic)for(const x of [0,L])for(let j=-4;j<=4;j++){
    const vent=mesh(THREE,new THREE.RingGeometry(.38,.52,16),0xa6c0c9,{side:THREE.DoubleSide})
    vent.rotation.y=Math.PI/2
    vent.position.set(x,H-4,W/2+j*2.3)
    group.add(vent)
  }
  {
    const color = bin ? 0x7ea4c4 : acrylic ? 0xf7fbff : 0xb9e5df
    const opacity = bin ? 0.18 : acrylic?.13:.09
    const mat = glassMaterial(THREE, color, opacity)
    const rim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)),
      new THREE.LineBasicMaterial({ color: frame }),
    )
    rim.position.set(L / 2, H / 2, W / 2)
    group.add(rim)
    const wallH = type === 'bin' ? Math.min(H, Math.max(bed + 16, 22)) : H
    const planes = [
      [L - 2, wallH, L / 2, wallH / 2, 0.6, 0],
      [L - 2, wallH, L / 2, wallH / 2, W - 0.6, Math.PI],
      [W - 2, wallH, 0.6, wallH / 2, W / 2, Math.PI / 2],
      [W - 2, wallH, L - 0.6, wallH / 2, W / 2, -Math.PI / 2],
    ]
    for (const [pw, ph, x, y, z, rot] of planes) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat)
      wall.position.set(x, y, z)
      wall.rotation.y = rot
      wall.castShadow = false
      group.add(wall)
    }
  }

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(L, 1.6, W),
    standard(THREE, bin?0x91b4c9:acrylic?0xe6edf4:0xbcd5d1, { roughness: 0.45, metalness: 0 }),
  )
  floor.position.set(L / 2, -0.8, W / 2)
  floor.receiveShadow = true
  floor.name = 'cageFloor'
  group.add(floor)

  if (bed>0) fillBedding(THREE,group,cage,L,W,items)
  return group
}

