/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — 캔버스 그래픽
 *
 * · 전부 벡터로 그려서 레티나 · 4K 화면에서도 선명하다.
 * · 스테이지 배경(구역별 풍경) · 벽 · 발판 · 벽돌 · 구멍은 한 번만 그려 캐시(buildScene)하고
 *   매 프레임에는 움직이는 것만 그린다.
 * · 좌표는 원작과 같은 640×448 논리 좌표. 호출하는 쪽에서 ctx 를 확대해 넘긴다.
 */

import { CH, CW, T } from './gameData';
import type { EnemyType, ItemKind, Rect, ZonePalette } from './types';

/* ------------------------------------------------------------------ *
 * 공통 도우미
 * ------------------------------------------------------------------ */

export type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };

export function makeLayer(w: number, h: number): Layer {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('duckjiduckji: 2D canvas is not available');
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
export function scaleImage(src: HTMLImageElement | HTMLCanvasElement, tw: number, th: number, sx = 0, sy = 0, sw?: number, sh?: number): HTMLCanvasElement {
  const fullW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const fullH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  let cur: CanvasImageSource = src;
  let cx = sx;
  let cy = sy;
  let cw = sw ?? fullW - sx;
  let ch = sh ?? fullH - sy;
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

/* ------------------------------------------------------------------ *
 * 구역별 풍경
 * ------------------------------------------------------------------ */

type ThemeKey = 'blaze' | 'siren' | 'kraken' | 'peter' | 'arc' | 'nox' | 'grimo' | 'clow' | 'dewar';

function ridge(g: CanvasRenderingContext2D, rnd: () => number, baseY: number, amp: number, step: number, color: string, sharp = false): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, CH);
  g.lineTo(0, baseY);
  for (let x = 0; x <= CW + step; x += step) {
    const y = baseY - rnd() * amp;
    if (sharp) g.lineTo(x + step / 2, y);
    else g.quadraticCurveTo(x + step * 0.25, y - amp * 0.2, x + step / 2, y);
    g.lineTo(x + step, baseY - rnd() * amp * 0.35);
  }
  g.lineTo(CW, CH);
  g.closePath();
  g.fill();
}

function cloud(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, 14 * s, 0, TAU);
  g.arc(x + 16 * s, y - 8 * s, 18 * s, 0, TAU);
  g.arc(x + 36 * s, y - 2 * s, 15 * s, 0, TAU);
  g.arc(x + 52 * s, y + 3 * s, 11 * s, 0, TAU);
  g.rect(x, y, 52 * s, 13 * s);
  g.fill();
}

function drawTheme(g: CanvasRenderingContext2D, key: ThemeKey, pal: ZonePalette, rnd: () => number): void {
  switch (key) {
    case 'blaze': {
      // 화산
      g.fillStyle = pal.hill2;
      for (const [cx, w, h] of [[140, 260, 210], [470, 300, 250]] as const) {
        g.beginPath();
        g.moveTo(cx - w / 2, CH);
        g.lineTo(cx - 18, CH - h);
        g.lineTo(cx + 18, CH - h);
        g.lineTo(cx + w / 2, CH);
        g.closePath();
        g.fill();
        const lg = g.createRadialGradient(cx, CH - h, 2, cx, CH - h, 60);
        lg.addColorStop(0, rgba(pal.glow, 0.55));
        lg.addColorStop(1, rgba(pal.glow, 0));
        g.fillStyle = lg;
        g.fillRect(cx - 60, CH - h - 60, 120, 120);
        g.fillStyle = pal.hill2;
      }
      ridge(g, rnd, 380, 40, 60, pal.hill);
      const lava = g.createLinearGradient(0, CH - 70, 0, CH);
      lava.addColorStop(0, rgba(pal.glow, 0));
      lava.addColorStop(1, rgba(pal.glow, 0.35));
      g.fillStyle = lava;
      g.fillRect(0, CH - 70, CW, 70);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = rgba(i % 3 ? pal.glow : '#ffe07a', 0.2 + rnd() * 0.5);
        g.beginPath();
        g.arc(rnd() * CW, rnd() * CH * 0.85, 0.6 + rnd() * 1.4, 0, TAU);
        g.fill();
      }
      break;
    }
    case 'siren': {
      const mx = 470;
      const my = 90;
      const mg = g.createRadialGradient(mx, my, 4, mx, my, 110);
      mg.addColorStop(0, rgba(pal.star, 0.6));
      mg.addColorStop(1, rgba(pal.star, 0));
      g.fillStyle = mg;
      g.fillRect(mx - 110, my - 110, 220, 220);
      g.fillStyle = rgba(pal.star, 0.9);
      g.beginPath();
      g.arc(mx, my, 22, 0, TAU);
      g.fill();
      for (let i = 0; i < 4; i++) {
        const y = 250 + i * 42;
        g.fillStyle = i % 2 ? pal.hill : pal.hill2;
        g.beginPath();
        g.moveTo(0, CH);
        g.lineTo(0, y);
        for (let x = 0; x <= CW; x += 8) g.lineTo(x, y + Math.sin(x * 0.03 + i * 1.7) * 6 + Math.sin(x * 0.011 + i) * 8);
        g.lineTo(CW, CH);
        g.closePath();
        g.fill();
        g.strokeStyle = rgba(pal.platL, 0.12);
        g.lineWidth = 1.2;
        g.stroke();
      }
      g.fillStyle = rgba(pal.star, 0.18);
      for (let i = 0; i < 14; i++) g.fillRect(mx - 30 + rnd() * 60, 270 + i * 10, 10 + rnd() * 20, 1.5);
      break;
    }
    case 'kraken': {
      for (let i = 0; i < 6; i++) {
        const x = 60 + i * 110 + rnd() * 30;
        const lg = g.createLinearGradient(x, 0, x + 60, CH);
        lg.addColorStop(0, rgba(pal.glow, 0.14));
        lg.addColorStop(1, rgba(pal.glow, 0));
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 30, 0);
        g.lineTo(x + 110, CH);
        g.lineTo(x + 40, CH);
        g.closePath();
        g.fill();
      }
      ridge(g, rnd, 400, 30, 70, pal.hill2);
      g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const x = 40 + rnd() * (CW - 80);
        const h = 70 + rnd() * 110;
        g.strokeStyle = i % 2 ? pal.hill : darken(pal.plat, 0.55);
        g.lineWidth = 4 + rnd() * 3;
        g.beginPath();
        g.moveTo(x, CH);
        for (let y = 0; y <= h; y += 10) g.lineTo(x + Math.sin(y * 0.08 + i) * 7, CH - y);
        g.stroke();
      }
      g.strokeStyle = rgba(pal.star, 0.3);
      g.lineWidth = 1;
      for (let i = 0; i < 26; i++) {
        g.beginPath();
        g.arc(rnd() * CW, rnd() * CH, 1 + rnd() * 3, 0, TAU);
        g.stroke();
      }
      break;
    }
    case 'peter': {
      const tree = (x: number, base: number, s: number, col: string, pine: boolean): void => {
        g.fillStyle = col;
        g.fillRect(x - 3 * s, base - 30 * s, 6 * s, 30 * s);
        if (pine) {
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            g.moveTo(x - (26 - i * 6) * s, base - (24 + i * 22) * s);
            g.lineTo(x, base - (62 + i * 22) * s);
            g.lineTo(x + (26 - i * 6) * s, base - (24 + i * 22) * s);
            g.closePath();
            g.fill();
          }
        } else {
          g.beginPath();
          g.arc(x, base - 50 * s, 26 * s, 0, TAU);
          g.arc(x - 18 * s, base - 36 * s, 18 * s, 0, TAU);
          g.arc(x + 18 * s, base - 38 * s, 20 * s, 0, TAU);
          g.fill();
        }
      };
      for (let i = 0; i < 9; i++) tree(20 + i * 76 + rnd() * 20, CH - 40, 1.6 + rnd() * 0.5, pal.hill2, rnd() < 0.5);
      ridge(g, rnd, 400, 22, 50, pal.hill);
      for (let i = 0; i < 8; i++) tree(40 + i * 86 + rnd() * 30, CH, 1.1 + rnd() * 0.3, pal.hill, rnd() < 0.5);
      for (let i = 0; i < 30; i++) {
        g.fillStyle = rgba(pal.glow, 0.25 + rnd() * 0.5);
        g.beginPath();
        g.arc(rnd() * CW, 80 + rnd() * (CH - 120), 0.8 + rnd() * 1.2, 0, TAU);
        g.fill();
      }
      break;
    }
    case 'arc': {
      const sg = g.createRadialGradient(CW / 2, CH * 0.95, 20, CW / 2, CH * 0.95, 360);
      sg.addColorStop(0, rgba(pal.glow, 0.4));
      sg.addColorStop(1, rgba(pal.glow, 0));
      g.fillStyle = sg;
      g.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 7; i++) cloud(g, rnd() * CW - 40, 60 + rnd() * 240, 0.8 + rnd() * 1.1, rgba(i % 2 ? pal.hill : pal.hill2, 0.85));
      for (const [x, y, w] of [[120, 300, 110], [470, 250, 140]] as const) {
        g.fillStyle = pal.hill2;
        g.beginPath();
        g.moveTo(x - w / 2, y);
        g.lineTo(x + w / 2, y);
        g.lineTo(x + w * 0.2, y + 40);
        g.lineTo(x, y + 60);
        g.lineTo(x - w * 0.25, y + 34);
        g.closePath();
        g.fill();
        g.fillStyle = rgba(pal.platL, 0.25);
        g.fillRect(x - w / 2, y - 2, w, 3);
      }
      g.strokeStyle = rgba(pal.hill2, 0.9);
      g.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const bx = 80 + rnd() * 480;
        const by = 60 + rnd() * 120;
        g.beginPath();
        g.moveTo(bx - 6, by);
        g.quadraticCurveTo(bx - 3, by - 4, bx, by);
        g.quadraticCurveTo(bx + 3, by - 4, bx + 6, by);
        g.stroke();
      }
      break;
    }
    case 'nox': {
      for (let i = 0; i < 9; i++) cloud(g, i * 80 - 40 + rnd() * 20, 40 + rnd() * 50, 1.2 + rnd() * 0.6, rgba(pal.hill, 0.95));
      g.strokeStyle = rgba(pal.glow, 0.45);
      g.lineWidth = 2;
      for (let b = 0; b < 3; b++) {
        let x = 100 + b * 200 + rnd() * 60;
        let y = 90;
        g.beginPath();
        g.moveTo(x, y);
        while (y < 300) {
          x += (rnd() - 0.5) * 40;
          y += 20 + rnd() * 25;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      ridge(g, rnd, 390, 40, 46, pal.hill2, true);
      g.strokeStyle = rgba(pal.star, 0.12);
      g.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const x = rnd() * CW;
        const y = rnd() * CH;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - 4, y + 12);
        g.stroke();
      }
      break;
    }
    case 'grimo': {
      g.fillStyle = pal.hill2;
      for (const [cx, w, h] of [[160, 260, 170], [420, 200, 130], [560, 160, 100]] as const) {
        g.beginPath();
        g.moveTo(cx - w / 2, CH - 40);
        g.lineTo(cx, CH - 40 - h);
        g.lineTo(cx + w / 2, CH - 40);
        g.closePath();
        g.fill();
        g.strokeStyle = rgba(pal.platL, 0.12);
        g.lineWidth = 1;
        for (let s = 1; s < 8; s++) {
          const yy = CH - 40 - (h * s) / 8;
          const ww = (w / 2) * (1 - s / 8);
          g.beginPath();
          g.moveTo(cx - ww, yy);
          g.lineTo(cx + ww, yy);
          g.stroke();
        }
      }
      g.fillStyle = pal.hill;
      g.beginPath();
      g.moveTo(0, CH);
      for (let x = 0; x <= CW; x += 10) g.lineTo(x, CH - 44 + Math.sin(x * 0.012) * 12 + Math.sin(x * 0.04) * 4);
      g.lineTo(CW, CH);
      g.closePath();
      g.fill();
      for (let i = 0; i < 22; i++) {
        g.fillStyle = rgba(pal.glow, 0.3 + rnd() * 0.5);
        starPath(g, rnd() * CW, rnd() * CH * 0.7, 1.5 + rnd() * 2.5, 0.25, 4);
        g.fill();
      }
      break;
    }
    case 'clow': {
      const mx = 470;
      const my = 110;
      const mg = g.createRadialGradient(mx, my, 10, mx, my, 140);
      mg.addColorStop(0, rgba(pal.star, 0.5));
      mg.addColorStop(1, rgba(pal.star, 0));
      g.fillStyle = mg;
      g.fillRect(mx - 140, my - 140, 280, 280);
      g.fillStyle = rgba(pal.star, 0.92);
      g.beginPath();
      g.arc(mx, my, 40, 0, TAU);
      g.fill();
      g.fillStyle = rgba(pal.sky1, 0.9);
      g.beginPath();
      g.arc(mx + 14, my - 8, 34, 0, TAU);
      g.fill();
      g.fillStyle = pal.hill2;
      const spire = (x: number, w: number, h: number): void => {
        g.fillRect(x - w / 2, CH - h, w, h);
        g.beginPath();
        g.moveTo(x - w / 2 - 3, CH - h);
        g.lineTo(x, CH - h - w * 1.8);
        g.lineTo(x + w / 2 + 3, CH - h);
        g.closePath();
        g.fill();
      };
      for (let i = 0; i < 10; i++) spire(30 + i * 64 + rnd() * 20, 16 + rnd() * 14, 90 + rnd() * 140);
      g.fillStyle = rgba(pal.glow, 0.7);
      for (let i = 0; i < 14; i++) g.fillRect(40 + rnd() * 560, CH - 60 - rnd() * 140, 3, 5);
      g.fillStyle = pal.hill2;
      for (let i = 0; i < 5; i++) {
        const bx = 100 + rnd() * 440;
        const by = 60 + rnd() * 120;
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx - 6, by - 6, bx - 11, by - 1);
        g.quadraticCurveTo(bx - 6, by - 2, bx, by + 2);
        g.quadraticCurveTo(bx + 6, by - 2, bx + 11, by - 1);
        g.quadraticCurveTo(bx + 6, by - 6, bx, by);
        g.fill();
      }
      ridge(g, rnd, 420, 18, 40, pal.hill);
      break;
    }
    case 'dewar':
    default: {
      const vg = g.createRadialGradient(CW / 2, CH * 0.42, 10, CW / 2, CH * 0.42, 300);
      vg.addColorStop(0, rgba(pal.glow, 0.32));
      vg.addColorStop(0.4, rgba(pal.glow, 0.1));
      vg.addColorStop(1, rgba(pal.glow, 0));
      g.fillStyle = vg;
      g.fillRect(0, 0, CW, CH);
      g.strokeStyle = rgba(pal.platL, 0.12);
      g.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        for (let a = 0; a < TAU * 1.6; a += 0.1) {
          const r = 20 + a * 26 + i * 8;
          const x = CW / 2 + Math.cos(a + i * 1.25) * r;
          const y = CH * 0.42 + Math.sin(a + i * 1.25) * r * 0.6;
          if (a === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      const crystal = (x: number, base: number, w: number, h: number, col: string): void => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x - w / 2, base);
        g.lineTo(x - w * 0.3, base - h * 0.7);
        g.lineTo(x, base - h);
        g.lineTo(x + w * 0.3, base - h * 0.75);
        g.lineTo(x + w / 2, base);
        g.closePath();
        g.fill();
        g.fillStyle = rgba(pal.platL, 0.18);
        g.beginPath();
        g.moveTo(x, base - h);
        g.lineTo(x + w * 0.3, base - h * 0.75);
        g.lineTo(x + w * 0.08, base);
        g.closePath();
        g.fill();
      };
      for (let i = 0; i < 9; i++) crystal(30 + i * 72 + rnd() * 20, CH, 30 + rnd() * 30, 80 + rnd() * 120, pal.hill2);
      for (let i = 0; i < 10; i++) crystal(rnd() * CW, CH, 18 + rnd() * 18, 40 + rnd() * 60, pal.hill);
      break;
    }
  }
}

/* ------------------------------------------------------------------ *
 * 벽 · 발판 · 벽돌 · 구멍
 * ------------------------------------------------------------------ */

function drawWalls(g: CanvasRenderingContext2D, pal: ZonePalette): void {
  for (let side = 0; side < 2; side++) {
    const x = side === 0 ? 0 : CW - T;
    const wg = g.createLinearGradient(x, 0, x + T, 0);
    wg.addColorStop(0, side === 0 ? darken(pal.wall2, 0.3) : pal.wall);
    wg.addColorStop(1, side === 0 ? pal.wall : darken(pal.wall2, 0.3));
    g.fillStyle = wg;
    g.fillRect(x, 0, T, CH);
    for (let y = 0, row = 0; y < CH; y += 32, row++) {
      const off = row % 2 ? 0 : 0;
      const bg = g.createLinearGradient(0, y, 0, y + 30);
      bg.addColorStop(0, lighten(pal.wall, 0.12));
      bg.addColorStop(1, darken(pal.wall2, 0.1));
      g.fillStyle = bg;
      rrect(g, x + 3 + off, y + 2, T - 6, 28, 4);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.08)';
      g.fillRect(x + 6, y + 4, T - 12, 2);
      g.fillStyle = rgba(pal.glow, 0.5);
      g.beginPath();
      g.arc(x + T / 2, y + 16, 2.2, 0, TAU);
      g.fill();
    }
    // 안쪽 가장자리 빛
    const ex = side === 0 ? T - 3 : CW - T;
    const eg = g.createLinearGradient(ex, 0, ex + 3, 0);
    eg.addColorStop(0, rgba(pal.platL, side === 0 ? 0 : 0.35));
    eg.addColorStop(1, rgba(pal.platL, side === 0 ? 0.35 : 0));
    g.fillStyle = eg;
    g.fillRect(ex, 0, 3, CH);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(side === 0 ? T : CW - T - 4, 0, 4, CH);
  }
  const tg = g.createLinearGradient(0, 0, 0, 8);
  tg.addColorStop(0, pal.wall2);
  tg.addColorStop(1, darken(pal.wall2, 0.4));
  g.fillStyle = tg;
  g.fillRect(T, 0, CW - T * 2, 8);
}

function drawPlatform(g: CanvasRenderingContext2D, p: Rect, pal: ZonePalette, floor: boolean): void {
  const { x, y, w, h } = p;
  // 그림자
  const sh = g.createLinearGradient(0, y + h, 0, y + h + 10);
  sh.addColorStop(0, 'rgba(0,0,0,.35)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh;
  if (!floor) g.fillRect(x + 3, y + h, w - 6, 10);
  // 몸통
  const body = g.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, pal.plat);
  body.addColorStop(0.35, mix(pal.plat, pal.platD, 0.4));
  body.addColorStop(1, darken(pal.platD, floor ? 0.35 : 0.2));
  g.fillStyle = body;
  rrect(g, x + 0.5, y + 1, w - 1, h - 1, 6);
  g.fill();
  // 타일 이음새 + 무늬
  for (let tx = x; tx < x + w - 1; tx += T) {
    if (tx > x) {
      g.fillStyle = 'rgba(0,0,0,.22)';
      g.fillRect(tx - 0.5, y + 8, 1, h - 10);
      g.fillStyle = rgba(pal.platL, 0.18);
      g.fillRect(tx + 0.5, y + 8, 1, h - 10);
    }
    g.fillStyle = rgba(pal.platL, 0.28);
    g.beginPath();
    g.moveTo(tx + T / 2, y + 13);
    g.lineTo(tx + T / 2 + 4, y + 18);
    g.lineTo(tx + T / 2, y + 23);
    g.lineTo(tx + T / 2 - 4, y + 18);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.beginPath();
    g.arc(tx + 6, y + h - 6, 1.4, 0, TAU);
    g.arc(tx + T - 6, y + h - 6, 1.4, 0, TAU);
    g.fill();
  }
  // 윗면 (밝은 뚜껑)
  const cap = g.createLinearGradient(0, y, 0, y + 8);
  cap.addColorStop(0, lighten(pal.platL, 0.3));
  cap.addColorStop(1, pal.plat);
  g.fillStyle = cap;
  rrect(g, x + 0.5, y, w - 1, 8, 5);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillRect(x + 5, y + 1.2, w - 10, 1.4);
  // 외곽선
  g.strokeStyle = rgba(darken(pal.platD, 0.6), 0.7);
  g.lineWidth = 1;
  rrect(g, x + 0.5, y + 0.5, w - 1, h - 1, 6);
  g.stroke();
}

function drawBrick(g: CanvasRenderingContext2D, b: Rect): void {
  const { x, y, w, h } = b;
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x + 3, y + h, w - 6, 6);
  const wg = g.createLinearGradient(0, y, 0, y + h);
  wg.addColorStop(0, '#c88a4a');
  wg.addColorStop(1, '#7a4a22');
  g.fillStyle = wg;
  rrect(g, x + 1, y + 1, w - 2, h - 2, 4);
  g.fill();
  g.strokeStyle = 'rgba(60,30,10,.7)';
  g.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    g.beginPath();
    g.moveTo(x + 3, y + (h * i) / 3);
    g.lineTo(x + w - 3, y + (h * i) / 3);
    g.stroke();
  }
  g.strokeStyle = 'rgba(90,50,20,.9)';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(x + 5, y + 5);
  g.lineTo(x + w - 5, y + h - 5);
  g.stroke();
  g.fillStyle = '#e0d2b8';
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]] as const) {
    g.beginPath();
    g.arc(cx, cy, 1.8, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,.25)';
  g.fillRect(x + 4, y + 2, w - 8, 1.5);
  g.strokeStyle = 'rgba(40,20,8,.85)';
  g.lineWidth = 1;
  rrect(g, x + 1, y + 1, w - 2, h - 2, 4);
  g.stroke();
}

function drawPit(g: CanvasRenderingContext2D, p: Rect): void {
  const dg = g.createLinearGradient(0, p.y - 6, 0, CH);
  dg.addColorStop(0, 'rgba(4,1,10,.4)');
  dg.addColorStop(0.3, '#05020a');
  dg.addColorStop(1, '#000');
  g.fillStyle = dg;
  g.fillRect(p.x, p.y - 2, p.w, CH - p.y + 2);
  const gl = g.createRadialGradient(p.x + p.w / 2, CH + 10, 2, p.x + p.w / 2, CH + 10, p.w * 0.7);
  gl.addColorStop(0, 'rgba(176,107,255,.45)');
  gl.addColorStop(1, 'rgba(176,107,255,0)');
  g.fillStyle = gl;
  g.fillRect(p.x, p.y, p.w, CH - p.y);
  g.fillStyle = 'rgba(255,90,60,.7)';
  for (let x = p.x + 3; x < p.x + p.w - 3; x += 8) g.fillRect(x, p.y - 1, 4, 2);
}

export interface SceneInput {
  key: ThemeKey;
  pal: ZonePalette;
  seed: number;
  platforms: Rect[];
  floorSegs: Rect[];
  bricks: Rect[];
  pits: Rect[];
}

/** 스테이지 정적 레이어 — k = 논리 1px 당 실제 픽셀 */
export function buildScene(s: SceneInput, k: number, lowFx: boolean): HTMLCanvasElement {
  const L = makeLayer(CW * k, CH * k);
  const g = L.ctx;
  g.setTransform(L.canvas.width / CW, 0, 0, L.canvas.height / CH, 0, 0);
  const pal = s.pal;
  const rnd = seeded(s.seed * 97 + 11);

  const sky = g.createLinearGradient(0, 0, 0, CH);
  sky.addColorStop(0, lighten(pal.sky1, 0.06));
  sky.addColorStop(0.55, pal.sky1);
  sky.addColorStop(1, pal.sky2);
  g.fillStyle = sky;
  g.fillRect(0, 0, CW, CH);

  for (let i = 0; i < (lowFx ? 40 : 90); i++) {
    g.globalAlpha = 0.15 + rnd() * 0.6;
    g.fillStyle = pal.star;
    g.beginPath();
    g.arc(rnd() * CW, rnd() * CH * 0.8, 0.4 + rnd() * 0.9, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  drawTheme(g, s.key, pal, rnd);

  // 아래쪽 안개
  const mist = g.createLinearGradient(0, CH * 0.55, 0, CH);
  mist.addColorStop(0, rgba(pal.glow, 0));
  mist.addColorStop(1, rgba(pal.glow, 0.12));
  g.fillStyle = mist;
  g.fillRect(0, 0, CW, CH);
  // 놀이 공간을 조금 어둡게 → 캐릭터가 잘 보이게
  g.fillStyle = 'rgba(6,2,14,.22)';
  g.fillRect(T, 0, CW - T * 2, CH);

  for (const p of s.pits) drawPit(g, p);
  for (const p of s.platforms) drawPlatform(g, p, pal, false);
  for (const p of s.floorSegs) drawPlatform(g, p, pal, true);
  for (const b of s.bricks) drawBrick(g, b);
  drawWalls(g, pal);

  const vg = g.createRadialGradient(CW / 2, CH / 2, CH * 0.4, CW / 2, CH / 2, CW * 0.7);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.32)');
  g.fillStyle = vg;
  g.fillRect(0, 0, CW, CH);
  return L.canvas;
}

/* ------------------------------------------------------------------ *
 * 졸개 (귀여운 몬스터) — 기준: 발바닥 중앙 (0,0), 높이 약 26
 * ------------------------------------------------------------------ */

export function drawMonster(c: CanvasRenderingContext2D, type: EnemyType | 'minion', color: string, color2: string, angry: boolean, frame: number): void {
  c.save();
  c.lineJoin = 'round';
  const ghost = type === 'minion';
  const body = ghost ? '#6b3fa0' : color;
  const dark = ghost ? '#2a1440' : color2;
  const step = frame % 2;
  // 날개
  if (type === 'flyer') {
    const flap = step ? -0.5 : 0.25;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 9, -14);
      c.rotate(s * flap);
      c.fillStyle = dark;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(s * 12, -10, s * 15, -2);
      c.quadraticCurveTo(s * 11, -1, s * 10, 3);
      c.quadraticCurveTo(s * 6, 1, 0, 4);
      c.closePath();
      c.fill();
      c.restore();
    }
  }
  // 귀 / 뿔
  if (type === 'hopper') {
    c.fillStyle = body;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 5, -21);
      c.rotate(s * (0.25 + step * 0.12));
      c.beginPath();
      c.ellipse(0, -6, 3, 8, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#ffd0d8';
      c.beginPath();
      c.ellipse(0, -6, 1.4, 5.5, 0, 0, TAU);
      c.fill();
      c.fillStyle = body;
      c.restore();
    }
  } else if (type === 'grunt') {
    c.fillStyle = '#ffd75e';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 4, -22);
      c.lineTo(s * 8, -29);
      c.lineTo(s * 9.5, -20);
      c.closePath();
      c.fill();
    }
  }
  // 발
  if (!ghost && type !== 'flyer') {
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(-5 + (step ? 1.5 : -1), -2, 4.2, 2.6, 0, 0, TAU);
    c.ellipse(5 + (step ? -1 : 1.5), -2, 4.2, 2.6, 0, 0, TAU);
    c.fill();
  }
  // 몸
  const bg = c.createRadialGradient(-4, -17, 1, 0, -12, 14);
  bg.addColorStop(0, lighten(body, 0.45));
  bg.addColorStop(0.55, body);
  bg.addColorStop(1, dark);
  c.fillStyle = bg;
  c.beginPath();
  if (ghost) {
    c.moveTo(-11, -12);
    c.arc(0, -13, 11, Math.PI, 0);
    c.lineTo(11, -1);
    for (let i = 0; i < 4; i++) {
      const x = 11 - (i + 1) * 5.5;
      c.quadraticCurveTo(x + 2.75, step ? -5 : 2, x, -1);
    }
    c.closePath();
  } else {
    c.ellipse(0, -12, 12, type === 'hopper' ? 10.5 + step * 0.8 : 11, 0, 0, TAU);
  }
  c.fill();
  c.strokeStyle = rgba('#120610', 0.55);
  c.lineWidth = 1;
  c.stroke();
  // 배
  if (!ghost) {
    c.fillStyle = rgba('#ffffff', 0.22);
    c.beginPath();
    c.ellipse(1.5, -8, 6.5, 4.5, 0, 0, TAU);
    c.fill();
  }
  // 눈
  const ey = -14;
  for (const ex of [-1, 6]) {
    c.fillStyle = ghost ? '#f3e2ff' : '#fff';
    c.beginPath();
    c.ellipse(ex, ey, 3.3, 3.8, 0, 0, TAU);
    c.fill();
    c.fillStyle = angry ? '#c0101a' : ghost ? '#b06bff' : '#1a0a10';
    c.beginPath();
    c.ellipse(ex + 1.1, ey + 0.5, 1.7, 2.3, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(ex + 1.6, ey - 0.6, 0.7, 0, TAU);
    c.fill();
  }
  if (angry) {
    c.strokeStyle = '#1a0a10';
    c.lineWidth = 1.6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-4, -19.5);
    c.lineTo(1.5, -17.5);
    c.moveTo(9, -19.5);
    c.lineTo(3.8, -17.5);
    c.stroke();
  }
  // 입
  c.strokeStyle = rgba('#1a0a10', 0.85);
  c.lineWidth = 1.1;
  c.beginPath();
  c.arc(3, -8.5, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(1.6, -6.6);
  c.lineTo(2.4, -4.8);
  c.lineTo(3.2, -6.4);
  c.closePath();
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * 거품
 * ------------------------------------------------------------------ */

/** 중심 (0,0), 반지름 r — low=곧 터질 거품(붉게) */
export function drawBubbleArt(c: CanvasRenderingContext2D, r: number, low: boolean): void {
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  if (low) {
    g.addColorStop(0, 'rgba(255,255,255,.35)');
    g.addColorStop(0.6, 'rgba(255,150,160,.18)');
    g.addColorStop(1, 'rgba(255,80,100,.45)');
  } else {
    g.addColorStop(0, 'rgba(255,255,255,.3)');
    g.addColorStop(0.6, 'rgba(160,235,255,.14)');
    g.addColorStop(1, 'rgba(110,200,255,.42)');
  }
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  // 무지갯빛 테두리
  const cols = low ? ['#ff8a9a', '#ffb0b8', '#ff6a80'] : ['#ff9ad8', '#ffe27a', '#7ef0ff'];
  c.lineWidth = r * 0.09;
  cols.forEach((col, i) => {
    c.strokeStyle = rgba(col, 0.55);
    c.beginPath();
    c.arc(0, 0, r * 0.9, 0.1 * Math.PI + i * 0.22, 0.32 * Math.PI + i * 0.22);
    c.stroke();
  });
  c.strokeStyle = low ? 'rgba(255,170,180,.95)' : 'rgba(225,250,255,.95)';
  c.lineWidth = Math.max(1, r * 0.1);
  c.beginPath();
  c.arc(0, 0, r - c.lineWidth / 2, 0, TAU);
  c.stroke();
  // 반사광
  c.strokeStyle = 'rgba(255,255,255,.9)';
  c.lineWidth = r * 0.13;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, r * 0.62, 1.12 * Math.PI, 1.42 * Math.PI);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.beginPath();
  c.arc(-r * 0.12, -r * 0.62, r * 0.07, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(r * 0.38, r * 0.4, r * 0.08, 0, TAU);
  c.fill();
}

/** 눈꽃 (얼음 거품 안 그림) — 중심 (0,0), 반지름 s */
export function drawSnowflake(c: CanvasRenderingContext2D, s: number, fill = '#ffffff', stroke = '#2a8fc4'): void {
  c.save();
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = pass === 0 ? stroke : fill;
    c.lineWidth = pass === 0 ? s * 0.26 : s * 0.13;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(ca * s, sa * s);
      for (const at of [0.5, 0.78]) {
        const bx = ca * s * at;
        const by = sa * s * at;
        const bl = s * (at === 0.5 ? 0.3 : 0.2);
        for (const sg of [-1, 1]) {
          const ba = a + sg * 0.8;
          c.moveTo(bx, by);
          c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
        }
      }
      c.stroke();
    }
  }
  c.fillStyle = fill;
  c.beginPath();
  c.arc(0, 0, s * 0.14, 0, TAU);
  c.fill();
  c.restore();
}

/** 소용돌이 (회오리 거품 안 그림) — 중심 (0,0), 반지름 s, rot = 회전 */
export function drawSwirl(c: CanvasRenderingContext2D, s: number, rot: number, color = '#ffffff', shade = '#5b3fb0'): void {
  c.save();
  c.rotate(rot);
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = pass === 0 ? shade : color;
    c.lineWidth = pass === 0 ? s * 0.3 : s * 0.15;
    for (let arm = 0; arm < 3; arm++) {
      c.beginPath();
      for (let i = 0; i <= 18; i++) {
        const k = i / 18;
        const a = arm * (TAU / 3) + k * 3.4;
        const r = s * (0.12 + k * 0.85);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
  }
  c.restore();
}

/** 특수 거품 (v2.1: 얼음 · 회오리) — 중심 (0,0) */
export function drawSpecialArt(c: CanvasRenderingContext2D, r: number, kind: 'ice' | 'whirl', t: number): void {
  const ice = kind === 'ice';
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,.95)');
  g.addColorStop(0.45, ice ? 'rgba(170,236,255,.78)' : 'rgba(196,170,255,.78)');
  g.addColorStop(1, ice ? 'rgba(60,170,230,.45)' : 'rgba(110,70,210,.45)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.strokeStyle = ice ? '#e6fbff' : '#e8deff';
  c.lineWidth = 2;
  c.stroke();
  if (ice) {
    c.save();
    c.rotate(Math.sin(t * 1.4) * 0.25);
    drawSnowflake(c, r * 0.62);
    c.restore();
  } else drawSwirl(c, r * 0.68, -t * 4);
  c.strokeStyle = 'rgba(255,255,255,.85)';
  c.lineWidth = r * 0.12;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, 0, r * 0.7, 1.1 * Math.PI, 1.4 * Math.PI);
  c.stroke();
}

/** 어둠의 물 아이콘 (게임 방법) — 중심 (0,0), 약 26 논리px */
export function drawTideIcon(c: CanvasRenderingContext2D): void {
  c.save();
  c.beginPath();
  c.arc(0, 0, 13, 0, TAU);
  c.clip();
  c.fillStyle = '#1a1036';
  c.fillRect(-14, -14, 28, 28);
  c.fillStyle = '#6d4cc4';
  c.fillRect(-11, -6, 8, 3);
  c.fillRect(3, -9, 8, 3);
  const g = c.createLinearGradient(0, -2, 0, 14);
  g.addColorStop(0, 'rgba(150,100,255,.95)');
  g.addColorStop(1, 'rgba(40,10,80,.95)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-14, 14);
  c.lineTo(-14, 1);
  for (let x = -14; x <= 14; x += 2) c.lineTo(x, 1 + Math.sin(x * 0.55) * 2.2);
  c.lineTo(14, 14);
  c.closePath();
  c.fill();
  c.strokeStyle = '#d9c8ff';
  c.lineWidth = 1.4;
  c.beginPath();
  for (let x = -14; x <= 14; x += 2) {
    const y = 1 + Math.sin(x * 0.55) * 2.2;
    if (x === -14) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.fillStyle = 'rgba(230,220,255,.7)';
  c.beginPath();
  c.arc(-5, 7, 1.6, 0, TAU);
  c.arc(5, 9, 1.1, 0, TAU);
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * 과일 · 황금알 — 중심 (0,0), 약 22 논리px
 * ------------------------------------------------------------------ */

function fruitShine(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0.5, 0, TAU);
  c.fill();
}

const FRUITS: Record<ItemKind, (c: CanvasRenderingContext2D) => void> = {
  peach(c) {
    const g = c.createRadialGradient(-3, -3, 1, 0, 1, 11);
    g.addColorStop(0, '#ffe0c8');
    g.addColorStop(0.45, '#ff9a7a');
    g.addColorStop(1, '#d24a3a');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -6);
    c.bezierCurveTo(5, -11, 11, -5, 10, 1);
    c.bezierCurveTo(9, 7, 4, 10, 0, 10);
    c.bezierCurveTo(-4, 10, -9, 7, -10, 1);
    c.bezierCurveTo(-11, -5, -5, -11, 0, -6);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(120,20,10,.75)';
    c.lineWidth = 0.9;
    c.stroke();
    c.strokeStyle = 'rgba(180,50,40,.55)';
    c.beginPath();
    c.moveTo(0, -5);
    c.quadraticCurveTo(-3, 2, 0, 9);
    c.stroke();
    c.fillStyle = '#5aa84a';
    c.beginPath();
    c.ellipse(4, -8, 4.5, 2, -0.5, 0, TAU);
    c.fill();
    fruitShine(c, -5, -2, 1.8, 3);
  },
  apple(c) {
    const g = c.createRadialGradient(-3.5, -2.5, 1, 0, 1, 11);
    g.addColorStop(0, '#ff9a8a');
    g.addColorStop(0.4, '#f0382c');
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
    fruitShine(c, -4.6, -1.8, 1.8, 3.2);
  },
  cherry(c) {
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
      fruitShine(c, cx - 2, cy - 1.8, 1, 1.6);
    }
  },
  strawberry(c) {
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
    for (const [sx, sy] of [[-5, -1.5], [0, -1.8], [5, -1.5], [-3, 2.4], [2.6, 2.4], [-0.2, 6], [-6.4, 2.6], [6.2, 2.2], [3.4, 5.8], [-3.4, 5.6]] as const) {
      c.beginPath();
      c.ellipse(sx, sy, 0.55, 0.9, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#3fbf5a';
    starPath(c, 0, -6, 5.6, 0.42, 5, 0);
    c.fill();
    fruitShine(c, -5, -2.6, 1.2, 2.2);
  },
  melon(c) {
    const g = c.createRadialGradient(-3, -3, 1, 0, 0, 11);
    g.addColorStop(0, '#e8ffd0');
    g.addColorStop(0.45, '#7fd85a');
    g.addColorStop(1, '#2f7a24');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(0, 1, 10, 9.4, 0, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(230,255,210,.65)';
    c.lineWidth = 0.8;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.ellipse(0, 1, Math.abs(i) * 3 + 0.2, 9.2, 0, 0, TAU);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-9, -2);
    c.lineTo(9, 4);
    c.moveTo(-9, 4);
    c.lineTo(9, -2);
    c.stroke();
    c.strokeStyle = 'rgba(20,60,10,.8)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.ellipse(0, 1, 10, 9.4, 0, 0, TAU);
    c.stroke();
    c.strokeStyle = '#6b4a20';
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(1.5, -11);
    c.stroke();
    fruitShine(c, -4.5, -3, 1.6, 2.8);
  },
  egg(c) {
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
    fruitShine(c, -3.4, -4.6, 1.8, 3);
  },
};

export function drawItemArt(c: CanvasRenderingContext2D, kind: ItemKind): void {
  c.save();
  c.lineJoin = 'round';
  FRUITS[kind](c);
  c.restore();
}

/* ------------------------------------------------------------------ *
 * 보스 공격
 * ------------------------------------------------------------------ */

export function drawProjectileArt(c: CanvasRenderingContext2D, kind: string, r: number, col: string, t: number, vx: number, vy: number): void {
  const ang = Math.atan2(vy, vx);
  switch (kind) {
    case 'wave': {
      c.save();
      c.rotate(ang - Math.PI / 2);
      const g = c.createLinearGradient(0, -r * 1.6, 0, r);
      g.addColorStop(0, '#e8fbff');
      g.addColorStop(1, col);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -r * 1.7);
      c.bezierCurveTo(r * 0.9, -r * 0.4, r, r, 0, r);
      c.bezierCurveTo(-r, r, -r * 0.9, -r * 0.4, 0, -r * 1.7);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.beginPath();
      c.ellipse(-r * 0.3, 0, r * 0.2, r * 0.4, 0, 0, TAU);
      c.fill();
      c.restore();
      break;
    }
    case 'ink': {
      c.fillStyle = '#1a1030';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + t * 2;
        const rr = r * (0.85 + Math.sin(i * 2.3 + t * 6) * 0.15);
        if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = rgba(col, 0.9);
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.beginPath();
      c.arc(-r * 0.3, -r * 0.3, r * 0.22, 0, TAU);
      c.fill();
      break;
    }
    case 'leaf': {
      c.save();
      c.rotate(t * 6);
      c.fillStyle = '#7fd26a';
      c.beginPath();
      c.moveTo(-r * 1.3, 0);
      c.quadraticCurveTo(0, -r, r * 1.3, 0);
      c.quadraticCurveTo(0, r, -r * 1.3, 0);
      c.fill();
      c.strokeStyle = '#2f6a2a';
      c.lineWidth = 0.9;
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 1.2, 0);
      c.lineTo(r * 1.2, 0);
      c.stroke();
      c.restore();
      break;
    }
    case 'feather': {
      c.save();
      c.rotate(ang + Math.sin(t * 8) * 0.3);
      const g = c.createLinearGradient(-r * 1.6, 0, r * 1.6, 0);
      g.addColorStop(0, '#fff6d0');
      g.addColorStop(1, col);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-r * 1.8, 0);
      c.quadraticCurveTo(-r * 0.2, -r * 0.9, r * 1.6, -r * 0.1);
      c.quadraticCurveTo(-r * 0.2, r * 0.9, -r * 1.8, 0);
      c.fill();
      c.strokeStyle = 'rgba(120,70,10,.8)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(-r * 1.9, 0);
      c.lineTo(r * 1.5, 0);
      c.stroke();
      c.restore();
      break;
    }
    case 'bolt': {
      c.save();
      c.rotate(ang);
      c.strokeStyle = rgba('#8ab6ff', 0.5);
      c.lineWidth = r * 1.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-r * 1.8, 0);
      c.lineTo(r * 1.8, 0);
      c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-r * 1.9, 0);
      for (let i = 1; i <= 6; i++) c.lineTo(-r * 1.9 + (i * r * 3.8) / 6, (i % 2 ? -1 : 1) * r * 0.5 * Math.sin(t * 30 + i));
      c.stroke();
      c.restore();
      break;
    }
    case 'rock': {
      c.save();
      c.rotate(t * 3);
      const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r * 1.1);
      g.addColorStop(0, '#d8c8a8');
      g.addColorStop(1, '#6b5a3a');
      c.fillStyle = g;
      c.beginPath();
      const pts = [1, 0.8, 1.05, 0.85, 1, 0.9, 1.1, 0.8];
      pts.forEach((m, i) => {
        const a = (i / pts.length) * TAU;
        if (i === 0) c.moveTo(Math.cos(a) * r * m, Math.sin(a) * r * m);
        else c.lineTo(Math.cos(a) * r * m, Math.sin(a) * r * m);
      });
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(40,30,10,.8)';
      c.lineWidth = 1;
      c.stroke();
      c.restore();
      break;
    }
    case 'joker': {
      c.save();
      c.rotate(t * 5);
      c.fillStyle = '#fff8f0';
      rrect(c, -r * 0.8, -r * 1.1, r * 1.6, r * 2.2, r * 0.25);
      c.fill();
      c.strokeStyle = '#5b2e8f';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = '#e8243c';
      c.beginPath();
      c.moveTo(0, -r * 0.6);
      c.lineTo(r * 0.45, 0);
      c.lineTo(0, r * 0.6);
      c.lineTo(-r * 0.45, 0);
      c.closePath();
      c.fill();
      c.restore();
      break;
    }
    case 'dark':
    case 'homing': {
      const cc = kind === 'dark' ? '#b06bff' : '#ff5aa0';
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.3, cc);
      g.addColorStop(0.7, rgba(kind === 'dark' ? '#3a1060' : '#8a1050', 0.9));
      g.addColorStop(1, rgba(cc, 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r * 1.3, 0, TAU);
      c.fill();
      break;
    }
    default: {
      // 불꽃 구슬
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.25);
      g.addColorStop(0, '#fffbe0');
      g.addColorStop(0.35, '#ffd25e');
      g.addColorStop(0.7, col);
      g.addColorStop(1, rgba(col.startsWith('#') ? col : '#ff7a2b', 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r * 1.25, 0, TAU);
      c.fill();
      c.fillStyle = rgba('#ff9a3a', 0.6);
      for (let i = 0; i < 3; i++) {
        const back = ang + Math.PI + (i - 1) * 0.4;
        c.beginPath();
        c.arc(Math.cos(back) * r * (1.2 + i * 0.2), Math.sin(back) * r * (1.2 + i * 0.2), r * (0.45 - i * 0.1), 0, TAU);
        c.fill();
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * 대체 그림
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

export function drawBossFallback(c: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  c.save();
  c.translate(w / 2, h * 0.55);
  const r = Math.min(w, h) * 0.42;
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  g.addColorStop(0, lighten(color, 0.5));
  g.addColorStop(1, darken(color, 0.4));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(-r * 0.3, -r * 0.1, r * 0.18, 0, TAU);
  c.arc(r * 0.3, -r * 0.1, r * 0.18, 0, TAU);
  c.fill();
  c.fillStyle = '#ffd75e';
  c.beginPath();
  c.moveTo(-r * 0.5, -r * 0.8);
  c.lineTo(-r * 0.3, -r * 1.2);
  c.lineTo(0, -r * 0.85);
  c.lineTo(r * 0.3, -r * 1.2);
  c.lineTo(r * 0.5, -r * 0.8);
  c.closePath();
  c.fill();
  c.restore();
}

/* ------------------------------------------------------------------ *
 * DOM 아이콘 (게임 방법 · 타이틀)
 * ------------------------------------------------------------------ */

export type IconKind = ItemKind | 'bubble' | 'trapped' | 'ice' | 'whirl' | 'tide' | 'grunt' | 'brick';

export function iconDataUrl(kind: IconKind, px: number, color = '#ff7a2b', color2 = '#a8301a'): string {
  try {
    const L = makeLayer(px, px);
    const c = L.ctx;
    const k = px / 32;
    c.setTransform(k, 0, 0, k, px / 2, px / 2);
    if (kind === 'bubble') drawBubbleArt(c, 13, false);
    else if (kind === 'trapped') {
      c.save();
      c.translate(0, 9);
      c.scale(0.85, 0.85);
      drawMonster(c, 'grunt', color, color2, false, 0);
      c.restore();
      drawBubbleArt(c, 14, false);
    } else if (kind === 'ice' || kind === 'whirl') drawSpecialArt(c, 13, kind, 0.3);
    else if (kind === 'tide') drawTideIcon(c);
    else if (kind === 'grunt') {
      c.translate(0, 13);
      drawMonster(c, 'grunt', color, color2, false, 0);
    } else if (kind === 'brick') {
      c.translate(-13, -13);
      drawBrick(c, { x: 0, y: 0, w: 26, h: 26 });
    } else {
      c.scale(1.2, 1.2);
      drawItemArt(c, kind);
    }
    return L.canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
