export async function celebrateAt(x = 0.5, y = 0.58) {
  const confetti = (await import('canvas-confetti')).default
  const origin = {
    x: Number.isFinite(Number(x)) ? Number(x) : 0.5,
    y: Number.isFinite(Number(y)) ? Number(y) : 0.58,
  }
  const colors = ['#F2A65A', '#8FAF91', '#E8CDAF', '#FFF6EA', '#C4844A']
  confetti({ particleCount: 28, spread: 52, startVelocity: 22, origin, colors, scalar: 0.7, ticks: 90 })
}
