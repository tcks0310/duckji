/* ==========================================================================
   덕지 광클 티켓팅 — captcha.ts
   보안문자 생성 + 캔버스 렌더링 (원작 game.js drawCaptcha 이식)
   ========================================================================== */
import { CAPTCHA_CHARS, CAPTCHA_LENGTH } from './gameData';

/** v2: 헬(noise 3)에서는 일그러지면 서로 헷갈리는 글자(S/5 · Z/2 · B/8)를 문제에 내지 않는다 (키패드는 그대로) */
const HARD_EXCLUDE = 'S5Z2B8';

export function randomCode(length: number = CAPTCHA_LENGTH, noise: 1 | 2 | 3 = 2): string {
  const pool = noise === 3 ? CAPTCHA_CHARS.split('').filter((c) => !HARD_EXCLUDE.includes(c)).join('') : CAPTCHA_CHARS;
  let s = '';
  for (let i = 0; i < length; i += 1) {
    s += pool[Math.floor(Math.random() * pool.length)];
  }
  return s;
}

/**
 * 삐뚤빼뚤 보안문자 그리기
 * v2: noise — 1 깨끗(보통) · 2 원작 수준(극상) · 3 심하게 일그러짐(헬: 글자 겹침 · 물결 · 글자를 가로지르는 선)
 */
export function drawCaptcha(canvas: HTMLCanvasElement | null, code: string, noise: 1 | 2 | 3 = 2): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fdf7ea');
  g.addColorStop(0.55, '#f4e8d3');
  g.addColorStop(1, '#e9d8ba');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // 종이 결
  const dots = noise === 1 ? 140 : noise === 2 ? 320 : 520;
  for (let i = 0; i < dots; i += 1) {
    ctx.fillStyle = `rgba(${90 + Math.random() * 90},${40 + Math.random() * 50},${30 + Math.random() * 40},${
      0.05 + Math.random() * (noise === 3 ? 0.26 : 0.18)
    })`;
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, Math.random() * 2.4 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // 바탕 곡선
  const bgLines = noise === 1 ? 1 : noise === 2 ? 3 : 5;
  ctx.strokeStyle = 'rgba(122,24,38,.35)';
  ctx.lineWidth = 2;
  for (let l = 0; l < bgLines; l += 1) {
    ctx.beginPath();
    const y0 = 30 + Math.random() * (H - 60);
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(W * 0.3, y0 + rnd(-45, 45), W * 0.65, y0 + rnd(-45, 45), W, y0 + rnd(-30, 30));
    ctx.stroke();
  }
  if (noise >= 2) {
    ctx.strokeStyle = 'rgba(245,158,11,.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, H * rnd(0.2, 0.8));
    ctx.quadraticCurveTo(W / 2, H * Math.random(), W, H * rnd(0.2, 0.8));
    ctx.stroke();
  }

  // 글자
  const n = code.length;
  const span = noise === 3 ? 0.78 : 0.84; // 헬은 글자 간격이 좁아 살짝 겹친다
  const step = (W * span) / n;
  const x0 = (W - W * span) / 2;
  const fonts = '"DuckDisplay", "Jua", "Black Han Sans", sans-serif';
  const shades = ['#2a080c', '#4a0e17', '#5b1420', '#3a0b13'];
  const rot = noise === 1 ? 0.1 : noise === 2 ? 0.17 : 0.34;
  const jitterY = noise === 1 ? 8 : noise === 2 ? 13 : 22;
  const wavePhase = Math.random() * Math.PI * 2;
  for (let k = 0; k < n; k += 1) {
    ctx.save();
    const wave = noise === 3 ? Math.sin(wavePhase + k * 1.3) * 16 : 0;
    ctx.translate(x0 + step * (k + 0.5), H / 2 + rnd(-jitterY, jitterY) + wave);
    ctx.rotate(rnd(-rot, rot));
    if (noise === 3) ctx.transform(1, 0, rnd(-0.28, 0.28), 1, 0, 0); // 기울임
    ctx.scale(noise === 3 ? rnd(0.82, 1.12) : 1, noise === 1 ? 0.95 : rnd(0.88, noise === 3 ? 1.22 : 1.14));
    ctx.font = `700 ${(noise === 1 ? 88 : 86) + Math.random() * 16}px ${fonts}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = shades[k % shades.length];
    ctx.fillText(code[k], 0, 0);
    ctx.restore();
  }

  // 헬: 글자를 가로지르는 같은 색 선 2개
  if (noise === 3) {
    for (let l = 0; l < 2; l += 1) {
      ctx.strokeStyle = l === 0 ? 'rgba(42,8,12,.75)' : 'rgba(91,20,32,.6)';
      ctx.lineWidth = l === 0 ? 5 : 3.5;
      ctx.beginPath();
      const ya = H * rnd(0.35, 0.65);
      ctx.moveTo(W * 0.04, ya);
      ctx.bezierCurveTo(W * 0.35, ya + rnd(-50, 50), W * 0.65, ya + rnd(-50, 50), W * 0.96, H * rnd(0.35, 0.65));
      ctx.stroke();
    }
  }

  const specks = noise === 1 ? 30 : noise === 2 ? 60 : 140;
  for (let d = 0; d < specks; d += 1) {
    ctx.fillStyle = `rgba(42,8,12,${0.08 + Math.random() * 0.22})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
  }
  ctx.strokeStyle = 'rgba(122,24,38,.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(1, 1, W - 2, H - 2);
}
