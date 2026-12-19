'use client';

/* =====================================================================
   굿즈 자랑 쇼케이스 — 3D 틸트 + 정품 인증 씰 + 스토리 + 포토카드 PNG
   · 진열장에서 굿즈를 누르면 이 창이 열립니다 (마우스/터치 기울기 시차).
   · [자랑 포토카드 저장]은 Canvas로 1080×1350 PNG를 만들어 내려받습니다.
   ===================================================================== */

import { useEffect, useRef, useState } from 'react';
import type { GoodsRecord, LikeKind, LikeState } from '../../data/duckroomData';
import { formatWon, hasLiked } from '../../data/duckroomData';

interface GoodsShowcaseProps {
  goods: GoodsRecord;
  imageSrc: string;
  /** 작성한 자랑 스토리 (없으면 한줄 자랑) */
  story?: string;
  tags?: string[];
  likes: LikeState;
  ownerName: string;
  handle: string;
  placed: boolean;
  isOwner: boolean;
  onToggleLike?: (kind: LikeKind) => void;
  onMove?: () => void;
  onRemove?: () => void;
  onToast?: (message: string) => void;
  onClose: () => void;
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function GoodsShowcase({
  goods,
  imageSrc,
  story,
  tags = [],
  likes,
  ownerName,
  handle,
  placed,
  isOwner,
  onToggleLike,
  onMove,
  onRemove,
  onToast,
  onClose,
}: GoodsShowcaseProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const tilt = (event: React.PointerEvent<HTMLDivElement>): void => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      stage.style.setProperty('--ry', `${(px * 26).toFixed(2)}deg`);
      stage.style.setProperty('--rx', `${(-py * 22).toFixed(2)}deg`);
      stage.style.setProperty('--gx', `${(px * 60 + 50).toFixed(1)}%`);
      stage.style.setProperty('--gy', `${(py * 60 + 50).toFixed(1)}%`);
    });
  };

  const resetTilt = (): void => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty('--ry', '0deg');
    stage.style.setProperty('--rx', '0deg');
    stage.style.setProperty('--gx', '50%');
    stage.style.setProperty('--gy', '50%');
  };

  const savePhotocard = async (): Promise<void> => {
    setSaving(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      /* 배경 */
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, '#631221');
      bg.addColorStop(0.55, '#3d0a14');
      bg.addColorStop(1, '#1b0509');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);
      ctx.strokeStyle = '#c9a24a';
      ctx.lineWidth = 8;
      ctx.strokeRect(34, 34, 1012, 1282);
      ctx.strokeStyle = 'rgba(201,162,74,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(54, 54, 972, 1242);
      /* 상단 브랜드 */
      ctx.fillStyle = '#ffd15c';
      ctx.font = "800 46px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.fillText('덕룸 DUCKROOM', 84, 132);
      ctx.fillStyle = 'rgba(255,243,214,0.72)';
      ctx.font = "600 28px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.fillText(`${ownerName} · duckji.com/${handle}`, 84, 176);
      /* 굿즈 이미지 */
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const loaded = new Promise<boolean>((resolve) => {
        img.onload = () => resolve(true);
        img.onerror = () => resolve(false);
        img.src = imageSrc;
      });
      const ok = await loaded;
      if (ok) {
        const maxW = 720;
        const maxH = 640;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 40;
        ctx.shadowOffsetY = 22;
        ctx.drawImage(img, (1080 - w) / 2, 250 + (maxH - h) / 2, w, h);
        ctx.restore();
      }
      /* 정품 인증 씰 */
      ctx.beginPath();
      ctx.arc(930, 300, 88, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6d6';
      ctx.fill();
      ctx.strokeStyle = '#c99a26';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#6b4a00';
      ctx.font = "800 34px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText('정품', 930, 300);
      ctx.fillText('인증', 930, 340);
      ctx.textAlign = 'left';
      /* 제목 */
      ctx.fillStyle = '#fff3d6';
      ctx.font = "800 44px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      const title = goods.name.length > 24 ? `${goods.name.slice(0, 24)}…` : goods.name;
      ctx.fillText(title, 84, 940);
      ctx.fillStyle = '#ffd15c';
      ctx.font = "700 30px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.fillText(`${goods.series} · ${goods.option}`, 84, 990);
      /* 스토리 */
      ctx.fillStyle = 'rgba(255,243,214,0.9)';
      ctx.font = "500 30px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      const text = (story || goods.comment || '내가 고른 최애 굿즈.').slice(0, 90);
      const wrapped: string[] = [];
      let line = '';
      for (const ch of text) {
        line += ch;
        if (ctx.measureText(line).width > 900) {
          wrapped.push(line);
          line = '';
        }
      }
      if (line) wrapped.push(line);
      wrapped.slice(0, 4).forEach((row, index) => ctx.fillText(row, 84, 1060 + index * 44));
      /* 하단 정보 */
      ctx.fillStyle = 'rgba(255,243,214,0.6)';
      ctx.font = "600 24px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.fillText(`${formatWon(goods.price)}원 · 구매일 ${goods.purchasedAt} · ${goods.orderNo}`, 84, 1260);
      ctx.fillStyle = '#ffd15c';
      ctx.font = "800 26px 'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
      ctx.fillText('덕지 · 덕후들의 성지 duckji.com', 720, 1260);
      downloadDataUrl(canvas.toDataURL('image/png'), `duckroom-photocard-${goods.id}.png`);
      onToast?.('자랑 포토카드를 저장했어요 (PNG)');
    } catch {
      onToast?.('포토카드를 저장하지 못했어요');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dk-showcase-backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dk-showcase" role="dialog" aria-modal="true" aria-label={`${goods.name} 자랑 쇼케이스`}>
        <div
          className="dk-showcase-stage"
          ref={stageRef}
          onPointerMove={tilt}
          onPointerLeave={resetTilt}
          onPointerDown={tilt}
        >
          <div className="dk-showcase-tilt">
            <span className="dk-showcase-glow" aria-hidden="true" />
            <span className="dk-showcase-seal">
              <b>✓</b> 정품 인증
            </span>
            <img src={imageSrc} alt={goods.name} draggable={false} />
            <span className="dk-showcase-floor" aria-hidden="true" />
          </div>
          <p className="dk-showcase-hint">기울여서 구경해 보세요 · 3D 틸트</p>
        </div>

        <div className="dk-showcase-body">
          <h3>{goods.name}</h3>
          <div className="dk-showcase-tags">
            <span className="gold">{goods.series}</span>
            <span>{goods.option}</span>
            {goods.quantity > 1 ? <span>{goods.quantity}개</span> : null}
            <span className="seal-tag">덕지샵 구매 확인</span>
          </div>
          {story ? <blockquote className="dk-quote">“{story}”</blockquote> : goods.comment ? <blockquote className="dk-quote">“{goods.comment}”</blockquote> : null}
          {tags.length > 0 ? (
            <div className="dk-tags">
              {tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          ) : null}
          <dl className="dk-facts">
            <div>
              <dt>구매가</dt>
              <dd>{formatWon(goods.price)}원</dd>
            </div>
            <div>
              <dt>구매일</dt>
              <dd>{goods.purchasedAt}</dd>
            </div>
            {isOwner ? (
              <div>
                <dt>주문번호</dt>
                <dd className="mono">{goods.orderNo}</dd>
              </div>
            ) : null}
            <div>
              <dt>진열</dt>
              <dd className={placed ? 'ok' : 'warn'}>{placed ? '진열장에 있음' : '보관 중'}</dd>
            </div>
          </dl>

          <div className="dk-likes">
            <button type="button" className={hasLiked(likes, 'envy') ? 'on' : undefined} aria-pressed={hasLiked(likes, 'envy')} onClick={() => onToggleLike?.('envy')}>
              😲 부럽다! <b>{likes.envy}</b>
            </button>
            <button type="button" className={hasLiked(likes, 'god') ? 'on' : undefined} aria-pressed={hasLiked(likes, 'god')} onClick={() => onToggleLike?.('god')}>
              🔥 갓생덕후 <b>{likes.god}</b>
            </button>
          </div>

          <div className="dk-row wrap">
            <button type="button" className="dk-btn gold" onClick={() => void savePhotocard()} disabled={saving}>
              {saving ? '저장 중…' : '🖼 자랑 포토카드 저장'}
            </button>
            {isOwner && placed && onMove ? (
              <button type="button" className="dk-btn" onClick={onMove}>
                진열장에서 옮기기
              </button>
            ) : null}
            {isOwner && placed && onRemove ? (
              <button type="button" className="dk-btn danger" onClick={onRemove}>
                진열에서 내리기
              </button>
            ) : null}
            <button type="button" className="dk-btn" onClick={onClose}>
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
