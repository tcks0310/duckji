'use client';

/* =====================================================================
   미니어처 공방 — 내가 찍은 굿즈 사진 → 진열장에 세울 미니어처
   ① 사진 고르기 → ② 배경 지우기(자동 + 브러시) → ③ 스타일 고르기 → ④ 전시
   · 배경 지우기 기본은 AI 누끼(aiCutout.ts, 브라우저 안 U²-Net). 흰 배경 위 흰 피규어도 살아남아요.
     segmentProvider(서버 누끼)가 있으면 그걸 먼저 쓰고, 둘 다 안 되면 색 기준으로 지웁니다.
   · 스티커/도트/아크릴은 브라우저에서 바로 만듭니다 (서버 비용 0).
   · 3D 피규어는 miniature3dProvider prop(서버 API)이 있을 때만 켜집니다.
   ===================================================================== */

import type { PointerEvent as ReactPointerEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GoodsPost, MiniatureRecord, MiniatureSize, MiniatureStand, MiniatureStyle, PhotoRecord, WalletSnapshot } from '../../data/duckroomData';
import { assetUrl, formatWon } from '../../data/duckroomData';
import { MINIATURE_STYLE_INFO } from '../../data/shopCatalog';
import { Dp } from './Dp';
import type { AiCutoutOptions, MiniatureSegmentProvider } from './aiCutout';
import { predictForeground, preloadAiCutout, probabilityFromMaskUrl } from './aiCutout';
import {
  autoMask,
  canvasToBlob,
  canvasToPng,
  compressPhoto,
  cutout,
  fillHoles,
  hasAlphaChannel,
  loadToCanvas,
  maskFromProbability,
  paintStroke,
  readFileAsDataUrl,
  renderMaskPreview,
  stylizeAcrylic,
  stylizePixel,
  stylizeSticker,
} from './imagePipeline';

/**
 * 서버 3D 변환 — 오려낸 PNG를 받아 방에 세울 이미지(필수)와 GLB(선택)를 돌려줍니다.
 * 덕포인트 차감도 서버가 같은 요청 안에서 처리하고(실패하면 환불) 최신 wallet을 돌려주세요.
 * (server/miniature3d.example.ts 참고)
 */
export type Miniature3DProvider = (input: { image: Blob; name: string; price: number }) => Promise<{
  imageUrl: string;
  modelUrl?: string;
  wallet?: WalletSnapshot;
}>;

export type CreateOutcome = 'ok' | 'insufficient' | 'error';

interface MiniatureStudioProps {
  photos: PhotoRecord[];
  assetBasePath: string;
  balance: number;
  provider3d?: Miniature3DProvider;
  /** 브라우저 AI 누끼 설정 (null이면 끔) */
  aiCutout?: AiCutoutOptions | null;
  /** 서버 누끼 — 있으면 브라우저 AI보다 먼저 씀 */
  segmentProvider?: MiniatureSegmentProvider;
  /** 사진첩에서 "미니어처로 만들기"를 눌러 들어온 경우 */
  initialPhotoId?: string | null;
  /** 데모용 예시 사진을 만들 굿즈 이미지 */
  sampleGoodsImage?: string;
  onCreate: (record: Omit<MiniatureRecord, 'id' | 'createdAt' | 'personalUseOnly'>, price: number) => Promise<CreateOutcome>;
  /** 3D 서버가 돌려준 최신 지갑 반영 */
  onWalletSync: (wallet: WalletSnapshot) => void;
  onSavePhoto: (image: string, title: string) => void;
  onPlace: () => void;
  /** 자랑 게시글 등록 — 덕지 갤러리 공유 연동 */
  onGoodsPostCreate?: (post: GoodsPost) => void;
  onNeedCharge: (shortfall: number) => void;
  onToast: (message: string) => void;
}

type Step = 'pick' | 'mask' | 'style' | 'post' | 'done';
type Tool = 'erase' | 'restore';
type Method = 'ai' | 'color';
type AiState = 'idle' | 'working' | 'ready' | 'failed';

const DEFAULT_TOLERANCE: Record<Method, number> = { ai: 50, color: 38 };

const SIZE_OPTIONS: { id: MiniatureSize; label: string }[] = [
  { id: 'small', label: '선반·책상용' },
  { id: 'large', label: '바닥용 (큼)' },
  { id: 'wall', label: '벽걸이' },
];

/** 미니어처 받침 */
const STAND_OPTIONS: { id: MiniatureStand; label: string; desc: string }[] = [
  { id: 'acrylic', label: '아크릴 스탠드', desc: '투명 받침에 세운 아크릴' },
  { id: 'figure', label: '피규어 베이스', desc: '둥근 블랙 베이스' },
  { id: 'hologram', label: '홀로그램 카드', desc: '빗빛나는 카드 프레임' },
  { id: 'none', label: '받침 없음', desc: '그대로 진열' },
];

/** 예시 사진: 굿즈 PNG를 책상 위 사진처럼 합성 (배경 지우기 체험용) */
async function makeSamplePhoto(goodsSrc: string): Promise<string> {
  const goods = await loadToCanvas(goodsSrc, 420);
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const wall = ctx.createLinearGradient(0, 0, 0, 330);
  wall.addColorStop(0, '#efe6d6');
  wall.addColorStop(1, '#e2d5bf');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 560, 330);
  const desk = ctx.createLinearGradient(0, 330, 0, 480);
  desk.addColorStop(0, '#c99a64');
  desk.addColorStop(1, '#a9783f');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 330, 560, 150);
  ctx.strokeStyle = 'rgba(110,70,30,0.18)';
  for (let y = 345; y < 480; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(180, y - 4, 380, y + 5, 560, y);
    ctx.stroke();
  }
  const scale = Math.min(300 / goods.height, 260 / goods.width);
  const w = goods.width * scale;
  const h = goods.height * scale;
  const x = (560 - w) / 2;
  const y = 410 - h;
  ctx.fillStyle = 'rgba(60,35,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(280, 410, w * 0.42, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(goods, x, y, w, h);
  return canvas.toDataURL('image/jpeg', 0.9);
}

export function MiniatureStudio({
  photos,
  assetBasePath,
  balance,
  provider3d,
  aiCutout = null,
  segmentProvider,
  initialPhotoId,
  sampleGoodsImage,
  onCreate,
  onSavePhoto,
  onPlace,
  onGoodsPostCreate,
  onNeedCharge,
  onToast,
  onWalletSync,
}: MiniatureStudioProps) {
  const [step, setStep] = useState<Step>('pick');
  const [busy, setBusy] = useState(false);
  const aiAvailable = Boolean(aiCutout || segmentProvider);
  const [method, setMethod] = useState<Method>(aiAvailable ? 'ai' : 'color');
  const [aiState, setAiState] = useState<AiState>('idle');
  const [sourceHasAlpha, setSourceHasAlpha] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stand, setStand] = useState<MiniatureStand>('acrylic');
  const [postTitle, setPostTitle] = useState('');
  const [postSource, setPostSource] = useState('');
  const [postPrice, setPostPrice] = useState('');
  const [postStory, setPostStory] = useState('');
  const [postTags, setPostTags] = useState('');
  const [shareGallery, setShareGallery] = useState(true);
  const [createdImage, setCreatedImage] = useState('');
  const [tolerance, setTolerance] = useState(DEFAULT_TOLERANCE[aiAvailable ? 'ai' : 'color']);
  const [tool, setTool] = useState<Tool>('erase');
  const [brush, setBrush] = useState(16);
  const [styleId, setStyleId] = useState<MiniatureStyle>('sticker');
  const [previews, setPreviews] = useState<Partial<Record<MiniatureStyle, string>>>({});
  const [name, setName] = useState('내 굿즈 미니어처');
  const [size, setSize] = useState<MiniatureSize>('small');
  const [consent, setConsent] = useState(false);
  const [saveToAlbum, setSaveToAlbum] = useState(true);
  const [error, setError] = useState('');
  const [pickedFromAlbum, setPickedFromAlbum] = useState(false);

  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const sourceUrlRef = useRef<string>('');
  const maskRef = useRef<Uint8Array | null>(null);
  /** AI 확률 지도 (사진마다 한 번 계산해 두고 민감도만 바꿔 다시 씀) */
  const probRef = useRef<Float32Array | null>(null);
  const jobRef = useRef(0);
  const cutRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<{ x: number; y: number } | null>(null);
  const frameRef = useRef<number | null>(null);
  const handledInitial = useRef<string | null>(null);

  /* AI 누끼 진행률 — 모델을 받는 동안 부드럽게 차오르는 표시 (완료 시 100%) */
  useEffect(() => {
    if (aiState === 'working') {
      setProgress(6);
      const timer = setInterval(() => setProgress((value) => (value >= 92 ? value : value + Math.max(1, Math.round((92 - value) / 8)))), 260);
      return () => clearInterval(timer);
    }
    if (aiState === 'ready') setProgress(100);
    if (aiState === 'failed') setProgress(0);
    return undefined;
  }, [aiState]);

  const redraw = useCallback((): void => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const source = sourceRef.current;
      const mask = maskRef.current;
      const target = previewRef.current;
      if (!source || !target) return;
      if (mask) {
        renderMaskPreview(source, mask, target);
      } else {
        target.width = source.width;
        target.height = source.height;
        target.getContext('2d')?.drawImage(source, 0, 0);
      }
    });
  }, []);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  /* 미니어처 공방을 열면 AI 모델을 미리 받아둠 */
  useEffect(() => {
    if (aiCutout && !segmentProvider) preloadAiCutout(aiCutout);
  }, [aiCutout, segmentProvider]);

  const runAutoMask = useCallback(
    (value: number, use: Method = method): void => {
      const source = sourceRef.current;
      if (!source) return;
      if (use === 'ai' && probRef.current && !sourceHasAlpha) {
        maskRef.current = maskFromProbability(probRef.current, source.width, source.height, value);
      } else {
        maskRef.current = autoMask(source, value);
      }
      redraw();
    },
    [method, redraw, sourceHasAlpha],
  );

  /** AI 확률 지도 계산 (서버 → 브라우저 순). 실패하면 색 기준으로 */
  const runAi = useCallback(
    async (source: HTMLCanvasElement, value: number): Promise<void> => {
      const job = (jobRef.current += 1);
      setAiState('working');
      maskRef.current = null;
      redraw();
      try {
        let prob: Float32Array;
        if (segmentProvider) {
          const { maskUrl } = await segmentProvider({ image: await canvasToBlob(source), width: source.width, height: source.height });
          prob = await probabilityFromMaskUrl(maskUrl, source.width, source.height);
        } else if (aiCutout) {
          prob = await predictForeground(source, aiCutout);
        } else {
          throw new Error('AI 누끼 설정이 없어요');
        }
        if (job !== jobRef.current || sourceRef.current !== source) return;
        probRef.current = prob;
        maskRef.current = maskFromProbability(prob, source.width, source.height, value);
        setAiState('ready');
      } catch {
        if (job !== jobRef.current || sourceRef.current !== source) return;
        probRef.current = null;
        setAiState('failed');
        setMethod('color');
        setTolerance(DEFAULT_TOLERANCE.color);
        maskRef.current = autoMask(source, DEFAULT_TOLERANCE.color);
        onToast('AI 누끼를 불러오지 못해 배경색 기준으로 지웠어요');
      }
      redraw();
    },
    [aiCutout, onToast, redraw, segmentProvider],
  );

  /** 사진을 불러와 배경 지우기 단계로 */
  const startWith = useCallback(
    async (src: string, title: string, fromAlbum: boolean): Promise<void> => {
      setBusy(true);
      setError('');
      try {
        const canvas = await loadToCanvas(src, 640);
        sourceRef.current = canvas;
        sourceUrlRef.current = src;
        setPickedFromAlbum(fromAlbum);
        setName(title.slice(0, 20) || '내 굿즈 미니어처');
        setPreviews({});
        setConsent(false);
        setStep('mask');
        probRef.current = null;
        const alpha = hasAlphaChannel(canvas);
        setSourceHasAlpha(alpha);
        const use: Method = aiAvailable && !alpha ? 'ai' : 'color';
        setMethod(use);
        const value = DEFAULT_TOLERANCE[use];
        setTolerance(value);
        if (use === 'ai') {
          void runAi(canvas, value);
        } else {
          jobRef.current += 1;
          setAiState('idle');
          maskRef.current = autoMask(canvas, value);
          requestAnimationFrame(() => redraw());
        }
      } catch {
        setError('사진을 열지 못했어요. 다른 사진으로 해볼까요?');
      } finally {
        setBusy(false);
      }
    },
    [aiAvailable, redraw, runAi],
  );

  /** 지우는 방식 바꾸기 */
  const switchMethod = (next: Method): void => {
    const source = sourceRef.current;
    if (!source || next === method) return;
    setMethod(next);
    const value = DEFAULT_TOLERANCE[next];
    setTolerance(value);
    if (next === 'ai' && !probRef.current) {
      void runAi(source, value);
      return;
    }
    runAutoMask(value, next);
  };

  /* 사진첩에서 넘어온 경우 바로 시작 */
  useEffect(() => {
    if (!initialPhotoId || handledInitial.current === initialPhotoId) return;
    const photo = photos.find((item) => item.id === initialPhotoId);
    if (!photo) return;
    handledInitial.current = initialPhotoId;
    void startWith(assetUrl(assetBasePath, photo.image), photo.title, true);
  }, [initialPhotoId, photos, assetBasePath, startWith]);

  /* 단계가 바뀌어 캔버스가 새로 붙으면 다시 그림 */
  useEffect(() => {
    if (step === 'mask') redraw();
  }, [step, redraw]);

  const handleFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('이미지 파일만 올릴 수 있어요');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('15MB 이하 사진만 올릴 수 있어요');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    await startWith(dataUrl, file.name.replace(/\.[^.]+$/, ''), false);
  };

  const handleSample = async (): Promise<void> => {
    if (!sampleGoodsImage) return;
    setBusy(true);
    try {
      const sample = await makeSamplePhoto(sampleGoodsImage);
      await startWith(sample, '책상 위 피규어', false);
    } catch {
      setError('예시 사진을 만들지 못했어요');
      setBusy(false);
    }
  };

  /* ---------- 브러시 ---------- */
  const toImageCoords = (event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  const brushRadius = (): number => {
    const source = sourceRef.current;
    if (!source) return brush;
    return (brush / 400) * Math.max(source.width, source.height);
  };
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const source = sourceRef.current;
    const mask = maskRef.current;
    if (!source || !mask) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toImageCoords(event);
    drawingRef.current = point;
    paintStroke(mask, source.width, source.height, point, point, brushRadius(), tool === 'erase' ? 0 : 255);
    redraw();
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const last = drawingRef.current;
    const source = sourceRef.current;
    const mask = maskRef.current;
    if (!last || !source || !mask) return;
    const point = toImageCoords(event);
    paintStroke(mask, source.width, source.height, last, point, brushRadius(), tool === 'erase' ? 0 : 255);
    drawingRef.current = point;
    redraw();
  };
  const onPointerUp = (): void => {
    drawingRef.current = null;
  };

  /* ---------- 스타일 단계로 ---------- */
  const goStyle = (): void => {
    const source = sourceRef.current;
    const mask = maskRef.current;
    if (!source || !mask) return;
    const cut = cutout(source, mask, 2);
    if (!cut) {
      setError('남은 부분이 너무 적어요. 민감도를 낮추거나 [살리기]로 칠해주세요.');
      return;
    }
    setError('');
    cutRef.current = cut;
    const ratio = cut.height / cut.width;
    setSize(ratio > 1.5 && cut.height > 260 ? 'large' : ratio < 0.8 ? 'wall' : 'small');
    setPreviews({
      sticker: canvasToPng(stylizeSticker(cut, 220)),
      pixel: canvasToPng(stylizePixel(cut, 48, 4)),
      acrylic: canvasToPng(stylizeAcrylic(cut, 220)),
    });
    setStep('style');
  };

  /* ---------- 만들기 ---------- */
  const create = async (): Promise<void> => {
    const cut = cutRef.current;
    if (!cut || !consent) return;
    const info = MINIATURE_STYLE_INFO[styleId];
    if (info.price > balance) {
      onNeedCharge(info.price - balance);
      return;
    }
    setBusy(true);
    setError('');
    try {
      let image = '';
      let modelUrl: string | undefined;
      /** 3D는 서버가 직접 차감하므로 화면에서는 다시 차감하지 않습니다 */
      let chargeHere = info.price;
      if (styleId === 'figure3d') {
        if (!provider3d) throw new Error('3D 변환 서버가 연결되지 않았어요');
        const result = await provider3d({ image: await canvasToBlob(cut), name, price: info.price });
        image = result.imageUrl;
        modelUrl = result.modelUrl;
        chargeHere = 0;
        if (result.wallet) onWalletSync(result.wallet);
      } else if (styleId === 'pixel') {
        image = canvasToPng(stylizePixel(cut, size === 'large' ? 72 : 56, 4));
      } else if (styleId === 'acrylic') {
        image = canvasToPng(stylizeAcrylic(cut, size === 'large' ? 320 : 260));
      } else {
        image = canvasToPng(stylizeSticker(cut, size === 'large' ? 320 : 260));
      }
      const outcome = await onCreate({ name: name.trim() || '내 굿즈 미니어처', style: styleId, size, image, modelUrl, stand }, chargeHere);
      if (outcome === 'ok') {
        if (saveToAlbum && !pickedFromAlbum && sourceUrlRef.current) {
          try {
            onSavePhoto(await compressPhoto(sourceUrlRef.current), name.trim() || '굿즈 사진');
          } catch {
            /* 사진첩 저장 실패는 미니어처 생성에 영향 없음 */
          }
        }
        setCreatedImage(image);
        setPostTitle(name.trim() || '내 굿즈 미니어처');
        setPostPrice('');
        setStep('post');
      } else if (outcome === 'insufficient') {
        onNeedCharge(info.price - balance);
      } else {
        setError('미니어처를 저장하지 못했어요');
        onToast('저장 공간이 부족할 수 있어요');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '만들지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  const reset = (): void => {
    jobRef.current += 1;
    sourceRef.current = null;
    maskRef.current = null;
    probRef.current = null;
    setAiState('idle');
    cutRef.current = null;
    setPreviews({});
    setError('');
    setStep('pick');
  };

  const stepIndex = ['pick', 'mask', 'style', 'post', 'done'].indexOf(step);

  return (
    <div className="dk-studio">
      <ol className="dk-steps" aria-label="진행 단계">
        {['사진 고르기', '배경 지우기', '스타일·받침', '자랑 글', '완성'].map((label, index) => (
          <li key={label} className={index === stepIndex ? 'on' : index < stepIndex ? 'done' : undefined}>
            <i>{index + 1}</i>
            {label}
          </li>
        ))}
      </ol>

      {step === 'pick' ? (
        <div className="dk-studio-pick">
          <label className="dk-upload">
            <input type="file" accept="image/*" onChange={(event) => void handleFile(event.target.files?.[0])} disabled={busy} />
            <span className="ic" aria-hidden="true">
              📸
            </span>
            <b>굿즈 사진 올리기</b>
            <small>{aiAvailable ? 'AI가 굿즈 모양을 찾아 배경만 지워요. 흰 배경 쇼핑몰 사진도 괜찮아요' : '단색 배경에서 찍을수록 깔끔하게 오려져요'}</small>
          </label>
          {sampleGoodsImage ? (
            <button type="button" className="dk-btn" onClick={() => void handleSample()} disabled={busy}>
              🪄 예시 사진으로 체험하기
            </button>
          ) : null}
          {photos.length > 0 ? (
            <>
              <p className="dk-label">사진첩에서 고르기</p>
              <div className="dk-album-pick">
                {photos.slice(0, 12).map((photo) => (
                  <button key={photo.id} type="button" onClick={() => void startWith(assetUrl(assetBasePath, photo.image), photo.title, true)} disabled={busy}>
                    <img src={assetUrl(assetBasePath, photo.image)} alt={photo.title} loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <p className="dk-legal">
            직접 찍은 내 굿즈 사진만 올려주세요. 만든 미니어처는 <b>내 진열장 전시용</b>이라 선물·거래할 수 없어요. 연예인 얼굴이 크게 들어간 사진은 공식 미니어처를 이용해주세요.
          </p>
        </div>
      ) : null}

      {step === 'mask' ? (
        <div className="dk-studio-mask">
          <div className="dk-mask-canvas">
            <canvas
              ref={previewRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              aria-label="배경 지우기 미리보기. 문질러서 지우거나 살릴 수 있어요"
              className={tool === 'erase' ? 'erase' : 'restore'}
            />
            {aiState === 'working' ? (
              <div className="dk-ai-wait" role="status">
                <span className="spin" aria-hidden="true" />
                AI가 굿즈 모양을 찾고 있어요 {progress > 0 ? `${progress}%` : ''}
                <span className="dk-ai-progress" aria-hidden="true">
                  <i style={{ width: `${progress}%` }} />
                </span>
                <small>처음 한 번은 모델(약 5MB)을 받느라 조금 걸려요</small>
              </div>
            ) : null}
          </div>
          <div className="dk-mask-tools">
            {aiAvailable && !sourceHasAlpha ? (
              <div className="dk-seg" role="radiogroup" aria-label="지우는 방식">
                <button type="button" role="radio" aria-checked={method === 'ai'} className={method === 'ai' ? 'on' : undefined} onClick={() => switchMethod('ai')} disabled={aiState === 'working'}>
                  🤖 AI 자동
                </button>
                <button type="button" role="radio" aria-checked={method === 'color'} className={method === 'color' ? 'on' : undefined} onClick={() => switchMethod('color')} disabled={aiState === 'working'}>
                  🎨 배경색 기준
                </button>
              </div>
            ) : null}
            <label className="dk-range">
              <span>
                {method === 'ai' ? '지우는 강도' : '자동 지우기 민감도'} {tolerance}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={tolerance}
                disabled={aiState === 'working'}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setTolerance(value);
                  runAutoMask(value);
                }}
              />
            </label>
            <div className="dk-seg" role="radiogroup" aria-label="브러시">
              <button type="button" role="radio" aria-checked={tool === 'erase'} className={tool === 'erase' ? 'on' : undefined} onClick={() => setTool('erase')}>
                🧽 지우기
              </button>
              <button type="button" role="radio" aria-checked={tool === 'restore'} className={tool === 'restore' ? 'on' : undefined} onClick={() => setTool('restore')}>
                🖌 살리기
              </button>
            </div>
            <label className="dk-range">
              <span>브러시 크기 {brush}</span>
              <input type="range" min={4} max={48} value={brush} onChange={(event) => setBrush(Number(event.target.value))} />
            </label>
            <button type="button" className="dk-btn sm" onClick={() => runAutoMask(tolerance)} disabled={aiState === 'working'}>
              ↺ 자동으로 다시
            </button>
            <button
              type="button"
              className="dk-btn sm"
              disabled={aiState === 'working'}
              title="흰 배·흰 얼굴처럼 안쪽이 뚫린 부분을 메워요"
              onClick={() => {
                const source = sourceRef.current;
                const mask = maskRef.current;
                if (!source || !mask) return;
                const filled = fillHoles(mask, source.width, source.height);
                redraw();
                onToast(filled > 0 ? '안쪽 구멍을 메웠어요' : '메울 구멍이 없어요');
              }}
            >
              🕳 구멍 메우기
            </button>
          </div>
          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={reset}>
              다른 사진
            </button>
            <button type="button" className="dk-btn main" onClick={goStyle} disabled={aiState === 'working'}>
              다음: 스타일 고르기 →
            </button>
          </div>
        </div>
      ) : null}

      {step === 'style' ? (
        <div className="dk-studio-style">
          <div className="dk-style-grid" role="radiogroup" aria-label="미니어처 스타일">
            {(Object.keys(MINIATURE_STYLE_INFO) as MiniatureStyle[]).filter((key) => key !== 'figure3d' || provider3d).map((key) => {
              const info = MINIATURE_STYLE_INFO[key];
              const disabled = key === 'figure3d' && !provider3d;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={styleId === key}
                  disabled={disabled}
                  className={['dk-style', styleId === key ? 'on' : '', disabled ? 'off' : ''].filter(Boolean).join(' ')}
                  onClick={() => setStyleId(key)}
                >
                  <span className="pv">
                    {previews[key] ? <img src={previews[key]} alt="" className={key === 'pixel' ? 'pixelated' : undefined} /> : <span className="soon">3D</span>}
                  </span>
                  <b>{info.name}</b>
                  <small>{disabled ? '서버 연결 후 사용 가능' : info.desc}</small>
                  <Dp value={info.price} free />
                </button>
              );
            })}
          </div>

          <div className="dk-style-form">
            <label className="dk-field">
              <span>미니어처 이름</span>
              <input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} />
            </label>
            <p className="dk-label">놓을 자리</p>
            <div className="dk-chips">
              {SIZE_OPTIONS.map((option) => (
                <button key={option.id} type="button" className={size === option.id ? 'on' : undefined} onClick={() => setSize(option.id)}>
                  {option.label}
                </button>
              ))}
            </div>
            <p className="dk-label">받침 · 프레임</p>
            <div className="dk-chips">
              {STAND_OPTIONS.map((option) => (
                <button key={option.id} type="button" className={stand === option.id ? 'on' : undefined} onClick={() => setStand(option.id)} title={option.desc}>
                  {option.label}
                </button>
              ))}
            </div>
            {!pickedFromAlbum ? (
              <label className="dk-check">
                <input type="checkbox" checked={saveToAlbum} onChange={(event) => setSaveToAlbum(event.target.checked)} />
                원본 사진을 사진첩(굿즈 인증샷)에도 올리기
              </label>
            ) : null}
            <label className="dk-check must">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              직접 찍은 사진이며, 내 진열장에만 전시하는 데 동의해요
            </label>
          </div>

          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={() => setStep('mask')} disabled={busy}>
              ← 배경 다시
            </button>
            <button type="button" className="dk-btn main" onClick={() => void create()} disabled={busy || !consent}>
              {busy ? '만드는 중…' : MINIATURE_STYLE_INFO[styleId].price > 0 ? `${formatWon(MINIATURE_STYLE_INFO[styleId].price)}P로 만들기` : '무료로 만들기'}
            </button>
          </div>
        </div>
      ) : null}

      {step === 'post' ? (
        <div className="dk-studio-post">
          <div className="dk-post-hero">
            <span className={`dk-post-photo stand-${stand}`}>
              <img src={createdImage} alt="" className={styleId === 'pixel' ? 'pixelated' : undefined} />
            </span>
            <div className="dk-post-hero-tx">
              <b>한줄 자랑을 쓰면 진열장에 바로 세워드려요</b>
              <p>제목·구매처·스토리·태그를 쓰면 자랑 포토카드와 함께 덕지 갤러리로 공유할 수 있어요.</p>
            </div>
          </div>
          <label className="dk-field">
            <span>굿즈 이름</span>
            <input value={postTitle} maxLength={40} onChange={(event) => setPostTitle(event.target.value)} placeholder="예) 태권브이 50주년 35cm" />
          </label>
          <div className="dk-row wrap">
            <label className="dk-field grow">
              <span>구매처 · 시리즈</span>
              <input value={postSource} maxLength={40} onChange={(event) => setPostSource(event.target.value)} placeholder="예) siaa.kr/shop · 태권브이" />
            </label>
            <label className="dk-field grow">
              <span>가격(원)</span>
              <input value={postPrice} inputMode="numeric" maxLength={9} onChange={(event) => setPostPrice(event.target.value.replace(/[^0-9]/g, ''))} placeholder="138000" />
            </label>
          </div>
          <label className="dk-field">
            <span>한줄 자랑 스토리 ({postStory.length}/80)</span>
            <textarea rows={2} value={postStory} maxLength={80} onChange={(event) => setPostStory(event.target.value)} placeholder="예) 3종 다 샀다. 셋이 나란히 서 있으면 방이 성지가 됨." />
          </label>
          <label className="dk-field">
            <span>태그 (쉼표로 구분)</span>
            <input value={postTags} maxLength={80} onChange={(event) => setPostTags(event.target.value)} placeholder="태권브이, 50주년, 대형피규어" />
          </label>
          <label className="dk-check">
            <input type="checkbox" checked={shareGallery} onChange={(event) => setShareGallery(event.target.checked)} />
            덕지 갤러리에도 같이 올리기 (내 덕질 피드)
          </label>
          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={() => setStep('done')}>
              나중에 쓰기
            </button>
            <button
              type="button"
              className="dk-btn main"
              onClick={() => {
                const post: GoodsPost = {
                  id: `gp_${Date.now().toString(36)}`,
                  title: postTitle.trim() || name.trim() || '내 굿즈',
                  source: postSource.trim(),
                  price: Number(postPrice) || 0,
                  story: postStory.trim(),
                  tags: postTags.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
                  image: createdImage,
                  shareToGallery: shareGallery,
                  createdAt: Date.now(),
                };
                onGoodsPostCreate?.(post);
                setStep('done');
              }}
            >
              자랑 글 등록하기
            </button>
          </div>
          <p className="dk-legal">직접 찍은 내 굿즈만 올려주세요. 만든 미니어처는 거래·선물할 수 없어요.</p>
        </div>
      ) : null}

      {step === 'done' ? (
        <div className="dk-studio-done">
          <span className="burst" aria-hidden="true">
            ✨
          </span>
          <p>
            <b>{name}</b> 미니어처가 내 굿즈에 들어왔어요!
          </p>
          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={reset}>
              하나 더 만들기
            </button>
            <button
              type="button"
              className="dk-btn main"
              onClick={onPlace}
            >
              진열장에 전시하기
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p className="dk-error">{error}</p> : null}
    </div>
  );
}
