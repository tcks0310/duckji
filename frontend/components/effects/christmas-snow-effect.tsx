"use client"

import * as React from "react"
import { useEffect, useRef } from "react"

interface Flake {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  alpha: number
  swayPhase: number
  swaySpeed: number
  swayAmp: number
  sparkle: boolean
}

const FAIRY_COLORS = [
  "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.85)]",
  "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]",
  "bg-sky-200 shadow-[0_0_8px_rgba(186,230,253,0.85)]",
  "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]",
  "bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]",
]

export function ChristmasSnowEffect() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    let w = window.innerWidth
    let h = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener("resize", resize)

    // 모바일은 가볍게 45개, 데스크톱은 85개 눈송이
    const count = w < 640 ? 45 : 85
    const makeFlake = (randomY: boolean): Flake => {
      const layer = Math.random()
      const r = layer < 0.55 ? 0.9 + Math.random() * 1.3 : layer < 0.88 ? 2.0 + Math.random() * 1.7 : 3.4 + Math.random() * 1.5
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -10 - Math.random() * 30,
        r,
        vy: (0.45 + r * 0.32) * (0.75 + Math.random() * 0.5),
        vx: (Math.random() - 0.5) * 0.35,
        alpha: layer < 0.55 ? 0.3 + Math.random() * 0.3 : 0.55 + Math.random() * 0.4,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.016,
        swayAmp: 0.25 + Math.random() * 0.55,
        sparkle: layer > 0.88,
      }
    }

    const flakes: Flake[] = Array.from({ length: count }, () => makeFlake(true))

    const drawFrame = () => {
      ctx.clearRect(0, 0, w, h)
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        if (!reducedMotion) {
          f.swayPhase += f.swaySpeed
          f.y += f.vy
          f.x += f.vx + Math.sin(f.swayPhase) * f.swayAmp
          if (f.y > h + 12) {
            flakes[i] = makeFlake(false)
            continue
          }
          if (f.x > w + 12) f.x = -10
          else if (f.x < -12) f.x = w + 10
        }

        ctx.save()
        ctx.globalAlpha = f.alpha
        if (f.sparkle) {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 2.2)
          grad.addColorStop(0, "rgba(255, 255, 255, 0.95)")
          grad.addColorStop(0.45, "rgba(224, 242, 254, 0.55)")
          grad.addColorStop(1, "rgba(224, 242, 254, 0)")
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r * 2.2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillStyle = "#f8fafc"
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }
    }

    if (reducedMotion) {
      drawFrame()
      return () => window.removeEventListener("resize", resize)
    }

    let rafId = 0
    const tick = () => {
      if (!document.hidden) drawFrame()
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener("resize", resize)
    }
  }, [])

  return (
    <>
      {/* 겨울 크리스마스 밤하늘 은은한 오로라·트리 무드 (블랙 배경 유지) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(620px 260px at 14% 0%, rgba(220, 38, 38, 0.11), transparent 70%), radial-gradient(620px 260px at 86% 0%, rgba(16, 185, 129, 0.10), transparent 70%), radial-gradient(760px 300px at 50% 0%, rgba(186, 230, 253, 0.06), transparent 72%)",
        }}
      />

      {/* 상단 최상단 크리스마스 전구 가랜드 (초슬림, 클릭 방해 없음) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-[65] flex items-center justify-around px-3 h-2.5 overflow-hidden"
      >
        {Array.from({ length: 18 }).map((_, idx) => (
          <span
            key={idx}
            className={`w-1.5 h-1.5 rounded-full xmas-twinkle ${FAIRY_COLORS[idx % FAIRY_COLORS.length]}`}
            style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
          />
        ))}
      </div>

      {/* 전역 눈 내리는 캔버스 */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[55]"
      />
    </>
  )
}
