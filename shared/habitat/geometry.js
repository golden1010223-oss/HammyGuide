/** Habitat geometry in centimetres. Rectangles rotate around their center. */

export function vertices(item) {
  const rot = ((item.rotationDeg || 0) * Math.PI) / 180
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const hw = item.wCm / 2
  const hd = item.dCm / 2
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, ly]) => ({
    x: item.xCm + lx * cos - ly * sin,
    y: item.yCm + lx * sin + ly * cos,
  }))
}

export function pointInItem(x, y, item) {
  const rot = (-(item.rotationDeg || 0) * Math.PI) / 180
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const dx = x - item.xCm
  const dy = y - item.yCm
  const lx = dx * cos - dy * sin
  const ly = dx * sin + dy * cos
  return Math.abs(lx) <= item.wCm / 2 + 1e-6 && Math.abs(ly) <= item.dCm / 2 + 1e-6
}

export function isOutOfBounds(item, lengthCm, widthCm, eps = 0.05) {
  return vertices(item).some(
    (p) => p.x < -eps || p.y < -eps || p.x > lengthCm + eps || p.y > widthCm + eps,
  )
}

export function itemLayer(item) {
  return item.layer || 'object'
}

function boundsOf(verts) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of verts) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return { minX, minY, maxX, maxY }
}

function separated(a, b) {
  return a.maxX < b.minX || b.maxX < a.minX || a.maxY < b.minY || b.maxY < a.minY
}

function normals(verts) {
  const out = []
  for (let i = 0; i < verts.length; i += 1) {
    const p = verts[i]
    const q = verts[(i + 1) % verts.length]
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
    out.push({ x: -(q.y - p.y) / len, y: (q.x - p.x) / len })
  }
  return out
}

function project(verts, axis) {
  let min = Infinity
  let max = -Infinity
  for (const v of verts) {
    const p = v.x * axis.x + v.y * axis.y
    min = Math.min(min, p)
    max = Math.max(max, p)
  }
  return { min, max }
}

/** True only when the overlap is deeper than toleranceCm (default 0.5). */
export function overlaps(a, b, toleranceCm = 0.5) {
  if(a.props?.supportId && a.props.supportId===b.uid || b.props?.supportId && b.props.supportId===a.uid)return false
  const bottomA=Number(a.props?.elevationCm)||0,bottomB=Number(b.props?.elevationCm)||0
  if(bottomA>bottomB && b.hCm && bottomA>=bottomB+b.hCm || bottomB>bottomA && a.hCm && bottomB>=bottomA+a.hCm)return false
  const va = vertices(a)
  const vb = vertices(b)
  if (separated(boundsOf(va), boundsOf(vb))) return false
  for (const axis of [...normals(va), ...normals(vb)]) {
    const pa = project(va, axis)
    const pb = project(vb, axis)
    const depth = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min)
    if (depth <= toleranceCm) return false
  }
  return true
}

export function collisionPairs(items, toleranceCm = 0.5) {
  const pairs = []
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (itemLayer(items[i]) !== itemLayer(items[j])) continue
      if (overlaps(items[i], items[j], toleranceCm)) pairs.push([items[i].uid, items[j].uid])
    }
  }
  return pairs
}

export function outOfBoundsIds(items, lengthCm, widthCm) {
  return items.filter((item) => isOutOfBounds(item, lengthCm, widthCm)).map((item) => item.uid)
}

export function remainingFloor(cage, items) {
  const L = Number(cage.lengthCm) || 0
  const W = Number(cage.widthCm) || 0
  if (L <= 0 || W <= 0) {
    return { totalCm2: 0, coveredCm2: 0, remainingCm2: 0, largestClearCm2: 0, stepCm: 1 }
  }
  const step = L * W > 80000 ? 2 : 1
  const cols = Math.ceil(L / step)
  const rows = Math.ceil(W / step)
  const grid = new Uint8Array(cols * rows)
  const objects = items.filter((item) => itemLayer(item) === 'object')
  let covered = 0
  let total = 0
  for (let iy = 0; iy < rows; iy += 1) {
    for (let ix = 0; ix < cols; ix += 1) {
      const x = (ix + 0.5) * step
      const y = (iy + 0.5) * step
      const idx = iy * cols + ix
      if (x > L || y > W) {
        grid[idx] = 1
        continue
      }
      total += 1
      for (const item of objects) {
        if (pointInItem(x, y, item)) {
          grid[idx] = 1
          covered += 1
          break
        }
      }
    }
  }
  const cell = step * step
  return {
    totalCm2: total * cell,
    coveredCm2: covered * cell,
    remainingCm2: (total - covered) * cell,
    largestClearCm2: largestClear(grid, cols, rows) * cell,
    stepCm: step,
  }
}

function largestClear(grid, cols, rows) {
  const seen = new Uint8Array(grid.length)
  let best = 0
  const stack = []
  for (let i = 0; i < grid.length; i += 1) {
    if (grid[i] || seen[i]) continue
    let size = 0
    stack.push(i)
    seen[i] = 1
    while (stack.length) {
      const cur = stack.pop()
      size += 1
      const x = cur % cols
      const y = (cur - x) / cols
      const next = []
      if (x > 0) next.push(cur - 1)
      if (x + 1 < cols) next.push(cur + 1)
      if (y > 0) next.push(cur - cols)
      if (y + 1 < rows) next.push(cur + cols)
      for (const n of next) {
        if (!grid[n] && !seen[n]) {
          seen[n] = 1
          stack.push(n)
        }
      }
    }
    if (size > best) best = size
  }
  return best
}

export function snapCm(value, step) {
  const s = step || 1
  return Math.round(value / s) * s
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}
