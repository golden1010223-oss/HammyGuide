/** v3 habitat assets. GLB scenes stay cached; clones share geometry. */

import { makeMalt } from './malt.js'
import {sizeAt} from '@shared/habitat/growth.js'
import { growthStage } from '@shared/habitat/supplies.js'

const ROOM = {
  table: '/models/polyhaven-side-table-01.glb',
  plant: '/models/polyhaven-potted-plant-04.glb',
  duck: '/models/polyhaven-rubber-duck-toy.glb',
}

const COAT_FILE = {
  syrian: 'syrian-golden',
  'syrian-cream': 'syrian-cream',
  'syrian-white': 'syrian-cream',
  'syrian-black': 'syrian-panda',
  'syrian-panda': 'syrian-panda',
  poli: 'syrian-calico',
  'winter-white': 'dwarf-winter-white',
  pudding: 'dwarf-pudding',
  silver: 'dwarf-silver-fox',
  lilac: 'dwarf-sapphire',
  campbell: 'dwarf-campbell',
  'campbell-black': 'dwarf-campbell',
  'campbell-white': 'dwarf-silver-fox',
  roborovski: 'dwarf-roborovski',
  'robo-white': 'dwarf-roborovski',
}

const LOOKS = {
  syrian: { scale: 1, plump: 1 },
  'syrian-cream': { scale: 1, plump: 1 },
  'syrian-white': { scale: 0.98, plump: 1 },
  'syrian-black': { scale: 1, plump: 1 },
  'syrian-panda': { scale: 1, plump: 1 },
  poli: { scale: 0.98, plump: 1.02 },
  'winter-white': { scale: 0.74, plump: 1.06 },
  pudding: { scale: 0.74, plump: 1.08 },
  silver: { scale: 0.72, plump: 1.06 },
  lilac: { scale: 0.74, plump: 1.06 },
  campbell: { scale: 0.7, plump: 1.08 },
  'campbell-black': { scale: 0.7, plump: 1.08 },
  'campbell-white': { scale: 0.7, plump: 1.08 },
  roborovski: { scale: 0.58, plump: 1.1 },
  'robo-white': { scale: 0.58, plump: 1.1 },
}

const PROP_IDS = [
  'hideout-birch-chamber', 'hideout-mushroom', 'hideout-bear-ceramic', 'hideout-cork-tunnel',
  'wheel-acrylic-clear', 'wheel-birch-wood', 'wheel-pastel-mint',
  'bowl-ceramic-flower', 'bowl-ceramic-carrot', 'bowl-birch-dish',
  'water-stand-bottle', 'water-ceramic-dish',
  'sandbath-acrylic-lid', 'sandbath-ceramic-cloud', 'sandbath-corner-wood',
  'toy-bendy-bridge', 'toy-wooden-seesaw', 'toy-platform-ladder', 'decor-millet-sprays',
  'toy-chew-sticks', 'toy-willow-ball', 'toy-wooden-swing', 'toy-herb-pot',
]

let THREE = null
let ready = false
let envMap = null
const models = new Map()
const coats = new Map()
const maps = {}

function markShared(root, owned = false) {
  root.traverse((node) => {
    node.userData.shared = true
    if (owned) node.userData.ownedMaterial = true
    if (node.isMesh) {
      node.castShadow = true
      node.receiveShadow = true
      node.frustumCulled = false
    }
  })
}

function loadTexture(loader, url, srgb, flipY = true) {
  const texture = loader.load(url)
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.flipY = flipY
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  texture.userData = { shared: true }
  return texture
}

function coatTexture(loader, url) {
  const texture = loader.load(url)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.flipY = false
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = 8
  texture.userData = { shared: true }
  return texture
}

export function assetsReady() {
  return ready
}

export function habitatMaps() {
  return maps
}

export function lookFor(choiceId) {
  return LOOKS[choiceId] || LOOKS.syrian
}

export function coatIdFor(choiceId) {
  return COAT_FILE[choiceId] || COAT_FILE.syrian
}

let loader
const requests=new Map()
// Variants that reuse another model with a different size and finish.
export const MODEL_OF={'wheel-peach-large':'wheel-pastel-mint'}
export function getModel(name){
  const id=MODEL_OF[name]||name
  if(!loader||!id||models.has(id)||(!PROP_IDS.includes(id)&&!Object.hasOwn(ROOM,id)))return null
  if(!requests.has(id)){
    const path=ROOM[id]||'/models/v3/props/'+id+'.glb'
    requests.set(id,loader.loadAsync(path).then(gltf=>{models.set(id,gltf);return true})
      .catch(()=>false).finally(()=>requests.delete(id)))
  }
  return requests.get(id)
}
export function loadedModel(id){return models.has(MODEL_OF[id]||id)}
export async function preloadHabitat(three, renderer,items=[]) {
  THREE = three
  if (ready) return
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
  const gltfLoader = new GLTFLoader()
  const texLoader = new THREE.TextureLoader()
  loader=gltfLoader
  const jobs=items.map(i=>getModel(i.props?.style))
  maps.oak = {
    map: loadTexture(texLoader, '/textures/lite/oak_wood_planks_diffuse_1k.webp', true),
    normalMap: loadTexture(texLoader, '/textures/lite/oak_wood_planks_nor_gl_1k.webp', false),
    roughnessMap: loadTexture(texLoader, '/textures/lite/oak_wood_planks_rough_1k.webp', false),
    aoMap: loadTexture(texLoader, '/textures/lite/oak_wood_planks_arm_1k.webp', false),
  }
  maps.sand = {
    map: loadTexture(texLoader, '/textures/lite/dense_sand_diffuse_1k.webp', true),
    normalMap: loadTexture(texLoader, '/textures/lite/dense_sand_nor_gl_1k.webp', false),
    roughnessMap: loadTexture(texLoader, '/textures/lite/dense_sand_rough_1k.webp', false),
    aoMap: loadTexture(texLoader, '/textures/lite/dense_sand_arm_1k.webp', false),
  }
  envMap = warmStudio(renderer)
  await Promise.all(jobs)
  ready = true
}

// A cream room with a ceiling lamp and one window, captured once for soft reflections.
// Neutral walls keep white fur white, and there is no image to download.
function warmStudio(renderer){
  const room=new THREE.Scene(),box=new THREE.BoxGeometry(1,1,1)
  const add=(color,power,x,y,z,w,h,d,side=THREE.FrontSide)=>{
    const node=new THREE.Mesh(box,new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power),side}))
    node.position.set(x,y,z);node.scale.set(w,h,d);room.add(node)
  }
  add(0xfff0e2,.9,0,0,0,20,12,20,THREE.BackSide)
  add(0xe2c3a2,.75,0,-5.9,0,20,.1,20)
  add(0xfff6ea,14,-2,5.8,3,7,.1,5)
  add(0xfff8f0,7,-9.8,1.5,4,.1,5,7)
  add(0xffe6cc,3.5,9.8,1,-2,.1,4,5)
  const pmrem=new THREE.PMREMGenerator(renderer)
  const map=pmrem.fromScene(room,.03).texture
  pmrem.dispose()
  room.traverse(n=>n.material?.dispose());box.dispose()
  return map
}

export function applyStudioEnvironment(scene) {
  if (!scene || !envMap) return false
  scene.environment = envMap
  scene.environmentIntensity = .24
  return true
}

function cloneMaterials(root) {
  root.traverse((node) => {
    if (!node.isMesh || !node.material) return
    const source = Array.isArray(node.material) ? node.material : [node.material]
    const cloned = source.map((material) => {
      const next = material.clone()
      if (next.transparent || next.opacity < 0.99) {
        next.transparent = true
        next.depthWrite = false
        next.side = THREE.DoubleSide
      }
      next.needsUpdate = true
      return next
    })
    node.material = Array.isArray(node.material) ? cloned : cloned[0]
    node.userData.ownedMaterial = true
  })
}

export function cloneModel(key) {
  const gltf = models.get(key)
  if (!gltf || !THREE) return null
  const root = gltf.scene.clone(true)
  cloneMaterials(root)
  markShared(root, true)
  return root
}

export function groundModel(root, scale = 100) {
  if (!root || !THREE) return root
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const center = box.getCenter(new THREE.Vector3())
  root.position.x -= center.x
  root.position.z -= center.z
  root.position.y -= box.min.y
  root.updateMatrixWorld(true)
  return root
}

export function fitInside(root, width, height, depth) {
  if (!root || !THREE) return root
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.set(1, 1, 1)
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const scale = Math.min(
    width / Math.max(size.x, 0.0001),
    height / Math.max(size.y, 0.0001),
    depth / Math.max(size.z, 0.0001),
  )
  root.scale.setScalar(scale)
  root.updateMatrixWorld(true)
  const fitted = new THREE.Box3().setFromObject(root)
  const center = fitted.getCenter(new THREE.Vector3())
  root.position.x -= center.x
  root.position.z -= center.z
  root.position.y -= fitted.min.y
  return root
}

const PLUSH = {
  syrian: { fur: 0xe7ac6d, belly: 0xfff1dc, cheek: 0xf0a898, stripe: 0 },
  'syrian-cream': { fur: 0xf3d7ae, belly: 0xfff6ea, cheek: 0xf2b8aa, stripe: 0 },
  'syrian-white': { fur: 0xf7f3ee, belly: 0xffffff, cheek: 0xf3c4be, stripe: 0 },
  'syrian-black': { fur: 0x4a403a, belly: 0x7a6a60, cheek: 0xc9928c, stripe: 0 },
  'syrian-panda': { fur: 0xf4efe8, belly: 0xffffff, cheek: 0xf0c0b8, stripe: 0x3a312c },
  poli: { fur: 0xe0b07a, belly: 0xf8e6cc, cheek: 0xeea090, stripe: 0 },
  'winter-white': { fur: 0xa29891, belly: 0xfaf7f3, cheek: 0xf0b8b4, stripe: 0x514744 },
  pudding: { fur: 0xf2d398, belly: 0xfff6dc, cheek: 0xf2b8a4, stripe: 0xd39d59 },
  silver: { fur: 0xf3f0ea, belly: 0xffffff, cheek: 0xf3c4be, stripe: 0xb8b6b2 },
  lilac: { fur: 0xaca8bc, belly: 0xf6eef6, cheek: 0xe8b8c4, stripe: 0x6e687a },
  campbell: { fur: 0xbba081, belly: 0xf6e6d2, cheek: 0xf0b0a2, stripe: 0x7a624c },
  'campbell-black': { fur: 0x5a4a42, belly: 0x8d786c, cheek: 0xd0a098, stripe: 0x2e2622 },
  'campbell-white': { fur: 0xf6f1ea, belly: 0xffffff, cheek: 0xf0c4bc, stripe: 0xd9d2c8 },
  roborovski: { fur: 0xd8af7a, belly: 0xfff6e8, cheek: 0xf2bcaa, stripe: 0 },
  'robo-white': { fur: 0xebe6da, belly: 0xffffff, cheek: 0xf3c8c0, stripe: 0 },
}

export function plushLook(choiceId) {
  return PLUSH[choiceId] || PLUSH.syrian
}

export async function makeHamster(choiceId, growthPct = 0, shells = 20) {
  return makeMalt(THREE, choiceId, growthStage(growthPct), lookFor(choiceId), plushLook(choiceId),sizeAt(growthPct),shells)
}

export function oakMaterial(repeat = 1) {
  if (!THREE || !maps.oak) return null
  const material = new THREE.MeshStandardMaterial({
    color: 0xfff6ea,
    map: maps.oak.map,
    normalMap: maps.oak.normalMap,
    roughnessMap: maps.oak.roughnessMap,
    roughness: 0.72,
    metalness: 0.02,
  })
  material.userData.repeat = repeat
  return material
}

export function sandMaterial(tint = 0xf3e0c0) {
  if (!THREE || !maps.sand) return null
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: maps.sand.map,
    normalMap: maps.sand.normalMap,
    roughnessMap: maps.sand.roughnessMap,
    roughness: 0.94,
    metalness: 0,
  })
}

export function ensureUv2(geometry) {
  if (geometry?.attributes?.uv && !geometry.attributes.uv2) {
    geometry.setAttribute('uv2', geometry.attributes.uv)
  }
}
