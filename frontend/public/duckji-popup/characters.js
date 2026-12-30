// 덕지와 덕순을 입체 봉제인형으로 만든다. 모델 파일 없이 코드로 빚는다.
import * as THREE from './lib/three.module.js';

const C = { body: 0xffd84a, cream: 0xffe48a, red: 0xc8161d, dark: 0x17130f, orange: 0xf08a1c, gold: 0xe8a81e, hair: 0x5a3218, white: 0xfffaf0, pink: 0xff9a9a, mouth: 0x7c1a16, tongue: 0xf2757a };
let furTex;
function fur() {
  if (furTex) return furTex;
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 3000; i++) { const x = Math.random() * n, y = Math.random() * n, r = 1 + Math.random() * 1.6, v = 90 + Math.random() * 165; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgb(${v},${v},${v})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  furTex = new THREE.CanvasTexture(c); furTex.wrapS = furTex.wrapT = THREE.RepeatWrapping; furTex.repeat.set(9, 5); return furTex;
}
const std = (color, rough = 0.85, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
function furry(geo, color, len, shells) {
  const g = new THREE.Group(), base = new THREE.Mesh(geo, std(color, 1)); base.castShadow = true; g.add(base);
  const p = geo.attributes.position, nrm = geo.attributes.normal, col = new THREE.Color(color);
  for (let i = 1; i <= shells; i++) {
    const k = i / shells, q = geo.clone(), a = q.attributes.position;
    for (let j = 0; j < a.count; j++) a.setXYZ(j, p.getX(j) + nrm.getX(j) * len * k, p.getY(j) + nrm.getY(j) * len * k - len * 0.35 * k * k, p.getZ(j) + nrm.getZ(j) * len * k);
    const m = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.8 + 0.26 * k), roughness: 1, alphaMap: fur(), alphaTest: 0.06 + 0.5 * k }));
    g.add(m);
  }
  return g;
}
function eyeTex() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, n, n);
  let q = g.createRadialGradient(128, 128, 20, 128, 134, 112); q.addColorStop(0, '#04060c'); q.addColorStop(0.7, '#060d1d'); q.addColorStop(0.93, '#12608f'); q.addColorStop(1, '#05070c');
  g.fillStyle = q; g.beginPath(); g.ellipse(128, 130, 124, 126, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(98, 82, 34, 38, -0.3, 0, 7); g.fill(); g.beginPath(); g.arc(166, 168, 16, 0, 7); g.fill();
  g.fillStyle = '#9fe6ff'; for (const [x, y, r] of [[92, 178, 9], [120, 200, 7], [186, 130, 7], [150, 206, 5], [70, 146, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cheekTex() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  q.addColorStop(0, 'rgba(255,120,130,.95)'); q.addColorStop(0.6, 'rgba(255,130,130,.6)'); q.addColorStop(1, 'rgba(255,140,130,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const M = (g, m, x = 0, y = 0, z = 0, s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; return o; };
const HR = 0.78; // 머리 반지름
const HS = [1.16, 0.98, 1.0];
// 머리 겉면의 점: 옆각 a, 위각 b
function onHead(a, b, k = 1) { return new THREE.Vector3(Math.sin(a) * Math.cos(b) * HR * HS[0] * k, Math.sin(b) * HR * HS[1] * k, Math.cos(a) * Math.cos(b) * HR * HS[2] * k); }
function stick(o, a, b, k = 1) { const p = onHead(a, b, k), n = new THREE.Vector3(p.x / HS[0] ** 2, p.y / HS[1] ** 2, p.z / HS[2] ** 2).normalize(); o.position.copy(p); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); return o; }

/** 앉은 봉제인형. who: 'duckji' | 'ducksoon', crownTex: 공식 덕크라운 엠블럼 그림 */
export function makePlush(who, { crownTex, shells = 12 } = {}) {
  const girl = who === 'ducksoon', root = new THREE.Group(), head = new THREE.Group(); head.position.y = 1.42; root.add(head);
  const skin = girl ? C.cream : C.body, gold = std(C.gold, 0.28, 0.95), red = std(C.red, 0.92), black = std(C.dark, 0.7), white = std(C.white, 0.95);
  const hg = new THREE.SphereGeometry(HR, 56, 40); hg.scale(...HS); head.add(furry(hg, skin, 0.075, shells));
  // 눈
  const et = eyeTex();
  for (const s of [-1, 1]) {
    const e = new THREE.Group(), rim = M(new THREE.SphereGeometry(0.262, 36, 22), black, 0, 0, 0.0, [1, 1.1, 0.26]), ball = M(new THREE.CircleGeometry(0.247, 44), new THREE.MeshPhysicalMaterial({ map: et, roughness: 0.12, clearcoat: 1 }), 0, 0, 0.074, [1, 1.1, 1]); rim.castShadow = false;
    e.add(rim, ball); for (let i = 0; i < 4; i++) { const l = M(new THREE.ConeGeometry(0.022, 0.15, 6), black, s * (0.17 + i * 0.028), 0.2 - i * 0.062, 0.03); l.rotation.z = -s * (0.75 + i * 0.24); e.add(l); }
    head.add(stick(e, s * 0.47, 0.17, 1.05)); if (s < 0) ball.scale.x = 1;
    const ch = new THREE.Mesh(new THREE.CircleGeometry(0.21, 28), new THREE.MeshStandardMaterial({ map: cheekTex(), transparent: true, depthWrite: false, roughness: 1 })); head.add(stick(ch, s * 0.7, -0.27, 1.12)); ch.scale.y = 0.75;
    const br = M(new THREE.TorusGeometry(0.075, 0.012, 6, 14, 2.2), black); stick(br, s * 0.4, 0.58, 1.11); br.rotateZ(0.48); head.add(br);
  }
  // 부리: 활짝 벌린 입
  const orange = std(C.orange, 0.62), up = new THREE.SphereGeometry(0.33, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const ub = M(up, orange, 0, -0.1, 0.72, [1.02, 0.4, 0.95]); head.add(ub);
  const lip = M(new THREE.TorusGeometry(0.31, 0.032, 10, 40), orange, 0, -0.1, 0.72, [1.04, 0.92, 1]); lip.rotation.x = Math.PI / 2; head.add(lip);
  if (!girl) {
    const jaw = new THREE.Group(); jaw.position.set(0, -0.12, 0.66); jaw.rotation.x = 1.02; head.add(jaw);
    const low = M(new THREE.SphereGeometry(0.33, 32, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), orange, 0, 0, 0.12, [0.95, 0.42, 1.05]); jaw.add(low);
    jaw.add(M(new THREE.SphereGeometry(0.29, 28, 16), std(C.mouth, 0.7), 0, 0.0, 0.12, [0.95, 0.12, 1.05]), M(new THREE.SphereGeometry(0.15, 22, 14), std(C.tongue, 0.6), 0, 0.03, 0.18, [1, 0.32, 1.2]));
    const mouthLip = M(new THREE.TorusGeometry(0.285, 0.04, 10, 40), orange, 0, -0.235, 0.735, [1.0, 1.02, 0.9]); mouthLip.rotation.x = 0.28; head.add(mouthLip);
    const back = M(new THREE.SphereGeometry(0.27, 24, 16), std(C.mouth, 0.8), 0, -0.2, 0.62, [1, 0.95, 0.42]); head.add(back);
  } else {
    head.add(M(new THREE.SphereGeometry(0.27, 28, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), orange, 0, -0.13, 0.7, [0.9, 0.5, 0.95]), M(new THREE.SphereGeometry(0.26, 24, 12), std(C.mouth, 0.7), 0, -0.12, 0.72, [0.95, 0.12, 0.98]), M(new THREE.SphereGeometry(0.13, 20, 12), std(C.tongue, 0.6), 0, -0.115, 0.84, [1, 0.22, 1]));
  }
  for (const s of [-1, 1]) head.add(M(new THREE.SphereGeometry(0.018, 8, 8), black, s * 0.075, 0.018, 0.86));
  const emblem = (w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.77), new THREE.MeshStandardMaterial({ map: crownTex, transparent: true, alphaTest: 0.4, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide })); return m; };
  if (!girl) {
    // 뒤로 쓴 빨간 모자
    const cap = new THREE.Group(); cap.rotation.x = -0.4; head.add(cap);
    const dome = M(new THREE.SphereGeometry(HR * 1.13, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.47), std(C.red, 0.9, 0, { side: THREE.DoubleSide }), 0, 0.02, 0, HS); cap.add(dome);
    cap.add(M(new THREE.SphereGeometry(0.05, 14, 10), red, 0, HR * 1.13, 0));
    const strap = M(new THREE.TorusGeometry(HR * 1.135, 0.045, 8, 40, 1.35), black, 0, HR * 0.2, 0, [HS[0], HS[2], 1.3]); strap.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.675); cap.add(strap);
    const brim = M(new THREE.CylinderGeometry(0.62, 0.7, 0.045, 36, 1, false, Math.PI * 0.62, Math.PI * 0.76), red, 0, 0.04, -0.52, [1.15, 1, 1]); brim.rotation.x = 0.3; cap.add(brim);
    const em = emblem(0.42); const p = new THREE.Group(); p.add(em); stick(p, 0.55, 0.92, 1.17); head.add(p); p.rotateZ(-0.25);
  } else {
    // 땋은 머리와 황금 티아라
    const hair = std(C.hair, 0.75), cap = M(new THREE.SphereGeometry(HR * 1.13, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.6), hair, 0, 0.05, -0.09, HS); cap.rotation.x = -0.98; head.add(cap);
    for (let r = 0; r < 5; r++) { const n = 22 - r * 3, R = 0.83 - r * 0.13; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, b = M(new THREE.SphereGeometry(0.095, 10, 8), hair, Math.cos(t) * R * HS[0] * 0.98, Math.sin(t) * R * 0.94 + 0.02, 0, [1.25, 0.75, 1]); const z = -Math.sqrt(Math.max(0, 0.83 ** 2 - R * R)) - 0.13; b.position.z = z; b.rotation.z = t + 0.8 + r; if (Math.sin(t) * R > -0.55) head.add(b); } }
    for (let i = 0; i < 26; i++) { const t = Math.PI * (0.02 + 0.96 * i / 25), b = M(new THREE.SphereGeometry(0.09, 10, 8), hair, Math.cos(t) * 0.97, Math.sin(t) * 0.77 + 0.1, 0.3 - Math.abs(Math.cos(t)) * 0.22, [1.35, 0.85, 1]); b.rotation.z = t + (i % 2 ? 0.6 : 1.6); head.add(b); }
    const ti = new THREE.Group(); ti.position.set(0, 0.88, 0.24); ti.rotation.x = -0.32; head.add(ti);
    for (let i = -4; i <= 4; i++) { const a = i * 0.17, h = 0.17 - Math.abs(i) * 0.02, s = M(new THREE.ConeGeometry(0.05, h * 1.5, 8), gold, Math.sin(a) * 0.62, Math.cos(a) * 0.62 - 0.6 + h * 0.4, 0); s.rotation.z = -a; ti.add(s, M(new THREE.SphereGeometry(0.03, 10, 8), i % 2 ? std(C.red, 0.2) : gold, Math.sin(a) * 0.62, Math.cos(a) * 0.62 - 0.63, 0.04)); }
    ti.add(M(new THREE.SphereGeometry(0.07, 18, 14), std(0xd4101c, 0.12, 0.1), 0, 0.13, 0.05));
    for (const s of [-1, 1]) { for (const [dx, dy, c] of [[0, 0, C.red], [0.13, -0.09, C.white], [0.03, -0.2, C.red]]) { const f = new THREE.Group(); f.position.set(s * (0.9 + dx * 0.4), 0.42 + dy, 0.42 - dx); f.rotation.y = s * 0.9; for (let i = 0; i < 5; i++) { const t = i * 1.257; f.add(M(new THREE.SphereGeometry(0.045, 10, 8), std(c, 0.8), Math.cos(t) * 0.055, Math.sin(t) * 0.055, 0, [1, 1, 0.5])); } f.add(M(new THREE.SphereGeometry(0.03, 8, 8), gold, 0, 0, 0.025)); head.add(f); } const ts = M(new THREE.ConeGeometry(0.05, 0.26, 10), red, s * 0.93, -0.08, 0.34); head.add(ts, M(new THREE.SphereGeometry(0.045, 12, 10), gold, s * 0.93, 0.08, 0.34)); }
  }
  // 몸과 옷
  const bodyG = new THREE.SphereGeometry(0.56, 40, 28); bodyG.scale(1.1, 0.95, 0.95); root.add(M(bodyG, red, 0, 0.56, 0));
  if (!girl) { root.add(M(new THREE.TorusGeometry(0.4, 0.1, 12, 36), red, 0, 0.86, 0.02, [1.1, 0.9, 1])); root.children.at(-1).rotation.x = Math.PI / 2; const hem = M(new THREE.TorusGeometry(0.52, 0.05, 10, 40), white, 0, 0.22, 0, [1.12, 0.98, 1]); hem.rotation.x = Math.PI / 2; root.add(hem); }
  else { const col = std(C.white, 0.9); for (const s of [-1, 1]) { const l = M(new THREE.BoxGeometry(0.09, 0.42, 0.03), col, s * 0.11, 0.72, 0.51); l.rotation.set(-0.35, 0, s * 0.5); root.add(l); } const b = M(new THREE.TorusGeometry(0.565, 0.075, 10, 44), black, 0, 0.46, 0, [1.1, 0.95, 1]); b.rotation.x = Math.PI / 2; root.add(b, M(new THREE.SphereGeometry(0.08, 14, 10), gold, 0, 0.45, 0.58)); const sk = M(new THREE.CylinderGeometry(0.58, 0.86, 0.26, 44, 1), white, 0, 0.15, 0.05, [1.05, 1, 1]); root.add(sk); for (let i = 0; i < 22; i++) { const t = i / 22 * 6.283, y = 0.62 + Math.sin(i * 2.4) * 0.16; const f = M(new THREE.SphereGeometry(0.035, 8, 6), i % 3 ? gold : white, Math.cos(t) * 0.6, y, Math.sin(t) * 0.52, [1, 1, 0.6]); root.add(f); } }
  // 팔과 손
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.54, 0.74, 0.12); arm.rotation.set(-0.75, 0, s * 0.5); root.add(arm);
    arm.add(M(new THREE.CapsuleGeometry(0.155, 0.28, 10, 20), red, 0, -0.16, 0)); const cuff = M(new THREE.TorusGeometry(0.135, 0.04, 8, 22), girl ? white : std(0x9e1016, 0.9), 0, -0.36, 0); cuff.rotation.x = Math.PI / 2; arm.add(cuff);
    const hand = furry(new THREE.SphereGeometry(0.16, 22, 16), skin, 0.03, Math.min(6, shells)); hand.position.y = -0.47; arm.add(hand);
  }
  // 다리와 신발
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.33, 0.2, 0.42); leg.rotation.y = s * 0.24; root.add(leg);
    const l = M(new THREE.CapsuleGeometry(0.17, 0.24, 8, 18), girl ? std(skin, 1) : black, 0, 0, 0.06); l.rotation.x = Math.PI / 2; leg.add(l);
    const shoe = new THREE.Group(); shoe.position.set(0, 0.06, 0.42); shoe.rotation.x = -1.12; leg.add(shoe);
    shoe.add(M(new THREE.SphereGeometry(0.23, 26, 18), red, 0, 0.04, 0.06, [0.86, 0.72, 1.2]), M(new THREE.CylinderGeometry(0.23, 0.24, 0.09, 30), white, 0, -0.12, 0.06, [0.88, 1, 1.24]), M(new THREE.CylinderGeometry(0.2, 0.21, 0.03, 30), std(0xf3dfb8, 1), 0, -0.175, 0.06, [0.88, 1, 1.24]));
    for (let i = 0; i < 3; i++) { const q = M(new THREE.CapsuleGeometry(0.014, 0.18, 4, 8), white, 0, 0.2 - i * 0.02, 0.0 + i * 0.075); q.rotation.z = Math.PI / 2; shoe.add(q); }
    if (crownTex) { const e = emblem(0.25); e.position.set(0, -0.194, 0.06); e.rotation.set(Math.PI / 2, 0, 0); shoe.add(e); }
  }
  if (!girl) {
    // 숫자 8 모양 황금 펜던트와 줄, 가슴의 왕관, 검은 가방
    for (let i = 0; i < 17; i++) { const t = -1.15 + 2.3 * i / 16, r = 0.44; root.add(M(new THREE.TorusGeometry(0.036, 0.013, 6, 12), gold, Math.sin(t) * r, 0.86 - Math.cos(t) * 0.17, Math.cos(t) * r + 0.12)); root.children.at(-1).rotation.y = i % 2 ? 1.2 : 0.2; }
    const e8 = new THREE.Group(); e8.position.set(0, 0.53, 0.575); e8.add(M(new THREE.TorusGeometry(0.075, 0.032, 12, 28), gold, 0, 0.075, 0), M(new THREE.TorusGeometry(0.095, 0.036, 12, 28), gold, 0, -0.085, 0), M(new THREE.ConeGeometry(0.035, 0.1, 8), gold, -0.05, 0.18, 0)); root.add(e8);
    if (crownTex) { const e = emblem(0.2); e.position.set(0.27, 0.46, 0.53); e.rotation.set(0.05, 0.48, 0); root.add(e); }
    root.add(M(new THREE.BoxGeometry(0.66, 0.68, 0.3), black, 0, 0.62, -0.58)); for (const s of [-1, 1]) { const st = M(new THREE.TorusGeometry(0.38, 0.05, 8, 26, 2.5), black, s * 0.33, 0.62, 0.1, [1, 1.1, 1.15]); st.rotation.y = Math.PI / 2; root.add(st); }
  } else {
    // 황금 부채
    const fan = new THREE.Group(); fan.position.set(0.7, 0.52, 0.62); fan.rotation.set(-0.12, -0.3, -0.28); root.add(fan);
    const n = 11; for (let i = 0; i < n; i++) { const a = -1.05 + 2.1 * i / (n - 1), b = M(new THREE.BoxGeometry(0.11, 0.44, 0.012), std(i % 2 ? 0xc8161d : 0xb5121a, 0.6), Math.sin(a) * 0.33, Math.cos(a) * 0.33, i % 2 * 0.012); b.rotation.z = -a; fan.add(b); const r = M(new THREE.BoxGeometry(0.115, 0.03, 0.02), gold, Math.sin(a) * 0.54, Math.cos(a) * 0.54, 0.004); r.rotation.z = -a; fan.add(r); const k = M(new THREE.BoxGeometry(0.02, 0.2, 0.02), gold, Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0.01); k.rotation.z = -a; fan.add(k); }
  }
  // 엉덩이털과 꼬리
  const tail = furry(new THREE.SphereGeometry(0.15, 16, 12), skin, 0.03, Math.min(5, shells)); tail.position.set(0, 0.3, -0.56); if (girl) root.add(tail);
  return root;
}

// ── 쌓아 두는 작은 인형: 한 덩어리로 합쳐 여러 개를 한 번에 그린다
export function mergeColored(list) {
  const P = [], N = [], K = [], I = []; let b = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [geo, color, mat] of list) {
    const g = geo.index ? geo : geo, p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(color); nm.getNormalMatrix(mat);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); K.push(c.r, c.g, c.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(b + i);
    b += p.count;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); o.setIndex(I); return o;
}
export function miniPlush(who, q = 1) {
  const girl = who === 'ducksoon', L = [], S = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, Math.max(6, Math.round(w * q)), Math.max(4, Math.round(h * q)), ...a), T = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)), skin = girl ? C.cream : C.body, A = (...x) => L.push(x);
  A(S(0.5), C.red, T(0, 0.42, 0, 1.05, 0.88, 0.92)); A(S(0.7, 20, 14), skin, T(0, 1.18, 0, 1.16, 0.96, 1));
  for (const s of [-1, 1]) { A(S(0.21, 12, 10), C.dark, T(s * 0.34, 1.3, 0.6, 1, 1.12, 0.3, -0.1, s * 0.45)); A(S(0.07, 8, 6), 0xffffff, T(s * 0.34 - 0.05, 1.39, 0.655)); A(S(0.035, 6, 5), 0x9fe6ff, T(s * 0.34 + 0.06, 1.22, 0.67)); A(S(0.13, 10, 6), 0xff9d92, T(s * 0.55, 1.03, 0.52, 1, 0.7, 0.3, 0, s * 0.8)); A(S(0.17, 10, 8), C.red, T(s * 0.5, 0.52, 0.18, 0.9, 1.3, 0.9, -0.6, 0, s * 0.6)); A(S(0.11, 8, 6), skin, T(s * 0.6, 0.34, 0.36)); A(S(0.2, 12, 8), C.red, T(s * 0.3, 0.18, 0.56, 0.9, 1.1, 0.7)); A(S(0.19, 12, 8), 0xf3dfb8, T(s * 0.3, 0.18, 0.66, 0.95, 1.15, 0.35)); A(S(0.09, 8, 6), C.gold, T(s * 0.3, 0.18, 0.71, 1, 1, 0.3)); }
  A(S(0.3, 16, 8, 0, 6.3, 0, 1.57), C.orange, T(0, 1.1, 0.6, 1, 0.42, 0.85)); A(S(0.26, 14, 8), C.mouth, T(0, 1.03, 0.62, 0.95, girl ? 0.3 : 0.6, 0.72)); A(S(0.13, 10, 6), C.tongue, T(0, 0.98, 0.76, 1, 0.5, 0.6)); A(S(0.27, 14, 8, 0, 6.3, 1.57, 1.57), C.orange, T(0, girl ? 1.0 : 0.95, 0.6, 0.95, 0.42, 0.78));
  if (!girl) { A(S(0.755, 20, 10, 0, 6.3, 0, 1.36), C.red, T(0, 1.2, 0, 1.16, 0.97, 1, -0.3)); A(new THREE.CylinderGeometry(0.5, 0.56, 0.05, 16), 0xa81016, T(0, 1.22, -0.72, 1.1, 1, 0.8, 0.1)); A(new THREE.TorusGeometry(0.09, 0.035, 6, 12), C.gold, T(0, 0.62, 0.5)); A(new THREE.TorusGeometry(0.1, 0.038, 6, 12), C.gold, T(0, 0.44, 0.53)); for (let i = -1; i <= 1; i++) A(new THREE.ConeGeometry(0.055, 0.16, 5), C.gold, T(0.33 + i * 0.075, 1.8, 0.4, 1, 1, 0.5, -0.6, 0.4, -0.3)); }
  else { A(S(0.745, 20, 12, 0, 6.3, 0, 1.75), C.hair, T(0, 1.24, -0.07, 1.16, 0.97, 1, -0.52)); for (let i = 0; i < 13; i++) { const t = Math.PI * (0.03 + 0.94 * i / 12); A(S(0.11, 7, 6), C.hair, T(Math.cos(t) * 0.78, Math.sin(t) * 0.62 + 1.28, 0.2 - Math.abs(Math.cos(t)) * 0.18, 1.3, 0.85, 1, 0, 0, t + 1)); } for (let i = -2; i <= 2; i++) A(new THREE.ConeGeometry(0.06, 0.22 - Math.abs(i) * 0.03, 6), C.gold, T(i * 0.13, 1.98 - Math.abs(i) * 0.03, 0.24, 1, 1, 0.7, -0.25)); A(S(0.05, 8, 6), 0xd4101c, T(0, 1.93, 0.33)); for (const s of [-1, 1]) A(S(0.085, 8, 6), 0xff3a3a, T(s * 0.72, 1.55, 0.35)); A(S(0.52, 16, 6, 0, 6.3, 1.2, 0.35), C.dark, T(0, 0.42, 0, 1.07, 0.9, 0.95)); }
  return mergeColored(L);
}
