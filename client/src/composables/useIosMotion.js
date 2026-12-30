import { gsap } from 'gsap'

export const IOS_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const IOS_POP = 'cubic-bezier(0.34, 1.4, 0.64, 1)'

export function motionMode() {
  return document.documentElement.dataset.motion || 'full'
}

export function prefersReducedMotion() {
  return motionMode() === 'reduced'
}

function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t
  const sampleY = (t) => ((ay * t + by) * t + cy) * t
  const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx
  return (progress) => {
    const x = Math.min(1, Math.max(0, progress))
    let t = x
    for (let i = 0; i < 5; i += 1) {
      const dx = sampleX(t) - x
      const d = sampleDX(t)
      if (Math.abs(dx) < 1e-4 || Math.abs(d) < 1e-4) break
      t -= dx / d
    }
    return sampleY(Math.min(1, Math.max(0, t)))
  }
}

export const iosEase = bezier(0.22, 1, 0.36, 1)
export const iosPop = bezier(0.34, 1.4, 0.64, 1)

export function springTo(target, vars = {}) {
  if (!target) return null
  const { duration = 0.28, ease = iosEase, ...motion } = vars
  if (prefersReducedMotion()) {
    gsap.set(target, motion)
    return null
  }
  return gsap.to(target, {
    duration,
    ease,
    overwrite: 'auto',
    force3D: true,
    ...motion,
  })
}

export function movePill(pill, next, animate = true) {
  if (!pill || !next) return null
  const width = Math.max(1, next.width || 1)
  const height = next.height
  const x = next.x || 0
  const y = next.y || 0
  const size = { width, transformOrigin: '0 0' }
  if (height != null) size.height = Math.max(1, height)
  if (!animate || prefersReducedMotion() || pill.offsetWidth < 2) {
    gsap.killTweensOf(pill)
    gsap.set(pill, { ...size, x, y, scaleX: 1, scaleY: 1, force3D: true })
    return null
  }
  const prevX = Number(gsap.getProperty(pill, 'x')) || 0
  const prevY = Number(gsap.getProperty(pill, 'y')) || 0
  const prevW = pill.offsetWidth || width
  const prevH = pill.offsetHeight || height || prevW
  gsap.set(pill, size)
  return gsap.fromTo(
    pill,
    {
      x: prevX,
      y: prevY,
      scaleX: prevW / width,
      scaleY: height != null ? prevH / Math.max(1, height) : 1,
    },
    {
      x,
      y,
      scaleX: 1,
      scaleY: 1,
      duration: motionMode() === 'full' ? .36 : .18,
      ease: motionMode() === 'full' ? bezier(.25,.86,.32,1.055) : iosEase,
      overwrite: 'auto',
      force3D: true,
    },
  )
}

export function glidePill(pill, active) {
  if (!pill || !active) return null
  return movePill(pill, {
    x: active.offsetLeft,
    y: 0,
    width: active.offsetWidth,
  }, true)
}

export function bounceIcon(icon) {
  if (!icon || prefersReducedMotion()) return
  gsap.killTweensOf(icon)
  gsap.timeline()
    .to(icon,{y:motionMode()==='full'?-2:0,scale:1.1,duration:.13,ease:'power2.out'})
    .to(icon,{y:0,scale:1,duration:.26,ease:iosPop})
}
