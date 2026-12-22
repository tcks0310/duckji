// 홈 겨울 무대의 3D 장면 — 리깅된 덕지 캐릭터들이 눈 쌓인 땅 위에서 눈싸움·산책·눈사람 놀이를 함
// three.js 만 씀(React 밖). components/home/winter-stage.tsx 가 화면에 보일 때만 불러서 붙임
// 캐릭터 파일: public/models/winter/*.glb (Meshy 리깅 결과를 512px 텍스처·메시 압축으로 줄인 것, 개당 약 0.25~0.37MB)
// 걷기·달리기 동작: anim-walk.glb / anim-run.glb (믹사모 뼈 이름이 같아 모든 캐릭터에 같이 씀)
// 걷다 멈추기·뛰기는 이 두 동작을 섞어서, 눈 던지기·손 흔들기·폴짝 뛰기는 따로 동작 파일 없이 뼈를 코드로 움직임(크레딧 안 듦)
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js"

const MODEL_BASE = "/models/winter/"

type Role =
  | { kind: "thrower"; team: -1 | 1 } // 눈싸움: -1 = 왼쪽 편(오른쪽을 봄), 1 = 오른쪽 편
  | { kind: "roamer"; x: [number, number]; z: [number, number] } // 정한 구역 안을 걷다·뛰다·멈춰서 놀기

type Cast = { model: string; x: number; z: number; role: Role }

// x 는 화면 폭 비율(-0.5 왼쪽 끝 ~ 0.5 오른쪽 끝), z 는 앞(+)·뒤(-)
const CAST_WIDE: Cast[] = [
  { model: "tiger", x: -0.37, z: 0.3, role: { kind: "thrower", team: -1 } },
  { model: "rabbit", x: -0.29, z: -0.35, role: { kind: "thrower", team: -1 } },
  { model: "pig", x: -0.2, z: 0.45, role: { kind: "thrower", team: -1 } },
  { model: "dog", x: 0.2, z: 0.45, role: { kind: "thrower", team: 1 } },
  { model: "panda", x: 0.29, z: -0.35, role: { kind: "thrower", team: 1 } },
  { model: "ox", x: 0.37, z: 0.3, role: { kind: "thrower", team: 1 } },
  { model: "monkey", x: 0, z: -0.95, role: { kind: "roamer", x: [-0.42, 0.42], z: [-1.05, -0.8] } },
  { model: "sheep", x: 0.1, z: -0.2, role: { kind: "roamer", x: [-0.12, 0.14], z: [-0.25, 0.25] } },
  { model: "rat", x: -0.455, z: -0.45, role: { kind: "roamer", x: [-0.48, -0.4], z: [-0.7, 0.4] } },
  { model: "rooster", x: 0.465, z: -0.4, role: { kind: "roamer", x: [0.4, 0.48], z: [-0.7, 0.4] } },
]
const CAST_NARROW: Cast[] = [
  { model: "tiger", x: -0.3, z: 0.2, role: { kind: "thrower", team: -1 } },
  { model: "rabbit", x: -0.16, z: -0.3, role: { kind: "thrower", team: -1 } },
  { model: "dog", x: 0.17, z: 0.3, role: { kind: "thrower", team: 1 } },
  { model: "panda", x: 0.31, z: -0.2, role: { kind: "thrower", team: 1 } },
  { model: "monkey", x: 0, z: -0.95, role: { kind: "roamer", x: [-0.4, 0.4], z: [-1.05, -0.85] } },
]

const tmpA = new THREE.Vector3()
const tmpB = new THREE.Vector3()
const tmpQ = new THREE.Quaternion()
const tmpQ2 = new THREE.Quaternion()

// 뼈(bone)가 자식 뼈 쪽으로 향하는 방향을 월드 기준 dir 로 돌림(weight 0~1 만큼). 축을 몰라도 팔을 원하는 쪽으로 듦
function aimBone(bone: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3, weight: number) {
  if (weight <= 0.001) return
  bone.updateWorldMatrix(true, false)
  child.updateWorldMatrix(false, false)
  bone.getWorldPosition(tmpA)
  child.getWorldPosition(tmpB)
  const cur = tmpB.sub(tmpA).normalize()
  const want = dir.clone().normalize()
  const delta = tmpQ.setFromUnitVectors(cur, want)
  if (weight < 1) delta.slerp(new THREE.Quaternion(), 1 - weight)
  const boneWorld = bone.getWorldQuaternion(tmpQ2)
  const parentWorld = new THREE.Quaternion()
  bone.parent?.getWorldQuaternion(parentWorld)
  const newWorld = delta.multiply(boneWorld)
  bone.quaternion.copy(parentWorld.invert().multiply(newWorld))
  bone.updateWorldMatrix(false, true)
}

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

type Actor = {
  cast: Cast
  root: THREE.Group // 위치·방향
  body: THREE.Object3D // 캐릭터 모델
  mixer: THREE.AnimationMixer
  bones: Record<string, THREE.Object3D | undefined>
  baseYaw: number
  phase: number
  // 눈싸움
  nextThrow: number
  throwStart: number
  thrown: boolean
  hitUntil: number
  hop: number
  // 걷기·뛰기·멈춤
  acts: { idle?: THREE.AnimationAction; walk?: THREE.AnimationAction; run?: THREE.AnimationAction }
  w: { idle: number; walk: number; run: number }
  mode: "idle" | "walk" | "run"
  until: number
  play: "look" | "wave" | "hop"
  target: THREE.Vector3 | null
  yaw: number
}

type Snowball = { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; target?: Actor }
type Puff = { points: THREE.Points; vel: Float32Array; age: number }

export type WinterStageOptions = { reducedMotion: boolean }

export class WinterStage3D {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
  private clock = new THREE.Clock()
  private actors: Actor[] = []
  private snowballs: Snowball[] = []
  private puffs: Puff[] = []
  private ballGeo = new THREE.SphereGeometry(0.07, 14, 10)
  private ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
  private shadowTex: THREE.Texture
  private worldW = 10
  private raf = 0
  private running = false
  private disposed = false
  private time = 0
  private reduced: boolean
  private walkClip?: THREE.AnimationClip
  private runClip?: THREE.AnimationClip

  constructor(private canvas: HTMLCanvasElement, opts: WinterStageOptions) {
    this.reduced = opts.reducedMotion
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8fa3bf, 2.1))
    const sun = new THREE.DirectionalLight(0xfff3e0, 1.6)
    sun.position.set(-3, 6, 5)
    this.scene.add(sun)
    const rim = new THREE.DirectionalLight(0xbfdcff, 0.8)
    rim.position.set(4, 3, -4)
    this.scene.add(rim)

    this.shadowTex = makeShadowTexture()
    this.buildSnowman()
  }

  async load(narrow: boolean) {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const cast = narrow ? CAST_NARROW : CAST_WIDE
    const [walk, run] = await Promise.all([
      loader.loadAsync(MODEL_BASE + "anim-walk.glb"),
      loader.loadAsync(MODEL_BASE + "anim-run.glb").catch(() => null),
    ])
    if (this.disposed) return
    this.walkClip = inPlace(walk.animations[0])
    this.runClip = run ? inPlace(run.animations[0]) : undefined

    // 캐릭터는 하나씩 받아서 받는 대로 무대에 올림
    await Promise.all(
      cast.map(async (c, i) => {
        try {
          const gltf = await loader.loadAsync(`${MODEL_BASE}${c.model}.glb`)
          if (this.disposed) return
          this.addActor(c, gltf.scene, i)
        } catch {
          /* 한 캐릭터를 못 받아도 나머지는 그대로 */
        }
      }),
    )
  }

  private addActor(cast: Cast, src: THREE.Object3D, index: number) {
    const body = SkeletonUtils.clone(src)
    body.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.frustumCulled = false
        const mat = m.material as THREE.MeshStandardMaterial
        if (mat && "roughness" in mat) {
          mat.roughness = 0.82
          mat.metalness = 0
        }
      }
    })
    const root = new THREE.Group()
    root.add(body)
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.55 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.002
    root.add(shadow)
    this.scene.add(root)

    const mixer = new THREE.AnimationMixer(body)
    const name = (n: string) => body.getObjectByName(`mixamorig${n}`)
    const bones = {
      hips: name("Hips"),
      spine: name("Spine1"),
      head: name("Head"),
      rArm: name("RightArm"),
      rFore: name("RightForeArm"),
      rHand: name("RightHand"),
      lArm: name("LeftArm"),
      lFore: name("LeftForeArm"),
      lHand: name("LeftHand"),
    }
    const role = cast.role
    // 서 있는 자세는 걷기 동작 첫 장면(팔 내린 자세). 걷기·뛰기와 무게를 섞어 자연스럽게 넘어감
    const acts: Actor["acts"] = {}
    if (this.walkClip) {
      acts.idle = mixer.clipAction(clipFor(this.walkClip, body))
      acts.idle.play()
      acts.idle.paused = true
      acts.idle.time = 0.02
      acts.walk = mixer.clipAction(clipFor(this.walkClip, body))
      acts.walk.play().setEffectiveWeight(0)
      acts.walk.time = Math.random() * this.walkClip.duration
    }
    if (this.runClip) {
      acts.run = mixer.clipAction(clipFor(this.runClip, body))
      acts.run.play().setEffectiveWeight(0)
    }
    const baseYaw = role.kind === "thrower" ? (role.team === -1 ? 0.95 : -0.95) : 0.3 * (index % 2 ? 1 : -1)
    mixer.update(0)
    // 키 맞추기: 뼈 위치(머리 끝 ~ 발끝)로 실제 키를 재서 모든 캐릭터를 키 1 로, 발바닥은 y=0 에
    body.updateMatrixWorld(true)
    const top = body.getObjectByName("mixamorigHeadTop_End")
    const toes = ["LeftToe_End", "RightToe_End", "LeftFoot", "RightFoot"].map((n) => body.getObjectByName(`mixamorig${n}`)).filter(Boolean) as THREE.Object3D[]
    if (top && toes.length) {
      const yTop = top.getWorldPosition(new THREE.Vector3()).y
      const yFoot = Math.min(...toes.map((o) => o.getWorldPosition(new THREE.Vector3()).y))
      const hgt = Math.max(0.01, yTop - yFoot)
      const k = 1 / hgt
      body.scale.multiplyScalar(k)
      body.position.y = -yFoot * k + 0.02
    }
    root.rotation.y = baseYaw
    const actor: Actor = {
      cast,
      root,
      body,
      mixer,
      bones,
      baseYaw,
      phase: index * 1.37,
      nextThrow: 1.2 + index * 0.9 + Math.random() * 1.5,
      throwStart: -10,
      thrown: false,
      hitUntil: 0,
      hop: 0,
      acts,
      w: { idle: 1, walk: 0, run: 0 },
      mode: "idle",
      until: 0.5 + Math.random() * 2.5,
      play: "look",
      target: null,
      yaw: baseYaw,
    }
    this.actors.push(actor)
    this.place(actor)
    if (this.reduced) this.renderOnce()
  }

  private buildSnowman() {
    const g = new THREE.Group()
    const snow = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 0.95 })
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), snow)
    s1.position.y = 0.22
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), snow)
    s2.position.y = 0.56
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), snow)
    s3.position.y = 0.82
    const coal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 })
    for (const dx of [-0.05, 0.05]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), coal)
      e.position.set(dx, 0.86, 0.125)
      g.add(e)
    }
    for (const y of [0.5, 0.58, 0.66]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), coal)
      b.position.set(0, y, 0.18)
      g.add(b)
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.13, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }))
    nose.rotation.x = Math.PI / 2
    nose.position.set(0, 0.82, 0.19)
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 24), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 }))
    scarf.rotation.x = Math.PI / 2
    scarf.position.y = 0.7
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 18), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.7 }))
    hat.position.y = 0.99
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 18), hat.material)
    brim.position.y = 0.93
    g.add(s1, s2, s3, nose, scarf, hat, brim)
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.5 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.002
    g.add(shadow)
    g.userData.xFrac = -0.02
    g.userData.z = -0.55
    g.name = "snowman"
    this.scene.add(g)
  }

  private place(a: Actor) {
    a.root.position.set(a.cast.x * this.worldW, 0, a.cast.z)
  }

  // 무대 크기가 바뀌면 카메라 범위를 다시 잡음. 캐릭터 키를 화면 높이에 맞춰 px 로 고정
  resize(width: number, height: number, groundFromBottom: number, charPx: number) {
    this.renderer.setSize(width, height, false)
    const ppu = charPx // 캐릭터 키 = 1 월드 단위 = charPx 픽셀
    const halfW = width / ppu / 2
    this.worldW = halfW * 2
    const cam = this.camera
    cam.left = -halfW
    cam.right = halfW
    // 카메라를 살짝 내려다보게 기울이고, 땅(y=0, z=0)이 아래에서 groundFromBottom 픽셀에 오게 맞춤
    const tilt = 0.32
    cam.position.set(0, Math.sin(tilt) * 20, Math.cos(tilt) * 20)
    cam.lookAt(0, 0, 0)
    const viewH = height / ppu
    const groundY = -viewH / 2 + groundFromBottom / ppu // 화면 가운데 기준 땅 위치
    cam.top = viewH / 2 - groundY
    cam.bottom = -viewH / 2 - groundY
    cam.updateProjectionMatrix()
    for (const a of this.actors) this.place(a)
    const sm = this.scene.getObjectByName("snowman")
    if (sm) sm.position.set(sm.userData.xFrac * this.worldW, 0, sm.userData.z)
    this.renderOnce()
  }

  start() {
    if (this.running || this.reduced || this.disposed) return
    this.running = true
    this.clock.getDelta()
    const tick = () => {
      if (!this.running) return
      this.raf = requestAnimationFrame(tick)
      const dt = Math.min(this.clock.getDelta(), 1 / 20)
      this.step(dt)
      this.renderer.render(this.scene, this.camera)
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  renderOnce() {
    this.step(0)
    this.renderer.render(this.scene, this.camera)
  }

  private step(dt: number) {
    this.time += dt
    const t = this.time
    for (const a of this.actors) {
      const role = a.cast.role
      if (role.kind === "roamer") this.thinkRoamer(a, t)
      const moving = this.move(a, dt)
      this.blend(a, dt)
      a.mixer.update(dt)
      a.root.rotation.z = 0
      if (moving) {
        a.root.position.y = 0
      } else {
        // 멈춰 있을 때: 숨쉬기·살짝 두리번
        const breathe = Math.sin(t * 2.2 + a.phase) * 0.012
        a.root.position.y = Math.max(0, a.hop) + breathe * 0.2
        const look = a.play === "look" && role.kind === "roamer" ? Math.sin(t * 0.9 + a.phase) * 0.35 : Math.sin(t * 0.7 + a.phase) * 0.08
        this.turn(a, a.yaw + look, dt, 4)
        if (role.kind === "thrower") this.stepThrower(a, t)
        else if (a.play === "wave") this.stepWaver(a, t)
        else if (a.play === "hop") this.stepHopper(a, t)
      }
      if (t < a.hitUntil) {
        const k = Math.sin(((a.hitUntil - t) / 0.6) * Math.PI)
        a.root.rotation.z = -0.25 * k * (role.kind === "thrower" ? role.team : 1)
      }
    }
    this.stepSnowballs(dt)
    this.stepPuffs(dt)
  }

  // 돌아다니는 캐릭터: 멈춰서 놀다가 → 구역 안 아무 곳으로 걷거나 뛰어감 → 다시 멈춤
  private thinkRoamer(a: Actor, t: number) {
    const role = a.cast.role
    if (role.kind !== "roamer" || a.mode !== "idle" || t < a.until) return
    const W = this.worldW
    const cur = a.root.position
    let tx = cur.x
    let tz = cur.z
    for (let i = 0; i < 6; i++) {
      tx = lerp(role.x[0], role.x[1], Math.random()) * W
      tz = lerp(role.z[0], role.z[1], Math.random())
      if (Math.hypot(tx - cur.x, tz - cur.z) > 0.6) break
    }
    const far = Math.hypot(tx - cur.x, tz - cur.z) > 2.2
    a.target = new THREE.Vector3(tx, 0, tz)
    a.mode = a.acts.run && (far ? Math.random() < 0.7 : Math.random() < 0.3) ? "run" : "walk"
  }

  // 목표 쪽으로 이동. 도착하면 멈추고 다음 놀이를 고름
  private move(a: Actor, dt: number) {
    if (!a.target || a.mode === "idle") return false
    const p = a.root.position
    const dx = a.target.x - p.x
    const dz = a.target.z - p.z
    const d = Math.hypot(dx, dz)
    if (d < 0.05) {
      a.target = null
      a.mode = "idle"
      if (a.cast.role.kind === "thrower") {
        a.nextThrow = this.time + 0.4 + Math.random()
      } else {
        a.until = this.time + 1.8 + Math.random() * 3
        const r = Math.random()
        a.play = r < 0.4 ? "look" : r < 0.7 ? "wave" : "hop"
        a.yaw = (Math.random() - 0.5) * 1.2
      }
      return false
    }
    const speed = a.mode === "run" ? 1.35 : 0.5
    const k = Math.min(1, (speed * dt) / d)
    p.x += dx * k
    p.z += dz * k
    this.turn(a, Math.atan2(dx, dz), dt, 8)
    return true
  }

  private turn(a: Actor, want: number, dt: number, rate: number) {
    let diff = want - a.root.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    a.root.rotation.y += diff * Math.min(1, dt * rate)
  }

  private blend(a: Actor, dt: number) {
    const k = Math.min(1, dt * 7)
    const goal = { idle: a.mode === "idle" ? 1 : 0, walk: a.mode === "walk" ? 1 : 0, run: a.mode === "run" ? 1 : 0 }
    if (!a.acts.run && goal.run) goal.walk = 1
    for (const key of ["idle", "walk", "run"] as const) {
      a.w[key] += (goal[key] - a.w[key]) * (dt === 0 ? 1 : k)
      a.acts[key]?.setEffectiveWeight(a.w[key])
    }
  }

  private stepThrower(a: Actor, t: number) {
    const { rArm, rFore, rHand } = a.bones
    if (t >= a.nextThrow && a.throwStart < a.nextThrow) {
      a.throwStart = t
      a.thrown = false
    }
    const T = t - a.throwStart // 던지기 진행(0~1.1초)
    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(a.root.quaternion)
    if (T >= 0 && T < 1.1 && rArm && rFore && rHand) {
      // 0~0.45 뒤로 젖히기, 0.45~0.6 휙 던지기, 0.6~1.1 돌아오기
      // 리깅 피부가 어깨에서 크게 꺾이면 눌려 보여서, 팔은 걷기 자세에서 '적당히'만 들어 올림
      const back = facing.clone().multiplyScalar(-0.45).add(new THREE.Vector3(0, 0.75, 0))
      const fwd = facing.clone().multiplyScalar(1).add(new THREE.Vector3(0, -0.1, 0))
      let dir: THREE.Vector3
      let w: number
      if (T < 0.45) {
        dir = back
        w = ease(T / 0.45)
      } else if (T < 0.6) {
        dir = back.clone().lerp(fwd, ease((T - 0.45) / 0.15))
        w = 1
      } else {
        dir = fwd
        w = 1 - ease(clamp01((T - 0.6) / 0.5))
      }
      aimBone(rArm, rFore, dir, w * 0.7)
      aimBone(rFore, rHand, dir, w * 0.4)
      if (!a.thrown && T >= 0.52) {
        a.thrown = true
        this.launch(a, rHand)
      }
    } else {
      // 다음 던지기 시간: 2.5~5초 뒤
      if (T >= 1.1 && a.nextThrow <= a.throwStart) {
        a.nextThrow = t + 2.5 + Math.random() * 2.5
        // 던진 뒤 가끔 자리를 옮김(피하듯 뛰거나 걸어서)
        if (Math.random() < 0.45 && a.cast.role.kind === "thrower") {
          const W = this.worldW
          const team = a.cast.role.team
          const hx = a.cast.x * W
          const x = hx + (Math.random() - 0.5) * 0.14 * W
          const lim = 0.12 * W
          a.target = new THREE.Vector3(team < 0 ? Math.min(x, -lim) : Math.max(x, lim), 0, clamp(a.cast.z + (Math.random() - 0.5) * 0.8, -0.6, 0.6))
          a.mode = Math.random() < 0.6 ? "run" : "walk"
          a.nextThrow = Infinity
        }
      }
    }
    // 맞은 뒤 폴짝
    if (a.hop > 0 || t < a.hitUntil) a.hop = Math.max(0, Math.sin(clamp01(1 - (a.hitUntil - t) / 0.6) * Math.PI) * 0.12)
    else a.hop = 0
  }

  private stepWaver(a: Actor, t: number) {
    const { rArm, rFore, rHand } = a.bones
    if (rArm && rFore && rHand) {
      // 팔은 옆으로 비스듬히(어깨를 너무 꺾지 않게), 아래팔만 좌우로 흔듦
      const side = new THREE.Vector3(-1, 0, 0).applyQuaternion(a.root.quaternion)
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(a.root.quaternion)
      aimBone(rArm, rFore, side.clone().add(new THREE.Vector3(0, 0.35, 0)).addScaledVector(fwd, 0.25), 0.75)
      const wave = Math.sin(t * 6 + a.phase) * 0.45
      aimBone(rFore, rHand, side.clone().multiplyScalar(wave).add(new THREE.Vector3(0, 1, 0)).addScaledVector(fwd, 0.2), 0.7)
    }
  }

  private stepHopper(a: Actor, t: number) {
    const { lArm, lFore, rArm, rFore } = a.bones
    const p = (t * 1.6 + a.phase) % 1
    const h = p < 0.5 ? Math.sin((p / 0.5) * Math.PI) : 0
    a.root.position.y = h * 0.16
    // 뛰는 동안 두 팔 번쩍
    if (h > 0.05) {
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(a.root.quaternion)
      if (lArm && lFore) aimBone(lArm, lFore, side.clone().add(new THREE.Vector3(0, 0.4, 0)), h * 0.6)
      if (rArm && rFore) aimBone(rArm, rFore, side.clone().negate().add(new THREE.Vector3(0, 0.4, 0)), h * 0.6)
    }
  }

  private launch(a: Actor, hand: THREE.Object3D) {
    const team = (a.cast.role as { team: -1 | 1 }).team
    const enemies = this.actors.filter((o) => o.cast.role.kind === "thrower" && (o.cast.role as { team: number }).team !== team)
    if (!enemies.length) return
    const target = enemies[Math.floor(Math.random() * enemies.length)]
    const from = hand.getWorldPosition(new THREE.Vector3())
    const to = target.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.45 + Math.random() * 0.2, 0))
    const miss = Math.random() < 0.35
    if (miss) to.x += team * (0.6 + Math.random() * 0.5)
    const mesh = new THREE.Mesh(this.ballGeo, this.ballMat)
    mesh.position.copy(from)
    this.scene.add(mesh)
    const dist = from.distanceTo(to)
    this.snowballs.push({ mesh, from, to, t: 0, dur: 0.55 + dist * 0.09, target: miss ? undefined : target })
  }

  private stepSnowballs(dt: number) {
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const s = this.snowballs[i]
      s.t += dt / s.dur
      const k = Math.min(1, s.t)
      const arc = Math.sin(k * Math.PI) * (0.6 + s.from.distanceTo(s.to) * 0.05)
      s.mesh.position.lerpVectors(s.from, s.to, k)
      s.mesh.position.y += arc
      if (!s.target && k >= 1 && s.mesh.position.y > 0.02) {
        // 빗나간 공은 땅까지 마저 떨어짐
        s.to.y = 0.03
      }
      if (k >= 1) {
        this.scene.remove(s.mesh)
        this.snowballs.splice(i, 1)
        this.spawnPuff(s.mesh.position)
        if (s.target) s.target.hitUntil = this.time + 0.6
      }
    }
  }

  private spawnPuff(at: THREE.Vector3) {
    const n = 14
    const pos = new Float32Array(n * 3)
    const vel = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3)
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(0.6 + Math.random() * 0.7)
      vel.set([v.x, v.y, v.z], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 1, depthWrite: false }))
    this.scene.add(points)
    this.puffs.push({ points, vel, age: 0 })
  }

  private stepPuffs(dt: number) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]
      p.age += dt
      const attr = p.points.geometry.getAttribute("position") as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let j = 0; j < arr.length; j += 3) {
        p.vel[j + 1] -= 2.2 * dt
        arr[j] += p.vel[j] * dt
        arr[j + 1] = Math.max(0.01, arr[j + 1] + p.vel[j + 1] * dt)
        arr[j + 2] += p.vel[j + 2] * dt
      }
      attr.needsUpdate = true
      ;(p.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - p.age / 0.7)
      if (p.age > 0.7) {
        this.scene.remove(p.points)
        p.points.geometry.dispose()
        ;(p.points.material as THREE.Material).dispose()
        this.puffs.splice(i, 1)
      }
    }
  }

  dispose() {
    this.disposed = true
    this.stop()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    this.shadowTex.dispose()
    this.renderer.dispose()
  }
}

// 걷기·달리기 동작에서 앞으로 나아가는 위치값을 빼서 제자리걸음으로 (실제 이동은 코드가 함)
// 이 동작은 다른 캐릭터 뼈대에서 만든 것이라 뼈마다 '위치' 값이 그 캐릭터 몸 비율로 들어 있음.
// 그대로 쓰면 머리·목·팔 뼈가 엉뚱한 자리로 끌려가 몸이 앞뒤로 눌려 보임(hj 12-22) → 회전만 쓰고 위치 값은 뺌
function inPlace(clip: THREE.AnimationClip) {
  const c = clip.clone()
  c.tracks = c.tracks.filter((tr) => !tr.name.endsWith(".position") || /Hips\.position$/.test(tr.name))
  for (const tr of c.tracks) {
    if (/Hips\.position$/.test(tr.name)) {
      const v = tr.values
      const x0 = v[0]
      const z0 = v[2]
      for (let i = 0; i < v.length; i += 3) {
        v[i] = x0
        v[i + 2] = z0
      }
    }
  }
  return c
}

// 캐릭터마다: 엉덩이 위치는 그 캐릭터 원래 자리에서 위아래로 들썩이는 양(비율)만 따라가게 바꿈
function clipFor(clip: THREE.AnimationClip, body: THREE.Object3D) {
  const hips = body.getObjectByName("mixamorigHips")
  const c = clip.clone()
  for (const tr of c.tracks) {
    if (!/Hips\.position$/.test(tr.name)) continue
    const v = tr.values
    if (!hips || !v.length) {
      c.tracks = c.tracks.filter((t) => t !== tr)
      break
    }
    const rest = hips.position
    const y0 = v[1] || 1
    const k = rest.y / y0
    for (let i = 0; i < v.length; i += 3) {
      v[i] = rest.x
      v[i + 1] = rest.y + (v[i + 1] - v[1]) * k
      v[i + 2] = rest.z
    }
  }
  return c
}

function makeShadowTexture() {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, "rgba(40,60,90,0.55)")
  grad.addColorStop(0.6, "rgba(40,60,90,0.2)")
  grad.addColorStop(1, "rgba(40,60,90,0)")
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  return tex
}

