/**
 * 덕구리(DUCKGURI) v2 — 캔버스 그래픽
 *
 * · 모든 도형은 벡터로 그려서 어떤 해상도(레티나·4K)에서도 선명하다.
 * · 스테이지 배경/발판/사다리/화로 받침은 한 번만 그려 캐시(buildScene)하고,
 *   매 프레임에는 움직이는 것(아이템·적·플레이어·이펙트)만 그린다.
 * · 좌표는 원작과 같은 640×480 논리 좌표. 호출하는 쪽에서 ctx 를 확대해 넘긴다.
 */

import { CH, CW, PALETTES, ROWY, type StagePalette } from './gameData';
import type { BrazierState, FruitKind, Ladder, Platform, RuntimeStage } from './types';

/* ------------------------------------------------------------------ *
 * 공통 도우미
 * ------------------------------------------------------------------ */

export type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

export function makeLayer(w: number, h: number): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('duckguri: 2D canvas is not available');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const TAU = Math.PI * 2;

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexRgb(a);
  const [r2, g2, b2] = hexRgb(b);
  return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
}
export const lighten = (h: string, t: number): string => mix(h, '#ffffff', t);
export const darken = (h: string, t: number): string => mix(h, '#000000', t);
export function rgba(h: string, a: number): string {
  const [r, g, b] = hexRgb(h);
  return `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(3)})`;
}

export function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}

export function starPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, inner: number, points = 4, rot = 0): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = rot + (i * Math.PI) / points - Math.PI / 2;
    if (i === 0) c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    else c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
}

/** 큰 이미지를 반씩 줄여 가며 축소 → 계단 현상 없이 선명하게 */
export function scaleImage(src: CanvasImageSource & { width: number; height: number }, tw: number, th: number, sx = 0, sy = 0, sw?: number, sh?: number): HTMLCanvasElement {
  const fullW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const fullH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const cw0 = sw ?? fullW - sx;
  const ch0 = sh ?? fullH - sy;
  let cur: CanvasImageSource = src;
  let cx = sx;
  let cy = sy;
  let cw = cw0;
  let ch = ch0;
  const w = Math.max(1, Math.round(tw));
  const h = Math.max(1, Math.round(th));
  while (cw / 2 >= w && ch / 2 >= h) {
    const step = makeLayer(Math.ceil(cw / 2), Math.ceil(ch / 2));
    step.ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, step.canvas.width, step.canvas.height);
    cur = step.canvas;
    cx = 0;
    cy = 0;
    cw = step.canvas.width;
    ch = step.canvas.height;
  }
  const out = makeLayer(w, h);
  out.ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, w, h);
  return out.canvas;
}

export function tintSilhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const l = makeLayer(src.width, src.height);
  l.ctx.drawImage(src, 0, 0);
  l.ctx.globalCompositeOperation = 'source-in';
  l.ctx.fillStyle = color;
  l.ctx.fillRect(0, 0, src.width, src.height);
  return l.canvas;
}

/** 부드러운 원형 빛 (가산 합성용) */
export function makeGlow(color: string, px: number): HTMLCanvasElement {
  const size = Math.max(8, Math.round(px));
  const l = makeLayer(size, size);
  const g = l.ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, rgba(color, 1));
  g.addColorStop(0.22, rgba(color, 0.55));
  g.addColorStop(0.55, rgba(color, 0.16));
  g.addColorStop(1, rgba(color, 0));
  l.ctx.fillStyle = g;
  l.ctx.fillRect(0, 0, size, size);
  return l.canvas;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

export function paletteFor(stageIdx: number): StagePalette {
  return PALETTES[stageIdx % PALETTES.length] ?? (PALETTES[0] as StagePalette);
}

/* ------------------------------------------------------------------ *
 * 스테이지 배경 (프리렌더)
 * ------------------------------------------------------------------ */

function drawMountains(g: CanvasRenderingContext2D, rnd: () => number, baseY: number, amp: number, color: string, step: number): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-10, CH);
  let y = baseY;
  g.lineTo(-10, y);
  for (let x = -10; x <= CW + 20; x += step) {
    y = baseY - rnd() * amp;
    const mx = x + step * 0.5;
    g.quadraticCurveTo(mx - step * 0.15, baseY - amp * (0.6 + rnd() * 0.6), mx, y);
    g.quadraticCurveTo(mx + step * 0.2, y + amp * 0.3, x + step, baseY - rnd() * amp * 0.45);
  }
  g.lineTo(CW + 20, CH);
  g.closePath();
  g.fill();
}

function drawPagoda(g: CanvasRenderingContext2D, cx: number, baseY: number, sc: number, body: string, glow: string, rnd: () => number): void {
  const tiers = 4;
  let y = baseY;
  let w = 86 * sc;
  g.fillStyle = body;
  // 기단
  g.fillRect(cx - w * 0.62, y - 8 * sc, w * 1.24, 8 * sc);
  y -= 8 * sc;
  for (let i = 0; i < tiers; i++) {
    const bh = (22 - i * 2.5) * sc;
    const bw = w * 0.62;
    g.fillStyle = body;
    g.fillRect(cx - bw / 2, y - bh, bw, bh);
    // 창문 불빛
    const nWin = Math.max(1, 3 - Math.floor(i / 2));
    for (let k = 0; k < nWin; k++) {
      if (rnd() < 0.25) continue;
      const wx = cx - bw / 2 + ((k + 0.5) * bw) / nWin;
      const wy = y - bh * 0.62;
      const ww = 3.6 * sc;
      const wh = 6 * sc;
      const gl = g.createRadialGradient(wx, wy, 0, wx, wy, 11 * sc);
      gl.addColorStop(0, rgba(glow, 0.32));
      gl.addColorStop(1, rgba(glow, 0));
      g.fillStyle = gl;
      g.fillRect(wx - 12 * sc, wy - 12 * sc, 24 * sc, 24 * sc);
      g.fillStyle = rgba(glow, 0.85);
      g.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    }
    y -= bh;
    // 처마 (끝이 들린 지붕)
    const rw = w * (1.08 - i * 0.04);
    const rh = 9 * sc;
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(cx - rw / 2 - 6 * sc, y - rh * 0.9);
    g.quadraticCurveTo(cx - rw * 0.3, y - rh * 0.2, cx - bw * 0.46, y + 1);
    g.lineTo(cx + bw * 0.46, y + 1);
    g.quadraticCurveTo(cx + rw * 0.3, y - rh * 0.2, cx + rw / 2 + 6 * sc, y - rh * 0.9);
    g.quadraticCurveTo(cx + rw * 0.22, y - rh * 0.55, cx, y - rh * 1.4);
    g.quadraticCurveTo(cx - rw * 0.22, y - rh * 0.55, cx - rw / 2 - 6 * sc, y - rh * 0.9);
    g.closePath();
    g.fill();
    y -= rh * 1.1;
    w *= 0.8;
  }
  // 상륜
  g.fillRect(cx - 1.4 * sc, y - 20 * sc, 2.8 * sc, 22 * sc);
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(cx, y - 4 * sc - i * 4.4 * sc, 4.6 * sc - i * 0.6 * sc, 1.5 * sc, 0, 0, TAU);
    g.fill();
  }
}

function drawLadderBody(g: CanvasRenderingContext2D, L: Ladder, from: number, to: number, rungs: boolean): void {
  const x = L.x;
  const half = 9;
  // 그림자
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(x - half + 1.5, from + 1.5, half * 2, to - from);
  // 가로대
  if (rungs) {
    for (let y = L.bot - 6; y > from + 2; y -= 8) {
      if (y > to) continue;
      g.fillStyle = '#6b3d0a';
      g.fillRect(x - half + 1, y + 0.9, half * 2 - 2, 1.4);
      const rg = g.createLinearGradient(0, y - 1.3, 0, y + 1.3);
      rg.addColorStop(0, '#fff0b0');
      rg.addColorStop(0.45, '#f2c24e');
      rg.addColorStop(1, '#a7701a');
      g.fillStyle = rg;
      g.fillRect(x - half + 1, y - 1.3, half * 2 - 2, 2.6);
    }
  }
  // 기둥 (붉은 옻칠)
  for (const sx of [x - half, x + half - 3.2]) {
    const lg = g.createLinearGradient(sx, 0, sx + 3.2, 0);
    lg.addColorStop(0, '#5e0d12');
    lg.addColorStop(0.35, '#d23a2c');
    lg.addColorStop(0.6, '#ff7a5c');
    lg.addColorStop(1, '#7a1414');
    g.fillStyle = lg;
    rrect(g, sx, from, 3.2, to - from, 1.4);
    g.fill();
  }
}

function drawLadderCaps(g: CanvasRenderingContext2D, L: Ladder): void {
  const x = L.x;
  const half = 9;
  const top = L.top - 13;
  drawLadderBody(g, L, top, L.top + 1, false);
  g.fillStyle = '#f2c24e';
  for (const sx of [x - half + 1.6, x + half - 1.6]) {
    g.beginPath();
    g.arc(sx, top + 0.5, 2.3, 0, TAU);
    g.fill();
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.arc(sx - 0.6, top - 0.2, 0.8, 0, TAU);
    g.fill();
    g.fillStyle = '#f2c24e';
  }
  const y = top + 6;
  const rg = g.createLinearGradient(0, y - 1.3, 0, y + 1.3);
  rg.addColorStop(0, '#fff0b0');
  rg.addColorStop(0.45, '#f2c24e');
  rg.addColorStop(1, '#a7701a');
  g.fillStyle = rg;
  g.fillRect(x - half + 1, y - 1.3, half * 2 - 2, 2.6);
}

function drawBeam(g: CanvasRenderingContext2D, p: Platform, pal: StagePalette): void {
  const { x, y, w, h } = p;
  // 아래로 지는 그림자
  const sh = g.createLinearGradient(0, y + h, 0, y + h + 10);
  sh.addColorStop(0, 'rgba(0,0,0,.38)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  g.fillRect(x + 2, y + h, w - 4, 10);

  // 몸통
  const body = g.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, lighten(pal.plat1, 0.35));
  body.addColorStop(0.16, pal.plat1);
  body.addColorStop(0.45, pal.plat2);
  body.addColorStop(1, darken(pal.plat3, 0.15));
  g.fillStyle = body;
  rrect(g, x + 0.4, y, w - 0.8, h, 2.4);
  g.fill();

  // 단청 띠
  const bandY = y + 4.6;
  const bandH = 5;
  g.fillStyle = darken(pal.plat3, 0.45);
  g.fillRect(x + 2.2, bandY, w - 4.4, bandH);
  g.fillStyle = rgba(pal.plat1, 0.55);
  g.fillRect(x + 2.2, bandY, w - 4.4, 0.6);
  g.fillRect(x + 2.2, bandY + bandH - 0.6, w - 4.4, 0.6);
  let alt = 0;
  for (let cx = x + 8; cx < x + w - 4; cx += 16) {
    // 금색 마름모
    g.fillStyle = lighten(pal.plat1, 0.2);
    g.beginPath();
    g.moveTo(cx, bandY + 0.9);
    g.lineTo(cx + 2.2, bandY + bandH / 2);
    g.lineTo(cx, bandY + bandH - 0.9);
    g.lineTo(cx - 2.2, bandY + bandH / 2);
    g.closePath();
    g.fill();
    // 옥색/주홍 점
    g.fillStyle = alt % 2 ? '#ff6a4d' : '#46d1b4';
    g.beginPath();
    g.arc(cx + 5.4, bandY + bandH / 2, 0.95, 0, TAU);
    g.arc(cx - 5.4, bandY + bandH / 2, 0.95, 0, TAU);
    g.fill();
    alt++;
  }

  // 마디 + 리벳
  for (let jx = x + 32; jx < x + w - 1; jx += 32) {
    g.fillStyle = rgba('#000000', 0.32);
    g.fillRect(jx - 0.5, y + 1.6, 1, h - 2.2);
    g.fillStyle = lighten(pal.plat1, 0.45);
    g.beginPath();
    g.arc(jx + 2.4, y + 2.4, 0.8, 0, TAU);
    g.fill();
  }

  // 끝 장식 (금 마개)
  for (const ex of [x + 0.4, x + w - 3.4]) {
    const eg = g.createLinearGradient(ex, 0, ex + 3, 0);
    eg.addColorStop(0, lighten(pal.plat1, 0.5));
    eg.addColorStop(1, pal.plat2);
    g.fillStyle = eg;
    rrect(g, ex, y + 0.3, 3, h - 0.6, 1.2);
    g.fill();
  }

  // 윗면 반사광 + 외곽선
  g.fillStyle = 'rgba(255,255,255,.6)';
  g.fillRect(x + 2.5, y + 0.7, w - 5, 0.9);
  g.strokeStyle = rgba('#14060c', 0.55);
  g.lineWidth = 0.8;
  rrect(g, x + 0.4, y, w - 0.8, h, 2.4);
  g.stroke();
}

function drawFoundation(g: CanvasRenderingContext2D, p: Platform): void {
  const top = p.y + p.h;
  const x = p.x;
  const w = p.w;
  const fg = g.createLinearGradient(0, top, 0, CH);
  fg.addColorStop(0, '#3a2350');
  fg.addColorStop(1, '#140a20');
  g.fillStyle = fg;
  g.fillRect(x + 1.5, top, w - 3, CH - top + 2);
  // 돌 쌓기
  g.strokeStyle = 'rgba(0,0,0,.42)';
  g.lineWidth = 0.8;
  const rows = [top + 7, top + 14];
  g.beginPath();
  for (const ry of rows) {
    g.moveTo(x + 1.5, ry);
    g.lineTo(x + w - 1.5, ry);
  }
  let row = 0;
  for (let ry = top; ry < CH; ry += 7) {
    const off = row % 2 ? 12 : 0;
    for (let bx = x + 6 + off; bx < x + w - 3; bx += 24) {
      g.moveTo(bx, ry);
      g.lineTo(bx, ry + 7);
    }
    row++;
  }
  g.stroke();
  g.fillStyle = 'rgba(255,233,163,.10)';
  g.fillRect(x + 1.5, top, w - 3, 1);
}

/** 바닥(14행)의 끊긴 구간 = 낭떠러지 */
function drawPits(g: CanvasRenderingContext2D, stage: RuntimeStage, pal: StagePalette): void {
  const ground = stage.plats.filter((p) => p.row === 14).sort((a, b) => a.x - b.x);
  const y = ROWY[14] ?? 448;
  let cursor = 0;
  const gaps: Array<[number, number]> = [];
  for (const p of ground) {
    if (p.x > cursor + 1) gaps.push([cursor, p.x]);
    cursor = Math.max(cursor, p.x + p.w);
  }
  if (cursor < CW - 1) gaps.push([cursor, CW]);
  for (const [a, b] of gaps) {
    const dg = g.createLinearGradient(0, y - 4, 0, CH);
    dg.addColorStop(0, 'rgba(6,2,12,0)');
    dg.addColorStop(0.35, 'rgba(6,2,12,.82)');
    dg.addColorStop(1, '#030106');
    g.fillStyle = dg;
    g.fillRect(a, y - 4, b - a, CH - y + 6);
    const gl = g.createRadialGradient((a + b) / 2, CH + 8, 2, (a + b) / 2, CH + 8, (b - a) * 0.8);
    gl.addColorStop(0, rgba(pal.lantern, 0.32));
    gl.addColorStop(1, rgba(pal.lantern, 0));
    g.fillStyle = gl;
    g.fillRect(a, y, b - a, CH - y + 2);
  }
}

/** v2.2 사원 화로 받침 (돌 그릇 + 다리) — 배경 캐시에 한 번만 그린다. 바닥이 y */
function drawBrazierBase(g: CanvasRenderingContext2D, br: { x: number; y: number }): void {
  const { x, y } = br;
  g.fillStyle = 'rgba(0,0,0,.38)';
  g.beginPath();
  g.ellipse(x, y - 0.5, 13, 2.6, 0, 0, TAU);
  g.fill();
  // 다리
  g.fillStyle = '#3b2f4a';
  rrect(g, x - 8, y - 4, 4, 4, 1);
  g.fill();
  rrect(g, x + 4, y - 4, 4, 4, 1);
  g.fill();
  // 그릇
  const bowl = g.createLinearGradient(0, y - 11, 0, y - 3);
  bowl.addColorStop(0, '#c9a86a');
  bowl.addColorStop(0.45, '#8a6a3a');
  bowl.addColorStop(1, '#4a3420');
  g.fillStyle = bowl;
  g.beginPath();
  g.moveTo(x - 12, y - 10.5);
  g.lineTo(x + 12, y - 10.5);
  g.quadraticCurveTo(x + 10, y - 3, x, y - 3);
  g.quadraticCurveTo(x - 10, y - 3, x - 12, y - 10.5);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(30,16,8,.8)';
  g.lineWidth = 0.8;
  g.stroke();
  // 테두리 · 무늬
  g.fillStyle = '#e8cf8f';
  rrect(g, x - 12.5, y - 12, 25, 2.2, 1);
  g.fill();
  g.strokeStyle = 'rgba(255,230,170,.55)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (const ox of [-6, 0, 6]) {
    g.moveTo(x + ox - 1.6, y - 7);
    g.lineTo(x + ox, y - 8.6);
    g.lineTo(x + ox + 1.6, y - 7);
  }
  g.stroke();
}

/**
 * v2.2 화로 불꽃 (매 프레임) — (x, y) 는 그릇 윗면 가운데.
 * idle: 불씨 몇 개 · warn: 깜빡이며 커지는 작은 불 (u 0→1) · burn: 키 큰 불기둥 (u 0→1)
 */
export function drawBrazierFlame(c: CanvasRenderingContext2D, x: number, y: number, state: BrazierState, u: number, t: number): void {
  c.save();
  c.translate(x, y - 4);
  if (state === 'idle') {
    for (let i = 0; i < 3; i++) {
      const fl = 0.6 + 0.4 * Math.sin(t * 5 + i * 2);
      c.fillStyle = `rgba(255,${120 + i * 30},60,${(0.75 * fl).toFixed(3)})`;
      c.beginPath();
      c.arc((i - 1) * 5, 0.5, 1.6 + fl, 0, TAU);
      c.fill();
    }
    c.restore();
    return;
  }
  const h = state === 'warn' ? 6 + u * 6 + (Math.sin(t * 30) > 0 ? 2 : 0) : 34 * (u < 0.12 ? u / 0.12 : u > 0.85 ? (1 - u) / 0.15 : 1) + Math.sin(t * 16) * 2;
  const w = state === 'warn' ? 7 : 11;
  const layers: Array<[string, number]> = [
    ['rgba(255,80,30,.85)', 1],
    ['rgba(255,170,50,.95)', 0.7],
    ['rgba(255,245,190,.95)', 0.38],
  ];
  for (const [col, sc] of layers) {
    const hh = Math.max(3, h * sc + (sc < 1 ? 0 : 2));
    const ww = w * (0.45 + sc * 0.55);
    const sway = Math.sin(t * 9 + sc * 3) * ww * 0.25;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-ww, 0);
    c.bezierCurveTo(-ww * 1.05, -hh * 0.45, -ww * 0.35 + sway, -hh * 0.7, sway, -hh);
    c.bezierCurveTo(ww * 0.35 + sway, -hh * 0.7, ww * 1.05, -hh * 0.45, ww, 0);
    c.closePath();
    c.fill();
  }
  if (state === 'burn') {
    c.fillStyle = 'rgba(255,220,120,.9)';
    for (let i = 0; i < 4; i++) {
      const ph = (t * 1.8 + i / 4) % 1;
      c.globalAlpha = 1 - ph;
      c.beginPath();
      c.arc(Math.sin(i * 7 + t * 3) * 7, -h * (0.4 + ph * 0.9), 1.4, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  c.restore();
}

/**
 * 스테이지 정적 레이어 — k = 논리 1px 당 실제 픽셀 수
 */
export function buildScene(stage: RuntimeStage, stageIdx: number, k: number, lowFx: boolean): HTMLCanvasElement {
  const pal = paletteFor(stageIdx);
  const L = makeLayer(CW * k, CH * k);
  const g = L.ctx;
  g.setTransform(L.canvas.width / CW, 0, 0, L.canvas.height / CH, 0, 0);
  const rnd = seeded(stage.seed * 31 + 7);

  // 하늘
  const sky = g.createLinearGradient(0, 0, 0, CH);
  sky.addColorStop(0, lighten(pal.sky1, 0.06));
  sky.addColorStop(0.45, pal.sky1);
  sky.addColorStop(0.8, pal.sky2);
  sky.addColorStop(1, '#07030d');
  g.fillStyle = sky;
  g.fillRect(0, 0, CW, CH);

  // 성운
  if (!lowFx) {
    for (let i = 0; i < 4; i++) {
      const nx = rnd() * CW;
      const ny = 40 + rnd() * 260;
      const nr = 90 + rnd() * 120;
      const ng = g.createRadialGradient(nx, ny, 0, nx, ny, nr);
      const col = i % 2 ? pal.lantern : pal.plat1;
      ng.addColorStop(0, rgba(col, 0.07));
      ng.addColorStop(1, rgba(col, 0));
      g.fillStyle = ng;
      g.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
  }

  // 별
  for (let i = 0; i < 120; i++) {
    const sx = rnd() * CW;
    const sy = rnd() * CH * 0.78;
    const r = 0.35 + rnd() * 0.9;
    g.globalAlpha = 0.25 + rnd() * 0.7;
    g.fillStyle = pal.star;
    g.beginPath();
    g.arc(sx, sy, r, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const sx = rnd() * CW;
    const sy = 10 + rnd() * 240;
    g.fillStyle = rgba(pal.star, 0.85);
    starPath(g, sx, sy, 2.6 + rnd() * 1.6, 0.18, 4);
    g.fill();
  }

  // 달
  const mx = 548;
  const my = 58;
  const mg = g.createRadialGradient(mx, my, 10, mx, my, 120);
  mg.addColorStop(0, rgba(pal.moon, 0.5));
  mg.addColorStop(0.3, rgba(pal.moon, 0.14));
  mg.addColorStop(1, rgba(pal.moon, 0));
  g.fillStyle = mg;
  g.fillRect(mx - 120, my - 120, 240, 240);
  const md = g.createRadialGradient(mx - 8, my - 8, 2, mx, my, 25);
  md.addColorStop(0, lighten(pal.moon, 0.55));
  md.addColorStop(0.7, pal.moon);
  md.addColorStop(1, darken(pal.moon, 0.18));
  g.fillStyle = md;
  g.beginPath();
  g.arc(mx, my, 24, 0, TAU);
  g.fill();
  g.fillStyle = rgba(darken(pal.moon, 0.4), 0.22);
  for (const [cx, cy, cr] of [[-8, -5, 5.5], [7, 5, 3.6], [-2, 10, 2.6], [10, -8, 2.2]] as const) {
    g.beginPath();
    g.arc(mx + cx, my + cy, cr, 0, TAU);
    g.fill();
  }

  // 먼 산 / 사원 실루엣
  drawMountains(g, rnd, 330, 70, rgba(pal.hill2, 0.9), 70);
  drawPagoda(g, 320, CH - 4, 1.22, pal.hill2, pal.lantern, rnd);
  drawMountains(g, rnd, 395, 46, pal.hill, 56);
  drawPagoda(g, 104, CH - 18, 0.72, pal.hill, pal.lantern, rnd);
  drawPagoda(g, 548, CH - 26, 0.6, pal.hill, pal.lantern, rnd);

  // 안개
  const mist = g.createLinearGradient(0, CH * 0.45, 0, CH);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(1, pal.mist.replace(/[\d.]+\)$/, '0.32)'));
  g.fillStyle = mist;
  g.fillRect(0, 0, CW, CH);
  if (!lowFx) {
    for (let i = 0; i < 5; i++) {
      const fy = 120 + i * 70 + rnd() * 30;
      const fg = g.createLinearGradient(0, fy - 10, 0, fy + 10);
      fg.addColorStop(0, 'rgba(255,255,255,0)');
      fg.addColorStop(0.5, rgba(pal.star, 0.035));
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fg;
      g.fillRect(0, fy - 10, CW, 20);
    }
  }

  // 사다리 → 발판 → 사다리 손잡이 → 화로 받침
  for (const Ld of stage.ladders) drawLadderBody(g, Ld, Ld.top, Ld.bot, true);
  drawPits(g, stage, pal);
  for (const p of stage.plats) if (p.row === 14) drawFoundation(g, p);
  for (const p of stage.plats) drawBeam(g, p, pal);
  for (const Ld of stage.ladders) drawLadderCaps(g, Ld);
  for (const br of stage.braziers) drawBrazierBase(g, br);

  // 가장자리 비네트
  const vg = g.createRadialGradient(CW / 2, CH * 0.48, CH * 0.38, CW / 2, CH * 0.5, CW * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.34)');
  g.fillStyle = vg;
  g.fillRect(0, 0, CW, CH);
  return L.canvas;
}

/* ------------------------------------------------------------------ *
 * 초롱 (흔들림)
 * ------------------------------------------------------------------ */

export const LANTERNS: ReadonlyArray<readonly [number, number]> = [
  [86, 0],
  [196, 22],
  [470, 0],
  [612, 22],
];

export function drawLantern(c: CanvasRenderingContext2D, x: number, drop: number, color: string, t: number, i: number): void {
  const sway = Math.sin(t * 1.6 + i * 1.7) * 0.09;
  c.save();
  c.translate(x, -2);
  c.rotate(sway);
  const len = 12 + drop;
  c.strokeStyle = 'rgba(30,14,10,.9)';
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, len);
  c.stroke();
  c.translate(0, len);
  // 몸통
  const bg = c.createRadialGradient(-2, 9, 1, 0, 10, 12);
  bg.addColorStop(0, lighten(color, 0.55));
  bg.addColorStop(0.55, color);
  bg.addColorStop(1, darken(color, 0.4));
  c.fillStyle = bg;
  c.beginPath();
  c.ellipse(0, 10, 8.4, 10, 0, 0, TAU);
  c.fill();
  c.strokeStyle = rgba(darken(color, 0.5), 0.7);
  c.lineWidth = 0.6;
  for (const ox of [-4.4, 0, 4.4]) {
    c.beginPath();
    c.ellipse(0, 10, Math.abs(ox) + 0.01, 10, 0, 0, TAU);
    c.stroke();
  }
  // 금 뚜껑 + 술
  c.fillStyle = '#f2c24e';
  rrect(c, -5.2, -0.4, 10.4, 2.8, 1);
  c.fill();
  rrect(c, -5.2, 18.2, 10.4, 2.8, 1);
  c.fill();
  c.strokeStyle = '#f2c24e';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 21);
  c.lineTo(Math.sin(t * 2 + i) * 1.2, 28);
  c.stroke();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * 과일 / 복주머니 (벡터)
 * 기준 상자: 가로세로 24 논리px, 중심 (0,0)
 * ------------------------------------------------------------------ */

function apple(c: CanvasRenderingContext2D): void {
  const g = c.createRadialGradient(-3.5, -2.5, 1, 0, 1, 11);
  g.addColorStop(0, '#ff9a8a');
  g.addColorStop(0.35, '#f0382c');
  g.addColorStop(1, '#8e0b14');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, -4.6);
  c.bezierCurveTo(4, -8.6, 10.4, -6.6, 9.8, 0.6);
  c.bezierCurveTo(9.4, 6.8, 5, 10.4, 2, 9.2);
  c.bezierCurveTo(0.8, 8.8, -0.8, 8.8, -2, 9.2);
  c.bezierCurveTo(-5, 10.4, -9.4, 6.8, -9.8, 0.6);
  c.bezierCurveTo(-10.4, -6.6, -4, -8.6, 0, -4.6);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(60,4,10,.8)';
  c.lineWidth = 0.9;
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.beginPath();
  c.ellipse(-4.6, -1.8, 1.8, 3.2, 0.5, 0, TAU);
  c.fill();
  c.strokeStyle = '#5a3214';
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, -4.4);
  c.quadraticCurveTo(0.4, -8, 1.8, -10);
  c.stroke();
  c.fillStyle = '#4fc96a';
  c.beginPath();
  c.moveTo(1.6, -8.4);
  c.quadraticCurveTo(6, -11.8, 8.4, -8.6);
  c.quadraticCurveTo(5, -6, 1.6, -8.4);
  c.fill();
}

function cherry(c: CanvasRenderingContext2D): void {
  c.strokeStyle = '#3d8a34';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-4.6, 3);
  c.quadraticCurveTo(-3, -6, 2.2, -10);
  c.moveTo(5, 4);
  c.quadraticCurveTo(4.4, -4, 2.2, -10);
  c.stroke();
  c.fillStyle = '#56c95c';
  c.beginPath();
  c.moveTo(2.2, -10);
  c.quadraticCurveTo(7.4, -12.4, 9.6, -8.2);
  c.quadraticCurveTo(5.4, -7, 2.2, -10);
  c.fill();
  for (const [cx, cy] of [[-4.8, 5], [5, 5.6]] as const) {
    const g = c.createRadialGradient(cx - 1.8, cy - 1.8, 0.5, cx, cy, 5.6);
    g.addColorStop(0, '#ff8aa0');
    g.addColorStop(0.4, '#e3203f');
    g.addColorStop(1, '#7a0618');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 5.2, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(60,2,12,.8)';
    c.lineWidth = 0.8;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath();
    c.ellipse(cx - 2, cy - 1.8, 1, 1.6, 0.6, 0, TAU);
    c.fill();
  }
}

function strawberry(c: CanvasRenderingContext2D): void {
  const g = c.createRadialGradient(-3, -2, 1, 0, 1, 12);
  g.addColorStop(0, '#ff9aa6');
  g.addColorStop(0.4, '#f0304a');
  g.addColorStop(1, '#8f0a22');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 10.5);
  c.bezierCurveTo(-5, 8, -10.4, 1, -9, -3.4);
  c.bezierCurveTo(-7.6, -7.4, -2.4, -6.6, 0, -5.4);
  c.bezierCurveTo(2.4, -6.6, 7.6, -7.4, 9, -3.4);
  c.bezierCurveTo(10.4, 1, 5, 8, 0, 10.5);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(70,2,16,.8)';
  c.lineWidth = 0.9;
  c.stroke();
  c.fillStyle = '#ffe680';
  const seeds: ReadonlyArray<readonly [number, number]> = [[-5, -1.5], [0, -1.8], [5, -1.5], [-3, 2.4], [2.6, 2.4], [-0.2, 6], [-6.4, 2.6], [6.2, 2.2], [3.4, 5.8], [-3.4, 5.6]];
  for (const [sx, sy] of seeds) {
    c.beginPath();
    c.ellipse(sx, sy, 0.55, 0.9, 0, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#3fbf5a';
  starPath(c, 0, -6, 5.6, 0.42, 5, 0);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)';
  c.beginPath();
  c.ellipse(-5, -2.6, 1.2, 2.2, 0.5, 0, TAU);
  c.fill();
}

function banana(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(-8, -8, 8, 8);
  g.addColorStop(0, '#fff3a0');
  g.addColorStop(0.45, '#ffd83d');
  g.addColorStop(1, '#d99a12');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(7.6, -9.4);
  c.bezierCurveTo(9.6, -2, 5.4, 8.4, -7.4, 8.8);
  c.bezierCurveTo(-9.4, 8.8, -10, 7, -8, 6.2);
  c.bezierCurveTo(1.4, 4.8, 5, -1.6, 4.6, -8.6);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(100,56,0,.85)';
  c.lineWidth = 0.9;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.7)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(6.6, -6);
  c.quadraticCurveTo(6.6, 2, -2, 6.6);
  c.stroke();
  c.fillStyle = '#6b4310';
  c.fillRect(5, -11, 3.2, 2.4);
  c.beginPath();
  c.arc(-8.4, 7.6, 1, 0, TAU);
  c.fill();
}

function egg(c: CanvasRenderingContext2D): void {
  const g = c.createRadialGradient(-3, -4, 1, 0, 0, 12);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.35, '#ffd95a');
  g.addColorStop(0.8, '#e09a1a');
  g.addColorStop(1, '#9a5a06');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, -10.4);
  c.bezierCurveTo(6, -10.4, 8.6, -1, 8.4, 3);
  c.bezierCurveTo(8.2, 8, 4.6, 10.4, 0, 10.4);
  c.bezierCurveTo(-4.6, 10.4, -8.2, 8, -8.4, 3);
  c.bezierCurveTo(-8.6, -1, -6, -10.4, 0, -10.4);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(110,60,0,.85)';
  c.lineWidth = 0.9;
  c.stroke();
  c.strokeStyle = 'rgba(160,90,0,.55)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-7.6, 2.6);
  c.lineTo(-4, 0.4);
  c.lineTo(-1, 3);
  c.lineTo(2.4, 0.2);
  c.lineTo(5.4, 2.8);
  c.lineTo(7.8, 1.4);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath();
  c.ellipse(-3.4, -4.6, 1.8, 3, 0.4, 0, TAU);
  c.fill();
}

const FRUIT_DRAW: Record<FruitKind, (c: CanvasRenderingContext2D) => void> = { apple, cherry, strawberry, banana, egg };

export function drawFruitArt(c: CanvasRenderingContext2D, kind: FruitKind): void {
  c.save();
  c.lineJoin = 'round';
  FRUIT_DRAW[kind](c);
  c.restore();
}

/** 복주머니: 중심 (0,0), 바닥이 y=+13 */
export function drawPouchArt(c: CanvasRenderingContext2D, font: string): void {
  c.save();
  c.translate(-11, -13);
  const body = c.createLinearGradient(0, 4, 0, 26);
  body.addColorStop(0, '#ff8a63');
  body.addColorStop(0.42, '#ef4433');
  body.addColorStop(1, '#a3180f');
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(8.6, 6.2);
  c.bezierCurveTo(3.2, 9.6, 2.8, 20.2, 6.8, 23.2);
  c.quadraticCurveTo(11, 25.6, 15.2, 23.2);
  c.bezierCurveTo(19.2, 20.2, 18.8, 9.6, 13.4, 6.2);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(80,6,4,.85)';
  c.lineWidth = 0.9;
  c.stroke();
  c.strokeStyle = '#f8c944';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(4.6, 19.8);
  c.quadraticCurveTo(11, 25.6, 17.4, 19.8);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.22)';
  c.beginPath();
  c.ellipse(6.6, 13, 1.9, 5, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#f8c944';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(8, 4.6);
  c.quadraticCurveTo(11, 0.4, 14, 4.6);
  c.stroke();
  c.fillStyle = '#ffd75e';
  c.beginPath();
  c.ellipse(5.6, 3.6, 3.1, 2.1, -0.2, 0, TAU);
  c.ellipse(16.4, 3.6, 3.1, 2.1, 0.2, 0, TAU);
  c.fill();
  const tie = c.createLinearGradient(0, 4, 0, 7.4);
  tie.addColorStop(0, '#ffe58a');
  tie.addColorStop(1, '#c98a1a');
  c.fillStyle = tie;
  rrect(c, 5, 4, 12, 3.4, 1.2);
  c.fill();
  c.fillStyle = '#a9741a';
  c.beginPath();
  c.arc(11, 5.6, 1.5, 0, TAU);
  c.fill();
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(90,8,4,.9)';
  c.strokeText('복', 11, 16);
  c.fillStyle = '#fff6d8';
  c.fillText('복', 11, 16);
  c.restore();
}

/* ------------------------------------------------------------------ *
 * v2.2 복주머니에서 나오는 것: 멈춤 방울 · 과일 자석 — 중심 (0,0), 약 24px
 * ------------------------------------------------------------------ */

export function drawBellArt(c: CanvasRenderingContext2D): void {
  c.save();
  // 끈
  c.strokeStyle = '#ff6b8a';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-3, -12);
  c.quadraticCurveTo(0, -15, 3, -12);
  c.stroke();
  // 몸통
  const g = c.createLinearGradient(-10, -10, 10, 10);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.45, '#f5c542');
  g.addColorStop(1, '#a8741a');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 10, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(90,50,8,.9)';
  c.lineWidth = 1;
  c.stroke();
  // 띠 · 입
  c.strokeStyle = '#a8741a';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-9.4, -2.5);
  c.quadraticCurveTo(0, 0.5, 9.4, -2.5);
  c.stroke();
  c.fillStyle = '#4a2a08';
  c.beginPath();
  c.arc(0, 4.2, 2.2, 0, TAU);
  c.fill();
  c.fillRect(-0.7, 5.5, 1.4, 4.2);
  // 하이라이트
  c.fillStyle = 'rgba(255,255,255,.7)';
  c.beginPath();
  c.ellipse(-4.5, -5, 2.2, 3.4, -0.6, 0, TAU);
  c.fill();
  c.restore();
}

export function drawMagnetArt(c: CanvasRenderingContext2D): void {
  c.save();
  c.rotate(-0.35);
  c.lineCap = 'butt';
  // 몸통 (U 자)
  c.strokeStyle = 'rgba(60,8,20,.9)';
  c.lineWidth = 9.6;
  c.beginPath();
  c.arc(0, -1, 6.5, Math.PI, 0, false);
  c.lineTo(6.5, 8);
  c.moveTo(-6.5, -1);
  c.lineTo(-6.5, 8);
  c.stroke();
  c.strokeStyle = '#ff4d6d';
  c.lineWidth = 7;
  c.beginPath();
  c.arc(0, -1, 6.5, Math.PI, 0, false);
  c.lineTo(6.5, 5);
  c.moveTo(-6.5, -1);
  c.lineTo(-6.5, 5);
  c.stroke();
  // 끝 (은색)
  c.fillStyle = '#e9eef8';
  c.fillRect(-10, 4.5, 7, 5);
  c.fillRect(3, 4.5, 7, 5);
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.fillRect(-9, 5.2, 2, 3.6);
  c.fillRect(4, 5.2, 2, 3.6);
  c.strokeStyle = 'rgba(255,255,255,.6)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(0, -1, 7.8, Math.PI * 1.15, Math.PI * 1.45);
  c.stroke();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * 대체 그림 (이미지를 못 불러왔을 때)
 * ------------------------------------------------------------------ */

export function drawDuckFallback(c: CanvasRenderingContext2D, w: number, h: number, ducksoon: boolean): void {
  c.save();
  c.translate(w / 2, h);
  const s = h / 46;
  c.scale(s, s);
  c.fillStyle = '#ffd83d';
  c.beginPath();
  c.ellipse(0, -18, 13, 14, 0, 0, TAU);
  c.fill();
  c.fillStyle = ducksoon ? '#c0283f' : '#b81f1f';
  rrect(c, -11, -10, 22, 10, 4);
  c.fill();
  c.fillStyle = ducksoon ? '#6b3a1f' : '#d93a3f';
  c.beginPath();
  c.ellipse(0, -30, 12, 7, 0, Math.PI, TAU);
  c.fill();
  c.fillStyle = '#ff9c2b';
  c.beginPath();
  c.ellipse(5, -17, 5, 2.6, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#241026';
  c.beginPath();
  c.arc(-2, -22, 1.8, 0, TAU);
  c.arc(6, -22, 1.8, 0, TAU);
  c.fill();
  c.restore();
}

export function drawClowFallback(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.save();
  c.translate(w / 2, h / 2);
  const s = h / 36;
  c.scale(s, s);
  c.fillStyle = '#1c1226';
  c.beginPath();
  c.ellipse(0, 2, 14, 14, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#6b34a8';
  c.beginPath();
  c.moveTo(-15, 14);
  c.lineTo(0, 4);
  c.lineTo(15, 14);
  c.fill();
  c.fillStyle = '#f7c33b';
  c.beginPath();
  c.moveTo(-8, -10);
  c.lineTo(-6, -17);
  c.lineTo(-2, -12);
  c.lineTo(1, -18);
  c.lineTo(4, -12);
  c.lineTo(8, -17);
  c.lineTo(9, -10);
  c.fill();
  c.fillStyle = '#c99cff';
  c.beginPath();
  c.ellipse(4, -1, 3, 2.2, 0, 0, TAU);
  c.fill();
  c.fillStyle = '#3a3048';
  c.beginPath();
  c.moveTo(8, 2);
  c.lineTo(17, 6);
  c.lineTo(8, 7);
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * DOM 아이콘 (게임 방법 / 타이틀 범례) — 게임 속 그림과 똑같은 모양
 * ------------------------------------------------------------------ */

export type IconKind = FruitKind | 'pouch' | 'brazier' | 'bell' | 'magnet';

export function iconDataUrl(kind: IconKind, px: number, font: string): string {
  try {
    const L = makeLayer(px, px);
    const c = L.ctx;
    const k = px / 26;
    c.setTransform(k, 0, 0, k, px / 2, px / 2);
    if (kind === 'pouch') drawPouchArt(c, font);
    else if (kind === 'brazier') {
      c.translate(0, 11);
      c.scale(0.72, 0.72);
      drawBrazierBase(c, { x: 0, y: 0 });
      drawBrazierFlame(c, 0, -7, 'burn', 0.5, 0.3);
    } else if (kind === 'bell') drawBellArt(c);
    else if (kind === 'magnet') drawMagnetArt(c);
    else drawFruitArt(c, kind);
    return L.canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
