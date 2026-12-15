/* ==========================================================================
   덕지 광클 티켓팅 — gameData.ts
   공연·좌석·등급·게임방법·가상 랭킹 데이터 (원작 data.js 이식)
   ========================================================================== */
import type {
  Concert,
  GradeSpec,
  GuideStep,
  RankingEntry,
  SeatSection,
  SeatSectionKey,
  Verdict,
} from './types';

/**
 * 오늘의 가상 공연 3종 — v2: 난이도 차이를 크게 벌렸다.
 *   보통(★★)  : 입문용. 대기열 짧고 포도알이 천천히 사라지며 보안문자가 깨끗하다.
 *   극상(★★★★): 포도알이 2~3개씩 한꺼번에 사라지고, 대기열 멈춤이 잦고, 동시 클릭 이선좌가 있다.
 *   헬(★★★★★) : 서버시계 오차(버튼이 바뀌는 순간을 봐야 함), 동시 클릭 이선좌 22%, 일그러진 보안문자.
 * 점수 보정 (difficulty − 3) × 3 → 보통 −3 · 극상 +3 · 헬 +6, DP 보정 (difficulty − 3) × 40.
 */
export const CONCERTS: Concert[] = [
  {
    id: 'world-tour',
    badge: 'TODAY 08:20',
    kicker: '2026 DUCKJI WORLD TOUR',
    title: '덕지 & 덕순 슈퍼 콘서트',
    sub: '덕지 · 덕순 │ 150분 │ 만 7세 이상',
    date: '2026.12.31 (목) 20:00',
    venue: '덕지 아레나 · 성수',
    price: 'VIP 198,000원',
    priceFull: 'VIP 198,000 / R 143,000 / S 99,000 / 시야제한 77,000',
    difficulty: 2,
    diffLabel: '보통',
    heat: '입문 추천 · 대기 2,400명',
    queueBase: 2400,
    posters: ['duckji.png', 'ducksoon.png'],
    accent: '#f59e0b',
    steal: 420,
    seatTime: 14,
    capTime: 18,
    queueTimeout: 18000,
    tagline: '천상계 최고 인기 커플의 3년 만의 합동 콘서트',
    rules: {
      openJitterMs: 0,
      freezeGap: [3200, 4400],
      freezeMs: 380,
      tapPower: 1.25,
      stealBurst: [1, 1],
      raceLoss: 0,
      captchaNoise: 1,
      traits: ['포도알이 천천히 사라져요', '대기열 멈춤 거의 없음', '깨끗한 보안문자 · 18초'],
    },
  },
  {
    id: 'heaven-rock',
    badge: 'TODAY 08:20',
    kicker: 'CHEON-SANG-GYE ROCK FESTIVAL',
    title: '천상계 락페스티벌 2026',
    sub: '덕킹 · 11지신 올스타 │ 240분 │ 만 12세 이상',
    date: '2026.12.28 (월) 18:00',
    venue: '천상계 스카이돔',
    price: 'VIP 176,000원',
    priceFull: 'VIP 176,000 / R 132,000 / S 88,000 / 시야제한 66,000',
    difficulty: 4,
    diffLabel: '극상',
    heat: '던지면 뭐든 매진 · 대기 4,200명',
    queueBase: 4200,
    posters: ['duckking.png'],
    accent: '#c084fc',
    steal: 230,
    seatTime: 10,
    capTime: 14,
    queueTimeout: 15000,
    tagline: '덕크라운 4인방과 11지신이 한 무대에',
    rules: {
      openJitterMs: 0,
      freezeGap: [1700, 2600],
      freezeMs: 650,
      tapPower: 1,
      stealBurst: [1, 3],
      raceLoss: 0.1,
      captchaNoise: 2,
      traits: ['포도알 2~3개 동시 증발', '대기열 멈춤 잦음', '동시 클릭 이선좌 10%'],
    },
  },
  {
    id: 'duckyong-solo',
    badge: 'TODAY 08:20',
    kicker: 'THE GOLDEN SCALE',
    title: '수호황룡 덕용 단독 내한',
    sub: '덕용 │ 120분 │ 전석 지정석',
    date: '2026.12.24 (목) 19:30',
    venue: '올림픽 체조경기장',
    price: 'VIP 220,000원',
    priceFull: 'VIP 220,000 / R 165,000 / S 110,000 / 시야제한 88,000',
    difficulty: 5,
    diffLabel: '헬',
    heat: '서버 터짐 예상 · 대기 5,600명',
    queueBase: 5600,
    posters: ['duckyong.png'],
    accent: '#fbbf24',
    steal: 170,
    seatTime: 8,
    capTime: 12,
    queueTimeout: 13500,
    tagline: '황금 비늘의 주인, 첫 단독 내한',
    rules: {
      openJitterMs: 450,
      freezeGap: [1300, 2100],
      freezeMs: 800,
      tapPower: 0.85,
      stealBurst: [2, 3],
      raceLoss: 0.22,
      captchaNoise: 3,
      traits: ['서버시계 오차 — 시계 말고 버튼을 보세요', '동시 클릭 이선좌 22%', '일그러진 보안문자 · 12초'],
    },
  },
];

/** 좌석 배치 — 합계 110석 (VIP 20 · R 24 · S 42 · 시야제한 24) */
export const SEAT_SECTIONS: SeatSection[] = [
  { key: 'VIP', label: 'VIP석', note: '보라 포도알', rows: 2, cols: 10, cls: 'vip', grade: 4 },
  { key: 'R', label: 'R석', note: '골드', rows: 2, cols: 12, cls: 'r', grade: 3 },
  { key: 'S', label: 'S석', note: '블루', rows: 3, cols: 14, cls: 's', grade: 2 },
  { key: 'VIEW', label: '시야제한', note: '기둥 있음', rows: 2, cols: 12, cls: 'view', grade: 1 },
];

/** 구역 → 게이트 문자 */
export const ZONE_LETTER: Record<SeatSectionKey, string> = {
  VIP: 'A',
  R: 'B',
  S: 'C',
  VIEW: 'D',
};

/** 구역 한글 라벨 */
export const SECTION_LABEL: Record<SeatSectionKey, string> = {
  VIP: 'VIP석',
  R: 'R석',
  S: 'S석',
  VIEW: '시야제한석',
};

/** 등급표 */
export const GRADES: GradeSpec[] = [
  {
    key: 'S',
    className: 'g-S',
    title: '신이 내린 금손',
    cond: 'VIP석 · 실수 없이 · 20초 이내',
    sample: 'VIP A구역 1열 7번',
  },
  { key: 'A', className: 'g-A', title: '포도알 사냥꾼', cond: 'VIP 또는 R석 · 27초 이내', sample: 'VIP B구역 2열 3번' },
  {
    key: 'B',
    className: 'g-B',
    title: '피켓팅 승리자',
    cond: 'R석 · 34초 이내 · 실수 1회까지',
    sample: 'R석 C구역 5열 11번',
  },
  {
    key: 'C',
    className: 'g-C',
    title: 'R석도 감사합니다',
    cond: 'S석 · 이선좌 2회 · 시야제한 구제',
    sample: 'S석 3층 8열 2번',
  },
  { key: 'F', className: 'g-F', title: '이선좌 멸망', cond: '좌석 확보 실패 · 보안문자 실패', sample: '예매 실패 (매진)' },
];

/** 결과 문구 — 실패 사유별 문구 포함 */
export const VERDICTS: Record<string, Verdict> = {
  S: {
    headline: '신이 내린 금손',
    desc: '포도알이 사라지기 전에 손이 먼저 도착했습니다. 이 정도면 전설의 그 손입니다.',
  },
  A: {
    headline: '포도알 사냥꾼',
    desc: 'VIP석을 냉큼 채갔습니다. 옆자리 덕후들이 부러워하는 손을 가졌네요.',
  },
  B: {
    headline: '피켓팅 승리자',
    desc: '분명 누군가는 이 좌석을 놓쳤습니다. 오늘의 승자는 당신.',
  },
  C: {
    headline: 'R석도 감사합니다',
    desc: 'VIP은 놓쳤지만 무대는 보입니다. 이것도 90%의 덕후보다 빠른 겁니다.',
  },
  F: {
    headline: '이선좌 멸망',
    desc: '회색만 남았습니다. 오늘의 티켓팅은 여기까지. 다음 오픈은 내일 08:20입니다.',
  },
  'F-view': {
    headline: '시야제한석 구제',
    desc: '기둥이 무대를 가리지만 티켓은 있습니다. 일단 입장 성공, 그 자체로 승리입니다.',
  },
  'F-seatmiss': {
    headline: '이선좌 멸망',
    desc: '두 번의 이선좌에 3층 끝자리로 밀렸습니다. 예매 번호는 있어요, 일단.',
  },
  'F-seattime': {
    headline: '좌석 선택 시간 초과',
    desc: '남아 있던 포도알까지 전부 사라졌습니다. 0.2초가 아쉬운 날이었습니다.',
  },
  'F-queue': {
    headline: '대기열 이탈',
    desc: '대기열이 닫혔습니다. 새로고침이라도 누르셨나요? 다음 판은 진짜 08:20에 열립니다.',
  },
  'F-captcha': {
    headline: '안심예매 실패',
    desc: '보안문자가 시간을 먹었습니다. 손이 아니라 눈이 아쉬운 판이었습니다.',
  },
};

/** 보안문자 문자셋 — 헷갈리는 O, I, L, 0, 1 제외 */
export const CAPTCHA_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** 보안문자 자릿수 */
export const CAPTCHA_LENGTH = 6;

/** 게임 방법 — 5단계 */
export const GUIDE_STEPS: GuideStep[] = [
  {
    n: '01',
    title: '오픈 시각, 00.00을 맞춰라',
    body: '화면 위 <b>덕지 서버시계</b>가 59 → 00으로 넘어가는 순간이 예매 오픈입니다. 그때 빨간 <b>예매하기</b>가 금색으로 바뀝니다. 그 순간을 누르세요. 반응속도는 <b>0.01초</b> 단위로 기록됩니다.',
    warn: '오픈 전에 누르면 부정클릭으로 3초 딜레이. 헬 난이도는 서버시계에 오차가 있어서, 시계가 00이 돼도 버튼이 바뀔 때까지 기다려야 합니다.',
    icon: 'clock',
  },
  {
    n: '02',
    title: '대기열은 화면을 두드려 뚫는다',
    body: '<b>내 앞 대기자 수천 명.</b> 화면을 빠르게 탭할수록 대기열이 당겨집니다(PC 는 스페이스바 연타). 중간중간 대기열이 멈추는데, 멈춘 동안 탭은 소용없어요. 순서가 끝나면 입장 게이트가 열립니다.',
    warn: '새로고침 버튼은 자살행위입니다. 누르는 즉시 대기열이 다시 쌓이고 2초가 날아갑니다.',
    icon: 'queue',
  },
  {
    n: '03',
    title: '포도알은 보라색이 전부다',
    body: '무대가 위쪽, 관객석이 아래쪽입니다. <b>보라색 VIP 포도알</b>은 1초에 몇 개씩 회색(이선좌)으로 식어갑니다. 아직 보라빛인 좌석 하나를 냉큼 탭하세요. 잡히면 <b>초록불</b>이 켜집니다.',
    warn: '회색 좌석을 누르면 「이미 선택된 좌석입니다」. 극상 · 헬은 보라 좌석을 눌러도 동시 클릭에 질 수 있어요. 두 번 뜨면 3층 시야제한석으로 밀리고, 제한시간(8~14초) 안에 못 고르면 매진입니다.',
    icon: 'seat',
  },
  {
    n: '04',
    title: '삐뚤빼뚤 보안문자, 6자리',
    body: '안심예매 화면에 뜬 <b>영문·숫자 6자리</b>를 키패드로 입력합니다. 6자를 채우면 자동 제출. 헷갈리는 <b>O · I · L · 0 · 1</b>은 나오지 않습니다.',
    warn: '틀리면 문제가 새로 바뀌고 3초가 사라집니다. 제한시간은 보통 18초 · 극상 14초 · 헬 12초.',
    icon: 'captcha',
  },
  {
    n: '05',
    title: '티켓을 받아라, 등급은 손이 결정한다',
    body: '결과는 <b>좌석 등급 + 총 소요 시간 + 실수 횟수</b>로 매겨집니다. S부터 F까지 다섯 등급, 기록은 저장되고 랭킹에 쌓입니다. 티켓은 이미지로 저장해 자랑할 수 있습니다.',
    warn: 'F는 매진입니다. 다시 도전하면 새 공연이 열립니다. 한 판 30초, 손가락만 있으면 됩니다.',
    icon: 'ticket',
  },
];

/** 실전 팁 */
export const TIPS: string[] = [
  '시계의 시·분은 보지 마세요. <b>마지막 두 자리(초)</b>가 59에서 00으로 넘어가는 순간만 보면 됩니다.',
  '오픈 0.5초 전부터 손가락을 버튼 위에 띄워 두세요. <b>누르지는 말고</b>, 닿기만 하게.',
  '대기열에서 새로고침은 금지. <b>탭만 미친 듯이.</b> 화면 아무 데나 눌러도 됩니다.',
  '포도알은 <b>가장 밝게 깜빡이는 것</b>부터. 회색으로 변하는 중인 좌석은 이미 남의 것입니다.',
  '이선좌가 떠도 당황하지 말고 <b>바로 옆 좌석</b>. 0.3초면 충분합니다.',
  '보안문자는 <b>한 글자씩 또박또박</b>. 오타로 문제가 바뀌면 3초가 사라지는 게 더 아깝습니다.',
  '어려운 공연일수록 <b>난이도 보너스</b>가 붙습니다 (보통 −3 · 극상 +3 · 헬 +6점). 헬에서 S를 받으면 랭킹 1위도 노려볼 만합니다.',
  '헬 난이도의 서버시계는 <b>믿지 마세요.</b> 00.00이 돼도 버튼이 빨갛게 바뀌는 순간이 진짜 오픈입니다.',
  'PC 에서는 <b>스페이스바</b>로 예매하기 · 대기열 연타를 할 수 있어요. 보안문자는 키보드로 바로 입력됩니다.',
];

/** 단계별 안내 문구 (화면 하단 stage-tip) */
export const STAGE_TIPS: Partial<Record<'clock' | 'queue' | 'seat' | 'captcha', string>> = {
  clock:
    '<b>오픈 00.00을 노리세요.</b> 버튼이 빨갛게 바뀌는 순간이 오픈입니다. 미리 누르면 3초 딜레이. PC 는 스페이스바.',
  queue:
    '<b>화면을 연타하세요.</b> 탭할 때마다 대기열이 조금씩 당겨집니다. 새로고침 버튼만은 꼭 참으세요.',
  seat: '<b>보라색 VIP 포도알</b>을 노리세요. 회색은 이미 남의 자리입니다. 두 번 놓치면 3층으로 밀립니다.',
  captcha: '<b>6자리를 정확하게.</b> 한 글자만 틀려도 문제가 새로 바뀌고 3초가 사라집니다.',
};

/** 단계 이름 (스테퍼 / 레일) */
export const STEP_NAMES = ['광클', '대기열', '좌석', '보안문자', '발권'] as const;

/** 티커 문구 */
export const TICKER_LINES: string[] = [
  '🔥 2026 덕지 월드투어 — 오픈 3초 전석 매진 예상',
  '🐉 수호황룡 덕용 내한 — 대기열 5,000명 돌파',
  '⚡ 오픈 전 클릭은 부정클릭, 3초 딜레이',
  '🍇 헬 난이도 VIP 포도알은 1초에 8개씩 사라집니다',
  '⏱ 헬 난이도 서버시계는 최대 0.45초 오차 — 버튼을 보세요',
];

/** 금손 기운 별점별 문구 */
export const LUCK_LINES: Record<number, string> = {
  5: '오늘은 00.00초에 손이 먼저 갑니다. VIP 포도알이 기다리고 있어요.',
  4: '좋은 날입니다. 대기열이 유독 순해서 3초 안에 뚫릴지도.',
  3: '무난한 날. 이선좌만 피하면 R석까지는 잡힙니다.',
  2: '조금 미끄러운 날. 새로고침 버튼만은 꼭 참으세요.',
  1: '손이 무거운 날입니다. 대신 침착하게, 이선좌만 피하면 됩니다.',
};

/** 가상 랭킹 (NPC) — externalRankings 를 넘기면 사용되지 않습니다 */
export const RIVALS: RankingEntry[] = [
  { id: 'npc-1', name: '포도알장인', grade: 'S', score: 96, totalMs: 10840, seat: 'VIP A구역 1열 4번' },
  { id: 'npc-2', name: '덕순♡광클', grade: 'S', score: 93, totalMs: 11920, seat: 'VIP A구역 1열 9번' },
  { id: 'npc-3', name: '이선좌헌터', grade: 'A', score: 88, totalMs: 14310, seat: 'VIP A구역 2열 3번' },
  { id: 'npc-4', name: '손가락이골드', grade: 'A', score: 84, totalMs: 16880, seat: 'R석 B구역 1열 6번' },
  { id: 'npc-5', name: '08시20분', grade: 'A', score: 81.5, totalMs: 19240, seat: 'R석 B구역 3열 12번' },
  { id: 'npc-6', name: '성수덕후', grade: 'B', score: 76, totalMs: 20910, seat: 'R석 C구역 2열 2번' },
  { id: 'npc-7', name: '새로고침금지', grade: 'B', score: 72.5, totalMs: 23880, seat: 'S석 C구역 6열 8번' },
  { id: 'npc-8', name: '티켓팅3년차', grade: 'B', score: 68, totalMs: 26740, seat: 'S석 C구역 9열 1번' },
  { id: 'npc-9', name: '기둥뒤1열', grade: 'C', score: 61, totalMs: 31220, seat: '시야제한 D구역 1열 5번' },
  { id: 'npc-10', name: '매크로아님', grade: 'C', score: 55, totalMs: 36110, seat: '시야제한 D구역 2열 11번' },
];

/** localStorage 키 (persistProgress=true 일 때만 사용) */
export const STORAGE_KEYS = {
  runPrefix: 'duckji_ticketing_ranking.run.',
  best: 'duckji_ticketing_best',
  sound: 'duckji_ticketing_sound',
} as const;

/** 공연 id 로 찾기 */
export function findConcert(id: string | undefined): Concert {
  if (!id) return CONCERTS[0];
  return CONCERTS.find((c) => c.id === id) ?? CONCERTS[0];
}
