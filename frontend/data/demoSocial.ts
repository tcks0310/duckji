/* =====================================================================
   소셜 데모 데이터 — 덕메 · 덕메 한마디 · 방명록 · 다이어리 · 사진첩 · 선물
   실제 서비스에서는 같은 모양의 서버 데이터를 props로 넘기세요.
   ===================================================================== */

import type {
  BegRecord,
  DiaryEntry,
  GiftRecord,
  GuestbookEntry,
  IlchonFriend,
  IlchonRequest,
  IlchonReview,
  LedgerEntry,
  PhotoRecord,
} from './duckroomData';

const at = (month: number, day: number, hour = 12, minute = 0): number => Date.UTC(2026, month - 1, day, hour - 9, minute);

export const DEMO_FRIENDS: IlchonFriend[] = [
  {
    id: 'u_ducksoon',
    name: '덕순',
    handle: '@ducksoon',
    ilchonName: '덕메',
    myIlchonName: '덕메',
    look: {
      body: 'body_cream',
      eyes: 'eyes_smile',
      mouth: 'mouth_basic',
      cheek: 'cheek_blush',
      hat: 'hat_hanbok',
      outfit: 'outfit_hanbok',
      shoes: 'shoes_sneakers',
      glasses: 'glasses_none',
      hand: 'hand_fan',
      effect: 'effect_none',
      aura: 'aura_none',
      title: 'title_none',
    },
    statusText: '구름방 리모델링 완료 ☁️',
    room: {
      wallpaperId: 'gallery',
      floorId: 'marble',
      showroom: {
        bays: [
          { cabinet: 'glass', items: ['c_ducksoon', 'c_siren', 'c_peter', 'g994', 'g1384', null, 'g2471', null, null, null, null, null] },
          { cabinet: 'stage', items: ['c_duckji', 'g3513', 'g2890'] },
          { cabinet: 'acrylic', items: ['c_arc', null, 'c_grimo', null, null, 'c_clow', null, null, null, null, null, null, null, null, null, null, null, null, null, null] },
        ],
        light: 'led',
        ledColor: '#ff86c4',
      },
    },
    since: '2026-09-02',
  },
  {
    id: 'u_blaze',
    name: '블레이즈',
    handle: '@blaze_1gil',
    ilchonName: '불꽃형',
    myIlchonName: '막내',
    look: {
      body: 'body_black',
      eyes: 'eyes_dot',
      mouth: 'mouth_grin',
      cheek: 'cheek_none',
      hat: 'hat_crown',
      outfit: 'outfit_suit',
      shoes: 'shoes_loafer',
      glasses: 'glasses_sun',
      hand: 'hand_egg',
      effect: 'effect_flame',
      aura: 'aura_ember',
      title: 'title_none',
    },
    statusText: '지하계 아지트 오픈. 오락기 대기중',
    room: {
      wallpaperId: 'night',
      floorId: 'black',
      showroom: {
        bays: [
          { cabinet: 'black', items: ['c_blaze', 'c_nox', 'c_grimo', 'c_clow', null, 'g3125', 'g2471', null, null, null, 'g1384', null] },
          { cabinet: 'pedestal', items: ['c_kraken'] },
          { cabinet: 'black', items: ['g2890', null, null, 'g994', null, null, null, null, null, null, null, null] },
        ],
        light: 'rgb',
        ledColor: '#ff4d6d',
      },
    },
    since: '2026-11-08',
  },
  {
    id: 'u_clow',
    name: '클로우',
    handle: '@clow8',
    ilchonName: '냥이',
    myIlchonName: '집사',
    look: {
      body: 'body_mint',
      eyes: 'eyes_wink',
      mouth: 'mouth_tongue',
      cheek: 'cheek_heart',
      hat: 'hat_cat',
      outfit: 'outfit_hoodie',
      shoes: 'shoes_slipper',
      glasses: 'glasses_none',
      hand: 'hand_icecream',
      effect: 'effect_notes',
      aura: 'aura_petal',
      title: 'title_none',
    },
    statusText: '8길 수문장 출근 완료',
    room: {
      wallpaperId: 'walnut',
      floorId: 'marble',
      showroom: {
        bays: [
          { cabinet: 'wood', items: ['c_clow', null, 'c_duckji', null, 'g2471', null, null, 'g3125', null] },
          { cabinet: 'pedestal', items: ['g594'] },
        ],
        light: 'spot',
        ledColor: '#ffd15c',
        labels: true,
      },
    },
    since: '2026-12-02',
  },
];

export const DEMO_ILCHON_REQUESTS: IlchonRequest[] = [
  {
    id: 'req_1',
    fromName: '성수동덕후',
    fromHandle: '@seongsu_otaku',
    look: {
      body: 'body_choco',
      eyes: 'eyes_star',
      mouth: 'mouth_o',
      cheek: 'cheek_pink',
      hat: 'hat_beanie',
      outfit: 'outfit_cheer',
      shoes: 'shoes_boots',
      glasses: 'glasses_round',
      hand: 'hand_flag',
      effect: 'effect_none',
      aura: 'aura_none',
      title: 'title_none',
    },
    theirNameForMe: '태권브이 선생님',
    myNameForThem: '성수 제자',
    message: '태권브이 3종 보고 반했습니다. 덕메 맺어주세요!',
    at: at(12, 13, 10, 20),
  },
];

export const DEMO_ILCHON_REVIEWS: IlchonReview[] = [
  { id: 'rv_1', fromName: '덕순', ilchonName: '덕메', text: '진열장 또 바뀌었네 ㅋㅋ 태권브이 3종은 반칙이지', at: at(12, 13, 9), relativeLabel: '1시간 전' },
  { id: 'rv_2', fromName: '블레이즈', ilchonName: '불꽃형', text: '막내 진열장 구경 왔다. 조명 좀 바꿔라 ㅋㅋ', at: at(12, 12, 22), relativeLabel: '어제' },
  { id: 'rv_3', fromName: '클로우', ilchonName: '냥이', text: '집사 덕캐 응원봉 어디서 샀어?? 나도 사줘', at: at(12, 11, 18), relativeLabel: '2일 전' },
];

export const DEMO_GUESTBOOK: GuestbookEntry[] = [
  {
    id: 'gb_demo_1',
    name: '덕순',
    ilchonName: '덕메',
    text: '오빠 방 또 바뀌었네 ㅋㅋ 태권브이 3종은 좀 심하다;;\n다음엔 나도 한 자리 줘!',
    createdAt: at(12, 13, 9, 50),
    relativeLabel: '10분 전',
    look: DEMO_FRIENDS[0].look,
    reply: { text: '덕메 자리는 선반 1단 가운데 예약해둠 ㅎㅎ', at: at(12, 13, 10, 0) },
  },
  {
    id: 'gb_demo_2',
    name: '클로우',
    ilchonName: '냥이',
    text: '그 거북선 어디서 산 거야… 나도 갖고 싶다',
    createdAt: at(12, 13, 8),
    relativeLabel: '2시간 전',
    look: DEMO_FRIENDS[2].look,
  },
  {
    id: 'gb_demo_3',
    name: '블레이즈',
    ilchonName: '불꽃형',
    text: '(비밀글) 다음 주 순례길 1길 같이 가자. 황금알 하나 더 따야 함',
    createdAt: at(12, 12, 21),
    relativeLabel: '어제',
    look: DEMO_FRIENDS[1].look,
    secret: true,
  },
  {
    id: 'gb_demo_4',
    name: '성수동덕후',
    text: '덕메 신청 보냈어요~ 저도 태권브이 모으는 중입니다',
    createdAt: at(12, 10, 15),
    relativeLabel: '3일 전',
    look: DEMO_ILCHON_REQUESTS[0].look,
  },
];

export const DEMO_DIARY: DiaryEntry[] = [
  {
    id: 'dy_1',
    date: '2026-12-13',
    mood: '😆',
    weather: '☀️',
    text: '복각판 우뢰매 도착. 하나는 뜯고 하나는 모셨다. 덕룸 선반 2단 왼쪽이 드디어 찼다.',
    visibility: 'all',
    createdAt: at(12, 13, 11),
  },
  {
    id: 'dy_2',
    date: '2026-12-06',
    mood: '🥰',
    weather: '🌙',
    text: '펭수 무드등 켜놓고 BGM 틀어놓으니 진짜 2005년 덕룸 같다.',
    visibility: 'ilchon',
    createdAt: at(12, 6, 23),
  },
  {
    id: 'dy_3',
    date: '2026-12-02',
    mood: '🤩',
    weather: '❄️',
    text: '8길 클로우 황금알 획득! 수문장 피규어도 같이 해금됨. 이제 3개 남았다.',
    visibility: 'all',
    createdAt: at(12, 2, 19),
  },
  {
    id: 'dy_4',
    date: '2026-11-20',
    mood: '😌',
    weather: '☁️',
    text: '독고탁 3종 세트. 웃고 있는 얼굴 보니까 그냥 좋다.',
    visibility: 'me',
    createdAt: at(11, 20, 20),
  },
];

export const DEMO_PHOTOS: PhotoRecord[] = [
  {
    id: 'ph_1',
    title: '태권브이 3종 집결',
    caption: '50주년 기념으로 셋 다 들였다. 메탈릭이 제일 번쩍임.',
    folder: '굿즈 인증샷',
    image: 'goods/g3513.png',
    createdAt: at(11, 2, 20),
    comments: [{ id: 'pc_1', name: '덕순', text: '반칙이야 이건', at: at(11, 2, 21) }],
  },
  {
    id: 'ph_2',
    title: '거북선 언박싱',
    caption: '레진 디테일 미쳤다',
    folder: '굿즈 인증샷',
    image: 'goods/g2005.png',
    createdAt: at(9, 14, 19),
    comments: [],
  },
  {
    id: 'ph_3',
    title: '펭수 무드등',
    caption: '밤에 켜두는 용',
    folder: '굿즈 인증샷',
    image: 'goods/g1384.png',
    createdAt: at(12, 6, 23),
    comments: [],
  },
  {
    id: 'ph_4',
    title: '1길 블레이즈 황금알',
    caption: '덕지순례길 첫 황금알!',
    folder: '덕지순례',
    image: 'chars/blaze.png',
    createdAt: at(11, 8, 15),
    comments: [{ id: 'pc_2', name: '블레이즈', text: '내 알 잘 부탁한다', at: at(11, 8, 16) }],
  },
  {
    id: 'ph_5',
    title: '8길 클로우',
    caption: '마지막 코스는 고양이였다',
    folder: '덕지순례',
    image: 'chars/clow.png',
    createdAt: at(12, 2, 18),
    comments: [],
  },
  {
    id: 'ph_6',
    title: '덕순이랑 성수 나들이',
    caption: '부채 들고 포즈',
    folder: '일상',
    image: 'chars/ducksoon.png',
    createdAt: at(10, 3, 14),
    comments: [],
  },
];

export const PHOTO_FOLDERS = ['굿즈 인증샷', '덕지순례', '일상'];

export const DEMO_GIFTS: GiftRecord[] = [
  { id: 'gf_1', itemId: 'av:hand_lightstick', direction: 'in', counterpart: '덕순', message: '덕메 생일 축하해! 응원봉 들고 다녀 🎉', at: at(12, 1, 0) },
];

export const DEMO_BEGS: BegRecord[] = [
  {
    id: 'bg_1',
    itemId: 'av:hat_cat',
    direction: 'in',
    counterpart: '클로우',
    counterpartId: 'u_clow',
    message: '집사~ 고양이 귀 하나만 ㅠㅠ',
    at: at(12, 12, 13),
    status: 'pending',
  },
];

/** 데모 원장 — 오래된 순서로 적고, 잔액은 자동 계산해 최신순으로 내보냅니다. */
const LEDGER_OPS: Omit<LedgerEntry, 'balanceAfter'>[] = [
  { id: 'lg_01', at: at(11, 20, 20), type: 'charge', amount: 10000, memo: '덕포인트 충전 10,000원' },
  { id: 'lg_02', at: at(11, 20, 20), type: 'bonus', amount: 300, memo: '충전 보너스 (+3%)' },
  { id: 'lg_03', at: at(11, 20, 21), type: 'purchase', amount: -1200, memo: '덕캐 · 덕지 빨간 캡', ref: 'av:hat_cap' },
  { id: 'lg_04', at: at(11, 20, 21), type: 'purchase', amount: -2000, memo: '덕캐 · 덕지 #8 저지', ref: 'av:outfit_jersey' },
  { id: 'lg_05', at: at(11, 21, 9), type: 'purchase', amount: -900, memo: '덕캐 · 빨간 운동화', ref: 'av:shoes_sneakers' },
  { id: 'lg_06', at: at(11, 25, 22), type: 'purchase', amount: -3000, memo: '진열장 · 유리 장식장', ref: 'cb:glass' },
  { id: 'lg_07', at: at(11, 25, 22), type: 'purchase', amount: -3000, memo: '조명 · 웜 다운라이트', ref: 'lt:warm' },
  { id: 'lg_08', at: at(11, 30, 19), type: 'charge', amount: 5000, memo: '덕포인트 충전 5,000원' },
  { id: 'lg_08b', at: at(11, 30, 19), type: 'charge', amount: 1000, memo: '덕포인트 충전 1,000원' },
  { id: 'lg_09', at: at(12, 1, 0), type: 'gift_receive', amount: 0, memo: '덕순님이 보낸 선물 · 덕지 응원봉', ref: 'av:hand_lightstick' },
  { id: 'lg_10', at: at(12, 3, 20), type: 'purchase', amount: -700, memo: '덕캐 · 하트 뿅', ref: 'av:eyes_heart' },
  { id: 'lg_11', at: at(12, 3, 20), type: 'purchase', amount: -800, memo: '덕캐 · 선글라스', ref: 'av:glasses_sun' },
  { id: 'lg_12', at: at(12, 6, 21), type: 'purchase', amount: -500, memo: 'BGM · 성수동 골목길', ref: 'bgm:seongsu' },
  { id: 'lg_13', at: at(12, 8, 18), type: 'purchase', amount: -500, memo: '말풍선 · 뭉게구름', ref: 'bb:cloud' },
];

function buildLedger(ops: Omit<LedgerEntry, 'balanceAfter'>[]): LedgerEntry[] {
  let balance = 0;
  return ops
    .map((op) => {
      balance += op.amount;
      return { ...op, balanceAfter: balance };
    })
    .reverse();
}

export const DEMO_LEDGER: LedgerEntry[] = buildLedger(LEDGER_OPS);

/** 데모 잔액 = 원장의 마지막 잔액 (3,700P) */
export const DEMO_BALANCE: number = DEMO_LEDGER.length > 0 ? DEMO_LEDGER[0].balanceAfter : 0;
