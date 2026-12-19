/* =====================================================================
   덕지 굿즈샵(siaa.kr/shop) 카탈로그 어댑터
   ---------------------------------------------------------------------
   · siaa 상품 번들(34개 상품 / 68건 등록)을 덕룸 진열장 GoodsRecord 로 바꿉니다.
   · 진열장·도감·미니어처 공방이 같은 아이템 id 를 쓰도록 `g<상품id>` 규칙을 씁니다.
   · 가격은 원화(구매가)입니다. 덕포인트(DP)는 꾸미기 재화라 굿즈 구매와 섞지 않고,
     구매 시 덕력 포인트를 적립해 주는 방식(dpRewardFor)으로 연결합니다.
   ===================================================================== */

import type { GoodsRecord, SlotKind } from './duckroomData';
import type { SiaaProduct } from './siaaGoodsSample';

/** 상품 분류 → 진열할 수 있는 자리 */
export const SIAA_SLOT_RULES: Record<string, SlotKind[]> = {
  '피규어·완구': ['floor', 'shelf'],
  레진킷: ['shelf', 'desk'],
  프라모델: ['shelf', 'desk'],
  '도서·영상': ['shelf'],
  굿즈: ['shelf', 'desk', 'wall'],
};

export const SIAA_CATEGORY_LABEL: Record<string, string> = {
  '피규어·완구': '피규어',
  레진킷: '레진킷',
  프라모델: '프라모델',
  '도서·영상': '도서·영상',
  굿즈: '굿즈',
};

/** 덕지샵 굿즈 id — `g` + 상품 번호 (예: 3513 → g3513) */
export function siiaGoodsId(productId: string): string {
  return `g${productId}`;
}

/** 진열 크기 보정 — 큰 피규어는 조금 크게, 책·프라모델은 작게 */
export function siiaScale(product: SiaaProduct): number {
  if (product.category === '피규어·완구') return product.name.includes('35cm') || product.name.includes('42cm') ? 1.08 : 0.98;
  if (product.category === '도서·영상') return 0.86;
  if (product.category === '프라모델' || product.category === '레진킷') return 0.92;
  return 0.95;
}

/** 구매 금액의 2% 덕력 포인트 적립 (1P = 1원) */
export function dpRewardFor(krw: number): number {
  return Math.floor(krw * 0.02);
}

export interface ToGoodsOptions {
  /** 구매일 (없으면 오늘) */
  purchasedAt?: string;
  /** 주문번호 접두어 — 서버 주문 id 로 바꾸세요 */
  orderPrefix?: string;
  /** 화면에 보일 한줄 자랑 기본값 */
  defaultComment?: string;
  /** 옵션 없는 상품도 1건으로 만들지 (기본 true) */
  includeBase?: boolean;
}

/**
 * 상품 목록 → GoodsRecord[].
 * 옵션이 있는 상품은 옵션마다 한 건(구매 이력 1건)으로 펼칩니다.
 * 34개 상품 → 68건이 됩니다 (옵션 없는 상품은 1건).
 */
export function toGoodsRecords(products: SiaaProduct[], options: ToGoodsOptions = {}): GoodsRecord[] {
  const {
    purchasedAt = new Date().toISOString().slice(0, 10),
    orderPrefix = 'SIAA',
    defaultComment = '',
    includeBase = true,
  } = options;
  const records: GoodsRecord[] = [];
  products.forEach((product) => {
    const slots = SIAA_SLOT_RULES[product.category] ?? ['shelf', 'desk'];
    const variants = product.options.length > 0 ? product.options : includeBase ? [{ label: product.specs[0] ?? '기본', price: product.price }] : [];
    variants.forEach((variant, index) => {
      const price = variant.price || product.price;
      records.push({
        id: siiaGoodsId(product.id),
        name: product.name,
        option: variant.label,
        series: product.series,
        price,
        quantity: 1,
        purchasedAt,
        orderNo: `${orderPrefix}-${purchasedAt.replace(/-/g, '')}-${product.id}${product.options.length > 0 ? `-${index + 1}` : ''}`,
        image: product.image,
        slots,
        comment: defaultComment,
        likes: { envy: 0, god: 0 },
        verified: true,
        scale: siiaScale(product),
      });
    });
  });
  return records;
}

/** 한 상품의 옵션 목록 (구매·자랑 글 작성 시 선택지) */
export function siiaVariantOptions(product: SiaaProduct): { label: string; price: number }[] {
  if (product.options.length > 0) return product.options;
  return [{ label: product.specs[0] ?? '기본', price: product.price }];
}

/** 시리즈 목록 (도감 필터) */
export function siiaSeries(products: SiaaProduct[]): string[] {
  return Array.from(new Set(products.map((product) => product.series)));
}

/** 카테고리별 상품 수 */
export function siiaCategoryCounts(products: SiaaProduct[]): Record<string, number> {
  return products.reduce<Record<string, number>>((acc, product) => {
    acc[product.category] = (acc[product.category] ?? 0) + 1;
    return acc;
  }, {});
}

/** 서버 계약 — 덕지샵 구매 내역을 덕룸에 넘길 때의 모양 */
export interface DuckjiGoodsPurchase {
  goodsId: string;
  orderNo: string;
  name: string;
  option: string;
  series: string;
  price: number;
  quantity: number;
  purchasedAt: string;
  image: string;
  /** 서버가 계산한 적립 덕력 포인트 */
  dpReward: number;
}

/** 구매 내역 → GoodsRecord (서버 응답을 화면 모양으로) */
export function purchaseToGoods(purchase: DuckjiGoodsPurchase): GoodsRecord {
  const category = purchase.series === '태권브이' ? '피규어·완구' : '굿즈';
  return {
    id: purchase.goodsId,
    name: purchase.name,
    option: purchase.option,
    series: purchase.series,
    price: purchase.price,
    quantity: purchase.quantity,
    purchasedAt: purchase.purchasedAt,
    orderNo: purchase.orderNo,
    image: purchase.image,
    slots: SIAA_SLOT_RULES[category] ?? ['shelf', 'desk'],
    comment: '',
    likes: { envy: 0, god: 0 },
    verified: true,
  };
}
