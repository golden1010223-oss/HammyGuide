<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({ active: Boolean })
const canvas = ref(null)
let frame = 0
let flakes = []
let running = false

function resize() {
  const el = canvas.value
  if (!el) return
  el.width = window.innerWidth
  el.height = window.innerHeight
}

let last=0
function tick(now=performance.now()) {
  frame = 0
  const el = canvas.value
  if (!running || !el) return
  if (document.hidden) {
    frame = requestAnimationFrame(tick)
    return
  }
  const ctx = el.getContext('2d')
  const dt=Math.min(50,now-last)*.001
  last=now
  const inRoom=!!document.querySelector('.hab-stage')
  ctx.clearRect(0, 0, el.width, el.height)
  for (const flake of flakes) {
    flake.y += flake.s*dt*48
    flake.x += Math.sin(flake.y * 0.016) * 19*dt
    if (flake.y > el.height) {
      flake.y = -8
      flake.x = Math.random() * el.width
    }
    const centre=flake.x>el.width*.18 && flake.x<el.width*.82
    ctx.globalAlpha = flake.a * (centre ? (inRoom ? .33 : .09) : .62)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    if(flake.r>3.05 && !centre){
      ctx.lineWidth=1.2
      ctx.strokeStyle='#fff'
      for(let k=0;k<6;k++){
        const a=k*Math.PI/3+flake.y*.009
        ctx.moveTo(flake.x,flake.y)
        ctx.lineTo(flake.x+5*Math.cos(a),flake.y+5*Math.sin(a))
      }
      ctx.stroke()
      continue
    }
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  frame = requestAnimationFrame(tick)
}

function start() {
  if (running || !props.active) return
  resize()
  flakes = Array.from({ length: Math.min(78,Math.ceil(window.innerWidth/14)) }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    r: 1.2 + Math.random() * 2.2,
    s: 0.6 + Math.random() * 1.3,
    a: 0.45 + Math.random() * 0.5,
  }))
  running = true
  tick()
}

function stop() {
  running = false
  cancelAnimationFrame(frame)
  const el = canvas.value
  if (el) el.getContext('2d')?.clearRect(0, 0, el.width, el.height)
}

watch(() => props.active, (value) => { value ? start() : stop() })
onMounted(() => { window.addEventListener('resize', resize); if (props.active) start() })
onUnmounted(() => { window.removeEventListener('resize', resize); stop() })
</script>

<template>
  <canvas ref="canvas" class="snow" aria-hidden="true" />
</template>
