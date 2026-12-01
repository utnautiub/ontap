/** Pháo giấy nhẹ bằng canvas, không cần thư viện ngoài */
import { prefersReducedMotion } from './motion'
const COLORS = ['#22c39a', '#5eead4', '#a7f3d0', '#fbbf24', '#f472b6', '#60a5fa']

type P = { x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; color: string; shape: 0 | 1 }

export function confetti({ count = 140, duration = 2800 } = {}) {
  if (typeof window === 'undefined') return
  if (prefersReducedMotion()) return

  const canvas = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth
  const H = window.innerHeight
  canvas.width = W * dpr
  canvas.height = H * dpr
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '100' })
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')!
  ctx.scale(dpr, dpr)

  const parts: P[] = []
  for (let i = 0; i < count; i++) {
    const fromLeft = i % 2 === 0
    parts.push({
      x: fromLeft ? -10 : W + 10,
      y: H * (0.55 + Math.random() * 0.3),
      vx: (fromLeft ? 1 : -1) * (6 + Math.random() * 9),
      vy: -(10 + Math.random() * 10),
      r: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[i % COLORS.length],
      shape: Math.random() > 0.5 ? 1 : 0,
    })
  }

  const start = performance.now()
  const tick = (t: number) => {
    const el = t - start
    ctx.clearRect(0, 0, W, H)
    const fade = Math.max(0, 1 - Math.max(0, el - duration * 0.7) / (duration * 0.3))
    for (const p of parts) {
      p.vy += 0.35
      p.vx *= 0.985
      p.vy *= 0.985
      p.x += p.vx
      p.y += p.vy
      p.rot += p.vr
      ctx.save()
      ctx.globalAlpha = fade
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.fillStyle = p.color
      if (p.shape) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r)
      else {
        ctx.beginPath()
        ctx.arc(0, 0, p.r / 1.4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
    if (el < duration) requestAnimationFrame(tick)
    else canvas.remove()
  }
  requestAnimationFrame(tick)
}
