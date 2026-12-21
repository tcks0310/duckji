"use client"

import { useEffect, useRef } from "react"

// 홈 배경이 끝나는 곳(푸터 바로 위)에 눈이 소복이 쌓인 땅 (hj 12-21)
// 그 위에서 3D 덕지 캐릭터들이 눈싸움·산책·눈사람 놀이 (components/home/winter-stage-3d.ts)
// 바탕은 투명이라 뒤로 사이트 배경의 눈이 그대로 내림. 3D 는 화면에 보일 때만 불러서 돌리고, 안 보이면 멈춤

export function WinterGround() {
  const stageRef = useRef<HTMLDivElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)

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
      scene.resize(w, h, narrow ? 34 : 46, narrow ? 76 : 104)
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

  return (
    <section
      ref={stageRef}
      aria-label="눈 쌓인 덕지 마을"
      className="winter-ground relative w-full h-[170px] sm:h-[210px] lg:h-[230px] overflow-hidden select-none"
    >
      {/* 쌓인 눈 (뒤쪽 넓은 면) */}
      <svg aria-hidden className="absolute inset-x-0 bottom-0 w-full h-[96px] sm:h-[118px]" viewBox="0 0 1440 86" preserveAspectRatio="none">
        <defs>
          <linearGradient id="wg-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" className="winter-snow-shade" />
          </linearGradient>
        </defs>
        <path className="winter-snow-edge" fill="url(#wg-snow)" d="M0 86 L0 34 C90 22 170 30 260 26 C380 20 460 34 580 30 C700 26 790 16 910 22 C1030 28 1120 36 1230 28 C1330 21 1390 26 1440 30 L1440 86 Z" />
      </svg>

      {/* 3D 캐릭터 */}
      <canvas ref={glRef} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* 앞쪽 눈 둔덕: 발끝이 살짝 눈에 묻히게, 아래 푸터 위로 소복이 */}
      <svg aria-hidden className="absolute inset-x-0 bottom-0 w-full h-[26px] sm:h-[32px]" viewBox="0 0 1440 32" preserveAspectRatio="none">
        <path fill="#ffffff" className="winter-front-drift" d="M0 32 L0 14 C60 6 120 4 190 10 C260 16 300 22 380 18 C470 13 520 4 610 6 C700 8 760 18 850 16 C950 14 1000 4 1090 6 C1180 8 1230 18 1320 14 C1380 11 1420 8 1440 9 L1440 32 Z" />
      </svg>
    </section>
  )
}
