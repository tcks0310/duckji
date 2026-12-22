export const GALLERY_SHIPPING_FEE_DP: number = 0
export const GALLERY_RETURN_DAYS = 7

export const GALLERY_SHIPPING_NOTICE: string[] = [
  "작품 금액은 덕지 포인트(DP)로 결제해요. 1 DP = 1원이에요.",
  GALLERY_SHIPPING_FEE_DP ? `배송비는 ${GALLERY_SHIPPING_FEE_DP.toLocaleString()} DP 예요.` : "배송비는 무료예요.",
  "결제하면 덕지가 작품을 배송지로 보내요. 발송되면 마이페이지 주문 내역에서 송장 번호를 볼 수 있어요.",
  "발송 전 취소는 고객센터로 문의해 주세요. 취소하면 결제한 DP 가 그대로 돌아와요.",
  `작품을 받은 날부터 ${GALLERY_RETURN_DAYS}일 이내에 교환·반품(환불)을 요청할 수 있어요. 받은 작품이 설명과 다르면 받은 날부터 3개월, 그 사실을 안 날부터 30일 이내에 요청할 수 있어요.`,
  "이용자의 책임으로 작품이 훼손되었거나 사용으로 가치가 크게 줄어든 경우에는 교환·반품이 어려워요.",
]
