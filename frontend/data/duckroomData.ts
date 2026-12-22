/* =====================================================================
   덕룸 DUCKROOM — 데이터 계약서 (타입 · 방 구조 · 데모 데이터 · 유틸)
   ---------------------------------------------------------------------
   · 화면이 다루는 모든 데이터의 타입이 여기 있습니다.
   · 실제 서비스에서는 DEMO_* 대신 DB/API 응답을 <DuckroomPage /> props로 넘기세요.
   · 상점·아바타·소셜 데모 데이터는 같은 폴더의 다른 파일에 나눠 두었습니다.
       - avatarCatalog.ts : 덕캐 파츠 카탈로그
       - shopCatalog.ts   : 선물가게 상품 · 충전 상품 · BGM · 스킨 · 말풍선
       - demoSocial.ts    : 덕메 · 덕메 한마디 · 방명록 · 다이어리 · 사진첩 데모
   ===================================================================== */

/* ------------------------------ 기본 타입 ------------------------------ */

/** 방 안 자리의 종류 (벽 / 선반 / 책상 / 바닥) */
export type SlotKind = 'wall' | 'shelf' | 'desk' | 'floor';

/** 방에 놓이는 아이템 분류 (구매 굿즈 / 소품 / 캐릭터 피규어 / 내가 만든 미니어처 / 레벨 뱃지) */
export type ItemKind = 'goods' | 'decor' | 'char' | 'mini' | 'badge';

/** 덕룸 메뉴 */
/** 덕룸 메뉴 탭 (진열장·굿즈·덕캐·덕질 일기·사진·방명록·관리) */
export type TabId = 'home' | 'badges' | 'goods' | 'avatar' | 'diary' | 'photos' | 'guest' | 'admin';

/** 지금 화면을 보는 사람 — 방 주인 / 방문자(덕메·손님) */
export type ViewerMode = 'owner' | 'visitor';

/** 굿즈 자랑 리액션 종류 (부럽다 / 갓생덕후) */
export type LikeKind = 'envy' | 'god';

/** (구버전) 자리 배치: slotId -> itemId — 지금은 RoomLayout으로 자동 변환해 씁니다 */
export type SlotPlacement = Record<string, string | undefined>;

/**
 * 진열장 자유 배치 — 아이소메트릭 방 안 위치.
 * x·y는 방 상자 기준 % (아이템의 "아래 가운데" 발 밑 점), 배열 순서 = 겹침 순서(뒤 → 앞)
 */
export interface PlacedItem {
  /** 카탈로그 아이템 id (덕캐는 '__minimi') */
  id: string;
  x: number;
  y: number;
  /** 크기 배율 (기본 1, 0.6~1.8) */
  s?: number;
  /** 좌우 뒤집기 */
  f?: boolean;
}
export type RoomLayout = PlacedItem[];

/** 방 안 덕캐 자리 id */
export const MINIMI_ITEM_ID = '__minimi';

/** 벽지 + 바닥 조합 */
export interface RoomSkin {
  wallpaperId: string;
  floorId: string;
}

/** 방 안 좌표(%). x·y는 아이템의 "아래 가운데" 기준점입니다. */
export interface RoomSlot {
  id: string;
  kind: SlotKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

/** 진열장 안 덕캐가 서는 자리(%) — x·y는 발 밑 가운데 */
export interface MinimiAnchor {
  x: number;
  y: number;
  /** 방 높이 대비 덕캐 키(%) */
  h: number;
}

export interface WallpaperDef {
  id: string;
  name: string;
  desc: string;
  /** DuckroomPage.css 에 정의된 배경 클래스명 */
  className: string;
  season?: SeasonalKey;
}

export interface FloorDef {
  id: string;
  name: string;
  desc: string;
  className: string;
  season?: SeasonalKey;
}

/** 굿즈샵 구매 이력 1건 = 방에 전시할 수 있는 자랑템 1종 */
export interface GoodsRecord {
  id: string;
  name: string;
  /** 옵션/사양 한 줄 */
  option: string;
  /** 시리즈명 */
  series: string;
  /** 표시용 구매가(원) */
  price: number;
  quantity: number;
  /** 구매일 (YYYY-MM-DD) */
  purchasedAt: string;
  /** 주문번호 — 정품 인증의 근거. 서버 값만 신뢰하세요. */
  orderNo: string;
  /** 이미지 파일명 (assetBasePath/goods/ 아래) 또는 전체 URL */
  image: string;
  /** 놓을 수 있는 자리 종류 */
  slots: SlotKind[];
  /** 방 주인이 쓴 한 줄 자랑 (기본값) */
  comment: string;
  /** 리액션 기본 카운트 (DB의 실제 카운트로 교체) */
  likes: { envy: number; god: number };
  /** 구매 인증 표시 여부 (기본 true) */
  verified?: boolean;
  /** 방 안에서 크기 보정 (기본 1) */
  scale?: number;
}

export interface CharacterRecord {
  id: string;
  name: string;
  /** 이미지 파일명 (assetBasePath/chars/ 아래) */
  image: string;
  /** 슬롯 대비 크기 보정값 */
  scale: number;
}

/** 방 꾸미기 소품 — 그림은 components/duckroom/DecorArtwork.tsx 에서 id로 그립니다. */
export interface DecorRecord {
  id: string;
  name: string;
  slots: SlotKind[];
  scale?: number;
}

/** 렌더링용 통합 카탈로그 아이템 */
export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  slots: SlotKind[];
  scale: number;
  /** 완성된 이미지 경로 (goods · char · mini) */
  image?: string;
  /** 표시용 가격 (goods) */
  price?: number;
}

/** 굿즈 도감의 미보유(잠금) 항목 */
export interface LockedCollectionItem {
  id: string;
  name: string;
  price: number;
}

/** 8황금알 수문장 배지 */
export interface GoldEggRecord {
  id: string;
  name: string;
  acquired: boolean;
  acquiredAt?: string;
}

export interface StampRecord {
  id: string;
  name: string;
  stamped: boolean;
}

export interface PilgrimageProgress {
  total: number;
  done: number;
  stamps: StampRecord[];
  note?: string;
}

export interface DuckroomOwner {
  name: string;
  handle: string;
  /** (구버전 호환) 덕캐 대신 쓰던 캐릭터 이미지 */
  characterImage: string;
  level: number;
  /** 오늘의 기분 (프로필 상단 굵은 글씨) */
  statusTitle: string;
  /** 오늘의 한마디 — 진열장 말풍선에도 뜹니다 */
  statusText: string;
  friends: number;
  /** (구버전 호환) 덕포인트 잔액 — wallet prop이 있으면 그쪽이 우선 */
  dp: number;
  /** 프로필 소개글 (여러 줄) */
  intro?: string;
  /** 덕룸 연 날 (YYYY-MM-DD) */
  openedAt?: string;
  /** 최애 시리즈 (프로필에 표시) */
  favorite?: string;
}

export interface VisitCounts {
  today: number;
  total: number;
}

export interface LikeState {
  envy: number;
  god: number;
  /** 내가 누른 리액션: 'e' | 'g' | 'eg' | '' */
  mine: string;
}

export function hasLiked(state: LikeState, kind: LikeKind): boolean {
  return state.mine.indexOf(kind === 'envy' ? 'e' : 'g') >= 0;
}

/* ------------------------------ 덕캐 ------------------------------ */

export type AvatarSlot =
  | 'body'
  | 'eyes'
  | 'mouth'
  | 'cheek'
  | 'hat'
  | 'outfit'
  | 'shoes'
  | 'glasses'
  | 'hand'
  | 'effect'
  /** 캐릭터 뒤에 뜨는 오라·후광 */
  | 'aura'
  /** 머리 위 칭호 뱃지 */
  | 'title';

/** 색을 바꿀 수 있는 파츠 */
export type TintSlot = 'body' | 'hat' | 'outfit' | 'shoes' | 'glasses' | 'hand';

/** 덕캐에 자유롭게 붙이는 스티커 (좌표는 덕캐 그림 120×150 기준) */
export interface AvatarSticker {
  /** 스티커 종류 id (AVATAR_STICKERS) */
  id: string;
  x: number;
  y: number;
  /** 크기 0.5~2.5 */
  s: number;
  /** 회전(도) */
  r: number;
}

/** 덕캐 착용 상태 — 슬롯마다 파츠 id 하나 + 파츠 색 + 스티커 */
export type AvatarLook = Record<AvatarSlot, string> & {
  /** 파츠별 색 (#rrggbb). 없으면 원래 색 */
  tint?: Partial<Record<TintSlot, string>>;
  stickers?: AvatarSticker[];
  /**
   * 아바타 베이스 — 'duck'(기본 도트 덕캐) 또는 레벨 뱃지로 해금한 세계관 캐릭터 id
   * (data/duckjiBadgeCatalog.ts 의 avatarBase: 'duckji' | 'ducksoon' | 'blaze' …)
   */
  base?: string;
};

export interface AvatarPart {
  id: string;
  slot: AvatarSlot;
  name: string;
  /** 덕포인트 가격. 0이면 기본 지급 */
  price: number;
  badge?: ShopBadge;
  /** 시즌 한정 파츠 (선물가게 '시즌' 카테고리로 분류) */
  season?: SeasonalKey;
  /** 이 파츠를 쓸 수 있는 덕지 레벨 (없으면 제한 없음) */
  minLevel?: number;
  /** 오라·칭호 파츠의 강조색 (#rrggbb) */
  color?: string;
}

/** 시즌 한정 상품 묶음 */
export type SeasonalKey = 'winter2026' | 'newyear2027' | 'festival2026' | 'halloween2026' | 'cyberpunk';

export const SEASONAL_INFO: Record<SeasonalKey, { name: string; desc: string; period: string; start?: string; end?: string; banner?: string }> = {
  winter2026: {
    name: '2026 크리스마스',
    desc: '산타·루돌프 덕캐 · 반짝이는 룸 소품 · 눈 내리는 진열실',
    period: '2026.11 ~ 2027.02',
    start: '2026-11-15',
    end: '2027-02-28',
    banner: '메리 덕스마스! 산타 덕캐부터 반짝이는 트리 소품까지',
  },
  newyear2027: { name: '새해 설날', desc: '색동 한복 · 세배 인사 · 복주머니 소품', period: '2027.01 ~ 2027.02', start: '2027-01-01', end: '2027-02-28' },
  festival2026: { name: '덕후 페스티벌', desc: '아이돌 무대의상 · 응원봉 · 스팟라이트 무드', period: '2026.10 ~ 2026.12', start: '2026-10-01', end: '2026-12-31' },
  halloween2026: { name: '할로윈', desc: '코스프레 망토 · 호박 랜턴 · 유령 오라', period: '2026.10', start: '2026-10-01', end: '2026-11-05' },
  cyberpunk: { name: '사이버펑크', desc: '네온 롱코트 · 글리치 오라 · 홀로그램 명찰', period: '상시 (시즌 컬렉션)' },
};

/** 지금 진행 중인 시즌인지 (start·end 가 없으면 상시) — now 는 epoch ms. 날짜는 한국 시간 기준 하루 전체 */
export function isSeasonActive(key: SeasonalKey, now: number): boolean {
  const info = SEASONAL_INFO[key];
  if (!info.start || !info.end) return true;
  const start = Date.parse(`${info.start}T00:00:00+09:00`);
  const end = Date.parse(`${info.end}T23:59:59+09:00`);
  return now >= start && now <= end;
}

/* ---------------------------- 덕포인트 · 상점 ---------------------------- */

export type ShopBadge = 'NEW' | 'HOT' | '한정' | '기간제' | '시즌' | '레벨';

export type ShopCategory =
  | 'minimi'
  | 'room'
  | 'light'
  | 'wall'
  | 'figure'
  | 'bgm'
  | 'skin'
  | 'bubble'
  /** 시즌 한정 의상·소품 */
  | 'season'
  /** 룸 소품 — 진열실 아무 데나 놓는 장식 (트리·스노우볼 …) */
  | 'prop'
  /** 단독 진열대 (쇼케이스·좌대) */
  | 'showcase'
  /** 오디오 가구 (턴테이블·주크박스) */
  | 'audio'
  /** 레벨 뱃지 (레벨업으로만 획득) */
  | 'badge';

/**
 * 상점 아이템 id 규칙 — `종류:원본id`
 *   av:hat_cap · av:st_crown · cb:glass · lt:led · ex:bay4 · wp:night · fl:marble · ch:c_blaze · bgm:arcade · skin:cherry · bb:cloud
 */
export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  desc: string;
  /** 덕포인트 가격 (1P = DP_KRW_RATE 원) */
  price: number;
  badge?: ShopBadge;
  /** 기간제 아이템이면 사용 일수 */
  durationDays?: number;
  /** 선물 가능 여부 (기본 true) */
  giftable?: boolean;
  /** 시즌 상품 — 원래 분류 탭과 '시즌 한정' 탭에 함께 보여요 */
  season?: SeasonalKey;
}

/** 보유 아이템 1건 */
export interface OwnedEntry {
  acquiredAt: number;
  /** 기간제 만료 시각 (epoch ms) */
  expiresAt?: number;
  source: 'default' | 'purchase' | 'gift' | 'reward';
}

export type OwnedMap = Record<string, OwnedEntry>;

export type LedgerType =
  | 'charge'
  | 'bonus'
  | 'purchase'
  | 'gift_send'
  | 'gift_receive'
  | 'convert'
  | 'refund'
  | 'adjust';

/** 덕포인트 원장 1줄 — 잔액이 바뀌는 모든 일은 여기에 남습니다. */
export interface LedgerEntry {
  id: string;
  at: number;
  type: LedgerType;
  /** +적립 / -차감 */
  amount: number;
  balanceAfter: number;
  memo: string;
  /** 관련 아이템/주문 id */
  ref?: string;
}

export interface WalletSnapshot {
  balance: number;
  /** 최신순 원장. 서버가 주면 그대로 교체합니다. */
  ledger: LedgerEntry[];
}

export interface ChargePack {
  id: string;
  /** 결제 금액(원) */
  krw: number;
  /** 유상 포인트 */
  points: number;
  /** 보너스(무상) 포인트 */
  bonus: number;
  tag?: string;
}

/** 받은/보낸 선물 */
export interface GiftRecord {
  id: string;
  itemId: string;
  direction: 'in' | 'out';
  /** 상대 이름 (받은 선물이면 보낸 사람) */
  counterpart: string;
  message: string;
  at: number;
}

/** 조르기 — 덕메에게 "이거 사줘" */
export interface BegRecord {
  id: string;
  itemId: string;
  direction: 'in' | 'out';
  counterpart: string;
  counterpartId?: string;
  message: string;
  at: number;
  status: 'pending' | 'gifted' | 'declined';
}

/* ------------------------------ BGM · 스킨 ------------------------------ */

/**
 * BGM 음원 출처
 * - synth    : 코드로 만든 8비트 사운드 (파일 없음)
 * - original : 덕지가 만든 자작곡 파일 (수노 등 AI 도구 포함 — aiGenerated로 표시)
 * - partner  : 나중에 스트리밍사·권리자와 계약한 제휴 음원 (DuckroomPage의 resolveTrackSrc로 주소를 받아 재생)
 */
export type BgmOrigin = 'synth' | 'original' | 'partner';

/** BGM 곡. src가 있으면 오디오 파일, 없으면 melody/bass로 Web Audio 합성 */
export interface BgmTrack {
  id: string;
  title: string;
  artist: string;
  /** MIDI 음 번호 배열 (0 = 쉼표) */
  melody: number[];
  bass: number[];
  stepMs: number;
  wave: 'sine' | 'square' | 'triangle' | 'sawtooth';
  src?: string;
  /** 분위기 태그 (로파이·신스웨이브 등) */
  mood?: string;
  /** 시즌 한정 음원 */
  season?: SeasonalKey;
  /** 사지 않은 사람이 들을 수 있는 미리듣기 길이 (기본 30초) */
  previewSeconds?: number;
  /** 음원 출처 (없으면 src 유무로 synth/original 판단) */
  origin?: BgmOrigin;
  /** AI(수노 등)로 만든 곡 — 화면에 'AI 오리지널'을 표시합니다 (AI 기본법 투명성 대비) */
  aiGenerated?: boolean;
  /** 제작·권리 근거 메모 — 화면에 안 보임 (예: 'Suno Premier · 2026-12-14 정식 다운로드 · 가사 직접 작성') */
  license?: string;
  /** 제휴 음원의 제휴사 id (origin: 'partner') */
  partner?: string;
}

/** 음원 출처 판단 */
export function trackOrigin(track: BgmTrack): BgmOrigin {
  return track.origin ?? (track.src ? 'original' : 'synth');
}

/** 미리듣기 길이 (초) */
export function trackPreviewSeconds(track: BgmTrack | undefined): number {
  const value = track?.previewSeconds;
  return typeof value === 'number' && value > 0 ? Math.min(60, value) : 30;
}

/** 곡에 붙이는 표시 — 'AI 오리지널' · '덕지 오리지널' · '8비트 사운드' · '제휴 음원' */
export function trackLabel(track: BgmTrack): string {
  const origin = trackOrigin(track);
  if (origin === 'partner') return '제휴 음원';
  if (origin === 'original') return track.aiGenerated ? 'AI 오리지널' : '덕지 오리지널';
  return '8비트 사운드';
}

/* ---------------------- BGM 소스 ---------------------- */

/**
 * BGM 소스 — 덕지 BGM(합성·자작곡·제휴) · 유튜브 공식 플레이어
 * (v7) 스포티파이 임베드는 뺐습니다 — 스포티파이 개발자 정책상 결제가 있는 상업 서비스에서 쓰기 어렵습니다.
 */
export type BgmSourceKind = 'builtin' | 'youtube';

export interface BgmSource {
  kind: BgmSourceKind;
  /** builtin = BgmTrack.id, youtube = 11자리 영상 ID */
  id: string;
  title?: string;
  /** 볼륨 0~100 */
  volume?: number;
}

export const DEFAULT_BGM_SOURCE: BgmSource = { kind: 'builtin', id: 'walk', volume: 60 };

/** 저장된 BGM 소스 정리 — 예전 'spotify' 등 모르는 값은 기본 BGM으로 */
export function normalizeBgmSource(input: unknown): BgmSource {
  if (!input || typeof input !== 'object') return DEFAULT_BGM_SOURCE;
  const value = input as Partial<BgmSource> & { kind?: string };
  const volume = typeof value.volume === 'number' ? Math.max(0, Math.min(100, Math.round(value.volume))) : 60;
  if (value.kind === 'youtube' && typeof value.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(value.id)) {
    return { kind: 'youtube', id: value.id, title: typeof value.title === 'string' ? value.title.slice(0, 60) : undefined, volume };
  }
  if (value.kind === 'builtin' && typeof value.id === 'string' && value.id) return { kind: 'builtin', id: value.id, volume };
  return { ...DEFAULT_BGM_SOURCE, volume };
}

/** 이 방의 테마곡 — 음원은 틀지 않고, 각 스트리밍 앱의 '듣기' 링크로 보냅니다 (data/musicProviders.ts) */
export interface ThemeSong {
  title: string;
  artist: string;
  /** 서비스 id → https 링크 (허용된 주소만) */
  links: Partial<Record<string, string>>;
  /** 주인이 남기는 한 줄 */
  note?: string;
}

/** 레벨업으로 열리는 덕지 세계관 캐릭터 뱃지 (data/duckjiBadgeCatalog.ts) */
export interface LevelBadgeState {
  /** 장착(대표) 뱃지 id */
  equipped?: string;
  /** 사용자가 직접 고른 순서 (없으면 레벨순) */
  pinned?: string[];
}

/* ---------------------- 덕지 본 사이트 회원 연동 ---------------------- */

/**
 * duckji.com 본 사이트 회원 정보 — 덕룸은 이 값으로 레벨·칭호·뱃지를 그립니다.
 * 서버 컴포넌트에서 duckji 세션/DB로 읽어 props로 넘기세요 (클라이언트 계산 금지).
 */
export interface DuckjiAccount {
  /** duckji.com 회원 번호 */
  userId: number;
  nickname: string;
  /** 덕지 레벨 (1~50+) */
  level: number;
  /** 현재 레벨에서 쌓은 덕력 EXP */
  exp: number;
  /** 다음 레벨까지 필요한 EXP (0이면 만렙) */
  nextExp: number;
  /** 덕력 칭호 (예: '성수동 덕후') */
  title: string;
  /** 누적 덕력 포인트 */
  points: number;
  /** 회원 등급 (예: '덕후', '덕지 VIP') */
  grade: string;
}

export const DEFAULT_DUCKJI_ACCOUNT: DuckjiAccount = {
  userId: 0,
  nickname: '덕후',
  level: 1,
  exp: 0,
  nextExp: 100,
  title: '아기 덕후',
  points: 0,
  grade: '덕후',
};

/** 레벨에 따라 열리는 혜택 (README·뱃지 도감에 표시) */
export interface LevelPerk {
  level: number;
  label: string;
  desc: string;
}

export const LEVEL_PERKS: LevelPerk[] = [
  { level: 3, label: '진열 칸 +1', desc: 'Lv.3 부터 진열 칸을 하나 더 세울 수 있어요 (덕포인트 구매)' },
  { level: 5, label: '덕순 뱃지', desc: '덕순(大利) 황금 뱃지 + 아바타 베이스 해금' },
  { level: 10, label: '덕지 뱃지', desc: '덕지(大吉) 마스터 뱃지 + 아바타 베이스 해금' },
  { level: 15, label: '덕크라운 입문', desc: '블레이즈 뱃지 · 열정 오라 · 진열 칸 +1' },
  { level: 20, label: '덕크라운 바다', desc: '세이렌 뱃지 · 바다 오라 해금' },
  { level: 25, label: '덕크라운 밤', desc: '녹스 뱃지 · 별자리 오라 해금' },
  { level: 30, label: '덕크라운 미스터리', desc: '클로우 뱃지 · 글리치 오라 해금' },
  { level: 40, label: '사방신 수호', desc: '사방신·11지신 수호 뱃지 · 황금 용기운 오라' },
  { level: 50, label: '천상계', desc: '수호황룡 덕용 · 제작자 덕수리 신화 뱃지' },
];

/** 스킨 = 화면 색·무늬 토큰 묶음. 새 스킨은 데이터만 추가하면 됩니다 (CSS 수정 불필요) */
export interface SkinTokens {
  /** 페이지 바탕색 · 무늬(CSS background-image) · 무늬 크기 */
  bg: string;
  bgImage?: string;
  bgSize?: string;
  /** 카드 · 카드 안 옅은 면 · 선 */
  surface: string;
  surface2: string;
  line: string;
  /** 글자 진함 3단계 */
  ink: string;
  ink2: string;
  ink3: string;
  /** 브랜드(헤더·주요 버튼) · 더 짙은 브랜드 · 브랜드 위 글자 */
  brand: string;
  brand2: string;
  brandInk: string;
  /** 포인트(골드 등) · 포인트 위 글자 */
  accent: string;
  accentInk: string;
}

export interface HompySkin {
  id: string;
  name: string;
  desc: string;
  tokens: SkinTokens;
  /** 어두운 스킨이면 true (폼 컨트롤 색 등) */
  dark?: boolean;
  /** 화면 오른쪽 아래에 서 있는 캐릭터 그림 (chars/ 폴더 파일명) */
  art?: string;
  /** 화면 전체 효과 — 'snow' 면 함박눈이 내려요 (움직임 줄이기 설정이면 멈춤) */
  fx?: 'snow';
  season?: SeasonalKey;
}

export interface BubbleStyle {
  id: string;
  name: string;
  className: string;
}

/* ------------------------------ 미니어처 ------------------------------ */

export type MiniatureStyle = 'sticker' | 'pixel' | 'acrylic' | 'figure3d';

/** small = 선반·책상용 / large = 바닥용 / wall = 벽걸이 */
export type MiniatureSize = 'small' | 'large' | 'wall';

/** 내가 찍은 굿즈 사진으로 만든 미니어처 — 개인 소장 전용 */
export interface MiniatureRecord {
  id: string;
  name: string;
  style: MiniatureStyle;
  size: MiniatureSize;
  /** 투명 배경 PNG (data URL 또는 서버 URL) */
  image: string;
  /** 3D 변환을 했다면 GLB 주소 */
  modelUrl?: string;
  sourcePhotoId?: string;
  createdAt: number;
  /** 사용자가 올린 사진 기반 — 거래·선물 불가, 내 방 전시만 */
  personalUseOnly: true;
  /** 미니어처 받침/프레임 (아크릴 스탠드 · 피규어 베이스 · 홀로그램 카드) */
  stand?: MiniatureStand;
  /** 자랑 게시글 id (goods_post) */
  postId?: string;
}

/** 미니어처 받침 종류 */
export type MiniatureStand = 'acrylic' | 'figure' | 'hologram' | 'none';

/**
 * 원스톱 자랑 게시글 — 굿즈 사진 → 미니어처 → 자랑 글 → 덕지 갤러리 공유.
 * 서버에서는 goods_post 테이블에 저장하고, gallery_post_id로 덕지 갤러리와 잇습니다.
 */
export interface GoodsPost {
  id: string;
  /** 미니어처 id (사진으로 만든 경우) */
  miniId?: string;
  /** 구매 굿즈 id (덕지샵 구매품인 경우) */
  goodsId?: string;
  title: string;
  /** 구매처 / 시리즈 */
  source: string;
  price: number;
  /** 한줄 자랑 스토리 */
  story: string;
  tags: string[];
  /** 진열된 미니어처 이미지 (포토카드용) */
  image: string;
  /** 덕지 갤러리에 함께 올리기로 했는지 */
  shareToGallery: boolean;
  /** 덕지 갤러리 글 id (공유 성공 시 서버가 채움) */
  galleryPostId?: string;
  createdAt: number;
}

/* ------------------------------ 소셜 ------------------------------ */

export interface FriendRoomState {
  wallpaperId: string;
  floorId: string;
  /** 진열장 쇼룸 (있으면 이걸 씀, 없으면 layout·placement의 아이템으로 자동 진열) */
  showroom?: import('./showroomCatalog').ShowroomState;
  /** 자유 배치 (있으면 이걸 씀) */
  layout?: RoomLayout;
  /** (구버전) 자리 배치 */
  placement?: SlotPlacement;
}

/** 덕메 */
export interface IlchonFriend {
  id: string;
  name: string;
  handle: string;
  /** 내가 이 덕메를 부르는 이름 (예: 덕메) */
  ilchonName: string;
  /** 이 덕메가 나를 부르는 이름 */
  myIlchonName: string;
  look: AvatarLook;
  statusText: string;
  room: FriendRoomState;
  /** 덕메 맺은 날 (YYYY-MM-DD) */
  since: string;
  guestbook?: GuestbookEntry[];
  reactions?: LikeState;
}

/** 받은 덕메 신청 */
export interface IlchonRequest {
  id: string;
  fromName: string;
  fromHandle: string;
  look: AvatarLook;
  /** 신청자가 나를 부르겠다는 이름 */
  theirNameForMe: string;
  /** 신청자가 원하는, 내가 그를 부를 이름 */
  myNameForThem: string;
  message: string;
  at: number;
}

/** 덕메 한마디 — 홈 화면 한 줄 평 */
export interface IlchonReview {
  id: string;
  fromName: string;
  /** 작성자가 방 주인을 부르는 덕메 호칭 */
  ilchonName: string;
  text: string;
  at: number;
  relativeLabel?: string;
  mine?: boolean;
}

export interface GuestbookEntry {
  id: string;
  name: string;
  text: string;
  /** 작성 시각 (epoch ms) */
  createdAt: number;
  /** 데모 전용 고정 문구 ('10분 전') */
  relativeLabel?: string;
  /** 작성자 덕캐 */
  look?: AvatarLook;
  /** (구버전 호환) 아바타 이미지 파일명 (chars/ 아래) */
  avatarImage?: string;
  /** 덕메면 덕메 호칭 */
  ilchonName?: string;
  /** 비밀글 — 방 주인과 작성자만 볼 수 있음 */
  secret?: boolean;
  /** 이 브라우저(로그인 사용자)가 쓴 글 */
  mine?: boolean;
  /** 주인장 답글 */
  reply?: { text: string; at: number };
}

export type DiaryVisibility = 'all' | 'ilchon' | 'me';

export interface DiaryEntry {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  mood: string;
  weather: string;
  text: string;
  visibility: DiaryVisibility;
  createdAt: number;
}

export interface PhotoComment {
  id: string;
  name: string;
  text: string;
  at: number;
  mine?: boolean;
}

export interface PhotoRecord {
  id: string;
  title: string;
  caption: string;
  folder: string;
  /** 'goods/g3513.png' 같은 상대 경로, 전체 URL, data URL 모두 가능 */
  image: string;
  createdAt: number;
  comments: PhotoComment[];
}

/* --------------------------- 자리 종류 라벨 --------------------------- */

export const SLOT_KIND_LABEL: Record<SlotKind, string> = {
  wall: '벽',
  shelf: '선반',
  desk: '책상',
  floor: '바닥',
};

/* ------------------------- 방 안 자리 13곳 ------------------------- */

export const ROOM_SLOTS: RoomSlot[] = [
  { id: 'w1', kind: 'wall', x: 63, y: 30, w: 17, h: 17, label: '벽 왼쪽' },
  { id: 'w2', kind: 'wall', x: 84, y: 30, w: 15, h: 16, label: '벽 오른쪽' },
  { id: 's1', kind: 'shelf', x: 12.5, y: 31.5, w: 13, h: 15, label: '선반 1단 왼쪽' },
  { id: 's2', kind: 'shelf', x: 26, y: 31.5, w: 13, h: 15, label: '선반 1단 가운데' },
  { id: 's3', kind: 'shelf', x: 39.5, y: 31.5, w: 13, h: 15, label: '선반 1단 오른쪽' },
  { id: 's4', kind: 'shelf', x: 12.5, y: 50, w: 13, h: 15, label: '선반 2단 왼쪽' },
  { id: 's5', kind: 'shelf', x: 26, y: 50, w: 13, h: 15, label: '선반 2단 가운데' },
  { id: 's6', kind: 'shelf', x: 39.5, y: 50, w: 13, h: 15, label: '선반 2단 오른쪽' },
  { id: 'd1', kind: 'desk', x: 69, y: 63.5, w: 14, h: 17, label: '책상 왼쪽' },
  { id: 'd2', kind: 'desk', x: 84, y: 63.5, w: 13, h: 16, label: '책상 오른쪽' },
  { id: 'f1', kind: 'floor', x: 13, y: 96, w: 20, h: 28, label: '바닥 왼쪽' },
  { id: 'f2', kind: 'floor', x: 34, y: 96, w: 19, h: 28, label: '바닥 가운데' },
  { id: 'f3', kind: 'floor', x: 54.5, y: 96, w: 18, h: 27, label: '바닥 오른쪽' },
];

/** 덕캐가 서는 자리 — 책상 앞 오른쪽 바닥 */
export const MINIMI_ANCHOR: MinimiAnchor = { x: 79, y: 97, h: 30 };

/* ---------------------------- 벽지 · 바닥 ---------------------------- */

/** 진열실 벽 (진열장 뒤 배경) */
export const WALLPAPERS: WallpaperDef[] = [
  { id: 'burgundy', name: '덕지 버건디 벨벳', desc: '덕지 대표색 벨벳 + 골드 몰딩', className: 'sw-burgundy' },
  { id: 'gallery', name: '화이트 갤러리', desc: '미술관 같은 하얀 벽', className: 'sw-gallery' },
  { id: 'concrete', name: '노출 콘크리트', desc: '성수 카페 감성', className: 'sw-concrete' },
  { id: 'walnut', name: '월넛 우드 패널', desc: '짙은 원목 세로 패널', className: 'sw-walnut' },
  { id: 'night', name: '도시 야경 창', desc: '통유리 너머 밤의 도시', className: 'sw-night' },
  { id: 'space', name: '우주 정거장', desc: '별과 행성이 떠 있는 창', className: 'sw-space' },
  { id: 'retro', name: '레트로 도트', desc: '8비트 오락실 도트 벽', className: 'sw-retro' },
  { id: 'cyber', name: '사이버 네온 벽', desc: '네온 그리드가 흐르는 사이버 벽', className: 'sw-cyber' },
  { id: 'hanji', name: '한지 창호', desc: '은은한 한지 무늬와 창살', className: 'sw-hanji' },
  { id: 'aurora', name: '오로라 스카이', desc: '밤하늘에 오로라가 흐르는 벽', className: 'sw-aurora' },
  { id: 'xmas', name: '크리스마스 벽지', desc: '호랑가시나무 무늬 레드 벽 + 금빛 리본 가랜드', className: 'sw-xmas', season: 'winter2026' },
  { id: 'snowwin', name: '눈 내리는 창가', desc: '격자 창 너머로 함박눈이 내리는 겨울밤', className: 'sw-snowwin', season: 'winter2026' },
];

/** 진열실 바닥 */
export const FLOORS: FloorDef[] = [
  { id: 'oak', name: '원목 헤링본', desc: '따뜻한 오크 헤링본', className: 'sf-oak' },
  { id: 'marble', name: '화이트 대리석', desc: '반질반질 대리석', className: 'sf-marble' },
  { id: 'black', name: '블랙 유광', desc: '진열장이 비치는 검은 바닥', className: 'sf-black' },
  { id: 'carpet', name: '레드 카펫', desc: '시상식 레드 카펫', className: 'sf-carpet' },
  { id: 'terrazzo', name: '테라조', desc: '감각적인 테라조 패턴', className: 'sf-terrazzo' },
  { id: 'neon', name: '네온 그리드', desc: '빛이 흐르는 사이버 그리드', className: 'sf-neon' },
  { id: 'sand', name: '화이트 샌드', desc: '미니멀한 모래빛 바닥', className: 'sf-sand' },
  { id: 'xmasrug', name: '레드 체크 러그', desc: '포근한 레드·그린 타탄 체크', className: 'sf-xmasrug', season: 'winter2026' },
  { id: 'snow', name: '소복소복 눈밭', desc: '발자국이 찍힐 것 같은 하얀 눈 바닥', className: 'sf-snow', season: 'winter2026' },
];

/* --------------------------- 방 주인 프로필 --------------------------- */

export const DEMO_OWNER: DuckroomOwner = {
  name: '임성철',
  handle: '@limseongcheol67',
  characterImage: 'duckji.png',
  level: 7,
  statusTitle: '😎 기분 최고',
  statusText: '태권브이 3종은 사랑입니다',
  friends: 3,
  dp: 3700,
  intro: '태권브이랑 우뢰매 모으는 아재 덕후\n주말엔 성수 팝업 순례 중\n덕메 환영합니다 ^^',
  openedAt: '2026-03-14',
  favorite: '로보트 태권브이',
};

/* --------------------------- 내 굿즈 (8종) --------------------------- */

export const DEMO_GOODS: GoodsRecord[] = [
  {
    id: 'g3513',
    name: '로보트 태권브이 50주년 35cm 대형 피규어',
    option: '애니·메탈릭·블랙 3종',
    series: '태권브이',
    price: 414000,
    quantity: 3,
    purchasedAt: '2026-11-02',
    orderNo: 'SIAA-2026-1102-03513',
    image: 'g3513.png',
    slots: ['floor'],
    comment: '3종 다 샀다. 셋이 나란히 서 있으면 방이 성지가 됨.',
    likes: { envy: 7, god: 4 },
  },
  {
    id: 'g2005',
    name: 'SD 날아라 우주전함 거북선 레진 태권브이',
    option: '1984 명장면 그대로',
    series: '태권브이',
    price: 498000,
    quantity: 1,
    purchasedAt: '2026-09-14',
    orderNo: 'SIAA-2026-0914-02005',
    image: 'g2005.png',
    slots: ['floor'],
    comment: '이건 그냥 전함이다. 42cm가 아니라 50cm 느낌.',
    likes: { envy: 11, god: 6 },
  },
  {
    id: 'g594',
    name: '외계에서 온 우뢰매1 42cm 대형 피규어',
    option: '애니버전',
    series: '우뢰매',
    price: 149000,
    quantity: 1,
    purchasedAt: '2026-10-21',
    orderNo: 'SIAA-2026-1021-00594',
    image: 'g594.png',
    slots: ['floor'],
    comment: '어릴 적 우뢰매 소리가 아직도 들린다.',
    likes: { envy: 5, god: 3 },
  },
  {
    id: 'g3125',
    name: '하비플렉스 우뢰매 1탄 프라모델 복각판',
    option: '복각판 + 미니 2종',
    series: '우뢰매',
    price: 51000,
    quantity: 1,
    purchasedAt: '2026-12-01',
    orderNo: 'SIAA-2026-1201-03125',
    image: 'g3125.png',
    slots: ['shelf', 'desk'],
    comment: '복각판은 반드시 두 개 산다. 하나는 뜯고 하나는 모신다.',
    likes: { envy: 3, god: 2 },
    scale: 0.95,
  },
  {
    id: 'g2890',
    name: '풀액션 태권브이 모노크롬 20cm',
    option: '500개 한정 흑백 Ver.',
    series: '태권브이',
    price: 45000,
    quantity: 1,
    purchasedAt: '2026-10-05',
    orderNo: 'SIAA-2026-1005-02890',
    image: 'g2890.png',
    slots: ['shelf', 'desk', 'floor'],
    comment: '흑백이라 더 간지난다. 무드등 옆에 세워야 완성.',
    likes: { envy: 6, god: 5 },
  },
  {
    id: 'g2471',
    name: '하비플렉스 독고탁 피규어 3종',
    option: '애니·코믹·흑백',
    series: '추억의 만화',
    price: 14900,
    quantity: 3,
    purchasedAt: '2026-11-20',
    orderNo: 'SIAA-2026-1120-02471',
    image: 'g2471.png',
    slots: ['shelf', 'desk'],
    comment: '독고탁이 웃고 있다. 그거면 된다.',
    likes: { envy: 4, god: 2 },
    scale: 0.95,
  },
  {
    id: 'g994',
    name: '펭수 프라모델 2탄 복숭아펭',
    option: '13cm 국내생산',
    series: '펭수',
    price: 12000,
    quantity: 1,
    purchasedAt: '2026-11-25',
    orderNo: 'SIAA-2026-1125-00994',
    image: 'g994.png',
    slots: ['shelf', 'desk'],
    comment: '책상 위 귀요미 담당. 펭수는 못 참지.',
    likes: { envy: 8, god: 7 },
  },
  {
    id: 'g1384',
    name: '펭수 아크릴 무드등 2종 세트',
    option: '수면등·취침등',
    series: '펭수',
    price: 16000,
    quantity: 1,
    purchasedAt: '2026-12-06',
    orderNo: 'SIAA-2026-1206-01384',
    image: 'g1384.png',
    slots: ['desk', 'shelf'],
    comment: '밤에 켜두면 덕룸이 진짜 방 같다.',
    likes: { envy: 9, god: 4 },
  },
];

export const DEMO_LOCKED_COLLECTION: LockedCollectionItem[] = [
  { id: 'lock1', name: '태권브이 35cm 메탈릭 Ver.', price: 119000 },
  { id: 'lock2', name: '50주년 명장면 미니 화보집', price: 25000 },
  { id: 'lock3', name: '태권브이 블루레이 일반판', price: 145000 },
];

/* --------------------------- 캐릭터 (10종) --------------------------- */

export const DEMO_CHARACTERS: CharacterRecord[] = [
  { id: 'c_duckji', name: '덕지', image: 'duckji.png', scale: 0.98 },
  { id: 'c_ducksoon', name: '덕순', image: 'ducksoon.png', scale: 0.98 },
  { id: 'c_blaze', name: '블레이즈', image: 'blaze.png', scale: 0.92 },
  { id: 'c_siren', name: '사이렌', image: 'siren.png', scale: 0.92 },
  { id: 'c_kraken', name: '크라켄', image: 'kraken.png', scale: 0.83 },
  { id: 'c_peter', name: '피터', image: 'peter.png', scale: 0.92 },
  { id: 'c_arc', name: '아크', image: 'arc.png', scale: 0.93 },
  { id: 'c_nox', name: '녹스', image: 'nox.png', scale: 0.9 },
  { id: 'c_grimo', name: '그리모', image: 'grimo.png', scale: 0.86 },
  { id: 'c_clow', name: '클로우', image: 'clow.png', scale: 0.9 },
];

/* ----------------------- 방 꾸미기 소품 (10종) ----------------------- */

export const DEMO_DECOR: DecorRecord[] = [
  { id: 'x_poster', name: '포스터 액자', slots: ['wall'] },
  { id: 'x_neon', name: '덕지 네온사인', slots: ['wall'] },
  { id: 'x_garland', name: '가랜드 깃발', slots: ['wall'] },
  { id: 'x_lamp', name: 'LED 스탠드', slots: ['floor', 'desk'] },
  { id: 'x_plant', name: '몬스테라 화분', slots: ['floor', 'desk'] },
  { id: 'x_rug', name: '동그란 러그', slots: ['floor'] },
  { id: 'x_cabinet', name: '유리 진열장', slots: ['floor'] },
  { id: 'x_arcade', name: '미니 오락기', slots: ['floor'] },
  { id: 'x_tv', name: '레트로 브라운관 TV', slots: ['floor', 'desk'] },
  { id: 'x_beanbag', name: '빈백 소파', slots: ['floor'] },
  { id: 'x_shelf', name: '원목 진열 선반', slots: ['floor'] },
  { id: 'x_desk', name: '원목 책상', slots: ['floor'] },
];

/* --------------------------- 기본 방 배치 --------------------------- */

export const DEFAULT_PLACEMENT: SlotPlacement = {
  w1: 'x_poster',
  w2: 'x_neon',
  s1: 'g994',
  s2: 'g2471',
  s3: 'c_ducksoon',
  s4: 'g3125',
  s5: 'c_duckji',
  d1: 'g1384',
  f1: 'g2005',
  f2: 'g594',
  f3: 'g3513',
};

/** 기본 진열장 — 아이소메트릭 자유 배치 (뒤 → 앞 순서) */
export const DEFAULT_LAYOUT: RoomLayout = [
  { id: 'x_poster', x: 11, y: 56 },
  { id: 'x_neon', x: 64, y: 37 },
  { id: 'x_shelf', x: 30, y: 74 },
  { id: 'x_desk', x: 74, y: 77 },
  { id: 'g994', x: 29, y: 31.5 },
  { id: 'g2471', x: 26, y: 51.5 },
  { id: 'g3125', x: 32.5, y: 46 },
  { id: 'c_ducksoon', x: 27.5, y: 68 },
  { id: 'g1384', x: 70.5, y: 49 },
  { id: 'c_duckji', x: 77.5, y: 54.5 },
  { id: 'g3513', x: 17, y: 97 },
  { id: 'g594', x: 59, y: 87 },
  { id: 'g2005', x: 42, y: 96 },
  { id: MINIMI_ITEM_ID, x: 86, y: 95 },
];

export const DEFAULT_SKIN: RoomSkin = { wallpaperId: 'burgundy', floorId: 'oak' };

/* --------------------------- 8황금알 · 순례길 --------------------------- */

export const DEMO_GOLD_EGGS: GoldEggRecord[] = [
  { id: 'c_blaze', name: '1길 블레이즈', acquired: true, acquiredAt: '2026-11-08' },
  { id: 'c_siren', name: '2길 사이렌', acquired: true, acquiredAt: '2026-11-11' },
  { id: 'c_kraken', name: '3길 크라켄', acquired: true, acquiredAt: '2026-11-19' },
  { id: 'c_peter', name: '4길 피터', acquired: false },
  { id: 'c_arc', name: '5길 아크', acquired: false },
  { id: 'c_nox', name: '6길 녹스', acquired: true, acquiredAt: '2026-11-27' },
  { id: 'c_grimo', name: '7길 그리모', acquired: false },
  { id: 'c_clow', name: '8길 클로우', acquired: true, acquiredAt: '2026-12-02' },
];

export const DEMO_PILGRIMAGE: PilgrimageProgress = {
  total: 78,
  done: 23,
  stamps: [
    { id: 'st_gangdong', name: '강동 코스 완주', stamped: true },
    { id: 'st_seongsu', name: '성수·서울숲 코스', stamped: true },
    { id: 'st_seal', name: '대길대리 인장', stamped: true },
    { id: 'st_ttukseom', name: '뚝섬 코스', stamped: false },
    { id: 'st_gwanghwamun', name: '광화문 코스', stamped: false },
    { id: 'st_yeouido', name: '여의도 코스', stamped: false },
  ],
  note: '스탬프는 덕지순례길 AR 인증으로 채워집니다 · duckji.com',
};

export const DEMO_VISITS: VisitCounts = { today: 0, total: 1284 };

/* ------------------------------ 유틸 ------------------------------ */

/** 1234 -> '1,234' (서버·클라이언트 결과가 항상 같도록 직접 구현) */
export function formatWon(value: number): string {
  const sign = value < 0 ? '-' : '';
  return sign + String(Math.round(Math.abs(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function normalizeBasePath(base: string): string {
  return base.replace(/\/+$/, '');
}

/** 전체 URL·data URL·절대경로는 그대로, 상대 경로는 assetBasePath를 붙입니다. */
export function assetUrl(base: string, path: string): string {
  if (/^(https?:|data:|blob:|\/)/.test(path)) return path;
  return `${normalizeBasePath(base)}/${path.replace(/^\/+/, '')}`;
}

export function goodsImageUrl(base: string, file: string): string {
  return /^(https?:|data:|blob:|\/)/.test(file) ? file : `${normalizeBasePath(base)}/goods/${file}`;
}

export function characterImageUrl(base: string, file: string): string {
  return /^(https?:|data:|blob:|\/)/.test(file) ? file : `${normalizeBasePath(base)}/chars/${file}`;
}

/** 미니어처 크기 → 놓을 수 있는 자리 */
export const MINIATURE_SLOTS: Record<MiniatureSize, SlotKind[]> = {
  small: ['shelf', 'desk'],
  large: ['floor'],
  wall: ['wall', 'shelf', 'desk'],
};

/**
 * 렌더링용 통합 카탈로그 — 굿즈·캐릭터·소품·미니어처를 id 하나로 다루기 위한 맵.
 */
export function buildCatalog(options: {
  goods: GoodsRecord[];
  characters: CharacterRecord[];
  decor: DecorRecord[];
  miniatures?: MiniatureRecord[];
  assetBasePath: string;
}): Record<string, CatalogItem> {
  const { goods, characters, decor, miniatures = [], assetBasePath } = options;
  const catalog: Record<string, CatalogItem> = {};

  goods.forEach((item) => {
    catalog[item.id] = {
      id: item.id,
      kind: 'goods',
      name: item.name,
      slots: item.slots,
      scale: item.scale ?? 1,
      image: goodsImageUrl(assetBasePath, item.image),
      price: item.price,
    };
  });

  characters.forEach((item) => {
    catalog[item.id] = {
      id: item.id,
      kind: 'char',
      name: item.name,
      slots: ['shelf', 'desk', 'floor'],
      scale: item.scale || 1,
      image: characterImageUrl(assetBasePath, item.image),
    };
  });

  decor.forEach((item) => {
    catalog[item.id] = {
      id: item.id,
      kind: 'decor',
      name: item.name,
      slots: item.slots,
      scale: item.scale ?? 1,
    };
  });

  miniatures.forEach((item) => {
    catalog[item.id] = {
      id: item.id,
      kind: 'mini',
      name: item.name,
      slots: MINIATURE_SLOTS[item.size],
      scale: 0.92,
      image: item.image,
    };
  });

  return catalog;
}

/** epoch ms -> '방금' / '12분 전' / '3시간 전' / '2일 전' / '2026.12.01' */
export function relativeTime(createdAt: number, now: number): string {
  const minutes = Math.floor((now - createdAt) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}일 전`;
  return dateLabel(createdAt);
}

/** epoch ms -> '2026.12.01' */
export function dateLabel(at: number): string {
  const date = new Date(at);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}.${mm}.${dd}`;
}

/** 로컬 기준 YYYY-M-D (방문 카운터의 '오늘' 구분용) */
export function todayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** 로컬 기준 YYYY-MM-DD */
export function isoDate(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/**
 * 받침에 맞는 조사 붙이기 — josa('피규어', '을/를') → '피규어를'
 * 한글이 아닌 글자로 끝나면 '을(를)'처럼 둘 다 씁니다.
 */
export function josa(word: string, pair: '을/를' | '은/는' | '이/가' | '으로/로' | '과/와'): string {
  const [withBatchim, withoutBatchim] = pair.split('/');
  const last = word.trim().charCodeAt(word.trim().length - 1);
  if (!(last >= 0xac00 && last <= 0xd7a3)) return `${word}${withBatchim}(${withoutBatchim})`;
  const batchim = (last - 0xac00) % 28;
  if (pair === '으로/로') return word + (batchim === 0 || batchim === 8 ? '로' : '으로');
  return word + (batchim === 0 ? withoutBatchim : withBatchim);
}

/** 충돌 없는 짧은 id */
export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
