import { catalogEntry } from '@shared/habitat/catalog.js'
import { supplyById, defaultSupply } from '@shared/habitat/supplies.js'
import { assetsReady,getModel } from './assets.js'
import { buildProp, disposeObject } from './models.js'

const cache = new Map()
let queue = Promise.resolve()
let renderer = null
let idleTimer = 0

export function renderThumb(type) {
  const key = `${type}:${assetsReady() ? 'ready' : 'wait'}`
  if (cache.has(key)) return Promise.resolve(cache.get(key))
  const pending=getModel(type)
  const job = queue.then(async()=>{await pending;return draw(type,key)})
  queue = job.then(() => {}, () => {})
  return job
}

async function draw(type, key) {
  if (cache.has(key)) return cache.get(key)
  const THREE = await import('three')
  const style = supplyById(type) || defaultSupply(type)
  const entry = style || catalogEntry(type)
  if (!entry) return ''
  const gl = renderer || new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer = gl
  gl.setPixelRatio(1)
  gl.setSize(320, 240, false)
  gl.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  gl.setClearColor(0xffffff,0)
  scene.add(new THREE.HemisphereLight(0xfff9ed,0xd8bdac, 1.95))
  const sun = new THREE.DirectionalLight(0xfff9ef, 1.85)
  sun.position.set(30, 50, 24)
  scene.add(sun)
  const item = {
    ...entry,
    uid: `thumb-${type}`,
    xCm: 0,
    yCm: 0,
    rotationDeg: -18,
    props: { ...(entry.props || {}), food: entry.type === 'foodBowl' ? 'pellets' : entry.props?.food },
  }
  const prop = buildProp(THREE, item)
  // Fit actual projected vertices, including handles, tunnels and wheel stands.
  // Framing is independent of the item's size and the CSS height of its card.
  scene.add(prop)
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,800)
  const center = new THREE.Box3().setFromObject(prop).getCenter(new THREE.Vector3())
  const low = ['foodBowl','sandBath'].includes(entry.type)
  const offset = new THREE.Vector3(entry.type==='tunnel'? .88 : .42, low ? .92 : .39,1)
  camera.position.copy(center).addScaledVector(offset,120)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const bounds = new THREE.Box3()
  const v = new THREE.Vector3(), mv = new THREE.Matrix4()
  prop.traverseVisible(obj=>{
    const points=obj.geometry?.attributes?.position
    if(!points || obj.userData.pick) return
    mv.multiplyMatrices(camera.matrixWorldInverse,obj.matrixWorld)
    for(let i=0;i<points.count;i++) bounds.expandByPoint(v.fromBufferAttribute(points,i).applyMatrix4(mv))
  })
  if(bounds.isEmpty()) {disposeObject(prop);return ''}
  const {x,y}=bounds.getCenter(v)
  const size=bounds.getSize(new THREE.Vector3())
  const half=Math.max(size.x*.75,size.y,.01)*.565
  camera.left=x-half*4/3; camera.right=x+half*4/3
  camera.top=y+half; camera.bottom=y-half
  camera.updateProjectionMatrix()
  gl.render(scene, camera)
  const url = gl.domElement.toDataURL('image/png')
  scene.remove(prop)
  disposeObject(prop)
  cache.set(key, url)
  window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => {
    renderer?.dispose()
    renderer = null
  }, 1500)
  return url
}
