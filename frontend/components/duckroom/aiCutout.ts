/* =====================================================================
   AI 누끼 어댑터 (onnxruntime-web 미설치 환경에서도 빌드·실행 안전)
   - 브라우저 내장 배경색 기준 누끼·구멍 메우기·브러시 도구로 자동 폴백
   ===================================================================== */

export interface AiCutoutOptions {
  modelUrl: string;
  wasmBaseUrl: string;
  modelSha256?: string;
}

export const U2NETP_SHA256 = '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8';

export type MiniatureSegmentProvider = (input: { image: Blob; width: number; height: number }) => Promise<{ maskUrl: string }>;

export function preloadAiCutout(_options: AiCutoutOptions): Promise<void> {
  return Promise.resolve();
}

export async function predictForeground(
  _source: HTMLCanvasElement,
  _options: AiCutoutOptions
): Promise<Float32Array> {
  throw new Error('배경색 기준 누끼 모드로 자동 전환됩니다.');
}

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
