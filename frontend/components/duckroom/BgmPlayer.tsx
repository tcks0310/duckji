'use client';

/* =====================================================================
   덕룸 BGM 플레이어 — 레트로 CD/카세트 미니 플레이어
   ---------------------------------------------------------------------
   · 방 안에서 흐르는 음악은 덕지 BGM 상점의 곡뿐입니다 (덕지 자작곡 · 8비트 사운드 · 나중에 제휴 음원).
     AI로 만든 곡에는 'AI 오리지널'을 표시합니다.
   · 방문자는 지금 흐르는 BGM 이 마음에 들면 [🎁 이 BGM 나도 사기]로 바로 구매합니다.
   · 유튜브는 기본으로 꺼져 있습니다 (allowYoutube). 켜면 누구나 무료로, 공식 플레이어를
     화면에 보이게 두고(최소 높이 200px) 재생합니다. 패널을 닫으면 재생도 멈춥니다(백그라운드 재생 금지).
   ===================================================================== */

import { useEffect, useRef, useState } from 'react';
import type { BgmSource, BgmTrack, ViewerMode } from '../../data/duckroomData';
import { trackLabel } from '../../data/duckroomData';
import { parseYouTubeId, youtubeCommand, youtubeEmbedUrl } from '../../data/audioFurniture';
import { SHOP_ITEM_MAP, shopId } from '../../data/shopCatalog';
import { Dp } from './Dp';

interface BgmPlayerProps {
  viewer: ViewerMode;
  source: BgmSource;
  track: BgmTrack | undefined;
  /** 다음 곡으로 넘길 수 있는 곡 수 (보유 곡) */
  trackCount: number;
  playing: boolean;
  volume: number;
  ownsTrack: (id: string) => boolean;
  /** 유튜브 공식 플레이어 옵션 (기본 꺼짐) */
  allowYoutube?: boolean;
  onToggle: () => void;
  onNext: () => void;
  onVolume: (volume: number) => void;
  onBuyTrack: (trackId: string) => void;
  onOpenStore: () => void;
  onOpenFurniture: () => void;
  onSourceChange: (source: BgmSource) => void;
  onToast: (message: string) => void;
  /** 유튜브 영상 신고 */
  onReport?: (report: { kind: 'youtube'; id: string }) => void;
  /** 유튜브 재생 상태 (오디오 가구 연출용) */
  onYoutubePlayingChange?: (playing: boolean) => void;
}

export function BgmPlayer({
  viewer,
  source,
  track,
  trackCount,
  playing,
  volume,
  ownsTrack,
  allowYoutube = false,
  onToggle,
  onNext,
  onVolume,
  onBuyTrack,
  onOpenStore,
  onOpenFurniture,
  onSourceChange,
  onToast,
  onReport,
  onYoutubePlayingChange,
}: BgmPlayerProps) {
  const [open, setOpen] = useState(false);
  const [youtubePlaying, setYoutubePlaying] = useState(false);
  const [youtubeInput, setYoutubeInput] = useState('');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const isYoutube = allowYoutube && source.kind === 'youtube' && Boolean(source.id);
  const activePlaying = isYoutube ? youtubePlaying : playing;
  const isOwner = viewer === 'owner';

  /* 바깥을 누르면 패널을 닫습니다 */
  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    const onPointerDown = (event: PointerEvent): void => {
      const wrap = wrapRef.current;
      if (wrap && event.target instanceof Node && !wrap.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  /* 유튜브는 플레이어가 보일 때만 재생 — 패널을 닫거나 소스가 바뀌면 멈춤 */
  useEffect(() => {
    if (!open || !isYoutube) setYoutubePlaying(false);
  }, [open, isYoutube, source.id]);

  useEffect(() => {
    onYoutubePlayingChange?.(isYoutube && youtubePlaying);
  }, [isYoutube, youtubePlaying, onYoutubePlayingChange]);

  useEffect(() => {
    if (!isYoutube || !youtubePlaying) return;
    youtubeCommand(iframeRef.current, 'setVolume', [volume]);
  }, [isYoutube, youtubePlaying, volume]);

  const trackItemId = track ? shopId('bgm', track.id) : '';
  const trackOwned = track ? ownsTrack(track.id) : true;
  const trackPrice = SHOP_ITEM_MAP[trackItemId]?.price ?? 0;
  const label = track ? trackLabel(track) : '';

  const submitYoutube = (): void => {
    const id = parseYouTubeId(youtubeInput);
    if (!id) {
      onToast('유튜브 주소나 11자리 영상 ID를 넣어 주세요');
      return;
    }
    onSourceChange({ kind: 'youtube', id, volume, title: '유튜브 영상' });
    setYoutubeInput('');
    onToast('유튜브 영상을 걸었어요 · 플레이어에서 ▶을 눌러 재생해요');
  };

  return (
    <div className={`dk-player${activePlaying ? ' playing' : ''}`} ref={wrapRef}>
      <div className="dk-player-bar">
        <span className="dk-player-disc" aria-hidden="true">
          <i />
        </span>
        <button
          type="button"
          className="dk-player-ctl"
          onClick={() => {
            if (isYoutube) {
              /* 유튜브는 플레이어가 화면에 보여야 하므로 패널을 열고 재생 */
              setOpen(true);
              setYoutubePlaying((value) => !value);
            } else onToggle();
          }}
          aria-pressed={activePlaying}
          aria-label={activePlaying ? '음악 일시정지' : '음악 재생'}
          data-bgm-control=""
        >
          {activePlaying ? '❚❚' : '▶'}
        </button>
        <button type="button" className="dk-player-text" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          <span className="dk-player-mode">{isYoutube ? '📺 유튜브' : '📻 덕룸 BGM'}</span>
          <span className="dk-player-title">{isYoutube ? source.title ?? '유튜브 영상' : track ? track.title : 'BGM 없음'}</span>
          <span className="dk-player-artist">
            {isYoutube ? '유튜브 공식 플레이어' : track ? track.artist : ''}
            {!isYoutube && label ? <em className={`dk-track-tag${track?.aiGenerated ? ' ai' : ''}`}>{label}</em> : null}
          </span>
        </button>
        <button type="button" className="dk-player-ctl" onClick={onNext} aria-label="다음 곡" disabled={isYoutube || trackCount < 2} data-bgm-control="">
          ⏭
        </button>
        <button type="button" className="dk-player-more" onClick={() => setOpen((value) => !value)} aria-label="BGM 자세히">
          ⚙
        </button>
      </div>

      {open ? (
        <div className="dk-player-panel">
          <div className="dk-player-row">
            <span className="dk-label">볼륨</span>
            <input type="range" min={0} max={100} value={volume} onChange={(event) => onVolume(Number(event.target.value))} aria-label="볼륨" />
            <b>{volume}</b>
          </div>

          {!isYoutube && track ? (
            <div className="dk-player-now">
              <b>{track.title}</b>
              <span>
                {track.artist} · {label}
              </span>
              {track.aiGenerated ? <small>AI 도구로 만든 덕지 오리지널 곡이에요.</small> : null}
            </div>
          ) : null}

          {isYoutube ? (
            <div className="dk-player-embed">
              {youtubePlaying ? (
                <iframe
                  ref={iframeRef}
                  title="유튜브 공식 플레이어"
                  src={youtubeEmbedUrl(source.id, { autoplay: true, origin: typeof window !== 'undefined' ? window.location.origin : undefined })}
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                <button type="button" className="dk-player-embed-idle" onClick={() => setYoutubePlaying(true)}>
                  ▶ 유튜브 재생
                </button>
              )}
              <p className="tiny">
                유튜브 공식 플레이어로 재생돼요 · 패널을 닫으면 멈춰요 ·{' '}
                <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">
                  YouTube 약관
                </a>{' '}
                ·{' '}
                <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
                  Google 개인정보처리방침
                </a>
              </p>
              {onReport ? (
                <button
                  type="button"
                  className="dk-mini-btn ghost"
                  onClick={() => {
                    onReport({ kind: 'youtube', id: source.id });
                    onToast('신고를 받았어요. 확인 후 내릴게요');
                  }}
                >
                  🚩 이 영상 신고
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="dk-player-row">
            <button type="button" className="dk-mini-btn main" onClick={onOpenStore}>
              🎵 BGM 상점
            </button>
            <button type="button" className="dk-mini-btn" onClick={onOpenFurniture}>
              🎛 오디오 가구
            </button>
            {!isYoutube && !trackOwned && track ? (
              <button type="button" className="dk-mini-btn gold" onClick={() => onBuyTrack(track.id)}>
                🎁 이 BGM 나도 사기 <Dp value={trackPrice} />
              </button>
            ) : null}
          </div>

          {allowYoutube && isOwner ? (
            <div className="dk-player-youtube">
              <span className="dk-label">유튜브 영상 걸기 (무료)</span>
              <div className="dk-player-row">
                <input
                  value={youtubeInput}
                  onChange={(event) => setYoutubeInput(event.target.value)}
                  placeholder="https://youtu.be/… 또는 11자리 ID"
                  aria-label="유튜브 URL 또는 영상 ID"
                />
                <button type="button" className="dk-mini-btn main" onClick={submitYoutube}>
                  걸기
                </button>
              </div>
              {isYoutube ? (
                <button type="button" className="dk-mini-btn ghost" onClick={() => onSourceChange({ kind: 'builtin', id: track?.id ?? 'walk', volume })}>
                  덕룸 BGM으로 돌아가기
                </button>
              ) : null}
            </div>
          ) : null}

          {viewer === 'visitor' && !isYoutube ? <p className="dk-player-hint">이 덕룸의 BGM이 마음에 들면 [이 BGM 나도 사기]로 내 덕룸에도 담아요 🎁</p> : null}
        </div>
      ) : null}
    </div>
  );
}
