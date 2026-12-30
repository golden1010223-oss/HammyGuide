<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  cage: { type: Object, required: true },
  items: { type: Array, required: true },
})
const host = ref(null)
let renderer
let frame
let disposed = false

async function draw() {
  const THREE = await import('three')
  if (disposed || !host.value) return
  const width = host.value.clientWidth || 320
  const height = 280
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    host.value.replaceChildren(renderer.domElement)
  }
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#fff8ed')
  const camera = new THREE.PerspectiveCamera(40, width / height, 1, 2000)
  const L = props.cage.lengthCm
  const W = props.cage.widthCm
  const H = props.cage.heightCm
  camera.position.set(L * 0.7, H * 1.4, W * 1.6)
  camera.lookAt(L / 2, 0, W / 2)
  scene.add(new THREE.AmbientLight(0xffffff, 0.85))
  const sun = new THREE.DirectionalLight(0xfff1df, 0.8)
  sun.position.set(40, 80, 20)
  scene.add(sun)
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(L, 2, W),
    new THREE.MeshStandardMaterial({ color: 0xe8cdaf }),
  )
  floor.position.set(L / 2, -1, W / 2)
  scene.add(floor)
  for (const item of props.items) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(item.wCm, Math.max(item.hCm || 8, 4), item.dCm),
      new THREE.MeshStandardMaterial({ color: item.layer === 'zone' ? 0x8faf91 : 0xa66b45 }),
    )
    mesh.position.set(item.xCm, (item.hCm || 8) / 2, item.yCm)
    mesh.rotation.y = -((item.rotationDeg || 0) * Math.PI) / 180
    scene.add(mesh)
  }
  renderer.render(scene, camera)
  cancelAnimationFrame(frame)
}

watch(() => [props.cage, props.items], draw, { deep: true })
onMounted(draw)
onUnmounted(() => {
  disposed = true
  cancelAnimationFrame(frame)
  renderer?.dispose()
})
</script>

<template>
  <div>
    <p>3D 只是盒子示意，不是產品渲染，也不能看出跑輪是否合格。</p>
    <div ref="host" style="min-height:280px;border-radius:16px;overflow:hidden;background:#fff8ed" />
  </div>
</template>
