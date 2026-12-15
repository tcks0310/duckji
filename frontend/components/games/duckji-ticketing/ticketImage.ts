'use client';
/* ==========================================================================
   ticketImage.ts — 발권 티켓을 PNG 로 저장 (원작 saveTicket 이식)
   브라우저에서만 호출하세요(다운로드 트리거).
   ========================================================================== */
import { seatZoneText, sectionLabel } from './scoring';
import type { Concert, TicketResult } from './types';

const DISPLAY = '"DuckDisplay", "Jua", "Pretendard", sans-serif';
const MONO = '"JetBrains Mono", monospace';
const SANS = '"DuckSans", "Pretendard", sans-serif';

export function downloadTicketImage(result: TicketResult, concert: Concert): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 580;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width;
  const H = canvas.height;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#fff8e9');
  bg.addColorStop(0.6, '#f6e7c8');
  bg.addColorStop(1, '#efd9b2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#7a1826';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, W - 28, H - 28);

  ctx.fillStyle = '#7a1826';
  ctx.fillRect(14, 14, W - 28, 76);
  ctx.fillStyle = '#ffe6a3';
  ctx.font = `700 34px ${DISPLAY}`;
  ctx.fillText('덕지티켓', 42, 66);
  ctx.font = `600 16px ${MONO}`;
  ctx.fillStyle = 'rgba(255,230,163,.75)';
  ctx.fillText('DUCKJI TICKET · E-TICKET', 250, 64);
  ctx.fillStyle = '#ffe6a3';
  ctx.textAlign = 'right';
  ctx.font = `700 18px ${MONO}`;
  ctx.fillText(result.ticketNo, W - 42, 64);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#8a5f12';
  ctx.font = `700 17px ${MONO}`;
  ctx.fillText(concert.kicker, 42, 138);
  ctx.fillStyle = '#2a080c';
  ctx.font = `700 46px ${DISPLAY}`;
  ctx.fillText(concert.title, 42, 196);
  ctx.fillStyle = '#6b3b3b';
  ctx.font = `500 20px ${SANS}`;
  ctx.fillText(`${concert.date} · ${concert.venue}`, 42, 234);

  ctx.fillStyle = '#7a1826';
  ctx.fillRect(42, 268, 120, 40);
  ctx.fillStyle = '#fff';
  ctx.font = `700 18px ${MONO}`;
  ctx.fillText(sectionLabel(result.seatSection), 58, 295);
  ctx.fillStyle = '#2a080c';
  ctx.font = `700 40px ${DISPLAY}`;
  ctx.fillText(result.seatLabel ?? '예매 실패 · 매진', 180, 303);

  ctx.strokeStyle = 'rgba(122,24,38,.4)';
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(730, 40);
  ctx.lineTo(730, H - 40);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#8a5f12';
  ctx.font = `700 13px ${MONO}`;
  ctx.fillText('GATE / ROW / SEAT', 42, 360);
  ctx.fillStyle = '#2a080c';
  ctx.font = `700 26px ${MONO}`;
  ctx.fillText(seatZoneText(result.seatSection, result.seatLabel), 42, 394);

  let bx = 42;
  const by = 420;
  ctx.fillStyle = '#2a080c';
  while (bx < 664) {
    const w = 1 + Math.floor(Math.random() * 4);
    if (Math.random() > 0.22) ctx.fillRect(bx, by, w, 54);
    bx += w + 2 + Math.floor(Math.random() * 5);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7a1826';
  ctx.font = `700 120px ${DISPLAY}`;
  ctx.fillText(result.grade, 865, 250);
  ctx.font = `700 24px ${DISPLAY}`;
  ctx.fillStyle = '#2a080c';
  ctx.fillText(result.headline, 865, 300);
  ctx.font = `500 17px ${SANS}`;
  ctx.fillStyle = '#6b3b3b';
  ctx.fillText(`총 ${(result.totalMs / 1000).toFixed(2)}초`, 865, 336);
  ctx.fillText(`${concert.diffLabel} 난이도`, 865, 362);

  ctx.font = `500 15px ${SANS}`;
  ctx.fillStyle = 'rgba(42,8,12,.45)';
  ctx.fillText('덕지 광클 티켓팅 · duckji.com 세계관 가상 공연 (실제 예매 아님)', W / 2, H - 34);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `duckji_ticket_${result.grade}.png`;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 3000);
  }, 'image/png');
  return true;
}
