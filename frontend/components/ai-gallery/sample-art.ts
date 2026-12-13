// 비어 있는 액자 자리에 거는 샘플 작품: 브라우저 캔버스에 자리 번호로 정해진 추상화를 그림
// (외부 이미지가 없어 CORS·로딩 걱정이 없고, 같은 자리는 늘 같은 그림)

function rng(seed: number) {
  let s = seed * 9301 + 49297
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const PALETTES = [
  ["#0f172a", "#1e3a8a", "#3b82f6", "#93c5fd", "#fde68a"],
  ["#fff7ed", "#fb923c", "#f43f5e", "#7c3aed", "#1e1b4b"],
  ["#f8fafc", "#0f766e", "#14b8a6", "#f59e0b", "#1f2937"],
  ["#052e16", "#15803d", "#86efac", "#fef9c3", "#f97316"],
  ["#1c1917", "#b45309", "#f59e0b", "#fde68a", "#fafaf9"],
  ["#020617", "#4c1d95", "#a855f7", "#f0abfc", "#e0f2fe"],
  ["#fafaf9", "#dc2626", "#2563eb", "#facc15", "#111827"],
]

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number, pal: string[]) => void

const gradientBg = (ctx: CanvasRenderingContext2D, w: number, h: number, a: string, b: string) => {
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

const painters: Painter[] = [
  // 파동
  (ctx, w, h, r, p) => {
    gradientBg(ctx, w, h, p[0], p[1])
    for (let i = 0; i < 46; i++) {
      ctx.beginPath()
      const amp = 20 + r() * 60
      const freq = 0.004 + r() * 0.01
      const y0 = (i / 46) * h
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0 + Math.sin(x * freq + i * 0.5) * amp)
      ctx.strokeStyle = p[2 + (i % 3)]
      ctx.globalAlpha = 0.35 + r() * 0.4
      ctx.lineWidth = 2 + r() * 4
      ctx.stroke()
    }
  },
  // 원형 리듬
  (ctx, w, h, r, p) => {
    ctx.fillStyle = p[0]
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 26; i++) {
      ctx.beginPath()
      ctx.arc(r() * w, r() * h, 30 + r() * w * 0.28, 0, Math.PI * 2)
      ctx.fillStyle = p[1 + Math.floor(r() * 4)]
      ctx.globalAlpha = 0.25 + r() * 0.45
      ctx.fill()
    }
  },
  // 기하학 면
  (ctx, w, h, r, p) => {
    ctx.fillStyle = p[0]
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 18; i++) {
      ctx.save()
      ctx.translate(r() * w, r() * h)
      ctx.rotate(r() * Math.PI)
      ctx.fillStyle = p[1 + Math.floor(r() * 4)]
      ctx.globalAlpha = 0.7 + r() * 0.3
      ctx.fillRect(-w * 0.2, -h * 0.05, w * (0.15 + r() * 0.4), h * (0.05 + r() * 0.25))
      ctx.restore()
    }
  },
  // 붓질
  (ctx, w, h, r, p) => {
    gradientBg(ctx, w, h, p[0], p[1])
    for (let i = 0; i < 260; i++) {
      ctx.beginPath()
      const x = r() * w
      const y = r() * h
      ctx.ellipse(x, y, 10 + r() * 40, 4 + r() * 10, r() * Math.PI, 0, Math.PI * 2)
      ctx.fillStyle = p[2 + Math.floor(r() * 3)]
      ctx.globalAlpha = 0.2 + r() * 0.5
      ctx.fill()
    }
  },
  // 노을과 물비늘
  (ctx, w, h, r, p) => {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.6)
    g.addColorStop(0, p[4])
    g.addColorStop(0.6, p[3])
    g.addColorStop(1, p[2])
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h * 0.6)
    ctx.beginPath()
    ctx.arc(w * 0.5, h * 0.58, w * 0.16, Math.PI, 0)
    ctx.fillStyle = p[1]
    ctx.globalAlpha = 0.9
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = p[0]
    ctx.fillRect(0, h * 0.6, w, h * 0.4)
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = p[2 + Math.floor(r() * 2)]
      ctx.globalAlpha = 0.25 + r() * 0.5
      const y = h * 0.62 + r() * h * 0.36
      const len = 10 + r() * 80 * (1 - Math.abs(r() - 0.5))
      ctx.fillRect(w * 0.5 - len / 2 + (r() - 0.5) * w * 0.4, y, len, 3)
    }
  },
  // 별빛 성운
  (ctx, w, h, r, p) => {
    ctx.fillStyle = p[0]
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 7; i++) {
      const g = ctx.createRadialGradient(r() * w, r() * h, 0, w / 2, h / 2, w * 0.6)
      g.addColorStop(0, p[2 + (i % 3)])
      g.addColorStop(1, "transparent")
      ctx.globalAlpha = 0.25
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = "#ffffff"
      ctx.globalAlpha = r()
      const s = r() < 0.95 ? 1.5 : 4
      ctx.fillRect(r() * w, r() * h, s, s)
    }
  },
  // 흐름선
  (ctx, w, h, r, p) => {
    ctx.fillStyle = p[0]
    ctx.fillRect(0, 0, w, h)
    const k = 0.004 + r() * 0.004
    for (let i = 0; i < 700; i++) {
      let x = r() * w
      let y = r() * h
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let s = 0; s < 30; s++) {
        const a = Math.sin(x * k) * 2 + Math.cos(y * k) * 2
        x += Math.cos(a) * 6
        y += Math.sin(a) * 6
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = p[1 + (i % 4)]
      ctx.globalAlpha = 0.35
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
  },
  // 바우하우스
  (ctx, w, h, r, p) => {
    ctx.fillStyle = p[0]
    ctx.fillRect(0, 0, w, h)
    const cell = w / 4
    for (let gy = 0; gy < Math.ceil(h / cell); gy++)
      for (let gx = 0; gx < 4; gx++) {
        const x = gx * cell
        const y = gy * cell
        ctx.fillStyle = p[1 + Math.floor(r() * 4)]
        const t = Math.floor(r() * 4)
        ctx.beginPath()
        if (t === 0) ctx.arc(x + cell / 2, y + cell / 2, cell * 0.42, 0, Math.PI * 2)
        else if (t === 1) ctx.rect(x + cell * 0.08, y + cell * 0.08, cell * 0.84, cell * 0.84)
        else if (t === 2) {
          ctx.moveTo(x, y + cell)
          ctx.lineTo(x + cell, y + cell)
          ctx.lineTo(x + cell / 2, y)
        } else ctx.arc(x, y + cell, cell, -Math.PI / 2, 0)
        ctx.fill()
      }
  },
]

const cache = new Map<number, HTMLCanvasElement>()

// 자리 번호마다 고정된 그림 (가로·세로 비율도 자리마다 다름)
export function drawSampleArt(slot: number): HTMLCanvasElement {
  const hit = cache.get(slot)
  if (hit) return hit
  const r = rng(slot * 7 + 3)
  const portrait = slot % 3 !== 0
  const w = portrait ? 768 : 1024
  const h = portrait ? 1024 : 768
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")!
  const pal = PALETTES[slot % PALETTES.length]
  painters[(slot * 5) % painters.length](ctx, w, h, r, pal)
  ctx.globalAlpha = 1
  cache.set(slot, canvas)
  return canvas
}
