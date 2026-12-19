/* =====================================================================
   AI 누끼 — 브라우저 안에서 U²-Net(u2netp, 4.6MB, Apache-2.0) 실행
   ---------------------------------------------------------------------
   · 흰 배경 위 흰색·은색 피규어처럼 "배경색과 물체색이 같은" 사진도
     물체 모양을 보고 오려냅니다. (색 기준 방식은 이런 사진에서 몸통을 지워버림)
   · onnxruntime-web(MIT)은 처음 쓸 때만 불러옵니다(동적 import).
   · 필요한 파일
       1) 모델   : {modelUrl}            예) /duckroom-ai/u2netp.onnx
       2) 런타임 : {wasmBaseUrl}ort-wasm-simd-threaded.wasm
                   (node_modules/onnxruntime-web/dist 에서 복사하거나 CDN 사용)
   · 결과는 0~1 확률 지도(Float32Array, 원본 캔버스 크기)입니다.
     mask로 바꾸는 일은 imagePipeline.maskFromProbability 가 합니다.
   ===================================================================== */

export interface AiCutoutOptions {
  /** u2netp.onnx 주소 */
  modelUrl: string;
  /** ort-wasm-simd-threaded.wasm 이 있는 폴더 주소 (끝에 / 포함) */
  wasmBaseUrl: string;
  /** 모델 파일 SHA-256(hex). 주면 받은 파일이 다르면 쓰지 않음 (CDN에서 받을 때 권장) */
  modelSha256?: string;
}

/** rembg 공식 배포 u2netp.onnx 의 SHA-256 */
export const U2NETP_SHA256 = '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8';

/** 서버 누끼(BiRefNet·rembg 등) — 흰색=물체인 마스크 PNG 주소(또는 data URL)를 돌려주세요 */
export type MiniatureSegmentProvider = (input: { image: Blob; width: number; height: number }) => Promise<{ maskUrl: string }>;

const INPUT = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

type OrtModule = typeof import('onnxruntime-web/wasm');
type Session = Awaited<ReturnType<OrtModule['InferenceSession']['create']>>;

let ortPromise: Promise<OrtModule> | null = null;
const sessions = new Map<string, Promise<Session>>();

function loadOrt(wasmBaseUrl: string): Promise<OrtModule> {
  if (!ortPromise) {
    const modName = ['onnxruntime-web', 'wasm'].join('/');
    ortPromise = (import(/* webpackIgnore: true */ modName) as Promise<OrtModule>).then((ort) => {
      /* .wasm 파일만 지정 — 자바스크립트 쪽 런타임은 번들에 들어 있음 */
      ort.env.wasm.wasmPaths = { wasm: `${wasmBaseUrl}ort-wasm-simd-threaded.wasm` };
      /* SharedArrayBuffer(교차 출처 격리)가 없는 일반 페이지에서도 돌도록 단일 스레드 */
      ort.env.wasm.numThreads = 1;
      ort.env.logLevel = 'error';
      return ort;
    });
    ortPromise.catch(() => {
      ortPromise = null;
    });
  }
  return ortPromise;
}

function loadSession(options: AiCutoutOptions): Promise<Session> {
  const key = `${options.wasmBaseUrl}|${options.modelUrl}`;
  let session = sessions.get(key);
  if (!session) {
    session = loadOrt(options.wasmBaseUrl).then(async (ort) => {
      const response = await fetch(options.modelUrl);
      if (!response.ok) throw new Error(`AI 모델을 받지 못했어요 (${response.status})`);
      const buffer = await response.arrayBuffer();
      if (options.modelSha256) {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
        const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
        if (hex !== options.modelSha256.toLowerCase()) throw new Error('AI 모델 파일이 예상과 달라요');
      }
      return ort.InferenceSession.create(new Uint8Array(buffer), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    });
    sessions.set(key, session);
    session.catch(() => sessions.delete(key));
  }
  return session;
}

/** 미리 받아두기 (사진을 고르는 동안 호출하면 기다림이 줄어요) */
export function preloadAiCutout(options: AiCutoutOptions): void {
  void loadSession(options).catch(() => undefined);
}

/** 작은 확률 지도(sw×sh)를 큰 캔버스 크기로 양선형 보간 */
function upsample(src: Float32Array, sw: number, sh: number, width: number, height: number): Float32Array {
  const out = new Float32Array(width * height);
  const sx = sw / width;
  const sy = sh / height;
  for (let y = 0; y < height; y += 1) {
    const fy = Math.max(0, (y + 0.5) * sy - 0.5);
    const y0 = Math.min(sh - 1, Math.floor(fy));
    const y1 = Math.min(sh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < width; x += 1) {
      const fx = Math.max(0, (x + 0.5) * sx - 0.5);
      const x0 = Math.min(sw - 1, Math.floor(fx));
      const x1 = Math.min(sw - 1, x0 + 1);
      const tx = fx - x0;
      const a = src[y0 * sw + x0] + (src[y0 * sw + x1] - src[y0 * sw + x0]) * tx;
      const b = src[y1 * sw + x0] + (src[y1 * sw + x1] - src[y1 * sw + x0]) * tx;
      out[y * width + x] = a + (b - a) * ty;
    }
  }
  return out;
}

/** 브라우저 안에서 물체 확률 지도 계산 */
export async function predictForeground(source: HTMLCanvasElement, options: AiCutoutOptions): Promise<Float32Array> {
  const [ort, session] = await Promise.all([loadOrt(options.wasmBaseUrl), loadSession(options)]);

  const small = document.createElement('canvas');
  small.width = INPUT;
  small.height = INPUT;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas 2d context를 만들 수 없어요');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, INPUT, INPUT);
  const pixels = ctx.getImageData(0, 0, INPUT, INPUT).data;

  const plane = INPUT * INPUT;
  const input = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i += 1) {
    input[i] = (pixels[i * 4] / 255 - MEAN[0]) / STD[0];
    input[plane + i] = (pixels[i * 4 + 1] / 255 - MEAN[1]) / STD[1];
    input[plane * 2 + i] = (pixels[i * 4 + 2] / 255 - MEAN[2]) / STD[2];
  }
  const tensor = new ort.Tensor('float32', input, [1, 3, INPUT, INPUT]);
  const result = await session.run({ [session.inputNames[0]]: tensor });
  const raw = result[session.outputNames[0]].data as Float32Array;

  /* rembg와 같은 방식: 최소~최대를 0~1로 펴기 */
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < plane; i += 1) {
    if (raw[i] < min) min = raw[i];
    if (raw[i] > max) max = raw[i];
  }
  const range = max - min || 1;
  const normalized = new Float32Array(plane);
  for (let i = 0; i < plane; i += 1) normalized[i] = (raw[i] - min) / range;
  return upsample(normalized, INPUT, INPUT, source.width, source.height);
}

/** 서버가 돌려준 마스크 PNG → 확률 지도 */
export async function probabilityFromMaskUrl(maskUrl: string, width: number, height: number): Promise<Float32Array> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('마스크를 불러오지 못했어요'));
    el.src = maskUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas 2d context를 만들 수 없어요');
  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const out = new Float32Array(width * height);
  /* 알파가 있는 PNG면 알파, 아니면 밝기 */
  let hasAlpha = false;
  for (let i = 3; i < data.length; i += 64) {
    if (data[i] < 250) {
      hasAlpha = true;
      break;
    }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = (hasAlpha ? data[i * 4 + 3] : data[i * 4]) / 255;
  return out;
}
