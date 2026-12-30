let installed = false

export function installMotion(settings) {
  if (installed) return
  installed = true
  const fine = window.matchMedia('(pointer: fine)').matches
  const root = document.documentElement
  const full = () => settings.effectiveMotion === 'full'
  const alive = () => settings.effectiveMotion !== 'reduced'

  window.addEventListener('pointermove', (event) => {
    if(event.target.closest?.('.studio'))return
    const nx = (event.clientX / window.innerWidth - 0.5) * 5
    const ny = (event.clientY / window.innerHeight - 0.5) * 4
    root.style.setProperty('--eye-x', `${nx.toFixed(2)}px`)
    root.style.setProperty('--eye-y', `${ny.toFixed(2)}px`)
    root.style.setProperty('--mx', `${event.clientX}px`)
    root.style.setProperty('--my', `${event.clientY}px`)

    if (!full() || !fine) return
    const card = event.target.closest?.('.tilt')
    if (card) {
      const rect = card.getBoundingClientRect()
      const px = (event.clientX - rect.left) / rect.width
      const py = (event.clientY - rect.top) / rect.height
      card.style.setProperty('--rx', `${((0.5 - py) * 8).toFixed(2)}deg`)
      card.style.setProperty('--ry', `${((px - 0.5) * 10).toFixed(2)}deg`)
      card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
      card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
    }

  }, { passive: true })

  document.addEventListener('pointerout', (event) => {
    const card = event.target.closest?.('.tilt')
    if (card && !card.contains(event.relatedTarget)) {
      card.style.setProperty('--rx', '0deg')
      card.style.setProperty('--ry', '0deg')
    }
  })


  // One press per control. Independent scale leaves positioning and Vue transitions intact.
  const effects = new WeakMap()
  const pressed = new Map()
  function release(id, cancelled = false) {
    const entry = pressed.get(id)
    if (!entry) return
    pressed.delete(id)
    const { el, down, depth } = entry
    if (effects.get(el) !== down) return
    const at = parseFloat(getComputedStyle(el).scale) || 1
    down.cancel()
    if (!alive() || !el.isConnected) return
    const spring = full() && !cancelled
    const frames = [{scale: at}]
    if (spring && at > 1-depth*.8) frames.push({scale: 1-depth, offset: .14})
    if (spring) frames.push({scale: 1+depth*.26, offset:.53})
    frames.push({scale:1})
    const up = el.animate(frames.map(f=>({...f,easing:'cubic-bezier(.25,.6,.3,1)'})), {
      duration:spring ? 340 : 145
    })
    effects.set(el, up)
    up.onfinish = () => { if (effects.get(el) === up) effects.delete(el) }
  }

  function press(e,id) {
    const el=e.target.closest?.('button, a.btn, .tabbar a, .guide-row, .chip, .motion-button, summary, .panel.lift')
    if (!el?.animate || !alive() || el.matches(':disabled,[aria-disabled=true],.login-scrim,.drawer-back,.scrim')) return
    if (el.closest('.hab-page.arranging,.supply-dock,.edit-dock,.hab-cage-panel,.login-page .send')) return
    release(id,true)
    const depth = Math.max(.018,Math.min(.082,4.3/Math.max(el.offsetWidth,1))) * (full()?1:.54)
    const at = parseFloat(getComputedStyle(el).scale) || 1
    effects.get(el)?.cancel()
    const down = el.animate([{scale:at},{scale:1-depth}],{
      duration:90,easing:'cubic-bezier(.22,.75,.32,1)',fill:'forwards'
    })
    effects.set(el,down)
    pressed.set(id,{el,down,depth})
  }
  document.addEventListener('pointerdown',e=>{ if(e.isPrimary && e.button===0) press(e,e.pointerId) },true)
  window.addEventListener('pointerup',e=>release(e.pointerId),true)
  window.addEventListener('pointercancel',e=>release(e.pointerId,true),true)
  document.addEventListener('keydown',e=>{
    if(!e.repeat && [' ','Enter'].includes(e.key)) press(e,e.key)
  },true)
  window.addEventListener('keyup',e=>release(e.key),true)
  window.addEventListener('blur',()=>pressed.forEach((_,id)=>release(id,true)))
}
