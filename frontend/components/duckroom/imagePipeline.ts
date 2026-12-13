/* =====================================================================
   굿즈 사진 → 미니어처 이미지 파이프라인 (브라우저 캔버스만 사용)
   ---------------------------------------------------------------------
   1) loadToCanvas   : 사진을 불러와 긴 변 기준으로 줄임
   2) AI 누끼        : aiCutout.ts (U²-Net) 확률 지도 → maskFromProbability  ← 기본
      autoMask       : 색 기준 배경 제거 (테두리 색 학습 → 플러드필) ← AI를 못 쓸 때 대체
                       흰 배경 위 흰 피규어는 몸통까지 지워지므로 기본으로 쓰지 않음
                       투명 PNG는 원래 알파를 그대로 씀
   3) paintMask      : 손 브러시로 지우기/살리기
   4) cutout         : 마스크 적용 + 여백 자르기
   5) stylize*       : 스티커 / 도트 / 아크릴 스탠드
   · 모든 함수는 클릭 핸들러 안에서만 호출합니다 (SSR에서 실행되지 않음).
   · 서버 누끼(SAM 등)를 쓰려면 autoMask 대신 서버가 준 PNG를 cutout 결과로 쓰면 됩니다.
   ===================================================================== */

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function ctx2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas 2d context를 만들 수 없어요');
  return ctx;
}

/* ------------------------------ 1. 불러오기 ------------------------------ */

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 불러오지 못했어요'));
    img.src = src;
  });
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('파일을 읽지 못했어요'));
    reader.readAsDataURL(file);
  });
}

/** 이미지(파일 data URL 또는 같은 출처 URL)를 긴 변 maxSide 이하 캔버스로 */
export async function loadToCanvas(src: string, maxSide = 640): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(src);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = makeCanvas(img.naturalWidth * scale, img.naturalHeight * scale);
  const ctx = ctx2d(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** 사진첩 저장용 JPEG 압축 */
export async function compressPhoto(src: string, maxSide = 960, quality = 0.84): Promise<string> {
  const canvas = await loadToCanvas(src, maxSide);
  const out = makeCanvas(canvas.width, canvas.height);
  const ctx = ctx2d(out);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);
  return out.toDataURL('image/jpeg', quality);
}

/* ------------------------------ 2. 자동 누끼 ------------------------------ */

function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  // redmean 근사 — 사람 눈에 가까운 RGB 거리
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((((512 + rm) * dr * dr) >> 8) + 4 * dg * dg + (((767 - rm) * db * db) >> 8));
}

/** 테두리 색을 최대 4개 대표색으로 묶기 (간단한 k-means) */
function borderPalette(data: Uint8ClampedArray, width: number, rect: CropRect): number[][] {
  const samples: number[][] = [];
  const push = (x: number, y: number): void => {
    const i = (y * width + x) * 4;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  };
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.w - 1;
  const y1 = rect.y + rect.h - 1;
  for (let x = x0; x <= x1; x += 2) {
    push(x, y0);
    push(x, y1);
  }
  /* 세로 변은 가로 변과 비슷한 비중이 되도록 더 촘촘히 (그라데이션 배경 대응) */
  const stepY = Math.max(1, Math.round((y1 - y0) / Math.max(1, (x1 - x0) / 2)));
  for (let y = y0; y <= y1; y += stepY) {
    push(x0, y);
    push(x1, y);
  }
  if (samples.length === 0) return [[255, 255, 255]];

  const k = Math.min(6, samples.length);
  const centers = Array.from({ length: k }, (_, index) => samples[Math.floor((index * samples.length) / k)].slice());
  for (let iter = 0; iter < 8; iter += 1) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    samples.forEach((s) => {
      let best = 0;
      let bestDist = Infinity;
      centers.forEach((c, index) => {
        const d = colorDistance(s[0], s[1], s[2], c[0], c[1], c[2]);
        if (d < bestDist) {
          bestDist = d;
          best = index;
        }
      });
      sums[best][0] += s[0];
      sums[best][1] += s[1];
      sums[best][2] += s[2];
      sums[best][3] += 1;
    });
    sums.forEach((sum, index) => {
      if (sum[3] > 0) centers[index] = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
    });
  }
  return centers;
}

/** 원래부터 투명 배경인 이미지인지 */
function hasTransparency(data: Uint8ClampedArray): boolean {
  let transparent = 0;
  const total = data.length / 4;
  for (let i = 3; i < data.length; i += 16) if (data[i] < 24) transparent += 1;
  return transparent / (total / 4) > 0.04;
}

/** 전경 연결요소 중 큰 덩어리만 남기기 (작은 잡티 제거) */
function keepMainComponents(mask: Uint8Array, width: number, height: number): void {
  const labels = new Int32Array(width * height);
  const sizes: number[] = [0];
  const queue = new Int32Array(width * height);
  let label = 0;
  for (let start = 0; start < mask.length; start += 1) {
    if (mask[start] === 0 || labels[start] !== 0) continue;
    label += 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = label;
    let size = 0;
    while (head < tail) {
      const index = queue[head++];
      size += 1;
      const x = index % width;
      const y = (index / width) | 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const n = ny * width + nx;
          if (mask[n] !== 0 && labels[n] === 0) {
            labels[n] = label;
            queue[tail++] = n;
          }
        }
      }
    }
    sizes.push(size);
  }
  if (label <= 1) return;
  const biggest = Math.max(...sizes);
  const keep = sizes.map((size) => size >= biggest * 0.12);
  for (let i = 0; i < mask.length; i += 1) if (mask[i] !== 0 && !keep[labels[i]]) mask[i] = 0;
}

function morph(mask: Uint8Array, width: number, height: number, dilate: boolean): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      let v = dilate ? 0 : 255;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = Math.min(width - 1, Math.max(0, x + dx));
          const ny = Math.min(height - 1, Math.max(0, y + dy));
          const m = mask[ny * width + nx];
          v = dilate ? Math.max(v, m) : Math.min(v, m);
        }
      }
      out[i] = v;
    }
  }
  return out;
}

/**
 * 배경 자동 제거 → 0~255 알파 마스크.
 * @param tolerance 0~100 (클수록 배경을 넓게 지움)
 * @param crop 이 사각형 밖은 무조건 배경
 */
export function autoMask(canvas: HTMLCanvasElement, tolerance: number, crop?: CropRect): Uint8Array {
  const { width, height } = canvas;
  const data = ctx2d(canvas).getImageData(0, 0, width, height).data;
  const rect: CropRect = crop
    ? {
        x: Math.max(0, Math.round(crop.x)),
        y: Math.max(0, Math.round(crop.y)),
        w: Math.max(2, Math.min(width - Math.round(crop.x), Math.round(crop.w))),
        h: Math.max(2, Math.min(height - Math.round(crop.y), Math.round(crop.h))),
      }
    : { x: 0, y: 0, w: width, h: height };

  const mask = new Uint8Array(width * height);
  const inRect = (x: number, y: number): boolean => x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h;

  /* 투명 PNG는 알파를 그대로 */
  if (hasTransparency(data)) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x;
        mask[i] = inRect(x, y) ? data[i * 4 + 3] : 0;
      }
    }
    return mask;
  }

  const centers = borderPalette(data, width, rect);
  const t = Math.max(0, Math.min(100, tolerance)) / 100;
  const threshold = 12 + t * 150;

  /* 같은 줄의 왼쪽·오른쪽 끝 색 (위아래 2줄 평균) — 벽→책상처럼 위아래로 바뀌는 배경 대응 */
  const rowColor = (side: 'l' | 'r'): Float32Array => {
    const out = new Float32Array(height * 3);
    for (let y = rect.y; y < rect.y + rect.h; y += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let dy = -2; dy <= 2; dy += 1) {
        const yy = Math.min(rect.y + rect.h - 1, Math.max(rect.y, y + dy));
        for (let dx = 0; dx < 3; dx += 1) {
          const xx = side === 'l' ? rect.x + dx : rect.x + rect.w - 1 - dx;
          const o = (yy * width + xx) * 4;
          r += data[o];
          g += data[o + 1];
          b += data[o + 2];
          n += 1;
        }
      }
      out[y * 3] = r / n;
      out[y * 3 + 1] = g / n;
      out[y * 3 + 2] = b / n;
    }
    return out;
  };
  const leftRow = rowColor('l');
  const rightRow = rowColor('r');

  const isBackgroundLike = (index: number): boolean => {
    const o = index * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    for (const c of centers) {
      if (colorDistance(r, g, b, c[0], c[1], c[2]) < threshold) return true;
    }
    const y = (index / width) | 0;
    const x = index % width;
    const k = y * 3;
    const f = rect.w > 1 ? (x - rect.x) / (rect.w - 1) : 0;
    const rowThreshold = threshold * 0.8;
    if (colorDistance(r, g, b, leftRow[k], leftRow[k + 1], leftRow[k + 2]) < rowThreshold) return true;
    if (colorDistance(r, g, b, rightRow[k], rightRow[k + 1], rightRow[k + 2]) < rowThreshold) return true;
    const lr = leftRow[k] + (rightRow[k] - leftRow[k]) * f;
    const lg = leftRow[k + 1] + (rightRow[k + 1] - leftRow[k + 1]) * f;
    const lb = leftRow[k + 2] + (rightRow[k + 2] - leftRow[k + 2]) * f;
    return colorDistance(r, g, b, lr, lg, lb) < rowThreshold;
  };

  /* 테두리에서 시작해 배경 같은 픽셀로만 번지기 */
  const background = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  const seed = (x: number, y: number): void => {
    const i = y * width + x;
    if (background[i] === 0 && isBackgroundLike(i)) {
      background[i] = 1;
      queue[tail++] = i;
    }
  };
  for (let x = rect.x; x < rect.x + rect.w; x += 1) {
    seed(x, rect.y);
    seed(x, rect.y + rect.h - 1);
  }
  for (let y = rect.y; y < rect.y + rect.h; y += 1) {
    seed(rect.x, y);
    seed(rect.x + rect.w - 1, y);
  }
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = (index / width) | 0;
    const neighbors = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (!inRect(nx, ny)) continue;
      const n = ny * width + nx;
      if (background[n] === 0 && isBackgroundLike(n)) {
        background[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  /* 물체에 둘러싸인 배경 구멍(팔과 몸 사이 등) — 배경색과 아주 가까운 덩어리만 제거 */
  const strict = threshold * 0.55;
  const strictLike = (index: number): boolean => {
    const o = index * 4;
    for (const c of centers) {
      if (colorDistance(data[o], data[o + 1], data[o + 2], c[0], c[1], c[2]) < strict) return true;
    }
    return false;
  };
  const visited = new Uint8Array(width * height);
  const minHole = Math.max(24, Math.round((rect.w * rect.h) / 1500));
  for (let start = 0; start < background.length; start += 1) {
    if (background[start] !== 0 || visited[start] !== 0) continue;
    const sx = start % width;
    const sy = (start / width) | 0;
    if (!inRect(sx, sy) || !strictLike(start)) continue;
    let h2 = 0;
    let t2 = 0;
    queue[t2++] = start;
    visited[start] = 1;
    while (h2 < t2) {
      const index = queue[h2++];
      const x = index % width;
      const y = (index / width) | 0;
      const around = [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ];
      for (const [nx, ny] of around) {
        if (!inRect(nx, ny)) continue;
        const n = ny * width + nx;
        if (visited[n] === 0 && background[n] === 0 && strictLike(n)) {
          visited[n] = 1;
          queue[t2++] = n;
        }
      }
    }
    if (t2 >= minHole) for (let q = 0; q < t2; q += 1) background[queue[q]] = 1;
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      mask[i] = inRect(x, y) && background[i] === 0 ? 255 : 0;
    }
  }

  /* 잡티 정리: 열림(침식→팽창) + 큰 덩어리만 */
  let cleaned = morph(morph(mask, width, height, false), width, height, true);
  keepMainComponents(cleaned, width, height);
  /* 가장자리 1px 부드럽게 */
  cleaned = feather(cleaned, width, height);
  return cleaned;
}

/**
 * 물체 안쪽에 갇힌 구멍(배경과 안 이어진 투명 영역)을 메웁니다.
 * 흰 배경 사진의 흰 배·흰 얼굴처럼 AI도 배경으로 착각한 부분을 한 번에 살릴 때 씁니다.
 * @returns 메운 픽셀 수
 */
export function fillHoles(mask: Uint8Array, width: number, height: number): number {
  const outside = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (i: number): void => {
    if (outside[i] || mask[i] >= 128) return;
    outside[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (stack.length > 0) {
    const i = stack.pop() as number;
    const x = i % width;
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
    if (i >= width) push(i - width);
    if (i < width * (height - 1)) push(i + width);
  }
  let filled = 0;
  for (let i = 0; i < mask.length; i += 1) {
    if (!outside[i] && mask[i] < 255) {
      if (mask[i] < 128) filled += 1;
      mask[i] = 255;
    }
  }
  return filled;
}

/** 이미 투명 배경인 PNG인지 (그러면 AI 없이 알파를 그대로 씀) */
export function hasAlphaChannel(canvas: HTMLCanvasElement): boolean {
  const data = ctx2d(canvas).getImageData(0, 0, canvas.width, canvas.height).data;
  return hasTransparency(data);
}

/**
 * AI 확률 지도(0~1) → 알파 마스크.
 * @param tolerance 0~100 — 클수록 애매한 부분을 더 지움 (50 = 기본)
 */
export function maskFromProbability(prob: Float32Array, width: number, height: number, tolerance: number, crop?: CropRect): Uint8Array {
  const t = 0.25 + (Math.max(0, Math.min(100, tolerance)) / 100) * 0.5;
  const lo = t - 0.06;
  const mask = new Uint8Array(width * height);
  const x0 = crop ? Math.max(0, Math.round(crop.x)) : 0;
  const y0 = crop ? Math.max(0, Math.round(crop.y)) : 0;
  const x1 = crop ? Math.min(width, Math.round(crop.x + crop.w)) : width;
  const y1 = crop ? Math.min(height, Math.round(crop.y + crop.h)) : height;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = y * width + x;
      const a = (prob[i] - lo) / 0.12;
      mask[i] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
    }
  }
  /* 큰 덩어리만 남기기 — 반 넘게 보이는 픽셀 기준 */
  const solid = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i += 1) solid[i] = mask[i] >= 128 ? 255 : 0;
  keepMainComponents(solid, width, height);
  for (let i = 0; i < mask.length; i += 1) {
    if (solid[i] === 0 && mask[i] >= 128) mask[i] = 0;
  }
  /* 덩어리에서 떨어진 옅은 픽셀 정리 */
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] > 0 && mask[i] < 128) {
      const x = i % width;
      const y = (i / width) | 0;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < width && ny < height && solid[ny * width + nx] !== 0) {
            near = true;
            break;
          }
        }
      }
      if (!near) mask[i] = 0;
    }
  }
  return feather(mask, width, height);
}

function feather(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          sum += mask[ny * width + nx];
          count += 1;
        }
      }
      out[y * width + x] = Math.round(sum / count);
    }
  }
  return out;
}

/* ------------------------------ 3. 브러시 ------------------------------ */

/** 원형 브러시로 마스크 칠하기 (value 255 = 살리기, 0 = 지우기) */
export function paintMask(mask: Uint8Array, width: number, height: number, cx: number, cy: number, radius: number, value: 0 | 255): void {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(width - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(height - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) mask[y * width + x] = value;
    }
  }
}

/** 두 점 사이를 브러시로 이어 칠하기 (빠르게 문질러도 끊기지 않게) */
export function paintStroke(
  mask: Uint8Array,
  width: number,
  height: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
  value: 0 | 255,
): void {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius / 2)));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    paintMask(mask, width, height, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, radius, value);
  }
}

/** 미리보기: 원본 위에 지워질 부분을 체크무늬처럼 어둡게 */
export function renderMaskPreview(source: HTMLCanvasElement, mask: Uint8Array, target: HTMLCanvasElement): void {
  target.width = source.width;
  target.height = source.height;
  const ctx = ctx2d(target);
  const src = ctx2d(source).getImageData(0, 0, source.width, source.height);
  const out = ctx.createImageData(source.width, source.height);
  for (let i = 0; i < mask.length; i += 1) {
    const o = i * 4;
    const x = i % source.width;
    const y = (i / source.width) | 0;
    const checker = ((x >> 3) + (y >> 3)) % 2 === 0 ? 236 : 214;
    const a = mask[i] / 255;
    out.data[o] = Math.round(src.data[o] * a + checker * (1 - a) * 0.9);
    out.data[o + 1] = Math.round(src.data[o + 1] * a + checker * (1 - a) * 0.86);
    out.data[o + 2] = Math.round(src.data[o + 2] * a + checker * (1 - a) * 0.95);
    out.data[o + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}

/* ------------------------------ 4. 오려내기 ------------------------------ */

/** 마스크를 알파로 적용하고 내용 둘레만 남겨 자릅니다. 내용이 거의 없으면 null */
export function cutout(source: HTMLCanvasElement, mask: Uint8Array, pad = 2): HTMLCanvasElement | null {
  const { width, height } = source;
  const img = ctx2d(source).getImageData(0, 0, width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const a = Math.min(img.data[i * 4 + 3], mask[i]);
      img.data[i * 4 + 3] = a;
      if (a > 24) {
        count += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (count < (width * height) / 400 || maxX < 0) return null;
  const full = makeCanvas(width, height);
  ctx2d(full).putImageData(img, 0, 0);
  const w = maxX - minX + 1 + pad * 2;
  const h = maxY - minY + 1 + pad * 2;
  const out = makeCanvas(w, h);
  ctx2d(out).drawImage(full, minX - pad, minY - pad, w, h, 0, 0, w, h);
  return out;
}

/* ------------------------------ 5. 스타일 ------------------------------ */

/** 실루엣(단색) 캔버스 */
function silhouette(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const out = makeCanvas(source.width, source.height);
  const ctx = ctx2d(out);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, out.width, out.height);
  return out;
}

/** 실루엣을 원형으로 찍어 테두리 만들기 */
function stampOutline(ctx: CanvasRenderingContext2D, shape: HTMLCanvasElement, ox: number, oy: number, radius: number): void {
  const steps = Math.max(16, Math.round(radius * 5));
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    ctx.drawImage(shape, ox + Math.cos(angle) * radius, oy + Math.sin(angle) * radius);
  }
  ctx.drawImage(shape, ox, oy);
}

function fitHeight(source: HTMLCanvasElement, maxHeight: number): HTMLCanvasElement {
  if (source.height <= maxHeight) return source;
  const scale = maxHeight / source.height;
  const out = makeCanvas(source.width * scale, maxHeight);
  const ctx = ctx2d(out);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out;
}

/** 스티커 — 흰 테두리 + 얇은 진한 외곽선 */
export function stylizeSticker(cut: HTMLCanvasElement, maxHeight = 300): HTMLCanvasElement {
  const base = fitHeight(cut, maxHeight - 20);
  const white = 6;
  const pad = white + 3;
  const out = makeCanvas(base.width + pad * 2, base.height + pad * 2);
  const ctx = ctx2d(out);
  stampOutline(ctx, silhouette(base, 'rgba(60,30,80,0.55)'), pad, pad, white + 1.6);
  stampOutline(ctx, silhouette(base, '#ffffff'), pad, pad, white);
  ctx.drawImage(base, pad, pad);
  return out;
}

/** 도트 미니어처 — 작게 줄이고 색을 단계화한 뒤 픽셀 외곽선, 정수배 확대 */
export function stylizePixel(cut: HTMLCanvasElement, pixelHeight = 64, scale = 4): HTMLCanvasElement {
  const h = pixelHeight;
  const w = Math.max(4, Math.round((cut.width / cut.height) * h));
  const small = makeCanvas(w, h);
  const sctx = ctx2d(small);
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(cut, 0, 0, w, h);
  const img = sctx.getImageData(0, 0, w, h);
  const levels = 6;
  const step = 255 / (levels - 1);
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 110) {
      img.data[i + 3] = 0;
      continue;
    }
    img.data[i + 3] = 255;
    // 채도 살짝 올리기
    const r = img.data[i];
    const g = img.data[i + 1];
    const b = img.data[i + 2];
    const avg = (r + g + b) / 3;
    const boost = 1.25;
    const nr = Math.max(0, Math.min(255, avg + (r - avg) * boost));
    const ng = Math.max(0, Math.min(255, avg + (g - avg) * boost));
    const nb = Math.max(0, Math.min(255, avg + (b - avg) * boost));
    img.data[i] = Math.round(nr / step) * step;
    img.data[i + 1] = Math.round(ng / step) * step;
    img.data[i + 2] = Math.round(nb / step) * step;
  }
  /* 1px 외곽선 (캔버스 1px 확장) */
  const ow = w + 2;
  const oh = h + 2;
  const outlined = makeCanvas(ow, oh);
  const octx = ctx2d(outlined);
  const out = octx.createImageData(ow, oh);
  const opaque = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && img.data[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < oh; y += 1) {
    for (let x = 0; x < ow; x += 1) {
      const sx = x - 1;
      const sy = y - 1;
      const o = (y * ow + x) * 4;
      if (opaque(sx, sy)) {
        const si = (sy * w + sx) * 4;
        out.data[o] = img.data[si];
        out.data[o + 1] = img.data[si + 1];
        out.data[o + 2] = img.data[si + 2];
        out.data[o + 3] = 255;
      } else if (opaque(sx + 1, sy) || opaque(sx - 1, sy) || opaque(sx, sy + 1) || opaque(sx, sy - 1)) {
        out.data[o] = 42;
        out.data[o + 1] = 22;
        out.data[o + 2] = 58;
        out.data[o + 3] = 255;
      }
    }
  }
  octx.putImageData(out, 0, 0);
  const big = makeCanvas(ow * scale, oh * scale);
  const bctx = ctx2d(big);
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(outlined, 0, 0, big.width, big.height);
  return big;
}

/** 아크릴 스탠드 — 투명 테두리 + 받침대 */
export function stylizeAcrylic(cut: HTMLCanvasElement, maxHeight = 300): HTMLCanvasElement {
  const base = fitHeight(cut, maxHeight - 40);
  const border = 7;
  const pad = border + 2;
  const standH = Math.max(14, Math.round(base.height * 0.09));
  const bodyW = base.width + pad * 2;
  const standW = Math.max(56, Math.round(bodyW * 0.78));
  const width = Math.max(bodyW, standW) + 8;
  const height = base.height + pad * 2 + standH;
  const out = makeCanvas(width, height);
  const ctx = ctx2d(out);
  const ox = (width - bodyW) / 2 + pad;
  const oy = pad;

  /* 아크릴 판 (반투명 테두리) */
  stampOutline(ctx, silhouette(base, 'rgba(150,190,235,0.55)'), ox, oy, border + 1.2);
  stampOutline(ctx, silhouette(base, 'rgba(235,246,255,0.75)'), ox, oy, border);
  ctx.drawImage(base, ox, oy);

  /* 반사광 */
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const shine = ctx.createLinearGradient(0, 0, width, height);
  shine.addColorStop(0, 'rgba(255,255,255,0.28)');
  shine.addColorStop(0.35, 'rgba(255,255,255,0)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, width, height - standH);
  ctx.restore();

  /* 받침대 */
  const sx = (width - standW) / 2;
  const sy = height - standH - 1;
  const grad = ctx.createLinearGradient(0, sy, 0, sy + standH);
  grad.addColorStop(0, 'rgba(235,245,255,0.92)');
  grad.addColorStop(1, 'rgba(170,200,235,0.85)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(110,140,190,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const r = standH / 2;
  ctx.moveTo(sx + r, sy);
  ctx.lineTo(sx + standW - r, sy);
  ctx.quadraticCurveTo(sx + standW, sy, sx + standW, sy + r);
  ctx.quadraticCurveTo(sx + standW, sy + standH, sx + standW - r, sy + standH);
  ctx.lineTo(sx + r, sy + standH);
  ctx.quadraticCurveTo(sx, sy + standH, sx, sy + r);
  ctx.quadraticCurveTo(sx, sy, sx + r, sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(sx + r, sy + 2, standW - r * 2, 2);
  ctx.fillStyle = 'rgba(90,120,170,0.55)';
  ctx.fillRect(width / 2 - standW * 0.18, sy + standH * 0.35, standW * 0.36, 3);
  return out;
}

export function canvasToPng(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png');
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('이미지 변환 실패'))), 'image/png');
  });
}
