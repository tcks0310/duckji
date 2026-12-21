"use client"

import { useEffect, useRef, useState } from "react"

// 홈 겨울 무대 (hj 12-21): 상단 메뉴 바로 아래 칸
//  - 맨 위: 초록 솔잎 가랜드 + 빨강·금색 리본 + 반짝이는 전구
//  - 가운데: 눈 내리는 밤하늘(다크) / 겨울 하늘(라이트)
//  - 맨 아래: 눈이 소복이 쌓인 땅, 그 위에서 3D 덕지 캐릭터들이 눈싸움·산책·눈사람 놀이 (components/home/winter-stage-3d.ts)
// 3D 는 무대가 화면에 보일 때만 불러서 돌리고, 안 보이면 멈춤 (홈 무게·배터리)
// 움직임 줄이기 설정이면 눈·캐릭터가 멈춘 한 장면만 보임

const BULB_COLORS = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f472b6", "#f97316"]

export function WinterStage() {
  const stageRef = useRef<HTMLDivElement>(null)
  const snowRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(1440)

  // 무대 폭(전구·리본 개수용)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // 눈 내리는 캔버스 (무대 안에서만)
  useEffect(() => {
    const canvas = snowRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    let w = 0
    let h = 0
    type Flake = { x: number; y: number; r: number; vy: number; vx: number; a: number; ph: number; sp: number }
    let flakes: Flake[] = []
    const make = (randomY: boolean): Flake => {
      const r = Math.random() < 0.7 ? 0.8 + Math.random() * 1.4 : 2 + Math.random() * 1.8
      return { x: Math.random() * w, y: randomY ? Math.random() * h : -6, r, vy: 0.35 + r * 0.25, vx: (Math.random() - 0.5) * 0.25, a: 0.45 + Math.random() * 0.5, ph: Math.random() * 6.28, sp: 0.01 + Math.random() * 0.015 }
    }
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = stage.clientWidth
      h = stage.clientHeight
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(110, Math.max(35, w / 14)))
      flakes = Array.from({ length: count }, () => make(true))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(stage)
    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = "#ffffff"
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        if (!reduced) {
          f.ph += f.sp
          f.y += f.vy
          f.x += f.vx + Math.sin(f.ph) * 0.35
          if (f.y > h + 4) flakes[i] = make(false)
          if (f.x > w + 4) f.x = -4
          else if (f.x < -4) f.x = w + 4
        }
        ctx.globalAlpha = f.a
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    if (reduced) {
      draw()
      return () => ro.disconnect()
    }
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(stage)
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (visible && !document.hidden) draw()
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  // 3D 캐릭터: 화면에 보이면 불러오고, 보일 때만 돌림
  useEffect(() => {
    const canvas = glRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    let cancelled = false
    let scene: import("./winter-stage-3d").WinterStage3D | null = null
    let ro: ResizeObserver | null = null
    let io: IntersectionObserver | null = null
    const reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)

    const layout = () => {
      if (!scene) return
      const w = stage.clientWidth
      const h = stage.clientHeight
      const narrow = w < 768
      // 캐릭터 키(px)와 땅 높이(아래에서 px): 쌓인 눈 띠(SVG)와 맞춤
      scene.resize(w, h, narrow ? 30 : 40, narrow ? 78 : Math.min(118, Math.max(92, h * 0.34)))
    }

    const boot = async () => {
      try {
        const webgl = document.createElement("canvas").getContext("webgl2") || document.createElement("canvas").getContext("webgl")
        if (!webgl) return
        const mod = await import("./winter-stage-3d")
        if (cancelled) return
        scene = new mod.WinterStage3D(canvas, { reducedMotion: reduced })
        layout()
        ro = new ResizeObserver(layout)
        ro.observe(stage)
        await scene.load(stage.clientWidth < 768)
        if (cancelled) return
        layout()
        io = new IntersectionObserver(([e]) => {
          if (!scene) return
          if (e.isIntersecting && !document.hidden) scene.start()
          else scene.stop()
        })
        io.observe(stage)
      } catch {
        /* 3D 를 못 띄우면 눈·장식만 보임 */
      }
    }
    const onVis = () => {
      if (!scene) return
      if (document.hidden) scene.stop()
      else scene.start()
    }
    document.addEventListener("visibilitychange", onVis)

    // 첫 화면 그리기를 방해하지 않게 잠깐 뒤에 시작
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    const start = () => void boot()
    const idle = w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 600)

    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVis)
      if (!w.requestIdleCallback) window.clearTimeout(idle)
      ro?.disconnect()
      io?.disconnect()
      scene?.dispose()
    }
  }, [])

  // 가랜드: 한 굽이 폭 약 150px
  const swag = 150
  const swags = Math.max(4, Math.round(width / swag))
  const sw = width / swags

  return (
    <section
      ref={stageRef}
      aria-label="덕지 겨울 마을"
      className="winter-stage relative w-full h-[230px] sm:h-[280px] lg:h-[330px] overflow-hidden select-none"
    >
      {/* 하늘 */}
      <div aria-hidden className="absolute inset-0 winter-sky" />
      {/* 먼 산·언덕 실루엣 */}
      <svg aria-hidden className="absolute inset-x-0 bottom-[60px] sm:bottom-[78px] w-full h-[90px] sm:h-[120px]" viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path className="winter-hill-far" d="M0 120 L0 70 C160 30 300 40 420 62 C560 88 660 30 820 38 C980 46 1080 84 1220 64 C1330 48 1390 52 1440 58 L1440 120 Z" />
        <path className="winter-hill-near" d="M0 120 L0 92 C200 70 320 84 520 96 C700 106 860 74 1040 82 C1220 90 1330 98 1440 88 L1440 120 Z" />
      </svg>

      {/* 눈송이 */}
      <canvas ref={snowRef} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* 쌓인 눈 땅 (뒤쪽 넓은 면) */}
      <svg aria-hidden className="absolute inset-x-0 bottom-0 w-full h-[92px] sm:h-[118px]" viewBox="0 0 1440 86" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ws-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" className="winter-snow-shade" />
          </linearGradient>
        </defs>
        <path fill="url(#ws-snow)" d="M0 86 L0 34 C90 22 170 30 260 26 C380 20 460 34 580 30 C700 26 790 16 910 22 C1030 28 1120 36 1230 28 C1330 21 1390 26 1440 30 L1440 86 Z" />
      </svg>

      {/* 3D 캐릭터 */}
      <canvas ref={glRef} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* 앞쪽 눈 둔덕: 발끝이 살짝 눈에 묻히게 */}
      <svg aria-hidden className="absolute inset-x-0 bottom-0 w-full h-[26px] sm:h-[32px]" viewBox="0 0 1440 32" preserveAspectRatio="none">
        <path fill="#ffffff" className="winter-front-drift" d="M0 32 L0 14 C60 6 120 4 190 10 C260 16 300 22 380 18 C470 13 520 4 610 6 C700 8 760 18 850 16 C950 14 1000 4 1090 6 C1180 8 1230 18 1320 14 C1380 11 1420 8 1440 9 L1440 32 Z" />
      </svg>

      {/* 맨 위 가랜드 */}
      <svg aria-hidden className="absolute inset-x-0 top-0 w-full h-[54px] sm:h-[62px] overflow-visible" viewBox={`0 0 ${width} 62`} preserveAspectRatio="none">
        {Array.from({ length: swags }).map((_, i) => {
          const x0 = i * sw
          const x1 = x0 + sw
          const mid = x0 + sw / 2
          const d = `M${x0} 4 Q${mid} 46 ${x1} 4`
          return (
            <g key={i}>
              <path d={d} fill="none" stroke="#0f3d22" strokeWidth={15} strokeLinecap="round" />
              <path d={d} fill="none" stroke="#166534" strokeWidth={11} strokeLinecap="round" strokeDasharray="3 4" />
              <path d={d} fill="none" stroke="#22803f" strokeWidth={6} strokeLinecap="round" strokeDasharray="2 6" />
              {/* 굽이마다 전구 3개 */}
              {[0.25, 0.5, 0.75].map((k, j) => {
                const x = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * mid + k * k * x1
                const y = (1 - k) * (1 - k) * 4 + 2 * (1 - k) * k * 46 + k * k * 4
                const color = BULB_COLORS[(i * 3 + j) % BULB_COLORS.length]
                return (
                  <g key={j} className="winter-bulb" style={{ animationDelay: `${((i * 3 + j) % 7) * 0.35}s` }}>
                    <rect x={x - 2} y={y + 2} width={4} height={4} rx={1} fill="#a3a3a3" />
                    <ellipse cx={x} cy={y + 11} rx={4.2} ry={6} fill={color} />
                    <ellipse cx={x} cy={y + 11} rx={9} ry={11} fill={color} opacity={0.25} />
                  </g>
                )
              })}
            </g>
          )
        })}
        {/* 굽이 사이 리본 */}
        {Array.from({ length: swags + 1 }).map((_, i) => {
          const x = i * sw
          return (
            <g key={`bow-${i}`} transform={`translate(${x} 6)`}>
              <path d="M0 0 L-12 -6 L-12 7 Z" fill="#dc2626" />
              <path d="M0 0 L12 -6 L12 7 Z" fill="#dc2626" />
              <path d="M-2 2 L-7 18 L-1 15 Z" fill="#b91c1c" />
              <path d="M2 2 L7 18 L1 15 Z" fill="#b91c1c" />
              <circle r={3.6} fill="#facc15" />
            </g>
          )
        })}
      </svg>
    </section>
  )
}
