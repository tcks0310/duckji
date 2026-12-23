"use client"

// AI 덕지 갤러리 3D 전시장 (three.js + @react-three/fiber)
// 흰 벽 · 주광색(6500K) 조명 · 액자 21점 · 바닥 화살표 동선 · 드래그로 둘러보기

import * as React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import {
  DISPLAY_CASES,
  FRAME_SPOTS,
  LARGE_MEDIA_WALL,
  PARTITIONS,
  ROOM,
  STATIONS,
  routeBetween,
  viewpointFor,
  zoneOf,
  type DisplayArtwork,
  type FrameSpot,
} from "@/lib/ai-gallery"
import { API_BASE_URL } from "@/lib/api"
import { drawSampleArt } from "./sample-art"

// 재질 JSX 요소: @react-three/fiber 는 저장소 루트에, @types/three 는 frontend 에만 설치돼 있어
// fiber 의 기본 재질 타입이 비어 보이므로 frontend 의 three 타입으로 직접 지정 (실행 시에는 같은 문자열 요소)
const StdMat = "meshStandardMaterial" as unknown as React.ForwardRefExoticComponent<
  THREE.MeshStandardMaterialParameters & React.RefAttributes<THREE.MeshStandardMaterial>
>
const BasicMat = "meshBasicMaterial" as unknown as React.ForwardRefExoticComponent<
  THREE.MeshBasicMaterialParameters & React.RefAttributes<THREE.MeshBasicMaterial>
>

const DAYLIGHT = "#f4f8ff" // 주광색
const WALL = "#f6f6f4"
const ARROW = "#f0a020"

export interface GalleryState {
  station: number | null
  focus: number | null
  moving: boolean
}

export interface GalleryController {
  goToStation: (id: number) => void
  focusSlot: (slot: number) => void
}

export interface GalleryPose {
  x: number
  z: number
  yaw: number
}

// ---------------- 캔버스 텍스처 도우미 ----------------
function canvasTexture(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function textTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!, w, h)
  return canvasTexture(c)
}

const FONT = `"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`

function radialTexture(inner: string, outer: string) {
  const c = document.createElement("canvas")
  c.width = c.height = 256
  const ctx = c.getContext("2d")!
  const g = ctx.createRadialGradient(128, 110, 0, 128, 128, 128)
  g.addColorStop(0, inner)
  g.addColorStop(1, outer)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return canvasTexture(c)
}

function floorTexture() {
  const size = 1024
  const c = document.createElement("canvas")
  c.width = c.height = size
  const ctx = c.getContext("2d")!
  ctx.fillStyle = "#dcdad5"
  ctx.fillRect(0, 0, size, size)
  // 미세한 콘크리트 결
  const img = ctx.getImageData(0, 0, size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
  // 1.2m 타일 줄눈 (텍스처 한 장 = 2.4m → 4칸 중 2칸)
  ctx.strokeStyle = "rgba(120,116,110,0.22)"
  ctx.lineWidth = 2
  for (let i = 0; i <= 2; i++) {
    const p = (i / 2) * size
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, size)
    ctx.moveTo(0, p)
    ctx.lineTo(size, p)
    ctx.stroke()
  }
  const t = canvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(ROOM.width / 2.4, ROOM.depth / 2.4)
  return t
}

// ---------------- 환경광 ----------------
function Environment() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

// ---------------- 공간 ----------------
function Room() {
  const floorTex = useMemo(() => floorTexture(), [])
  const aoTex = useMemo(() => radialTexture("rgba(0,0,0,0.28)", "rgba(0,0,0,0)"), [])
  useEffect(() => () => {
    floorTex.dispose()
    aoTex.dispose()
  }, [floorTex, aoTex])

  const hw = ROOM.width / 2
  const hd = ROOM.depth / 2
  const H = ROOM.height
  const t = 0.3

  const wallMat = <StdMat color={WALL} roughness={0.93} metalness={0} envMapIntensity={0.55} />

  return (
    <group>
      {/* 바닥 · 천장 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        <StdMat map={floorTex} roughness={0.32} metalness={0.02} envMapIntensity={0.45} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]}>
        <planeGeometry args={[ROOM.width, ROOM.depth]} />
        {/* 천장은 아래로 향해 빛을 거의 못 받으므로 밝은 무광 단색으로 */}
        <BasicMat color="#e4e4e2" />
      </mesh>

      {/* 바깥 벽 4면 */}
      <mesh position={[-hw - t / 2, H / 2, 0]}>
        <boxGeometry args={[t, H, ROOM.depth + t * 2]} />
        {wallMat}
      </mesh>
      <mesh position={[hw + t / 2, H / 2, 0]}>
        <boxGeometry args={[t, H, ROOM.depth + t * 2]} />
        {wallMat}
      </mesh>
      <mesh position={[0, H / 2, -hd - t / 2]}>
        <boxGeometry args={[ROOM.width, H, t]} />
        {wallMat}
      </mesh>
      <mesh position={[0, H / 2, hd + t / 2]}>
        <boxGeometry args={[ROOM.width, H, t]} />
        {wallMat}
      </mesh>
      {/* 입구 대문 (크리스마스 에디션 포털) */}
      <ChristmasDoor z={hd - 0.015} />

      {/* 걸레받이 그림자 줄눈 */}
      {[
        { p: [-hw + 0.005, 0.04, 0] as const, r: Math.PI / 2, w: ROOM.depth },
        { p: [hw - 0.005, 0.04, 0] as const, r: -Math.PI / 2, w: ROOM.depth },
        { p: [0, 0.04, -hd + 0.005] as const, r: 0, w: ROOM.width },
        { p: [0, 0.04, hd - 0.005] as const, r: Math.PI, w: ROOM.width },
      ].map((b, i) => (
        <mesh key={i} position={b.p as unknown as [number, number, number]} rotation={[0, b.r, 0]}>
          <planeGeometry args={[b.w, 0.08]} />
          <StdMat color="#d2d1cd" roughness={0.9} />
        </mesh>
      ))}

      {/* 가벽 */}
      {PARTITIONS.map((p) => {
        const len = p.x2 - p.x1
        const cx = (p.x1 + p.x2) / 2
        return (
          <group key={p.id}>
            <mesh position={[cx, ROOM.partitionHeight / 2, p.z]}>
              <boxGeometry args={[len, ROOM.partitionHeight, ROOM.partitionThickness]} />
              {wallMat}
            </mesh>
            {/* 가벽 아래 은은한 그림자 */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.003, p.z]}>
              <planeGeometry args={[len + 0.6, 1.3]} />
              <BasicMat map={aoTex} transparent depthWrite={false} />
            </mesh>
          </group>
        )
      })}

      <CeilingLights />
      <ViolinSculpturePedestal position={[0, 0, -24.2]} />
      <Bench position={[0, 0, -14.2]} />
      <Signage />
      <AinovPartnerWall />
      <AinovBridgeLogoWall />
    </group>
  )
}

// 크리스마스 분위기 입구 대문
function ChristmasDoor({ z }: { z: number }) {
  const doorTex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 1024
    c.height = 1280
    const ctx = c.getContext("2d")!

    // 깊은 홀리데이 버건디-크림슨 배경 그라데이션
    const bg = ctx.createLinearGradient(0, 0, 0, c.height)
    bg.addColorStop(0, "#4a0e1b")
    bg.addColorStop(0.5, "#6b1426")
    bg.addColorStop(1, "#330811")
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, c.width, c.height)

    // 양문 패널 몰딩 (브러시드 골드 라인)
    ctx.strokeStyle = "rgba(245, 208, 97, 0.55)"
    ctx.lineWidth = 6
    ctx.strokeRect(36, 36, c.width - 72, c.height - 72)
    ctx.lineWidth = 3
    ctx.strokeStyle = "rgba(245, 208, 97, 0.32)"
    ctx.strokeRect(72, 92, 405, 520)
    ctx.strokeRect(547, 92, 405, 520)
    ctx.strokeRect(72, 665, 405, 520)
    ctx.strokeRect(547, 665, 405, 520)

    // 중앙 문틈
    ctx.fillStyle = "rgba(18, 4, 8, 0.72)"
    ctx.fillRect(508, 36, 8, c.height - 72)

    // 황금 손잡이 2개
    ctx.fillStyle = "#e6be5a"
    ctx.fillRect(468, 610, 18, 120)
    ctx.fillRect(538, 610, 18, 120)

    // 상단 따뜻한 크리스마스 페어리 전구 아치
    const bulbs = 13
    ctx.strokeStyle = "rgba(245, 208, 97, 0.45)"
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(60, 125)
    ctx.quadraticCurveTo(512, 230, 964, 125)
    ctx.stroke()
    for (let i = 0; i < bulbs; i++) {
      const t = i / (bulbs - 1)
      const bx = 60 + (964 - 60) * t
      const by = (1 - t) * (1 - t) * 125 + 2 * (1 - t) * t * 230 + t * t * 125
      const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 34)
      glow.addColorStop(0, "rgba(255, 244, 196, 0.95)")
      glow.addColorStop(0.4, "rgba(251, 191, 36, 0.35)")
      glow.addColorStop(1, "rgba(251, 191, 36, 0)")
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(bx, by, 34, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#fff8dc"
      ctx.beginPath()
      ctx.arc(bx, by, 8, 0, Math.PI * 2)
      ctx.fill()
    }

    // 중앙 크리스마스 솔잎 리스(Wreath)
    const wx = 512
    const wy = 510
    const wr = 185
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2
      const lx = wx + Math.cos(ang) * wr
      const ly = wy + Math.sin(ang) * wr
      ctx.save()
      ctx.translate(lx, ly)
      ctx.rotate(ang + Math.PI / 2)
      ctx.fillStyle = i % 2 === 0 ? "#165b33" : "#1f7a44"
      ctx.beginPath()
      ctx.ellipse(0, 0, 42, 19, 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    // 리스 장식 오너먼트 (골드 & 루비 볼)
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2
      const ox = wx + Math.cos(ang) * (wr - 4)
      const oy = wy + Math.sin(ang) * (wr - 4)
      ctx.fillStyle = i % 2 === 0 ? "#f5d061" : "#e11d48"
      ctx.beginPath()
      ctx.arc(ox, oy, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "rgba(255,255,255,0.65)"
      ctx.beginPath()
      ctx.arc(ox - 4, oy - 4, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    // 리스 상단 벨벳 레드 리본
    ctx.fillStyle = "#c81e3a"
    ctx.beginPath()
    ctx.ellipse(wx - 46, wy - wr + 6, 48, 22, -0.35, 0, Math.PI * 2)
    ctx.ellipse(wx + 46, wy - wr + 6, 48, 22, 0.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#f5d061"
    ctx.beginPath()
    ctx.arc(wx, wy - wr + 10, 16, 0, Math.PI * 2)
    ctx.fill()

    // 은은한 눈송이 점
    ctx.fillStyle = "rgba(255, 250, 235, 0.72)"
    for (let i = 0; i < 45; i++) {
      const sx = (i * 197 + 83) % (c.width - 100) + 50
      const sy = (i * 263 + 119) % (c.height - 140) + 70
      ctx.beginPath()
      ctx.arc(sx, sy, (i % 3) + 2, 0, Math.PI * 2)
      ctx.fill()
    }

    // 크리스마스 골드 타이포
    ctx.textAlign = "center"
    ctx.fillStyle = "#f7e8bf"
    ctx.font = `700 44px ${FONT}`
    ctx.fillText("MERRY CHRISTMAS", 512, 845)
    ctx.fillStyle = "rgba(245, 208, 97, 0.85)"
    ctx.font = `600 26px ${FONT}`
    ctx.fillText("DUCKJI WINTER GALLERY", 512, 895)

    return canvasTexture(c)
  }, [])

  useEffect(() => () => doorTex.dispose(), [doorTex])

  return (
    <group position={[0, 0, z]} rotation={[0, Math.PI, 0]}>
      {/* 다크 골드 문틀 */}
      <mesh position={[0, 1.38, -0.02]}>
        <boxGeometry args={[2.38, 2.78, 0.04]} />
        <StdMat color="#2a1e16" roughness={0.4} metalness={0.55} />
      </mesh>
      {/* 크리스마스 양문 패널 */}
      <mesh position={[0, 1.36, 0.005]}>
        <planeGeometry args={[2.22, 2.7]} />
        <StdMat map={doorTex} roughness={0.48} metalness={0.12} envMapIntensity={0.55} />
      </mesh>
    </group>
  )
}

// 모던 아키텍처 링 샹들리에 (전시실 1·2·메인 홀 천장 조명)
function RingChandelier({
  x,
  z,
  rings,
}: {
  x: number
  z: number
  rings: { r: number; y: number; bulbs: number }[]
}) {
  return (
    <group position={[x, 0, z]}>
      {/* 천장 캐노피 */}
      <mesh position={[0, ROOM.height - 0.03, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.05, 24]} />
        <StdMat color="#26262a" roughness={0.35} metalness={0.7} />
      </mesh>
      {rings.map((ring, idx) => {
        const dropLen = ROOM.height - ring.y
        return (
          <group key={idx}>
            {/* 슬림 서스펜션 와이어 3줄 */}
            {[0, 1, 2].map((w) => {
              const a = (w / 3) * Math.PI * 2 + idx * 0.5
              return (
                <mesh
                  key={w}
                  position={[Math.cos(a) * ring.r, ring.y + dropLen / 2, Math.sin(a) * ring.r]}
                >
                  <cylinderGeometry args={[0.004, 0.004, dropLen, 6]} />
                  <StdMat color="#3a3a40" metalness={0.6} roughness={0.4} />
                </mesh>
              )
            })}
            {/* 샴페인 골드 메탈 링 */}
            <mesh position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[ring.r, 0.024, 12, 48]} />
              <StdMat color="#d8b668" roughness={0.28} metalness={0.82} />
            </mesh>
            {/* 하단 발광 LED 링 */}
            <mesh position={[0, ring.y - 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[ring.r, 0.012, 8, 48]} />
              <BasicMat color="#fff8e6" toneMapped={false} />
            </mesh>
            {/* 크리스털 글로우 전구 장식 */}
            {Array.from({ length: ring.bulbs }).map((_, bi) => {
              const a = (bi / ring.bulbs) * Math.PI * 2
              return (
                <mesh
                  key={bi}
                  position={[Math.cos(a) * ring.r, ring.y - 0.055, Math.sin(a) * ring.r]}
                >
                  <sphereGeometry args={[0.026, 10, 10]} />
                  <BasicMat color="#fff4d2" toneMapped={false} />
                </mesh>
              )
            })}
          </group>
        )
      })}
    </group>
  )
}

// 천장 주광색 LED 라인 조명 + 모던 링 샹들리에 (400평 60m 롱 홀 스케일)
function CeilingLights() {
  const rows = [-6.8, 0, 6.8]
  const segments = [
    { z: 22, len: 13 },
    { z: 6, len: 14 },
    { z: -6, len: 10 },
    { z: -19, len: 18 },
  ]
  return (
    <group>
      {rows.flatMap((x) =>
        segments.map((s) => (
          <mesh key={`${x}:${s.z}`} position={[x, ROOM.height - 0.02, s.z]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.18, s.len]} />
            <BasicMat color={DAYLIGHT} toneMapped={false} />
          </mesh>
        ))
      )}
      {/* 벽 쪽 레일 */}
      {[-ROOM.width / 2 + 2.0, ROOM.width / 2 - 2.0].map((x) => (
        <mesh key={x} position={[x, ROOM.height - 0.03, 0]}>
          <boxGeometry args={[0.05, 0.05, ROOM.depth - 1.5]} />
          <StdMat color="#1f1f22" roughness={0.5} />
        </mesh>
      ))}
      {/* 1전시실 · 2전시실(전·후) · 3전시실(메인 홀) 천장 링 샹들리에 4대 */}
      <RingChandelier
        x={0}
        z={22.0}
        rings={[
          { r: 1.25, y: 5.05, bulbs: 10 },
          { r: 0.72, y: 4.72, bulbs: 6 },
        ]}
      />
      <RingChandelier
        x={0}
        z={7.5}
        rings={[
          { r: 1.35, y: 5.05, bulbs: 10 },
          { r: 0.78, y: 4.72, bulbs: 6 },
        ]}
      />
      <RingChandelier
        x={0}
        z={-2.5}
        rings={[
          { r: 1.35, y: 5.05, bulbs: 10 },
          { r: 0.78, y: 4.72, bulbs: 6 },
        ]}
      />
      <RingChandelier
        x={0}
        z={-19.5}
        rings={[
          { r: 1.8, y: 5.15, bulbs: 14 },
          { r: 1.22, y: 4.82, bulbs: 10 },
          { r: 0.66, y: 4.5, bulbs: 6 },
        ]}
      />
    </group>
  )
}

// 2전시실 중앙 조소박스 + 크레모나 바이올린 조형 전시 (사진 레퍼런스 기반)
function ViolinSculpturePedestal({ position }: { position: [number, number, number] }) {
  // 바이올린 본체 8자 곡선(ExtrudeGeometry)
  const bodyGeo = useMemo(() => {
    const s = new THREE.Shape()
    // 하단 중앙에서 시작해 오른쪽 반쪽을 따라 상단까지 그린 뒤 왼쪽 반쪽으로 닫음
    s.moveTo(0, -0.18)
    s.bezierCurveTo(0.085, -0.18, 0.115, -0.13, 0.108, -0.065)
    // 오른쪽 C-bout 허리 잘록한 부분
    s.bezierCurveTo(0.102, -0.025, 0.068, -0.022, 0.066, 0.01)
    s.bezierCurveTo(0.064, 0.042, 0.095, 0.052, 0.092, 0.098)
    // 상단 어깨
    s.bezierCurveTo(0.088, 0.148, 0.052, 0.178, 0, 0.18)
    // 왼쪽 대칭
    s.bezierCurveTo(-0.052, 0.178, -0.088, 0.148, -0.092, 0.098)
    s.bezierCurveTo(-0.095, 0.052, -0.064, 0.042, -0.066, 0.01)
    s.bezierCurveTo(-0.068, -0.022, -0.102, -0.025, -0.108, -0.065)
    s.bezierCurveTo(-0.115, -0.13, -0.085, -0.18, 0, -0.18)

    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 4,
      curveSegments: 24,
    })
    g.center()
    return g
  }, [])

  // 바이올린 앞판 f-홀 + 목재 결 텍스처
  const topTex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 512
    c.height = 768
    const ctx = c.getContext("2d")!
    const grad = ctx.createRadialGradient(256, 360, 40, 256, 384, 380)
    grad.addColorStop(0, "#c45b18")
    grad.addColorStop(0.55, "#9c3e0e")
    grad.addColorStop(1, "#5c1f06")
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, c.width, c.height)
    // 미세한 스프루스 나뭇결
    ctx.strokeStyle = "rgba(45, 14, 2, 0.16)"
    ctx.lineWidth = 1.5
    for (let x = 8; x < c.width; x += 7) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, c.height)
      ctx.stroke()
    }
    return canvasTexture(c)
  }, [])

  // 골드 아크릴 작품 명판 (사진 앞쪽 금빛 명판)
  const plaqueTex = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          const g = ctx.createLinearGradient(0, 0, 0, h)
          g.addColorStop(0, "#f5e3a8")
          g.addColorStop(0.75, "#efe2b8")
          g.addColorStop(1, "#caa03b")
          ctx.fillStyle = g
          ctx.fillRect(0, 0, w, h)
          ctx.strokeStyle = "#b88922"
          ctx.lineWidth = 6
          ctx.strokeRect(3, 3, w - 6, h - 6)
          ctx.fillStyle = "#4b3914"
          ctx.textAlign = "center"
          ctx.font = `700 34px ${FONT}`
          ctx.fillText("Violin", w / 2, 46)
          ctx.fillStyle = "#5c4a22"
          ctx.font = `500 20px ${FONT}`
          ctx.fillText("제작지 : 이탈리아 크레모나", w / 2, 86)
          ctx.fillText("제작 연도 : 1900년", w / 2, 116)
          ctx.fillText("DUCKJI SPECIAL COLLECTION", w / 2, 150)
        },
        360,
        180
      ),
    []
  )

  // 우측 화이트 해설지 (사진 오른쪽 종이 설명서)
  const sheetTex = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.fillStyle = "#fafaf8"
          ctx.fillRect(0, 0, w, h)
          ctx.strokeStyle = "#e4e4e0"
          ctx.lineWidth = 3
          ctx.strokeRect(2, 2, w - 4, h - 4)
          ctx.fillStyle = "#52525b"
          ctx.textAlign = "center"
          ctx.font = `600 18px ${FONT}`
          const lines = [
            "ITALIAN CREMONA VIOLIN",
            "────────────────",
            "고전 이탈리아 현악기 제작 기법과",
            "깊은 호박빛 바니시 마감이 돋보이는",
            "덕지 갤러리 특별 소장품입니다.",
            "",
            "화이트 조소대 위 핀 스폿 조명 아래에서",
            "우아한 곡선과 울림의 미학을 감상하세요.",
          ]
          lines.forEach((ln, i) => ctx.fillText(ln, w / 2, 54 + i * 32))
        },
        360,
        360
      ),
    []
  )

  // 조소대 상단 은은한 그림자 텍스처
  const shadowTex = useMemo(() => radialTexture("rgba(0,0,0,0.38)", "rgba(0,0,0,0)"), [])

  useEffect(
    () => () => {
      bodyGeo.dispose()
      topTex.dispose()
      plaqueTex.dispose()
      sheetTex.dispose()
      shadowTex.dispose()
    },
    [bodyGeo, topTex, plaqueTex, sheetTex, shadowTex]
  )

  const PW = 0.88 // 조소박스 폭
  const PD = 0.88 // 조소박스 깊이
  const PH = 0.92 // 조소박스 높이

  return (
    <group position={position}>
      {/* 화이트 조소박스 (매트 화이트 큐브 좌대) */}
      <mesh position={[0, PH / 2, 0]}>
        <boxGeometry args={[PW, PH, PD]} />
        <StdMat color="#f3f3f1" roughness={0.86} metalness={0.02} />
      </mesh>
      {/* 조소대 바닥 접지 그림자 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <planeGeometry args={[PW + 0.55, PD + 0.55]} />
        <BasicMat map={shadowTex} transparent depthWrite={false} />
      </mesh>
      {/* 조소대 상단 바이올린 그림자 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.08, PH + 0.002, -0.06]}>
        <planeGeometry args={[0.52, 0.52]} />
        <BasicMat map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* 메탈 바이올린 거치대 (다크 스틸 스탠드) */}
      <group position={[0, PH, -0.02]}>
        {/* 좌·우 다리 프레임 */}
        {[-0.12, 0.12].map((lx, i) => (
          <group key={i} position={[lx, 0, 0]}>
            <mesh position={[0, 0.022, 0]}>
              <boxGeometry args={[0.024, 0.024, 0.24]} />
              <StdMat color="#232327" roughness={0.45} metalness={0.7} />
            </mesh>
            {/* 고무 발판 */}
            {[-0.11, 0.11].map((lz, j) => (
              <mesh key={j} position={[0, 0.012, lz]}>
                <cylinderGeometry args={[0.016, 0.018, 0.024, 12]} />
                <StdMat color="#141416" roughness={0.8} />
              </mesh>
            ))}
            {/* 앞쪽 U자 받침 고리 */}
            <mesh position={[0, 0.075, 0.095]} rotation={[0.35, 0, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.12, 10]} />
              <StdMat color="#2c2c31" roughness={0.4} metalness={0.75} />
            </mesh>
          </group>
        ))}
        {/* 중앙 가로 지지대 */}
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[0.24, 0.016, 0.07]} />
          <StdMat color="#3f3f46" roughness={0.35} metalness={0.8} />
        </mesh>
        {/* 뒤쪽 등받이 지지대 */}
        <mesh position={[0, 0.14, -0.07]} rotation={[-0.22, 0, 0]}>
          <boxGeometry args={[0.16, 0.24, 0.014]} />
          <StdMat color="#27272c" roughness={0.45} metalness={0.7} />
        </mesh>
      </group>

      {/* 3D 크레모나 바이올린 (거치대 위에 자연스럽게 기댄 각도) */}
      <group position={[0, PH + 0.255, -0.01]} rotation={[-0.22, -0.22, 0.08]}>
        {/* 바이올린 본체 */}
        <mesh geometry={bodyGeo}>
          <StdMat map={topTex} color="#b55218" roughness={0.22} metalness={0.08} envMapIntensity={0.9} />
        </mesh>

        {/* 좌·우 f-홀 */}
        {[-0.044, 0.044].map((fx, i) => (
          <mesh key={i} position={[fx, -0.015, 0.03]} rotation={[0, 0, i === 0 ? -0.14 : 0.14]}>
            <planeGeometry args={[0.011, 0.082]} />
            <StdMat color="#160904" roughness={0.9} />
          </mesh>
        ))}

        {/* 브리지 (밝은 메이플 우드) */}
        <mesh position={[0, -0.02, 0.036]}>
          <boxGeometry args={[0.046, 0.007, 0.022]} />
          <StdMat color="#e2c391" roughness={0.65} />
        </mesh>

        {/* 에보니 테일피스 + 골드 미세조정기 */}
        <mesh position={[0, -0.115, 0.033]} rotation={[0.04, 0, 0]}>
          <boxGeometry args={[0.032, 0.105, 0.01]} />
          <StdMat color="#121215" roughness={0.35} metalness={0.15} />
        </mesh>
        <mesh position={[0.012, -0.072, 0.04]}>
          <cylinderGeometry args={[0.0045, 0.0045, 0.008, 10]} />
          <StdMat color="#e6be5a" roughness={0.25} metalness={0.85} />
        </mesh>

        {/* 에보니 턱받침 (Chinrest) */}
        <mesh position={[0.052, -0.14, 0.042]} rotation={[0.15, 0.1, -0.2]}>
          <sphereGeometry args={[0.044, 18, 14]} />
          <StdMat color="#141418" roughness={0.32} metalness={0.12} />
        </mesh>

        {/* 넥 (단풍나무 목) */}
        <mesh position={[0, 0.255, 0.006]}>
          <boxGeometry args={[0.028, 0.19, 0.022]} />
          <StdMat color="#a6521e" roughness={0.38} />
        </mesh>

        {/* 에보니 지판 (Fingerboard) */}
        <mesh position={[0, 0.175, 0.034]}>
          <boxGeometry args={[0.034, 0.27, 0.009]} />
          <StdMat color="#111114" roughness={0.28} metalness={0.15} />
        </mesh>

        {/* 4줄 금속 현 (G·D·A·E) */}
        {[-0.009, -0.003, 0.003, 0.009].map((sx, i) => (
          <mesh key={i} position={[sx, 0.12, 0.043]}>
            <cylinderGeometry args={[0.0009, 0.0009, 0.44, 6]} />
            <StdMat color="#e4e4e7" roughness={0.2} metalness={0.95} />
          </mesh>
        ))}

        {/* 페그박스 & 스크롤 (달팽이 머리) */}
        <mesh position={[0, 0.375, 0.002]} rotation={[0.16, 0, 0]}>
          <boxGeometry args={[0.026, 0.078, 0.024]} />
          <StdMat color="#8c370c" roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.425, 0.006]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.018, 0.011, 12, 20]} />
          <StdMat color="#8c370c" roughness={0.25} />
        </mesh>
        {/* 4개 에보니 줄감개 페그 */}
        {[
          [-0.026, 0.356],
          [-0.026, 0.388],
          [0.026, 0.368],
          [0.026, 0.398],
        ].map(([px, py], i) => (
          <mesh key={i} position={[px, py, 0.003]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.005, 0.009, 0.036, 10]} />
            <StdMat color="#141416" roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* 앞쪽 골드 작품 명판 스탠드 */}
      <mesh position={[0.02, PH + 0.048, 0.25]} rotation={[-0.28, 0, 0]}>
        <boxGeometry args={[0.17, 0.095, 0.008]} />
        <StdMat map={plaqueTex} roughness={0.3} metalness={0.35} />
      </mesh>

      {/* 우측 상단 작품 해설지 */}
      <mesh position={[0.25, PH + 0.003, 0.23]} rotation={[-Math.PI / 2, 0, -0.04]}>
        <planeGeometry args={[0.19, 0.22]} />
        <StdMat map={sheetTex} roughness={0.85} />
      </mesh>
    </group>
  )
}

function Bench({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.43, 0]}>
        <boxGeometry args={[2.4, 0.06, 0.5]} />
        <StdMat color="#c9a477" roughness={0.55} />
      </mesh>
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]}>
          <boxGeometry args={[0.06, 0.4, 0.44]} />
          <StdMat color="#2a2a2d" roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

// 벽 글씨 (입구 가벽 · 메인 홀)
function Signage() {
  const title = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.clearRect(0, 0, w, h)
          ctx.fillStyle = "#1f1f22"
          ctx.textBaseline = "middle"
          ctx.font = `800 128px ${FONT}`
          ctx.fillText("DUCKJI GALLERY", 10, h * 0.36)
          ctx.font = `500 54px ${FONT}`
          ctx.fillStyle = "#6b6b70"
          ctx.fillText("덕지 갤러리 (400평 3D 전시장) — 바닥의 화살표를 눌러 안쪽으로 이동하세요", 14, h * 0.8)
        },
        2048,
        320
      ),
    []
  )
  const hall = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.clearRect(0, 0, w, h)
          ctx.fillStyle = "#2a2a2d"
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"
          ctx.font = `700 96px ${FONT}`
          ctx.fillText("MAIN HALL", w / 2, h / 2)
        },
        1024,
        160
      ),
    []
  )
  useEffect(() => () => {
    title.dispose()
    hall.dispose()
  }, [title, hall])
  const P = ROOM.partitionThickness / 2 + 0.03
  return (
    <group>
      <mesh position={[-4.0, 3.55, 14 + P]}>
        <planeGeometry args={[6.4, 0.95]} />
        <BasicMat map={title} transparent toneMapped={false} />
      </mesh>
      <mesh position={[0, 4.55, -ROOM.depth / 2 + 0.03]}>
        <planeGeometry args={[3.2, 0.5]} />
        <BasicMat map={hall} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

// 1전시실 가벽 AINOV KOREA 공식 파트너 로고(첨부 골드 엠블럼) & 아이보리-골드 톤 맞춤 월
function AinovPartnerWall() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 1600
    c.height = 580
    const ctx = c.getContext("2d")!

    const paintWall = (logoImg?: HTMLImageElement) => {
      // 첨부된 로고의 따뜻한 아이보리 스톤 질감에 완벽히 어우러지는 배경 그라데이션
      const g = ctx.createLinearGradient(0, 0, c.width, c.height)
      g.addColorStop(0, "#f7f5f0")
      g.addColorStop(0.5, "#f4f1ea")
      g.addColorStop(1, "#ede7dc")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, c.width, c.height)

      // 은은한 스톤/한지 결 질감
      for (let i = 0; i < 420; i++) {
        const rx = (i * 197) % c.width
        const ry = (i * 131) % c.height
        ctx.fillStyle = i % 2 === 0 ? "rgba(184, 152, 102, 0.035)" : "rgba(255, 255, 255, 0.08)"
        ctx.fillRect(rx, ry, 28 + (i % 45), 14 + (i % 24))
      }

      // 이중 브러시드 골드 프레임 라인
      ctx.strokeStyle = "#c29653"
      ctx.lineWidth = 6
      ctx.strokeRect(18, 18, c.width - 36, c.height - 36)
      ctx.strokeStyle = "rgba(194, 150, 83, 0.35)"
      ctx.lineWidth = 2
      ctx.strokeRect(32, 32, c.width - 64, c.height - 64)

      // 좌측: 첨부된 AINOV KOREA 골드 엠블럼 로고 배치
      if (logoImg) {
        const boxX = 56
        const boxY = 54
        const boxW = 452
        const boxH = 472
        const scale = Math.min(boxW / logoImg.naturalWidth, boxH / logoImg.naturalHeight)
        const dw = logoImg.naturalWidth * scale
        const dh = logoImg.naturalHeight * scale
        const dx = boxX + (boxW - dw) / 2
        const dy = boxY + (boxH - dh) / 2
        ctx.drawImage(logoImg, dx, dy, dw, dh)

        // 로고 테두리가 아이보리 벽면과 자연스럽게 이어지도록 부드러운 페더링
        const fadeL = ctx.createLinearGradient(dx, 0, dx + 28, 0)
        fadeL.addColorStop(0, "#f5f2eb")
        fadeL.addColorStop(1, "rgba(245, 242, 235, 0)")
        ctx.fillStyle = fadeL
        ctx.fillRect(dx, dy, 28, dh)

        const fadeR = ctx.createLinearGradient(dx + dw - 28, 0, dx + dw, 0)
        fadeR.addColorStop(0, "rgba(245, 242, 235, 0)")
        fadeR.addColorStop(1, "#f4f0e8")
        ctx.fillStyle = fadeR
        ctx.fillRect(dx + dw - 28, dy, 28, dh)
      } else {
        ctx.fillStyle = "#a67837"
        ctx.font = `900 72px ${FONT}`
        ctx.fillText("AINOV", 110, 290)
        ctx.font = `700 44px ${FONT}`
        ctx.fillText("KOREA", 145, 355)
      }

      // 로고와 회사 소개 사이 수직 브러시드 골드 구분선
      const divGrad = ctx.createLinearGradient(0, 72, 0, c.height - 72)
      divGrad.addColorStop(0, "rgba(194, 150, 83, 0.1)")
      divGrad.addColorStop(0.5, "rgba(194, 150, 83, 0.75)")
      divGrad.addColorStop(1, "rgba(194, 150, 83, 0.1)")
      ctx.fillStyle = divGrad
      ctx.fillRect(542, 72, 3, c.height - 144)

      // 우측: 아이보리·골드 톤에 어울리는 딥 에스프레소 & 브론즈 타이포그래피
      const tx = 594
      ctx.fillStyle = "#9c6f31"
      ctx.font = `800 22px ${FONT}`
      ctx.fillText("OFFICIAL ART-TECH & SPACE PARTNER", tx, 114)

      ctx.fillStyle = "#261e14"
      ctx.font = `900 54px ${FONT}`
      ctx.fillText("주식회사 아이노브코리아", tx, 186)

      ctx.fillStyle = "#7c5b2c"
      ctx.font = `700 26px ${FONT}`
      ctx.fillText("AI(인공지능) · Innovation(혁신) · Vision(비전)", tx, 236)

      // 가로 얇은 골드 라인
      ctx.fillStyle = "rgba(194, 150, 83, 0.45)"
      ctx.fillRect(tx, 264, 920, 2)

      ctx.fillStyle = "#3f3529"
      ctx.font = `500 26px ${FONT}`
      ctx.fillText("문화예술 IP와 첨단 AI 기술을 결합해 AI 3D 가상 도슨트 ·", tx, 322)
      ctx.fillText("디지털 트윈 전시장 · AI 시각콘텐츠(VFX) 및 전시 공간을", tx, 366)
      ctx.fillText("기획·연출하는 차세대 아트테크(Art-Tech) 전문 기업입니다.", tx, 410)

      // 하단 웹사이트 골드 배지 + 핵심 기술 키워드
      ctx.fillStyle = "#b5863f"
      ctx.beginPath()
      ctx.roundRect(tx, 448, 250, 56, 28)
      ctx.fill()
      ctx.fillStyle = "#ffffff"
      ctx.font = `800 26px ${FONT}`
      ctx.fillText("www.ainov.kr", tx + 38, 485)

      ctx.fillStyle = "#8a622a"
      ctx.font = `700 22px ${FONT}`
      ctx.fillText("AI DOCENT  ·  3D DIGITAL TWIN  ·  ART-TECH VFX", tx + 276, 484)
    }

    paintWall()
    const texture = canvasTexture(c)

    const img = new Image()
    img.onload = () => {
      paintWall(img)
      texture.needsUpdate = true
    }
    img.src = "/images/ainov-korea-logo.jpg"

    return texture
  }, [])

  useEffect(() => () => tex.dispose(), [tex])
  const P = ROOM.partitionThickness / 2 + 0.04

  return (
    <group position={[-4.0, 1.9, 14 + P]}>
      {/* 브러시드 샴페인 골드 메탈 외곽 프레임 */}
      <mesh position={[0, 0, -0.025]}>
        <boxGeometry args={[5.54, 2.02, 0.05]} />
        <StdMat color="#c59c5f" roughness={0.28} metalness={0.78} />
      </mesh>
      {/* 아이보리 스톤 파트너 월 패널 */}
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[5.4, 1.9]} />
        <StdMat map={tex} roughness={0.52} metalness={0.05} envMapIntensity={0.35} />
      </mesh>
    </group>
  )
}

// 7번·8번 액자 사이 우측 통로 벽면 — 대형 AINOV KOREA 골드 엠블럼 로고 월
function AinovBridgeLogoWall() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 1400
    c.height = 960
    const ctx = c.getContext("2d")!

    const paint = (logoImg?: HTMLImageElement) => {
      // 첨부된 로고의 아이보리 스톤 질감에 맞춘 배경
      const g = ctx.createLinearGradient(0, 0, c.width, c.height)
      g.addColorStop(0, "#f7f5f0")
      g.addColorStop(0.5, "#f4f1ea")
      g.addColorStop(1, "#ece6db")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, c.width, c.height)

      // 은은한 스톤 결
      for (let i = 0; i < 360; i++) {
        const rx = (i * 193) % c.width
        const ry = (i * 127) % c.height
        ctx.fillStyle = i % 2 === 0 ? "rgba(184, 152, 102, 0.035)" : "rgba(255, 255, 255, 0.08)"
        ctx.fillRect(rx, ry, 28 + (i % 44), 16 + (i % 24))
      }

      // 이중 브러시드 골드 프레임 라인
      ctx.strokeStyle = "#c29653"
      ctx.lineWidth = 7
      ctx.strokeRect(20, 20, c.width - 40, c.height - 40)
      ctx.strokeStyle = "rgba(194, 150, 83, 0.35)"
      ctx.lineWidth = 2.5
      ctx.strokeRect(38, 38, c.width - 76, c.height - 76)

      if (logoImg) {
        const padX = 180
        const padY = 64
        const maxW = c.width - padX * 2
        const maxH = c.height - padY * 2 - 44
        const scale = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight)
        const dw = logoImg.naturalWidth * scale
        const dh = logoImg.naturalHeight * scale
        const dx = (c.width - dw) / 2
        const dy = (c.height - 36 - dh) / 2
        ctx.drawImage(logoImg, dx, dy, dw, dh)

        // 사방 부드러운 페더링으로 아이보리 벽면과 자연스럽게 일체화
        const fade = 36
        const fL = ctx.createLinearGradient(dx, 0, dx + fade, 0)
        fL.addColorStop(0, "#f5f2eb")
        fL.addColorStop(1, "rgba(245, 242, 235, 0)")
        ctx.fillStyle = fL
        ctx.fillRect(dx, dy, fade, dh)

        const fR = ctx.createLinearGradient(dx + dw - fade, 0, dx + dw, 0)
        fR.addColorStop(0, "rgba(245, 242, 235, 0)")
        fR.addColorStop(1, "#f3efe6")
        ctx.fillStyle = fR
        ctx.fillRect(dx + dw - fade, dy, fade, dh)

        const fT = ctx.createLinearGradient(0, dy, 0, dy + fade)
        fT.addColorStop(0, "#f6f3ec")
        fT.addColorStop(1, "rgba(246, 243, 236, 0)")
        ctx.fillStyle = fT
        ctx.fillRect(dx, dy, dw, fade)

        const fB = ctx.createLinearGradient(0, dy + dh - fade, 0, dy + dh)
        fB.addColorStop(0, "rgba(240, 235, 225, 0)")
        fB.addColorStop(1, "#f0ebe1")
        ctx.fillStyle = fB
        ctx.fillRect(dx, dy + dh - fade, dw, fade)
      } else {
        ctx.fillStyle = "#a67837"
        ctx.textAlign = "center"
        ctx.font = `900 120px ${FONT}`
        ctx.fillText("AINOV KOREA", c.width / 2, c.height / 2)
      }

      // 하단 공식 파트너 캡션
      ctx.textAlign = "center"
      ctx.fillStyle = "#8a622a"
      ctx.font = `700 24px ${FONT}`
      ctx.fillText("OFFICIAL ART-TECH PARTNER  ·  www.ainov.kr", c.width / 2, c.height - 56)
    }

    paint()
    const texture = canvasTexture(c)
    const img = new Image()
    img.onload = () => {
      paint(img)
      texture.needsUpdate = true
    }
    img.src = "/images/ainov-korea-logo.jpg"
    return texture
  }, [])

  useEffect(() => () => tex.dispose(), [tex])
  const W = ROOM.width / 2 - 0.04

  // 7번(z=19.0)과 8번(z=11.0) 액자 정중앙(z=15.0) 우측 벽면에 대형 배치
  return (
    <group position={[W, 2.05, 15.0]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.025]}>
        <boxGeometry args={[4.34, 2.94, 0.05]} />
        <StdMat color="#c59c5f" roughness={0.28} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0, 0.004]}>
        <planeGeometry args={[4.2, 2.8]} />
        <StdMat map={tex} roughness={0.5} metalness={0.05} envMapIntensity={0.35} />
      </mesh>
    </group>
  )
}

// 작품 3개 분량의 대형 미디어 전시 걸이 — IITERNITI '영에서 (from zero)' Official MV
function LargeMediaWall({ onPlayVideo }: { onPlayVideo?: () => void }) {
  const [hover, setHover] = useState(false)
  const screenTex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 1920
    c.height = 960
    const ctx = c.getContext("2d")!

    // 시네마틱 다크 스테이지 배경
    const g = ctx.createRadialGradient(960, 460, 80, 960, 480, 1080)
    g.addColorStop(0, "#2f1545")
    g.addColorStop(0.5, "#150c24")
    g.addColorStop(1, "#07060c")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, c.width, c.height)

    // 은은한 빛줄기 링
    ctx.strokeStyle = "rgba(245, 208, 97, 0.22)"
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(960, 440, 290, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = "rgba(56, 189, 248, 0.2)"
    ctx.beginPath()
    ctx.arc(960, 440, 390, 0, Math.PI * 2)
    ctx.stroke()

    // 상단 라벨
    ctx.textAlign = "center"
    ctx.fillStyle = "#f5d061"
    ctx.font = `700 32px ${FONT}`
    ctx.fillText("SPECIAL LARGE MEDIA EXHIBITION  ·  OFFICIAL MV", 960, 128)

    // 중앙 재생 버튼 원
    const btnGlow = ctx.createRadialGradient(960, 430, 20, 960, 430, 145)
    btnGlow.addColorStop(0, "rgba(245, 208, 97, 0.55)")
    btnGlow.addColorStop(1, "rgba(245, 208, 97, 0)")
    ctx.fillStyle = btnGlow
    ctx.beginPath()
    ctx.arc(960, 430, 145, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = "rgba(255, 255, 255, 0.94)"
    ctx.beginPath()
    ctx.arc(960, 430, 84, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "#120a1f"
    ctx.beginPath()
    ctx.moveTo(936, 386)
    ctx.lineTo(1008, 430)
    ctx.lineTo(936, 474)
    ctx.closePath()
    ctx.fill()

    // 아티스트 & 곡 제목
    ctx.fillStyle = "#ffffff"
    ctx.font = `900 80px ${FONT}`
    ctx.fillText("IITERNITI (이터니티)", 960, 628)
    ctx.fillStyle = "#fde68a"
    ctx.font = `700 52px ${FONT}`
    ctx.fillText("‘영에서 (from zero)’ Official MV", 960, 712)

    ctx.fillStyle = "#cbd5e1"
    ctx.font = `500 32px ${FONT}`
    ctx.fillText("▶ 대형 스크린을 클릭하면 공식 뮤직비디오가 재생됩니다", 960, 822)

    return canvasTexture(c)
  }, [])

  useEffect(() => () => screenTex.dispose(), [screenTex])

  const { x, y, z, rotY, width: W, height: H } = LARGE_MEDIA_WALL
  return (
    <group position={[x, y, z]} rotation={[0, rotY, 0]}>
      {/* 대형 메탈 전시 걸이 프레임 (작품 3개 분량) */}
      <mesh position={[0, 0, 0.03]}>
        <boxGeometry args={[W + 0.24, H + 0.24, 0.07]} />
        <StdMat color={hover ? "#3a3228" : "#18181c"} roughness={0.35} metalness={0.55} />
      </mesh>
      {/* 상단 샴페인 골드 조명 바 */}
      <mesh position={[0, H / 2 + 0.14, 0.14]}>
        <boxGeometry args={[W * 0.85, 0.04, 0.06]} />
        <BasicMat color="#fff7df" toneMapped={false} />
      </mesh>
      {/* 클릭 가능한 대형 MV 스크린 */}
      <mesh
        position={[0, 0, 0.07]}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta > 6) return
          onPlayVideo?.()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ""
        }}
      >
        <planeGeometry args={[W, H]} />
        <BasicMat map={screenTex} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ---------------- 액자 ----------------
function resolveTextureUrls(art: DisplayArtwork): string[] {
  if (!art.imageUrl) return []
  const dbSlot = art.sourceSlot ?? art.slot
  const apiImageUrl = `${API_BASE_URL}/api/exhibition/artworks/${dbSlot}/image`
  // img.duckji.com(CloudFront/S3)은 CORS 헤더가 없어 WebGL 텍스처가 차단되므로 CORS 허용 API 경유 주소를 우선 사용
  if (/^https?:\/\/img\.duckji\.com\//i.test(art.imageUrl)) {
    return [apiImageUrl, art.imageUrl]
  }
  return art.imageUrl === apiImageUrl ? [art.imageUrl] : [art.imageUrl, apiImageUrl]
}

function useArtworkTexture(art: DisplayArtwork) {
  const [state, setState] = useState<{ tex: THREE.Texture; aspect: number; failed: boolean } | null>(null)
  useEffect(() => {
    let alive = true
    let made: THREE.Texture | null = null
    const urls = resolveTextureUrls(art)
    if (urls.length === 0) {
      const c = drawSampleArt(art.displayNo ?? art.slot)
      made = canvasTexture(c)
      setState({ tex: made, aspect: c.width / c.height, failed: false })
    } else {
      const loader = new THREE.TextureLoader()
      loader.setCrossOrigin("anonymous")
      const drawFallback = () => {
        // 이미지 서버가 CORS 를 허용하지 않으면 3D 텍스처로 못 씀 → 안내 그림 (클릭하면 HTML 로 원본을 보여 줌)
        const c = document.createElement("canvas")
        c.width = 768
        c.height = 960
        const ctx = c.getContext("2d")!
        ctx.fillStyle = "#efeee9"
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.fillStyle = "#3a3a3e"
        ctx.textAlign = "center"
        ctx.font = `700 52px ${FONT}`
        ctx.fillText(art.title.slice(0, 14), c.width / 2, c.height / 2 - 20)
        ctx.font = `400 34px ${FONT}`
        ctx.fillStyle = "#77777c"
        ctx.fillText("액자를 눌러 작품 보기", c.width / 2, c.height / 2 + 50)
        made = canvasTexture(c)
        if (alive) setState({ tex: made, aspect: c.width / c.height, failed: true })
      }
      const tryLoad = (idx: number) => {
        if (!alive) return
        if (idx >= urls.length) {
          drawFallback()
          return
        }
        loader.load(
          urls[idx],
          (tex) => {
            if (!alive) return tex.dispose()
            tex.colorSpace = THREE.SRGBColorSpace
            tex.anisotropy = 8
            made = tex
            const img = tex.image as HTMLImageElement
            setState({ tex, aspect: img.width / img.height || 1, failed: false })
          },
          undefined,
          () => tryLoad(idx + 1)
        )
      }
      tryLoad(0)
    }
    return () => {
      alive = false
      made?.dispose()
    }
  }, [art.slot, art.sourceSlot, art.displayNo, art.imageUrl, art.title])
  return state
}

function fitSize(aspect: number, maxW: number, maxH: number) {
  let w = maxW
  let h = w / aspect
  if (h > maxH) {
    h = maxH
    w = h * aspect
  }
  return { w, h }
}

function ArtFrame({
  spot,
  art,
  active,
  onSelect,
}: {
  spot: FrameSpot
  art: DisplayArtwork
  active: boolean
  onSelect: (slot: number) => void
}) {
  const tex = useArtworkTexture(art)
  const washTex = useMemo(() => radialTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0)"), [])
  const label = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.fillStyle = "#fbfbf9"
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = "#9a9aa0"
          ctx.font = `600 34px ${FONT}`
          ctx.fillText(`No. ${String(art.displayNo ?? art.slot).padStart(2, "0")}`, 28, 52)
          ctx.fillStyle = "#1f1f22"
          ctx.font = `700 44px ${FONT}`
          ctx.fillText(art.title.length > 13 ? `${art.title.slice(0, 13)}…` : art.title, 28, 112)
          ctx.fillStyle = "#6b6b70"
          ctx.font = `400 30px ${FONT}`
          ctx.fillText(art.artist.length > 20 ? `${art.artist.slice(0, 20)}…` : art.artist, 28, 162)
        },
        512,
        200
      ),
    [art.slot, art.displayNo, art.title, art.artist]
  )
  useEffect(() => () => washTex.dispose(), [washTex])
  useEffect(() => () => label.dispose(), [label])

  const mat = spot.featured ? 0.16 : 0.11
  const border = 0.035
  const inner = fitSize(tex?.aspect ?? 0.75, spot.maxW - 2 * (mat + border), spot.maxH - 2 * (mat + border))
  const fw = inner.w + 2 * (mat + border)
  const fh = inner.h + 2 * (mat + border)
  const [hover, setHover] = useState(false)

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6) return // 드래그로 둘러본 것은 클릭이 아님
    onSelect(spot.slot)
  }

  return (
    <group position={[spot.x, spot.y, spot.z]} rotation={[0, spot.rotY, 0]}>
      {/* 주광색 스폿 조명이 벽에 번지는 빛 */}
      <mesh position={[0, 0.3, 0.005]}>
        <planeGeometry args={[fw * 1.7, fh * 1.6]} />
        <BasicMat
          map={washTex}
          color={DAYLIGHT}
          transparent
          opacity={active ? 0.2 : 0.11}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <group
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ""
        }}
      >
        {/* 액자 틀 */}
        <mesh position={[0, 0, 0.025]}>
          <boxGeometry args={[fw, fh, 0.05]} />
          <StdMat color={hover || active ? "#2d2d31" : "#1b1b1e"} roughness={0.45} metalness={0.1} />
        </mesh>
        {/* 매트(여백) */}
        <mesh position={[0, 0, 0.0505]}>
          <planeGeometry args={[fw - border * 2, fh - border * 2]} />
          <StdMat color="#fbfbf9" roughness={0.95} />
        </mesh>
        {/* 작품 */}
        {tex && (
          <mesh position={[0, 0, 0.052]}>
            <planeGeometry args={[inner.w, inner.h]} />
            <StdMat map={tex.tex} roughness={0.7} metalness={0} envMapIntensity={0.4} />
          </mesh>
        )}
      </group>
      {/* 작품 캡션 */}
      <mesh position={[fw / 2 + 0.28, -Math.min(0.55, fh / 2 - 0.1), 0.004]}>
        <planeGeometry args={[0.36, 0.14]} />
        <StdMat map={label} roughness={0.9} />
      </mesh>
      {/* 천장 스폿 조명 기구 */}
      <mesh position={[0, ROOM.height - spot.y - 0.18, 1.35]} rotation={[0.6, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.065, 0.22, 16]} />
        <StdMat color="#1f1f22" roughness={0.5} />
      </mesh>
    </group>
  )
}

// ---------------- 미니어처 유리 진열장 (7~15cm 소형 2D 작품 3점 × 2대) ----------------
type DisplayCaseDef = (typeof DISPLAY_CASES)[number]

function ShowcaseItem({
  caseDef,
  spot,
  index,
  art,
  active,
  onSelect,
}: {
  caseDef: DisplayCaseDef
  spot: FrameSpot
  index: number
  art: DisplayArtwork
  active: boolean
  onSelect: (slot: number) => void
}) {
  const tex = useArtworkTexture(art)
  const [hover, setHover] = useState(false)
  const localX = caseDef.slotOffsets[index] ?? 0
  const deckY = caseDef.baseHeight + 0.015

  const inner = fitSize(tex?.aspect ?? 0.85, spot.maxW, spot.maxH)
  const label = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.fillStyle = "#18181c"
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = "#a1a1aa"
          ctx.font = `600 26px ${FONT}`
          ctx.fillText(`SHOWCASE ${caseDef.id}-0${index + 1}`, 18, 36)
          ctx.fillStyle = "#f4f4f5"
          ctx.font = `700 34px ${FONT}`
          ctx.fillText(art.title.length > 11 ? `${art.title.slice(0, 11)}…` : art.title, 18, 80)
        },
        384,
        104
      ),
    [caseDef.id, index, art.title]
  )
  useEffect(() => () => label.dispose(), [label])

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6) return
    onSelect(spot.slot)
  }

  return (
    <group position={[localX, deckY, 0]}>
      {/* 소형 작품 받침대 */}
      <mesh position={[0, 0.014, 0]}>
        <boxGeometry args={[0.3, 0.028, 0.18]} />
        <StdMat color={hover || active ? "#35353c" : "#222227"} roughness={0.35} metalness={0.25} />
      </mesh>
      {/* 클릭 가능한 2D 미니어처 진열 패널 */}
      <group
        position={[0, 0.028 + inner.h / 2 + 0.01, -0.01]}
        onClick={click}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ""
        }}
      >
        {/* 얇은 아크릴 보드 배경 */}
        <mesh position={[0, 0, -0.008]}>
          <boxGeometry args={[inner.w + 0.022, inner.h + 0.022, 0.01]} />
          <StdMat color={hover || active ? "#3f3f46" : "#141418"} roughness={0.4} metalness={0.2} />
        </mesh>
        {tex && (
          <mesh position={[0, 0, 0.001]}>
            <planeGeometry args={[inner.w, inner.h]} />
            <StdMat map={tex.tex} transparent roughness={0.55} metalness={0.05} envMapIntensity={0.5} />
          </mesh>
        )}
      </group>
      {/* 소형 캡션 명판 */}
      <mesh position={[0, 0.022, 0.17]} rotation={[-0.45, 0, 0]}>
        <planeGeometry args={[0.28, 0.075]} />
        <StdMat map={label} roughness={0.6} />
      </mesh>
    </group>
  )
}

function MiniatureDisplayCase({
  caseDef,
  spots,
  artworks,
  focusSlot,
  onSelect,
}: {
  caseDef: DisplayCaseDef
  spots: FrameSpot[]
  artworks: DisplayArtwork[]
  focusSlot: number | null
  onSelect: (slot: number) => void
}) {
  const { width: W, depth: D, baseHeight: BH, glassHeight: GH } = caseDef
  const plaque = useMemo(
    () =>
      textTexture(
        (ctx, w, h) => {
          ctx.fillStyle = "#18181c"
          ctx.fillRect(0, 0, w, h)
          ctx.fillStyle = "#d4af37"
          ctx.font = `700 22px ${FONT}`
          ctx.textAlign = "center"
          ctx.fillText(caseDef.plaqueTitle, w / 2, 34)
          ctx.fillStyle = "#e4e4e7"
          ctx.font = `500 20px ${FONT}`
          ctx.fillText("7~15cm 소형 작품 진열장 · 클릭해서 확대", w / 2, 66)
        },
        512,
        88
      ),
    [caseDef.plaqueTitle]
  )
  useEffect(() => () => plaque.dispose(), [plaque])

  const glassY = BH + GH / 2
  const postR = 0.012
  const corners: [number, number][] = [
    [-W / 2 + postR, -D / 2 + postR],
    [W / 2 - postR, -D / 2 + postR],
    [-W / 2 + postR, D / 2 - postR],
    [W / 2 - postR, D / 2 - postR],
  ]

  return (
    <group position={[caseDef.x, 0, caseDef.z]} rotation={[0, caseDef.rotY, 0]}>
      {/* 하단 리세스 걸레받이 */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[W - 0.06, 0.08, D - 0.06]} />
        <StdMat color="#232328" roughness={0.6} metalness={0.2} />
      </mesh>
      {/* 메인 화이트 좌대 */}
      <mesh position={[0, 0.08 + (BH - 0.08) / 2, 0]}>
        <boxGeometry args={[W, BH - 0.08, D]} />
        <StdMat color="#efefe9" roughness={0.85} />
      </mesh>
      {/* 진열 데크 (다크 벨벳 톤) */}
      <mesh position={[0, BH + 0.008, 0]}>
        <boxGeometry args={[W - 0.04, 0.016, D - 0.04]} />
        <StdMat color="#16161b" roughness={0.9} />
      </mesh>
      {/* 좌대 전면 안내 명판 */}
      <mesh position={[0, BH - 0.14, D / 2 + 0.003]}>
        <planeGeometry args={[0.64, 0.11]} />
        <StdMat map={plaque} roughness={0.5} />
      </mesh>

      {/* 내부 2D 미니어처 3점 */}
      {spots.map((spot, idx) => {
        const art = artworks.find((a) => a.slot === spot.slot)
        if (!art) return null
        return (
          <ShowcaseItem
            key={`${spot.slot}:${art.imageUrl ?? "sample"}`}
            caseDef={caseDef}
            spot={spot}
            index={idx}
            art={art}
            active={focusSlot === spot.slot}
            onSelect={onSelect}
          />
        )
      })}

      {/* 유리 케이스 모서리 프레임 & 상단 LED 바 */}
      {corners.map(([cx, cz], i) => (
        <mesh key={i} position={[cx, glassY, cz]}>
          <boxGeometry args={[postR * 2, GH, postR * 2]} />
          <StdMat color="#27272c" roughness={0.35} metalness={0.6} />
        </mesh>
      ))}
      {/* 상단 테두리 + LED 조명 바 */}
      <mesh position={[0, BH + GH, 0]}>
        <boxGeometry args={[W, 0.026, D]} />
        <StdMat color="#222227" roughness={0.35} metalness={0.5} />
      </mesh>
      <mesh position={[0, BH + GH - 0.016, 0]}>
        <boxGeometry args={[W - 0.12, 0.008, 0.06]} />
        <BasicMat color="#fffdf5" toneMapped={false} />
      </mesh>

      {/* 투명 유리 벽면 (raycast 비활성화로 안쪽 작품 클릭이 방해받지 않음) */}
      <mesh position={[0, glassY, D / 2 - 0.004]} raycast={() => null}>
        <planeGeometry args={[W - 0.02, GH]} />
        <BasicMat color="#e6f2ff" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, glassY, -D / 2 + 0.004]} raycast={() => null}>
        <planeGeometry args={[W - 0.02, GH]} />
        <BasicMat color="#e6f2ff" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-W / 2 + 0.004, glassY, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[D - 0.02, GH]} />
        <BasicMat color="#e6f2ff" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[W / 2 - 0.004, glassY, 0]} rotation={[0, Math.PI / 2, 0]} raycast={() => null}>
        <planeGeometry args={[D - 0.02, GH]} />
        <BasicMat color="#e6f2ff" transparent opacity={0.11} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

// ---------------- 바닥 화살표 ----------------
const arrowShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0.5)
  s.lineTo(0.42, 0.04)
  s.lineTo(0.17, 0.04)
  s.lineTo(0.17, -0.5)
  s.lineTo(-0.17, -0.5)
  s.lineTo(-0.17, 0.04)
  s.lineTo(-0.42, 0.04)
  s.closePath()
  return s
})()
const chevronShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0.22)
  s.lineTo(0.3, -0.08)
  s.lineTo(0.2, -0.18)
  s.lineTo(0, 0.02)
  s.lineTo(-0.2, -0.18)
  s.lineTo(-0.3, -0.08)
  s.closePath()
  return s
})()

const headingYaw = (dx: number, dz: number) => Math.atan2(-dx, -dz)

function FloorArrow({
  x,
  z,
  yaw,
  big,
  highlight,
  onClick,
}: {
  x: number
  z: number
  yaw: number
  big: boolean
  highlight: boolean
  onClick: () => void
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const groupRef = useRef<THREE.Group>(null)
  const [hover, setHover] = useState(false)
  useFrame(({ clock }) => {
    const pulse = highlight ? 0.5 + 0.5 * Math.sin(clock.elapsedTime * 4) : 0
    if (matRef.current) matRef.current.opacity = hover ? 1 : highlight ? 0.7 + pulse * 0.3 : big ? 0.55 : 0.35
    if (groupRef.current) {
      const s = (big ? 1 : 0.8) * (hover ? 1.12 : 1 + pulse * 0.08)
      groupRef.current.scale.setScalar(s)
    }
  })
  return (
    <group position={[x, 0.006, z]} rotation={[0, yaw, 0]}>
      <group ref={groupRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <shapeGeometry args={[big ? arrowShape : chevronShape]} />
          <BasicMat ref={matRef} color={ARROW} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {/* 누르기 쉬운 넓은 영역 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.002, 0]}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta > 6) return
          onClick()
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = "pointer"
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = ""
        }}
      >
        <circleGeometry args={[big ? 0.75 : 0.45, 24]} />
        <BasicMat transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

function RouteArrows({ current, onGo }: { current: number; onGo: (id: number) => void }) {
  const items = useMemo(() => {
    const list: { key: string; x: number; z: number; yaw: number; big: boolean; to: number }[] = []
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const a = STATIONS[i]
      const b = STATIONS[i + 1]
      const path = routeBetween(a, b)
      // 경로를 따라 0.9m 마다 화살표 (출발점에서 2.4m 앞 = 서 있을 때 화면에 보이는 첫 자리는 큰 화살표)
      let first = true
      for (let k = 0; k < path.length - 1; k++) {
        const p = path[k]
        const q = path[k + 1]
        const dx = q.x - p.x
        const dz = q.z - p.z
        const len = Math.hypot(dx, dz)
        const yaw = headingYaw(dx, dz)
        for (let d = k === 0 ? 2.4 : 0.45; d < len - (k === path.length - 2 ? 0.7 : 0.2); d += 0.9) {
          list.push({ key: `${i}-${k}-${d.toFixed(2)}`, x: p.x + (dx / len) * d, z: p.z + (dz / len) * d, yaw, big: first, to: b.id })
          first = false
        }
      }
    }
    return list
  }, [])
  return (
    <group>
      {items.map((it) => (
        <FloorArrow
          key={it.key}
          x={it.x}
          z={it.z}
          yaw={it.yaw}
          big={it.big}
          highlight={it.to === current + 1}
          onClick={() => onGo(it.to)}
        />
      ))}
    </group>
  )
}

// ---------------- 카메라 이동 ----------------
interface Nav {
  x: number
  z: number
  yaw: number
  pitch: number
  path: { x: number; z: number }[]
  finalYaw: number | null
  finalPitch: number
  dragging: boolean
  lastInput: number
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

function CameraRig({
  controllerRef,
  onState,
  onPose,
  autoLook,
}: {
  controllerRef: React.MutableRefObject<GalleryController | null>
  onState: (s: GalleryState) => void
  onPose: (p: GalleryPose) => void
  autoLook: boolean
}) {
  const { camera, gl, size } = useThree()
  const start = STATIONS[0]
  const nav = useRef<Nav>({ x: start.x, z: start.z, yaw: start.yaw, pitch: -0.14, path: [], finalYaw: null, finalPitch: -0.14, dragging: false, lastInput: 0 })
  const stateRef = useRef<GalleryState>({ station: 0, focus: null, moving: false })
  const poseClock = useRef(0)
  const pendingState = useRef<GalleryState | null>(null)

  const emit = (patch: Partial<GalleryState>) => {
    stateRef.current = { ...stateRef.current, ...patch }
    pendingState.current = stateRef.current
  }

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = size.width < 640 ? 72 : 62
    persp.updateProjectionMatrix()
  }, [camera, size.width])

  useEffect(() => {
    controllerRef.current = {
      goToStation: (id) => {
        const st = STATIONS.find((s) => s.id === id)
        if (!st) return
        const n = nav.current
        n.path = routeBetween(n, st).slice(1)
        n.finalYaw = st.yaw
        // 다음 화살표가 보이게 살짝 아래를 봄. 마지막 메인 홀은 정면 대표작을 똑바로
        n.finalPitch = id === STATIONS[STATIONS.length - 1].id ? 0.04 : -0.14
        emit({ station: id, focus: null, moving: true })
      },
      focusSlot: (slot) => {
        const spot = FRAME_SPOTS.find((s) => s.slot === slot)
        if (!spot) return
        const v = viewpointFor(spot)
        const n = nav.current
        n.path = routeBetween(n, v).slice(1)
        n.finalYaw = v.yaw
        n.finalPitch = 0
        emit({ focus: slot, station: null, moving: true })
      },
    }
    return () => {
      controllerRef.current = null
    }
  })

  // 드래그(마우스·터치)로 고개 돌리기
  useEffect(() => {
    const el = gl.domElement
    el.style.touchAction = "none"
    let px = 0
    let py = 0
    let down = false
    const onDown = (e: PointerEvent) => {
      down = true
      px = e.clientX
      py = e.clientY
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      const n = nav.current
      const dx = e.clientX - px
      const dy = e.clientY - py
      px = e.clientX
      py = e.clientY
      if (Math.abs(dx) + Math.abs(dy) > 0) {
        n.dragging = true
        n.lastInput = performance.now()
        n.finalYaw = n.path.length ? n.finalYaw : null
        n.yaw += dx * 0.0042
        n.pitch = THREE.MathUtils.clamp(n.pitch + dy * 0.0032, -0.6, 0.5)
      }
    }
    const onUp = () => {
      down = false
      nav.current.dragging = false
    }
    el.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    return () => {
      el.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [gl])

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const n = nav.current
    let moving = false
    if (n.path.length) {
      moving = true
      const target = n.path[0]
      const dx = target.x - n.x
      const dz = target.z - n.z
      const dist = Math.hypot(dx, dz)
      // 남은 전체 거리로 속도를 줄여 부드럽게 멈춤
      let remaining = dist
      for (let i = 1; i < n.path.length; i++) remaining += Math.hypot(n.path[i].x - n.path[i - 1].x, n.path[i].z - n.path[i - 1].z)
      const speed = Math.min(3.4, 0.6 + remaining * 1.6)
      const step = speed * dt
      if (dist <= step || dist < 0.01) {
        n.x = target.x
        n.z = target.z
        n.path.shift()
      } else {
        n.x += (dx / dist) * step
        n.z += (dz / dist) * step
      }
      // 이동 중에는 진행 방향을, 거의 다 오면 도착 시선을 바라봄
      if (!n.dragging) {
        const want = remaining < 1.6 && n.finalYaw !== null ? n.finalYaw : dist > 0.05 ? headingYaw(dx, dz) : n.yaw
        n.yaw += wrapAngle(want - n.yaw) * Math.min(1, dt * 4.5)
        n.pitch += ((remaining < 1.6 ? n.finalPitch : -0.06) - n.pitch) * Math.min(1, dt * 3)
      }
    } else if (n.finalYaw !== null && !n.dragging) {
      const diff = wrapAngle(n.finalYaw - n.yaw)
      n.yaw += diff * Math.min(1, dt * 5)
      n.pitch += (n.finalPitch - n.pitch) * Math.min(1, dt * 4)
      if (Math.abs(diff) < 0.002) n.finalYaw = null
    } else if (autoLook && !n.dragging && performance.now() - n.lastInput > 6000) {
      // 가만히 있으면 아주 천천히 둘러봄
      n.yaw += Math.sin(frame.clock.elapsedTime * 0.25) * dt * 0.05
    }

    if (moving !== stateRef.current.moving) emit({ moving })

    const bob = moving ? Math.sin(frame.clock.elapsedTime * 9) * 0.012 : 0
    camera.position.set(n.x, ROOM.eye + bob, n.z)
    camera.rotation.set(n.pitch, n.yaw, 0, "YXZ")

    if (pendingState.current) {
      onState(pendingState.current)
      pendingState.current = null
    }
    poseClock.current += dt
    if (poseClock.current > 0.1) {
      poseClock.current = 0
      onPose({ x: n.x, z: n.z, yaw: n.yaw })
    }
  })

  return null
}

// ---------------- 장면 ----------------
export function GalleryScene({
  artworks,
  controllerRef,
  state,
  onState,
  onPose,
  onPickSlot,
  onPickStation,
  onPlayVideo,
  autoLook,
}: {
  artworks: DisplayArtwork[]
  controllerRef: React.MutableRefObject<GalleryController | null>
  state: GalleryState
  onState: (s: GalleryState) => void
  onPose: (p: GalleryPose) => void
  onPickSlot: (slot: number) => void // 액자를 누름
  onPickStation: (id: number) => void // 바닥 화살표를 누름
  onPlayVideo?: () => void // 대형 미디어 전시 걸이(MV) 클릭
  autoLook: boolean
}) {
  // 다음으로 누를 화살표: 마지막으로 간 지점, 작품을 보는 중이면 그 전시실 가운데 지점 기준
  const lastStation = useRef(0)
  if (state.station !== null) lastStation.current = state.station
  else if (state.focus !== null) {
    const spot = FRAME_SPOTS.find((s) => s.slot === state.focus)
    if (spot) lastStation.current = ({ 1: 1, 2: 4, 3: 7 } as const)[zoneOf(viewpointFor(spot).z)]
  }

  return (
    <>
      <color attach="background" args={["#f2f2f0"]} />
      <Environment />
      <hemisphereLight args={[DAYLIGHT, "#c9c5bd", 0.7]} />
      <directionalLight position={[3, 10, 6]} intensity={0.45} color={DAYLIGHT} />
      <directionalLight position={[-4, 9, -8]} intensity={0.3} color={DAYLIGHT} />

      <Room />
      <LargeMediaWall onPlayVideo={onPlayVideo} />
      {FRAME_SPOTS.filter((s) => s.kind !== "showcase").map((spot) => {
        const art = artworks.find((a) => a.slot === spot.slot)
        if (!art) return null
        return (
          <ArtFrame
            key={`${spot.slot}:${art.imageUrl ?? "sample"}`}
            spot={spot}
            art={art}
            active={state.focus === spot.slot}
            onSelect={onPickSlot}
          />
        )
      })}
      {DISPLAY_CASES.map((caseDef) => (
        <MiniatureDisplayCase
          key={caseDef.id}
          caseDef={caseDef}
          spots={FRAME_SPOTS.filter((s) => s.kind === "showcase" && s.caseId === caseDef.id)}
          artworks={artworks}
          focusSlot={state.focus}
          onSelect={onPickSlot}
        />
      ))}
      <RouteArrows current={lastStation.current} onGo={onPickStation} />
      <CameraRig controllerRef={controllerRef} onState={onState} onPose={onPose} autoLook={autoLook} />
    </>
  )
}
