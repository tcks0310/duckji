'use client';

/* =====================================================================
   덕룸 DUCKROOM — 덕지 덕룸 (React + TypeScript)
   ---------------------------------------------------------------------
   · 덕캐 · 진열장 · 굿즈 미니어처 · 덕포인트 선물가게 · 덕메 · 덕메 한마디 ·
     덕룸 투어 · 다이어리 · 사진첩 · 방명록 · BGM · 덕룸 스킨
   · 서버 컴포넌트에서 그대로 렌더해도 안전합니다 (window·localStorage·Audio는
     effect와 이벤트 핸들러 안에서만 사용).
   · 데이터는 전부 props로 주입할 수 있고, 기본값은 data/ 폴더의 DEMO_* 입니다.
   · 돈이 오가는 일(충전·구매·선물·이용료)은 handlers가 있으면 서버가 결정합니다.
   ===================================================================== */

import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './DuckroomPage.css';

import type {
  AvatarLook,
  BegRecord,
  BgmSource,
  BgmTrack,
  CharacterRecord,
  DecorRecord,
  DiaryEntry,
  FloorDef,
  GiftRecord,
  GoldEggRecord,
  GoodsPost,
  GoodsRecord,
  GuestbookEntry,
  IlchonFriend,
  IlchonRequest,
  IlchonReview,
  LevelBadgeState,
  LikeKind,
  LikeState,
  LockedCollectionItem,
  MiniatureRecord,
  OwnedMap,
  PhotoRecord,
  PilgrimageProgress,
  RoomLayout,
  RoomSkin,
  RoomSlot,
  ShopCategory,
  SlotPlacement,
  TabId,
  ThemeSong,
  ViewerMode,
  VisitCounts,
  WallpaperDef,
  WalletSnapshot,
  DuckroomOwner,
} from '../data/duckroomData';
import {
  DEFAULT_BGM_SOURCE,
  normalizeBgmSource,
  trackPreviewSeconds,
  DEFAULT_SKIN,
  DEMO_CHARACTERS,
  DEMO_DECOR,
  DEMO_GOLD_EGGS,
  DEMO_GOODS,
  DEMO_LOCKED_COLLECTION,
  DEMO_OWNER,
  DEMO_PILGRIMAGE,
  DEMO_VISITS,
  FLOORS,
  WALLPAPERS,
  buildCatalog,
  characterImageUrl,
  goodsImageUrl,
  isoDate,
  josa,
  makeId,
  todayKey,
} from '../data/duckroomData';
import { AVATAR_PART_MAP, DEFAULT_LOOK, DEMO_OWNER_LOOK, normalizeLook } from '../data/avatarCatalog';
import { BGM_PRICE, BGM_TRACKS, CHARGE_PACKS, DEMO_OWNED, HOMPY_SKINS, SHOP_ITEM_MAP, shopId, skinStyle, splitShopId } from '../data/shopCatalog';
import {
  avatarBasePartIds,
  badgesForLevel,
  badgeItemId,
  equippedBadgeFor,
} from '../data/duckjiBadgeCatalog';
import type { ShowroomAudio, ShowroomState } from '../data/showroomCatalog';
import {
  BAYS_PER_PAGE,
  maxBaysFor,
  nextPageExpansion,
  CABINET_MAP,
  DEMO_SHOWROOM,
  EMPTY_SHOWROOM,
  LIGHT_MAP,
  autoArrange,
  displayedIds,
  firstEmpty,
  normalizeShowroom,
  placeAt,
  removeItem as removeFromShowroom,
  cabinetSwapMessage,
  freeBay,
  setCabinet,
} from '../data/showroomCatalog';
import {
  DEMO_BALANCE,
  DEMO_BEGS,
  DEMO_DIARY,
  DEMO_FRIENDS,
  DEMO_GIFTS,
  DEMO_GUESTBOOK,
  DEMO_ILCHON_REQUESTS,
  DEMO_ILCHON_REVIEWS,
  DEMO_LEDGER,
  DEMO_PHOTOS,
  PHOTO_FOLDERS,
} from '../data/demoSocial';

import type { DuckStat, HistoryLine } from './duckroom/Shell';
import { NavPills, ProfileCard, TopBar } from './duckroom/Shell';
import { ShowroomStudio } from './duckroom/Showroom';
import type { MenuCount, NewsItem } from './duckroom/HomePane';
import { HomePane } from './duckroom/HomePane';
import { MinimiPane } from './duckroom/MinimiPane';
import type { AdminSub } from './duckroom/MorePanes';
import { AdminPane, JukeboxPane, ProfilePane } from './duckroom/MorePanes';
import { Sheet } from './duckroom/Sheet';
import type { GoodsSub } from './duckroom/GoodsPane';
import { GoodsPane } from './duckroom/GoodsPane';
import type { CreateOutcome, Miniature3DProvider } from './duckroom/MiniatureStudio';
import type { AiCutoutOptions, MiniatureSegmentProvider } from './duckroom/aiCutout';
import { MiniatureStudio } from './duckroom/MiniatureStudio';
import { DiaryPane } from './duckroom/DiaryPane';
import { PhotoPane } from './duckroom/PhotoPane';
import { GuestbookPane } from './duckroom/GuestbookPane';
import type { ShopSub } from './duckroom/ShopPane';
import { ShopPane } from './duckroom/ShopPane';
import { ChargeSheet, CheckoutSheet, GiftSheet } from './duckroom/CommerceSheets';
import { GoodsSheet, GuideSheet, IlchonApplySheet, IlchonSheet, MiniSheet, PhotoSheet } from './duckroom/Sheets';
import { VisitOverlay } from './duckroom/VisitOverlay';
import { Toast } from './duckroom/Toast';
import { BadgeDrawer } from './duckroom/BadgeDrawer';
import { BadgeBoardTab } from './duckroom/BadgeBoardTab';
import { badgeStandUrl } from '../data/duckjiBadgeCatalog';
import { GoodsShowcase } from './duckroom/GoodsShowcase';
import { useSfx } from './duckroom/useSfx';
import { RoomBgmCard, ThemeSongCard, ThemeSongEditor } from './duckroom/ThemeSong';
import { DEMO_THEME_SONG, sanitizeThemeSong } from '../data/musicProviders';
import { shopIdOfRoomItem } from './duckroom/roomLogic';
import type { DuckroomStorage } from './duckroom/storage';
import { STORAGE_KEYS, createLocalStorage } from './duckroom/storage';
import { usePersistedState } from './duckroom/usePersistedState';
import { useBgm } from './duckroom/useBgm';
import type { CommerceHandlers } from './duckroom/useCommerce';
import { useCommerce } from './duckroom/useCommerce';
import { compressPhoto, readFileAsDataUrl } from './duckroom/imagePipeline';

/* ------------------------------ props ------------------------------ */

/** 서버 연동 훅 — 화면의 변경을 DB/API로 보냅니다. 전부 선택입니다. */
export interface DuckroomHandlers extends CommerceHandlers {
  /** 진열장(칸·진열장·자리·조명)이 바뀔 때 */
  onShowroomChange?: (showroom: ShowroomState) => void;
  /** 프로필 소개글 */
  onProfileChange?: (profile: { intro: string }) => void;
  onRoomSkinChange?: (skin: RoomSkin) => void;
  onGoodsComment?: (goodsId: string, comment: string) => void;
  onGoodsLike?: (goodsId: string, like: LikeState, kind?: LikeKind) => void;
  onAvatarSave?: (look: AvatarLook) => void;
  onStatusChange?: (status: { mood: string; text: string; bubbleStyle: string }) => void;
  onHompySkinChange?: (skinId: string) => void;
  onBgmChange?: (trackId: string) => void;
  /** roomId: 덕메 방(파도타기)에 남길 때 그 덕메 id. 없으면 지금 보는 방 */
  onGuestbookPost?: (entry: GuestbookEntry, roomId?: string) => void;
  onGuestbookDelete?: (entryId: string) => void;
  onGuestbookReply?: (entryId: string, text: string) => void;
  onDiarySave?: (entry: DiaryEntry) => void;
  onDiaryDelete?: (entryId: string) => void;
  /** 사진 업로드 — 서버(스토리지)에 올리고 URL을 돌려주세요. 없으면 브라우저에 data URL로 저장 */
  onPhotoUpload?: (image: Blob, meta: { title: string; folder: string }) => Promise<{ url: string }>;
  onPhotoDelete?: (photoId: string) => void;
  onPhotoComment?: (photoId: string, text: string) => void;
  onPhotoCommentDelete?: (commentId: string) => void;
  /** 방명록·한마디·사진·사진 댓글 신고 */
  onReport?: (target: { kind: 'guestbook' | 'review' | 'photo' | 'photo_comment'; id: string }) => void;
  /** 덕메 방(파도타기) 리액션 */
  onRoomReact?: (friendId: string, kind: LikeKind) => void;
  /** 미니어처 저장 — PNG를 서버에 올리고 URL을 돌려주면 그 URL을 씁니다 */
  onMiniatureCreate?: (record: MiniatureRecord, png: Blob, price: number) => Promise<{ url?: string; id?: string; insufficient?: number; error?: string } | void>;
  onMiniatureDelete?: (miniId: string) => void;
  onIlchonAccept?: (request: IlchonRequest, names: { myNameForThem: string; theirNameForMe: string }) => void;
  onIlchonDecline?: (requestId: string) => void;
  onIlchonBreak?: (friendId: string) => void;
  /** 방문자가 방 주인에게 덕메 신청 */
  onIlchonRequest?: (request: { myNameForOwner: string; ownerNameForMe: string; message: string }) => void;
  /** 덕메 한마디 쓰기 — toFriendId가 'owner'면 지금 보는 방 주인에게 */
  onIlchonReviewPost?: (toFriendId: string, text: string) => void;
  onIlchonReviewDelete?: (reviewId: string) => void;
  onVisit?: (visits: VisitCounts) => void;
}

export interface DuckroomPageProps {
  /** 이미지 기준 경로. 'https://cdn.duckji.com/duckroom' 같은 전체 URL도 됩니다. */
  assetBasePath?: string;
  owner?: DuckroomOwner;
  goods?: GoodsRecord[];
  characters?: CharacterRecord[];
  decor?: DecorRecord[];
  wallpapers?: WallpaperDef[];
  floors?: FloorDef[];
  /** 진열장 쇼룸 (서버에 저장된 값) */
  initialShowroom?: ShowroomState;
  /** (구버전) 아이템 배치 — initialShowroom이 없으면 그 아이템들로 자동 진열 */
  initialLayout?: RoomLayout;
  initialPlacement?: SlotPlacement;
  /** (구버전, 호환용) 자리 정의 */
  slots?: RoomSlot[];
  initialSkin?: RoomSkin;
  lockedCollection?: LockedCollectionItem[];
  goldEggs?: GoldEggRecord[];
  pilgrimage?: PilgrimageProgress;
  /* 덕캐 · 꾸미기 */
  look?: AvatarLook;
  bubbleStyle?: string;
  mood?: string;
  hompySkin?: string;
  bgmTrack?: string;
  /* 덕포인트 */
  wallet?: WalletSnapshot;
  owned?: OwnedMap;
  gifts?: GiftRecord[];
  begs?: BegRecord[];
  /* 기록 · 소셜 */
  miniatures?: MiniatureRecord[];
  diary?: DiaryEntry[];
  photos?: PhotoRecord[];
  photoFolders?: string[];
  guestbook?: GuestbookEntry[];
  /** 굿즈 리액션 집계 (서버) */
  goodsLikes?: Record<string, LikeState>;
  /** 굿즈 한줄 자랑 (서버) */
  goodsComments?: Record<string, string>;
  friends?: IlchonFriend[];
  ilchonRequests?: IlchonRequest[];
  ilchonReviews?: IlchonReview[];
  baseVisits?: VisitCounts;
  /* 보는 사람 */
  viewer?: ViewerMode;
  viewerName?: string;
  viewerLook?: AvatarLook;
  viewerIsIlchon?: boolean;
  /** 데모: 상단에 주인/방문자 시점 전환 버튼 */
  demoControls?: boolean;
  /* 동작 */
  storageKeyPrefix?: string;
  /** 저장소를 직접 넘기면 storageKeyPrefix는 무시 (DB만 쓸 땐 createMemoryStorage()) */
  storage?: DuckroomStorage;
  handlers?: DuckroomHandlers;
  /** 3D 미니어처 서버 (없으면 3D 스타일이 잠김) */
  miniature3dProvider?: Miniature3DProvider;
  /**
   * 브라우저 AI 누끼 파일 폴더 (u2netp.onnx + ort-wasm-simd-threaded.wasm).
   * 기본 '/duckroom-ai'. null이면 AI 누끼를 끄고 배경색 기준만 씀.
   */
  aiModelBasePath?: string | null;
  /** 모델·런타임 주소를 따로 줄 때 (aiModelBasePath보다 우선). 예: 모델은 CDN + modelSha256 검증 */
  aiCutout?: AiCutoutOptions;
  /** 서버 누끼(BiRefNet 등) — 있으면 브라우저 AI보다 먼저 씀 */
  segmentProvider?: MiniatureSegmentProvider;
  showGuideOnFirstVisit?: boolean;
  theme?: 'light' | 'dark' | 'system';
  initialTab?: TabId;
  /** 데모: 채워진 쇼룸으로 시작 (URL ?demo=1 로도 켜짐). 기본은 텅 빈 방 */
  demoMode?: boolean;
  /* 덕지 본 사이트 회원 연동 — 레벨·덕력·뱃지 */
  level?: number;
  exp?: number;
  nextExp?: number;
  levelTitle?: string;
  duckjiPoints?: number;
  badgeState?: LevelBadgeState;
  /* 자랑 게시글 · BGM 소스 */
  initialGoodsPosts?: GoodsPost[];
  initialBgmSource?: BgmSource;
  /** 공유 카드에 넣을 주소 (기본 duckji.com/{handle}/duckroom) */
  shareUrl?: string;
  /** 자랑 게시글 등록 — 덕지 갤러리 공개 API 호출 */
  /** sourceImage: 미니어처 원본 그림(data URL) — 갤러리에 올릴 때 씀 */
  onGoodsPostCreate?: (post: GoodsPost, sourceImage?: string) => void | Promise<{ galleryPostId?: string; url?: string }>;
  onBadgeEquip?: (badgeId: string) => void;
  onBadgePlace?: (badgeId: string) => void;
  onBgmSourceChange?: (source: BgmSource) => void;
  onAudioFurnitureChange?: (audio: ShowroomAudio | null) => void;
  /**
   * 유튜브 공식 플레이어 옵션 (기본 false — 꺼짐).
   * 켜면 누구나 무료로 유튜브 영상을 걸 수 있어요. 덕포인트·가구로 잠그면 유튜브 정책 위반이 될 수 있습니다.
   */
  allowYoutube?: boolean;
  /** 유튜브 영상 신고 (allowYoutube일 때) — 서버 신고 큐로 */
  onMediaReport?: (report: { kind: 'youtube'; id: string; roomHandle: string }) => void;
  /**
   * 제휴 음원(BgmTrack.origin = 'partner') 재생 주소를 받아오는 함수.
   * 스트리밍사·권리자와 계약 후, 서버가 서명한 미리듣기/전곡 주소를 돌려주면 됩니다.
   */
  resolveTrackSrc?: (track: BgmTrack, context: { owned: boolean; preview: boolean }) => Promise<string | null>;
  /**
   * 방 테마곡 카드 — 멜론·지니·유튜브 뮤직 등 바깥 앱 '듣기' 링크 (기본 false — 꺼짐).
   * 꺼져 있으면 홈에 '이 방의 BGM'(덕룸 오리지널 듣기·사기) 카드를 대신 보여 주고, 관리 › BGM 의 테마곡 편집도 숨겨요.
   * 나중에 제휴가 생기면 true 로만 바꾸면 저장해 둔 테마곡이 그대로 다시 보여요.
   */
  allowThemeSong?: boolean;
  /** 방 테마곡 (각 스트리밍 앱 '듣기' 링크) */
  initialThemeSong?: ThemeSong | null;
  onThemeSongChange?: (song: ThemeSong | null) => void;
}

type ApplyAfter = { kind: 'look'; look: AvatarLook } | { kind: 'apply'; itemId: string } | { kind: 'bubble'; styleId: string };

type SheetState =
  | { type: 'goods'; goodsId: string }
  | { type: 'showcase'; goodsId: string }
  | { type: 'mini'; miniId: string }
  | { type: 'guide' }
  | { type: 'badges' }
  | { type: 'shop'; category?: ShopCategory | 'all' }
  | { type: 'charge'; shortfall?: number; returnTo?: SheetState }
  | { type: 'checkout'; itemIds: string[]; after?: ApplyAfter; title?: string; returnTo?: SheetState }
  | { type: 'gift'; mode: 'gift' | 'beg'; itemId?: string; fixedFriendId?: string; begId?: string; returnTo?: SheetState }
  | { type: 'photo'; photoId: string }
  | { type: 'ilchon' }
  | { type: 'ilchonApply' }
  | null;

const OWNER_TABS: TabId[] = ['home', 'badges', 'goods', 'avatar', 'diary', 'photos', 'guest', 'admin'];
const VISITOR_TABS: TabId[] = ['home', 'badges', 'goods', 'diary', 'photos', 'guest'];

/** 구버전 배치에서 진열할 아이템 id만 뽑기 */
function legacyItemIds(layout: RoomLayout | undefined, placement: SlotPlacement | undefined): string[] {
  const ids = [...(layout ?? []).map((entry) => entry.id), ...Object.values(placement ?? {})];
  return Array.from(new Set(ids.filter((id): id is string => typeof id === 'string' && !id.startsWith('x_') && !id.startsWith('__'))));
}
const VISITOR_DEFAULT_LOOK: AvatarLook = { ...DEFAULT_LOOK, body: 'body_choco', hat: 'hat_beanie', eyes: 'eyes_star', mouth: 'mouth_o', outfit: 'outfit_cheer', hand: 'hand_flag' };

/* ---------------------------- component ---------------------------- */

/**
 * 진입 컴포넌트.
 * 데모 여부(demoMode prop 또는 주소의 ?demo=1)가 정해진 뒤에 본문을 그립니다.
 * - 데모로 바뀌면 본문을 새로 시작(key)해서, 실제 사용자 상태 위에 데모 초기값을 덮어쓰지 않습니다.
 * - 데모는 저장 이름도 따로 써서(…​.demo.*) 실제 사용자의 진열장·보유 아이템과 섞이지 않습니다.
 */
export function DuckroomPage(props: DuckroomPageProps) {
  const [demoFromQuery, setDemoFromQuery] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1' || params.get('demoMode') === '1') setDemoFromQuery(true);
  }, []);
  const demo = Boolean(props.demoMode) || demoFromQuery;
  const prefix = props.storageKeyPrefix ?? 'duckroom';
  return <DuckroomPageInner key={demo ? 'demo' : 'live'} {...props} demoMode={demo} storageKeyPrefix={demo ? `${prefix}.demo` : prefix} />;
}

function DuckroomPageInner({
  assetBasePath = '/images/duckroom',
  owner: ownerProp,
  goods: goodsProp,
  characters: charactersProp,
  decor: decorProp,
  wallpapers = WALLPAPERS,
  floors = FLOORS,
  initialShowroom,
  initialLayout,
  initialPlacement,
  initialSkin = DEFAULT_SKIN,
  lockedCollection: lockedProp,
  goldEggs: goldEggsProp,
  pilgrimage: pilgrimageProp,
  look: lookProp,
  bubbleStyle: bubbleProp,
  mood: moodProp,
  hompySkin: hompySkinProp,
  bgmTrack: bgmTrackProp,
  wallet: walletProp,
  owned: ownedProp,
  gifts: giftsProp,
  begs: begsProp,
  miniatures: miniaturesProp,
  diary: diaryProp,
  photos: photosProp,
  photoFolders = PHOTO_FOLDERS,
  guestbook: guestbookProp,
  goodsLikes: goodsLikesProp,
  goodsComments: goodsCommentsProp,
  friends: friendsProp,
  ilchonRequests: requestsProp,
  ilchonReviews: reviewsProp,
  baseVisits,
  viewer: viewerProp = 'owner',
  viewerName: viewerNameProp = '성수동덕후',
  viewerLook: viewerLookProp = VISITOR_DEFAULT_LOOK,
  viewerIsIlchon = false,
  demoControls = false,
  demoMode = false,
  storageKeyPrefix = 'duckroom',
  storage: storageProp,
  handlers,
  miniature3dProvider,
  aiModelBasePath = '/duckroom-ai',
  aiCutout,
  segmentProvider,
  showGuideOnFirstVisit = true,
  theme = 'light',
  initialTab = 'home',
  level: levelProp,
  exp = 0,
  nextExp = 0,
  levelTitle: levelTitleProp,
  duckjiPoints = 0,
  badgeState,
  initialGoodsPosts,
  initialBgmSource,
  shareUrl,
  onGoodsPostCreate,
  onBadgeEquip,
  onBadgePlace,
  onBgmSourceChange,
  onAudioFurnitureChange,
  allowYoutube = false,
  onMediaReport,
  resolveTrackSrc,
  allowThemeSong = false,
  initialThemeSong,
  onThemeSongChange,
}: DuckroomPageProps) {
  /* 데모 여부는 바깥(DuckroomPage)에서 정해서 넘깁니다 — 이 안에서는 바뀌지 않음 */
  const demo = demoMode;
  /* 데모가 아니면 진짜 신규 유저: 텅 빈 방·0P·아무 굿즈도 없이 시작 */
  const owner = ownerProp ?? (demo ? DEMO_OWNER : NEW_OWNER);
  const goods = goodsProp ?? (demo ? DEMO_GOODS : EMPTY_GOODS);
  const characters = charactersProp ?? (demo ? DEMO_CHARACTERS : EMPTY_CHARACTERS);
  const decor = decorProp ?? (demo ? DEMO_DECOR : EMPTY_DECOR);
  const lockedCollection = lockedProp ?? (demo ? DEMO_LOCKED_COLLECTION : EMPTY_LOCKED);
  const goldEggs = goldEggsProp ?? (demo ? DEMO_GOLD_EGGS : EMPTY_GOLD_EGGS);
  const pilgrimage = pilgrimageProp ?? DEMO_PILGRIMAGE;
  const miniaturesInitial = miniaturesProp ?? EMPTY_MINIS;
  const diaryInitial = diaryProp ?? (demo ? DEMO_DIARY : EMPTY_DIARY);
  const photosInitial = photosProp ?? (demo ? DEMO_PHOTOS : EMPTY_PHOTOS);
  const guestbookInitial = guestbookProp ?? (demo ? DEMO_GUESTBOOK : EMPTY_GUESTBOOK);
  const friendsInitial = friendsProp ?? (demo ? DEMO_FRIENDS : EMPTY_FRIENDS);
  const requestsInitial = requestsProp ?? (demo ? DEMO_ILCHON_REQUESTS : EMPTY_REQUESTS);
  const reviewsInitial = reviewsProp ?? (demo ? DEMO_ILCHON_REVIEWS : EMPTY_REVIEWS);
  const giftsInitial = giftsProp ?? (demo ? DEMO_GIFTS : EMPTY_GIFTS);
  const begsInitial = begsProp ?? (demo ? DEMO_BEGS : EMPTY_BEGS);
  const level = levelProp ?? (demo ? owner.level : 1);
  const levelTitle = levelTitleProp ?? (demo ? '성수동 덕후' : '새싹 덕후');
  const floorBgm = bgmTrackProp ?? 'walk';

  const storage = useMemo(() => storageProp ?? createLocalStorage({ prefix: storageKeyPrefix }), [storageProp, storageKeyPrefix]);
  const walletInitial = useMemo<WalletSnapshot>(
    () => walletProp ?? (demo ? { balance: DEMO_BALANCE, ledger: DEMO_LEDGER } : { balance: owner.dp ?? 0, ledger: [] }),
    [walletProp, demo, owner.dp],
  );

  /* ---------- 토스트 ---------- */
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string): void => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);
  const saveErrorShown = useRef(false);
  const onSaveError = useCallback(
    (name: string): void => {
      if (saveErrorShown.current) return;
      saveErrorShown.current = true;
      showToast(`브라우저 저장 공간이 부족해요 (${name}). 서버 연동 시 해결됩니다.`);
    },
    [showToast],
  );

  /* ---------- 덕포인트 ---------- */
  const ownedInitial = ownedProp ?? (demo ? DEMO_OWNED : EMPTY_OWNED);
  /** 황금알 피규어 + 레벨 뱃지로 열리는 오라·칭호는 구매 없이 보유 */
  const rewardIds = useMemo(() => {
    const ids = goldEggs.filter((egg) => egg.acquired).map((egg) => shopId('ch', egg.id));
    badgesForLevel(level).forEach((badge) => {
      if (badge.aura) ids.push(shopId('av', badge.aura));
      if (badge.titlePart) ids.push(shopId('av', badge.titlePart));
    });
    /* 레벨로 연 아바타 베이스의 프리셋 파츠도 함께 지급 */
    ids.push(...avatarBasePartIds(level));
    return ids;
  }, [goldEggs, level]);
  const aiCutoutOptions = useMemo<AiCutoutOptions | null>(() => {
    if (aiCutout) return aiCutout;
    if (aiModelBasePath === null) return null;
    const base = aiModelBasePath.replace(/\/+$/, '');
    return { modelUrl: `${base}/u2netp.onnx`, wasmBaseUrl: `${base}/` };
  }, [aiModelBasePath, aiCutout]);

  const commerce = useCommerce({
    storage,
    initialWallet: walletInitial,
    initialOwned: ownedInitial,
    initialGifts: giftsInitial,
    initialBegs: begsInitial,
    rewardIds,
    handlers,
    onSaveError,
  });
  const { owns } = commerce;
  const demoCommerce = !handlers?.onCharge;

  /* ---------- 효과음 ---------- */
  const [sfxMuted, setSfxMuted] = usePersistedState<string>(storage, 'sfx.muted', '', { onSaveError });
  const sfx = useSfx({ muted: sfxMuted === '1' });

  /* ---------- 상태 (저장소와 동기화) ---------- */
  const [miniatures, setMiniatures] = usePersistedState<MiniatureRecord[]>(storage, STORAGE_KEYS.miniatures, miniaturesInitial, { onSaveError });
  const baseCatalog = useMemo(() => buildCatalog({ goods, characters, decor, miniatures, assetBasePath }), [goods, characters, decor, miniatures, assetBasePath]);
  /** 레벨 뱃지 — 진열장에 세울 수 있는 badge 아이템으로 카탈로그에 더합니다 */
  const catalog = useMemo(() => {
    const next = { ...baseCatalog };
    badgesForLevel(level).forEach((badge) => {
      next[badgeItemId(badge.id)] = {
        id: badgeItemId(badge.id),
        kind: 'badge',
        name: badge.name,
        slots: ['shelf', 'desk', 'wall'],
        scale: 0.78,
        image: badgeStandUrl(assetBasePath, badge),
      };
    });
    return next;
  }, [baseCatalog, level, assetBasePath]);

  /* 진열장 배치 — 저장값은 그대로 두고, 읽을 때 카탈로그·보유 목록에 맞춰 정리합니다.
     (미니어처 목록이 늦게 복원돼도 배치가 사라지지 않도록) */
  const showroomInitial = useMemo<ShowroomState>(() => {
    if (initialShowroom) return initialShowroom;
    const legacy = legacyItemIds(initialLayout, initialPlacement);
    /* 데모 데이터로 띄울 때만 데모 주인의 진열장, 실제 사용자는 빈 진열장에서 시작 */
    if (legacy.length === 0) return demo ? DEMO_SHOWROOM : EMPTY_SHOWROOM;
    return autoArrange(
      EMPTY_SHOWROOM,
      legacy,
      (id) => Boolean(goods.find((item) => item.id === id && item.slots.length === 1 && item.slots[0] === 'floor')),
      (id) => goods.find((item) => item.id === id)?.price ?? 0,
    );
  }, [initialShowroom, initialLayout, initialPlacement, goods, demo]);
  const [showroomRaw, setShowroom] = usePersistedState<ShowroomState>(storage, STORAGE_KEYS.showroom, showroomInitial, { onSaveError });
  const [roomSkin, setRoomSkin] = usePersistedState<RoomSkin>(storage, STORAGE_KEYS.skin, initialSkin, { onSaveError });
  const lookInitial = lookProp ?? (demo ? DEMO_OWNER_LOOK : DEFAULT_LOOK);
  const bubbleInitial = bubbleProp ?? (demo ? 'cloud' : 'basic');
  const hompySkinInitial = hompySkinProp ?? 'duckji';
  const [look, setLook] = usePersistedState<AvatarLook>(storage, STORAGE_KEYS.look, lookInitial, { revive: normalizeLook, onSaveError });
  const [bubbleStyle, setBubbleStyle] = usePersistedState<string>(storage, STORAGE_KEYS.bubble, bubbleInitial, { onSaveError });
  const [status, setStatus] = usePersistedState<{ mood: string; text: string }>(
    storage,
    STORAGE_KEYS.status,
    useMemo(() => ({ mood: moodProp ?? owner.statusTitle, text: owner.statusText }), [moodProp, owner.statusTitle, owner.statusText]),
    { onSaveError },
  );
  const [hompySkin, setHompySkin] = usePersistedState<string>(storage, STORAGE_KEYS.hompySkin, hompySkinInitial, { onSaveError });
  const [bgmTrackId, setBgmTrackId] = usePersistedState<string>(storage, STORAGE_KEYS.bgmTrack, floorBgm, { onSaveError });
  const [comments, setComments] = usePersistedState<Record<string, string>>(storage, STORAGE_KEYS.comments, goodsCommentsProp ?? EMPTY_RECORD, { onSaveError });
  const [likes, setLikes] = usePersistedState<Record<string, LikeState>>(storage, STORAGE_KEYS.likes, goodsLikesProp ?? EMPTY_LIKES, { onSaveError });
  const [guestbook, setGuestbook] = usePersistedState<GuestbookEntry[]>(storage, STORAGE_KEYS.guestbook, guestbookInitial, { onSaveError });
  const [diary, setDiary] = usePersistedState<DiaryEntry[]>(storage, STORAGE_KEYS.diary, diaryInitial, { onSaveError });
  const [photos, setPhotos] = usePersistedState<PhotoRecord[]>(storage, STORAGE_KEYS.photos, photosInitial, { onSaveError });
  const [friends, setFriends] = usePersistedState<IlchonFriend[]>(storage, STORAGE_KEYS.friends, friendsInitial, { onSaveError });
  const [requests, setRequests] = usePersistedState<IlchonRequest[]>(storage, STORAGE_KEYS.requests, requestsInitial, { onSaveError });
  const [reviews, setReviews] = usePersistedState<IlchonReview[]>(storage, STORAGE_KEYS.reviews, reviewsInitial, { onSaveError });
  const [profile, setProfile] = usePersistedState<{ intro: string }>(
    storage,
    STORAGE_KEYS.profile,
    useMemo(() => ({ intro: owner.intro ?? '' }), [owner.intro]),
    { onSaveError },
  );

  /* ---------- 화면 상태 ---------- */
  const [viewer, setViewer] = useState<ViewerMode>(viewerProp);
  useEffect(() => setViewer(viewerProp), [viewerProp]);
  const [tab, setTab] = useState<TabId>(initialTab);
  const [goodsSub, setGoodsSub] = useState<GoodsSub>('mine');
  const [shopSub, setShopSub] = useState<ShopSub>('items');
  const [adminSub, setAdminSub] = useState<AdminSub>('skin');
  const [editing, setEditing] = useState(false);
  /** 진열장을 사러 갈 때 어느 칸에 놓을지 기억 */
  const pendingBay = useRef<number | null>(null);
  /** 놓을 칸을 고르는 중인 진열장 (빈 원목 칸이 없을 때 — 아무 칸이나 말없이 덮어쓰지 않도록) */
  /** 선물가게에서 산 룸 소품 → 꾸미기에서 꺼내 보여 줄 것 */
  const [focusProp, setFocusProp] = useState<{ id: string; nonce: number } | null>(null);
  const [placingCabinet, setPlacingCabinet] = useState<string | null>(null);
  useEffect(() => {
    if (!editing) setPlacingCabinet(null);
  }, [editing]);
  const [profileEditRequest, setProfileEditRequest] = useState(0);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [visitId, setVisitId] = useState<string | null>(null);
  const [studioPhotoId, setStudioPhotoId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [goodsPosts, setGoodsPosts] = usePersistedState<GoodsPost[]>(storage, 'goods.posts', initialGoodsPosts ?? (demo ? DEMO_POSTS : EMPTY_POSTS), { onSaveError });
  /** 뱃지 장착 상태 초기값 — 매 렌더 새 객체가 되지 않도록 고정 (장착값이 초기화되지 않게) */
  const initialBadgeState = useMemo<LevelBadgeState>(() => badgeState ?? {}, [badgeState]);
  const [badgePrefs, setBadgePrefs] = usePersistedState<LevelBadgeState>(storage, 'badges', initialBadgeState, { onSaveError });
  const equippedBadge = equippedBadgeFor(level, badgePrefs.equipped);
  const ownedBadges = badgesForLevel(level);
  const visitsBase: VisitCounts = baseVisits ?? (demo ? DEMO_VISITS : { today: 0, total: 0 });
  const [visits, setVisits] = useState<VisitCounts>({ today: 0, total: visitsBase.total });
  const [now, setNow] = useState(0);
  const lastMiniRef = useRef<string | null>(null);

  const isOwner = viewer === 'owner';
  const viewerName = isOwner ? owner.name : viewerNameProp;
  const viewerLook = isOwner ? look : viewerLookProp;
  const tabs = isOwner ? OWNER_TABS : VISITOR_TABS;

  useEffect(() => {
    if (!tabs.includes(tab)) setTab('home');
    if (!isOwner) setEditing(false);
  }, [isOwner, tab, tabs]);

  /* ---------- BGM — 덕지 BGM 상점(자작곡·8비트·제휴) · 유튜브(옵션, 기본 꺼짐) ---------- */
  const [bgmSourceRaw, setBgmSource] = usePersistedState<BgmSource>(storage, 'bgm.source', initialBgmSource ?? DEFAULT_BGM_SOURCE, {
    revive: normalizeBgmSource,
    onSaveError,
  });
  /* 유튜브가 꺼져 있으면 예전에 걸어 둔 유튜브 소스는 덕룸 BGM으로 */
  const bgmSource: BgmSource = bgmSourceRaw.kind === 'youtube' && !allowYoutube ? { ...DEFAULT_BGM_SOURCE, id: bgmTrackId, volume: bgmSourceRaw.volume } : bgmSourceRaw;
  const [youtubePlaying, setYoutubePlaying] = useState(false);
  /* 방 테마곡 — 각 스트리밍 앱 '듣기' 링크 */
  const themeInitial = useMemo(() => (initialThemeSong !== undefined ? initialThemeSong : demo ? DEMO_THEME_SONG : null), [initialThemeSong, demo]);
  const [themeSong, setThemeSong] = usePersistedState<ThemeSong | null>(storage, 'theme.song', themeInitial, {
    revive: (stored) => sanitizeThemeSong(stored),
    onSaveError,
  });
  const saveThemeSong = useCallback(
    (song: ThemeSong | null): void => {
      setThemeSong(song);
      onThemeSongChange?.(song);
    },
    [setThemeSong, onThemeSongChange],
  );
  const [bgmVolume, setBgmVolume] = usePersistedState<number>(storage, 'bgm.volume', initialBgmSource?.volume ?? 60, { onSaveError });
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const ownedTracks = useMemo(() => BGM_TRACKS.filter((track) => owns(shopId('bgm', track.id))), [owns]);
  const currentTrack = ownedTracks.find((track) => track.id === bgmTrackId) ?? ownedTracks[0] ?? BGM_TRACKS[0];
  const builtinTrack = bgmSource.kind === 'builtin' ? BGM_TRACKS.find((track) => track.id === bgmSource.id) ?? currentTrack : undefined;
  const playingTrack = (previewTrackId ? BGM_TRACKS.find((track) => track.id === previewTrackId) : undefined) ?? builtinTrack;
  /** 홈 '이 방의 BGM' 카드 — 유튜브를 걸어 둔 방이면 카드 없음 */
  const homeTrack = bgmSource.kind === 'builtin' ? builtinTrack ?? currentTrack : undefined;
  const bgm = useBgm(playingTrack, (playing) => storage.set(STORAGE_KEYS.bgmOn, playing ? 'on' : 'off'), {
    volume: bgmVolume,
    resolveSrc: resolveTrackSrc
      ? (track) => resolveTrackSrc(track, { owned: owns(shopId('bgm', track.id)), preview: previewTrackId === track.id })
      : undefined,
  });
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
  }, []);

  /* ---------- 처음 한 번: 방문 카운터 · BGM · 사용법 ---------- */
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    setNow(Date.now());
    commerce.refreshNow();
    const dayKey = todayKey(new Date());
    const stored = storage.get<VisitCounts & { date: string }>(STORAGE_KEYS.visits);
    const today = stored && stored.date === dayKey ? stored.today : 0;
    const total = stored ? Math.max(stored.total, visitsBase.total) : visitsBase.total;
    const next: VisitCounts = { today: today + 1, total: total + 1 };
    storage.set(STORAGE_KEYS.visits, { ...next, date: dayKey });
    setVisits(next);
    handlers?.onVisit?.(next);
    /* 구버전(아이소 방) 배치가 저장돼 있으면 그 아이템들로 진열장을 채움 */
    if (!storage.get<ShowroomState>(STORAGE_KEYS.showroom)) {
      const oldLayout = storage.get<RoomLayout>(STORAGE_KEYS.layout);
      const oldPlacement = storage.get<SlotPlacement>(STORAGE_KEYS.placement);
      const legacy = legacyItemIds(Array.isArray(oldLayout) ? oldLayout : undefined, oldPlacement && typeof oldPlacement === 'object' ? oldPlacement : undefined);
      if (legacy.length > 0) setShowroom(autoArrange(EMPTY_SHOWROOM, legacy, isBigItem, (id) => catalog[id]?.price ?? 0));
      storage.remove(STORAGE_KEYS.layout);
      storage.remove(STORAGE_KEYS.placement);
    }
    if (storage.get<string>(STORAGE_KEYS.bgmOn) === 'on') bgm.requestAutoStart();
    if (showGuideOnFirstVisit && storage.get<string>(STORAGE_KEYS.guideSeen) !== '1') setSheet({ type: 'guide' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- 서버로 보내기 (값이 바뀔 때) ---------- */
  const firstSync = useRef({ skin: true });
  useEffect(() => {
    if (firstSync.current.skin) {
      firstSync.current.skin = false;
      return;
    }
    handlers?.onRoomSkinChange?.(roomSkin);
  }, [roomSkin, handlers]);

  /* ---------- 파생 값 ---------- */
  const activeWallpaper = wallpapers.find((item) => item.id === roomSkin.wallpaperId && owns(shopId('wp', item.id))) ?? wallpapers[0];
  const activeFloor = floors.find((item) => item.id === roomSkin.floorId && owns(shopId('fl', item.id))) ?? floors[0];
  const skinDef = HOMPY_SKINS.find((item) => item.id === hompySkin && owns(shopId('skin', item.id))) ?? HOMPY_SKINS[0];

  /** 진열할 수 있는(=가진) 아이템인지 */
  const canPlace = useCallback(
    (itemId: string): boolean => {
      const item = catalog[itemId];
      if (!item || item.kind === 'decor') return false;
      /* 레벨 뱃지 — 레벨로 획득한 것만 */
      if (item.kind === 'badge') {
        const badgeId = itemId.replace(/^bd:/, '');
        return ownedBadges.some((badge) => badge.id === badgeId);
      }
      const sid = shopIdOfRoomItem(item);
      return sid ? owns(sid) : true;
    },
    [catalog, owns, ownedBadges],
  );
  /** 큰 피규어 (바닥 전용 굿즈 · 큰 미니어처) — 자동 진열이 좌대·스테이지에 먼저 놓음 */
  const isBigItem = useCallback(
    (itemId: string): boolean => {
      const item = catalog[itemId];
      if (!item || (item.kind !== 'goods' && item.kind !== 'mini')) return false;
      return item.slots.includes('floor') && !item.slots.includes('shelf');
    },
    [catalog],
  );
  const maxBays = maxBaysFor(owns);
  const showroom = useMemo(
    () =>
      normalizeShowroom(showroomRaw, {
        maxBays,
        ownsCabinet: (id) => owns(shopId('cb', id)),
        ownsLight: (id) => owns(shopId('lt', id)),
        canShow: canPlace,
        ownsFurniture: (id) => owns(shopId('af', id)),
        ownsProp: (id) => owns(shopId('pr', id)),
      }),
    [showroomRaw, maxBays, owns, canPlace],
  );
  const audioFurniture = showroom.audio;
  const shownIds = useMemo(() => displayedIds(showroom), [showroom]);
  const shownCount = shownIds.size;
  const showroomItems = useMemo(
    () => Object.values(catalog).filter((item) => (item.kind === 'goods' || item.kind === 'mini' || item.kind === 'char' || item.kind === 'badge') && canPlace(item.id)),
    [catalog, canPlace],
  );

  const likeOf = useCallback(
    (record: GoodsRecord): LikeState => likes[record.id] ?? { envy: record.likes.envy, god: record.likes.god, mine: '' },
    [likes],
  );

  /* ---------- 뱃지 · 공유 · 자랑 글 ---------- */
  const addressPath = `duckji.com/${owner.handle.replace(/^@/, '')}/duckroom`;

  const copyAddress = useCallback((): void => {
    const text = shareUrl ?? `https://${addressPath}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(
        () => showToast('덕룸 주소를 복사했어요 ⧉'),
        () => showToast(text),
      );
    } else {
      showToast(text);
    }
    sfx.play('tap');
  }, [addressPath, shareUrl, showToast, sfx]);

  const shareRoom = useCallback((): void => {
    const url = shareUrl ?? `https://${addressPath}`;
    const title = `${owner.name}의 덕룸 · DUCKROOM`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      void navigator.share({ title, text: '내 굿즈 진열장에 놀러와요 🏛', url }).catch(() => undefined);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(url).then(() => showToast('공유 링크를 복사했어요 🔗'), () => showToast(url));
    } else {
      showToast(url);
    }
  }, [addressPath, owner.name, shareUrl, showToast]);

  const equipBadge = useCallback(
    (badgeId: string): void => {
      setBadgePrefs((prev) => ({ ...prev, equipped: badgeId }));
      onBadgeEquip?.(badgeId);
      sfx.play('badge');
      showToast('대표 뱃지를 장착했어요 🏅');
    },
    [setBadgePrefs, onBadgeEquip, sfx, showToast],
  );

  /* ---------- 진열 ---------- */
  const commitShowroom = useCallback(
    (next: ShowroomState, message?: string): void => {
      setShowroom(next);
      handlers?.onShowroomChange?.(next);
      if (message) showToast(message);
    },
    [setShowroom, handlers, showToast],
  );

  const openCheckout = useCallback(
    (itemIds: string[], after?: ApplyAfter, title?: string, returnTo?: SheetState): void => {
      /* 화면 늘리기는 순서대로만 — 2번째 화면을 안 샀는데 3번째를 고르면 2번째로 바꿔서 보여줌 */
      const next = nextPageExpansion(owns);
      const ids = itemIds.map((id) => (id.startsWith('ex:page') && next && id !== `ex:${next.id}` ? `ex:${next.id}` : id));
      const fixedAfter = after && after.kind === 'apply' && after.itemId.startsWith('ex:page') && next ? { ...after, itemId: `ex:${next.id}` } : after;
      setSheet({ type: 'checkout', itemIds: ids, after: fixedAfter, title, returnTo });
    },
    [owns],
  );

  /** 내 굿즈 → 진열장 첫 빈자리 (안 가진 피규어면 결제 창) */
  const placeItem = useCallback(
    (itemId: string): void => {
      const item = catalog[itemId];
      if (!item) return;
      if (!canPlace(itemId)) {
        const sid = shopIdOfRoomItem(item);
        if (sid) openCheckout([sid], { kind: 'apply', itemId: sid });
        return;
      }
      const target = firstEmpty(showroom, isBigItem(itemId));
      if (!target) {
        showToast('빈자리가 없어요. 진열장을 바꾸거나 칸을 늘려 보세요');
        return;
      }
      commitShowroom(placeAt(showroom, itemId, target), `${josa(item.name, '을/를')} ${target.bay + 1}번 진열장에 놓았어요`);
    },
    [catalog, canPlace, openCheckout, showroom, isBigItem, showToast, commitShowroom],
  );

  const removeItem = useCallback(
    (itemId: string): void => {
      commitShowroom(removeFromShowroom(showroom, itemId), `${catalog[itemId]?.name ?? '아이템'} — 진열에서 내렸어요`);
    },
    [catalog, showroom, commitShowroom],
  );

  /** 뱃지 도감 → 진열장 아크릴 스탠드에 세우기 */
  const placeBadge = useCallback(
    (badgeId: string): void => {
      const itemId = badgeItemId(badgeId);
      if (shownIds.has(itemId)) {
        showToast('이미 진열장에 세워져 있어요');
        setSheet(null);
        return;
      }
      placeItem(itemId);
      onBadgePlace?.(badgeId);
      setSheet(null);
      setTab('home');
      setEditing(true);
    },
    [shownIds, placeItem, onBadgePlace, showToast],
  );

  /** 뱃지 수집 보드 → 진열장에 세우기 (탭에 그대로 머무름) */
  const placeBadgeFromBoard = useCallback(
    (badgeId: string): void => {
      const itemId = badgeItemId(badgeId);
      if (shownIds.has(itemId)) {
        showToast('이미 진열장에 세워져 있어요');
        return;
      }
      placeItem(itemId);
      onBadgePlace?.(badgeId);
    },
    [shownIds, placeItem, onBadgePlace, showToast],
  );

  const togglePlace = useCallback(
    (itemId: string): void => {
      if (shownIds.has(itemId)) removeItem(itemId);
      else placeItem(itemId);
    },
    [shownIds, placeItem, removeItem],
  );

  /** 굿즈 카드의 [진열장에서 옮기기] → 진열장 꾸미기 열기 */
  const startMove = useCallback(
    (itemId: string): void => {
      setSheet(null);
      if (!shownIds.has(itemId)) placeItem(itemId);
      setTab('home');
      setEditing(true);
      showToast('굿즈를 눌러 고른 뒤 옮길 자리를 누르거나, 끌어다 놓아요');
    },
    [shownIds, placeItem, showToast],
  );

  /* ---------- 아이템 적용 (상점 id 기준) ---------- */
  const isApplied = useCallback(
    (itemId: string): boolean => {
      const { prefix, id } = splitShopId(itemId);
      switch (prefix) {
        case 'av': {
          const part = AVATAR_PART_MAP[id];
          if (id.startsWith('st_')) return Boolean(look.stickers?.some((sticker) => sticker.id === id));
          return Boolean(part && look[part.slot] === id);
        }
        case 'wp':
          return activeWallpaper.id === id;
        case 'fl':
          return activeFloor.id === id;
        case 'cb':
          return showroom.bays.some((bay) => bay.cabinet === id);
        case 'lt':
          return showroom.light === id;
        case 'ex':
          return owns(itemId);
        case 'ch':
          return shownIds.has(id);
        case 'pr':
          return Boolean(showroom.props?.some((prop) => prop.id === id));
        case 'bgm':
          return currentTrack?.id === id;
        case 'skin':
          return skinDef.id === id;
        case 'bb':
          return bubbleStyle === id;
        case 'af':
          return audioFurniture?.furniture === id;
        default:
          return false;
      }
    },
    [look, activeWallpaper, activeFloor, showroom, shownIds, owns, currentTrack, skinDef, bubbleStyle, audioFurniture],
  );

  const applyItem = useCallback(
    (itemId: string): void => {
      const { prefix, id } = splitShopId(itemId);
      const name = SHOP_ITEM_MAP[itemId]?.name ?? '';
      switch (prefix) {
        case 'av': {
          if (id.startsWith('st_')) {
            setLook((prev) => {
              const next = { ...prev, stickers: [...(prev.stickers ?? []), { id, x: 40, y: 96, s: 1, r: 0 }].slice(-8) };
              handlers?.onAvatarSave?.(next);
              return next;
            });
            showToast(`덕캐에 ${josa(name, '을/를')} 붙였어요 · 덕캐 탭에서 위치를 옮겨요`);
            return;
          }
          const part = AVATAR_PART_MAP[id];
          if (!part) return;
          setLook((prev) => {
            const next = { ...prev, [part.slot]: id };
            handlers?.onAvatarSave?.(next);
            return next;
          });
          showToast(`덕캐에게 ${josa(name, '을/를')} 입혔어요`);
          return;
        }
        case 'wp':
          setRoomSkin((prev) => ({ ...prev, wallpaperId: id }));
          showToast(`진열실 벽을 ${josa(name, '으로/로')} 바꿨어요`);
          return;
        case 'fl':
          setRoomSkin((prev) => ({ ...prev, floorId: id }));
          showToast(`진열실 바닥을 ${josa(name, '으로/로')} 바꿨어요`);
          return;
        case 'cb': {
          const cabinet = CABINET_MAP[id];
          if (!cabinet) return;
          /* 칸을 정하고 샀으면 그 칸, 아니면 아무것도 안 바뀌는 빈 원목 칸, 그것도 없으면 칸을 물어봄 */
          const chosen = pendingBay.current;
          pendingBay.current = null;
          const bay = chosen !== null && showroom.bays[chosen] ? chosen : id === 'wood' ? -1 : freeBay(showroom);
          setTab('home');
          setEditing(true);
          if (bay < 0 || showroom.bays[bay]?.cabinet === id) {
            setPlacingCabinet(id);
            showToast(`${josa(cabinet.name, '을/를')} 어느 칸에 놓을까요? 진열실에서 칸을 골라 주세요`);
            return;
          }
          const result = setCabinet(showroom, bay, id);
          commitShowroom(result.state, cabinetSwapMessage(showroom, bay, id, result.returned));
          return;
        }
        case 'lt':
          if (!LIGHT_MAP[id]) return;
          commitShowroom({ ...showroom, light: id }, `조명을 ${josa(LIGHT_MAP[id].name, '으로/로')} 바꿨어요 ✨`);
          setTab('home');
          return;
        case 'ex': {
          showToast(`새 화면이 생겼어요! 진열장 ${BAYS_PER_PAGE}칸이 늘었어요 — 옆으로 넘겨 보세요`);
          setTab('home');
          setEditing(true);
          /* 새로 생긴 화면으로 넘기는 건 진열실(ShowroomView)이 칸 수가 늘면 알아서 해요 */
          return;
        }
        case 'ch':
          if (!shownIds.has(id)) placeItem(id);
          return;
        case 'pr':
          /* 룸 소품 — 꾸미기를 열고 지금 보는 화면 가운데에 꺼내 줌 (Studio 가 처리) */
          setTab('home');
          setEditing(true);
          setFocusProp({ id, nonce: Date.now() });
          return;
        case 'bgm':
          setPreviewTrackId(null);
          setBgmTrackId(id);
          handlers?.onBgmChange?.(id);
          bgm.start();
          showToast(`♪ ${name} 재생`);
          return;
        case 'skin':
          setHompySkin(id);
          handlers?.onHompySkinChange?.(id);
          showToast(`스킨 ${name} 적용!`);
          return;
        case 'bb':
          setBubbleStyle(id);
          handlers?.onStatusChange?.({ mood: status.mood, text: status.text, bubbleStyle: id });
          showToast(`말풍선 ${name} 적용!`);
          return;
        case 'af': {
          if (!owns(itemId)) {
            openCheckout([itemId], { kind: 'apply', itemId });
            return;
          }
          commitShowroom({ ...showroom, audio: { furniture: id, visible: true } }, `${josa(name, '을/를')} 진열실에 들여놓았어요 · 덕룸 BGM이 나오면 움직여요 ♪`);
          onAudioFurnitureChange?.({ furniture: id, visible: true });
          return;
        }
        default:
      }
    },
    [setLook, setRoomSkin, setBgmTrackId, setHompySkin, setBubbleStyle, showroom, shownIds, placeItem, commitShowroom, bgm, handlers, status, showToast, owns, openCheckout, onAudioFurnitureChange],
  );

  /* ---------- 결제 이후 처리 ---------- */
  const runAfter = useCallback(
    (after: ApplyAfter | undefined): void => {
      if (!after) return;
      if (after.kind === 'look') {
        setLook(after.look);
        handlers?.onAvatarSave?.(after.look);
        showToast('덕캐를 저장했어요');
      } else if (after.kind === 'bubble') {
        setBubbleStyle(after.styleId);
      } else {
        applyItem(after.itemId);
      }
    },
    [setLook, setBubbleStyle, applyItem, handlers, showToast],
  );

  const needCharge = useCallback(
    (shortfall: number): void => {
      setSheet((current) => ({ type: 'charge', shortfall, returnTo: current ?? undefined }));
    },
    [],
  );

  /* ---------- 좋아요 · 한줄 자랑 ---------- */
  const toggleLike = useCallback(
    (record: GoodsRecord, kind: LikeKind): void => {
      const current = likeOf(record);
      const flag = kind === 'envy' ? 'e' : 'g';
      const liked = current.mine.includes(flag);
      const next: LikeState = {
        envy: kind === 'envy' ? Math.max(0, current.envy + (liked ? -1 : 1)) : current.envy,
        god: kind === 'god' ? Math.max(0, current.god + (liked ? -1 : 1)) : current.god,
        mine: liked ? current.mine.replace(flag, '') : current.mine + flag,
      };
      setLikes((prev) => ({ ...prev, [record.id]: next }));
      handlers?.onGoodsLike?.(record.id, next, kind);
    },
    [likeOf, setLikes, handlers],
  );

  /* ---------- 미니어처 ---------- */
  const createMiniature = useCallback(
    async (base: Omit<MiniatureRecord, 'id' | 'createdAt' | 'personalUseOnly'>, price: number): Promise<CreateOutcome> => {
      if (handlers?.onMiniatureCreate) {
        let record: MiniatureRecord = { ...base, id: makeId('mini'), createdAt: Date.now(), personalUseOnly: true };
        try {
          const blob = await (await fetch(record.image)).blob();
          const result = await handlers.onMiniatureCreate(record, blob, price);
          if (result?.insufficient) {
            needCharge(result.insufficient);
            return 'error';
          }
          if (!result?.id) {
            showToast(result?.error ?? '미니어처를 저장하지 못했어요');
            return 'error';
          }
          record = { ...record, id: result.id, image: result.url ?? record.image };
        } catch {
          showToast('미니어처를 저장하지 못했어요');
          return 'error';
        }
        setMiniatures((prev) => [record, ...prev]);
        lastMiniRef.current = record.id;
        return 'ok';
      }
      if (price > 0) {
        const paid = await commerce.spend(price, `미니어처 변환 · ${base.name}`, base.style);
        if (!paid) return 'error';
        if (paid.status === 'insufficient') return 'insufficient';
        if (paid.status === 'error') {
          showToast(paid.message);
          return 'error';
        }
      }
      const record: MiniatureRecord = { ...base, id: makeId('mini'), createdAt: Date.now(), personalUseOnly: true };
      setMiniatures((prev) => [record, ...prev]);
      lastMiniRef.current = record.id;
      return 'ok';
    },
    [commerce, handlers, setMiniatures, showToast, needCharge],
  );

  const placeLastMini = useCallback((): void => {
    const miniId = lastMiniRef.current;
    const item = miniId ? catalog[miniId] : undefined;
    setTab('home');
    setEditing(true);
    if (!item || !miniId) return;
    if (shownIds.has(miniId)) return;
    const target = firstEmpty(showroom, isBigItem(miniId));
    if (!target) {
      showToast('빈자리가 없어요. 내 굿즈에 들어 있으니 자리를 비우고 진열해 주세요');
      return;
    }
    commitShowroom(placeAt(showroom, miniId, target), `${josa(item.name, '을/를')} ${target.bay + 1}번 진열장에 세웠어요! 끌어서 자리를 바꿀 수 있어요`);
  }, [catalog, shownIds, showroom, isBigItem, commitShowroom, showToast]);

  /** 원스톱 자랑 — 자랑 글 등록 + 미니어처 바로 진열 + 덕지 갤러리 공유 */
  const handleGoodsPost = useCallback(
    (post: GoodsPost): void => {
      const miniId = post.miniId ?? lastMiniRef.current ?? undefined;
      const record: GoodsPost = {
        ...post,
        miniId,
        image: miniatures.find((mini) => mini.id === miniId)?.image ?? post.image,
      };
      setGoodsPosts((prev) => [record, ...prev]);
      let pending = false;
      try {
        const result = onGoodsPostCreate?.(record, post.image);
        if (result && typeof (result as Promise<unknown>).then === 'function') {
          pending = record.shareToGallery;
          void (result as Promise<{ galleryPostId?: string; url?: string }>)
            .then((value) => {
              if (value?.galleryPostId) {
                setGoodsPosts((prev) => prev.map((item) => (item.id === record.id ? { ...item, galleryPostId: value.galleryPostId } : item)));
                showToast('덕지 갤러리에도 올라갔어요 ✨');
              }
            })
            .catch((error: unknown) => {
              setGoodsPosts((prev) => prev.map((item) => (item.id === record.id ? { ...item, shareToGallery: false } : item)));
              showToast(error instanceof Error && error.message ? `덕지 갤러리에는 올리지 못했어요: ${error.message}` : '덕지 갤러리에는 올리지 못했어요');
            });
        }
      } catch {
        showToast('덕지 갤러리에는 올리지 못했어요');
      }
      sfx.play('badge');
      showToast(pending ? '자랑 글 등록! 덕지 갤러리에 올리는 중이에요' : record.shareToGallery ? '자랑 글 등록! 덕지 갤러리에도 올라갔어요 ✨' : '자랑 글을 등록했어요 ✨');
      placeLastMini();
    },
    [setGoodsPosts, onGoodsPostCreate, sfx, showToast, placeLastMini, miniatures],
  );

  /* ---------- 사진 ---------- */
  const addPhoto = useCallback(
    async (dataUrl: string, title: string, folder: string): Promise<void> => {
      let image = dataUrl;
      if (handlers?.onPhotoUpload) {
        const blob = await (await fetch(dataUrl)).blob();
        image = (await handlers.onPhotoUpload(blob, { title, folder })).url;
      }
      setPhotos((prev) => [{ id: makeId('ph'), title, caption: '', folder, image, createdAt: Date.now(), comments: [] }, ...prev]);
    },
    [handlers, setPhotos],
  );

  const uploadPhoto = useCallback(
    async (file: File, title: string, folder: string): Promise<void> => {
      if (!file.type.startsWith('image/')) {
        showToast('이미지 파일만 올릴 수 있어요');
        return;
      }
      setUploading(true);
      try {
        const compressed = await compressPhoto(await readFileAsDataUrl(file));
        await addPhoto(compressed, title, folder);
        showToast('사진첩에 올렸어요');
      } catch {
        showToast('사진을 올리지 못했어요');
      } finally {
        setUploading(false);
      }
    },
    [addPhoto, showToast],
  );

  /* ---------- 홈 소식 ---------- */
  const visibleDiary = useMemo(
    () => diary.filter((entry) => isOwner || entry.visibility === 'all' || (entry.visibility === 'ilchon' && viewerIsIlchon)),
    [diary, isOwner, viewerIsIlchon],
  );
  const news = useMemo<NewsItem[]>(() => {
    const items: NewsItem[] = [
      ...visibleDiary.map((entry) => ({ id: entry.id, tab: 'diary' as TabId, label: '다이어리', title: entry.text, at: entry.createdAt })),
      ...photos.map((photo) => ({ id: photo.id, tab: 'photos' as TabId, label: '사진첩', title: photo.title, at: photo.createdAt })),
      ...guestbook.map((entry) => ({ id: entry.id, tab: 'guest' as TabId, label: '방명록', title: entry.secret && !isOwner ? '비밀글이 남겨졌어요' : `${entry.name}: ${entry.text}`, at: entry.createdAt })),
      ...miniatures.map((mini) => ({ id: mini.id, tab: 'goods' as TabId, label: '미니어처', title: `${mini.name} 미니어처를 만들었어요`, at: mini.createdAt })),
    ];
    return items.sort((a, b) => b.at - a.at);
  }, [visibleDiary, photos, guestbook, miniatures, isOwner]);
  /* 새 글 = 최근 7일 */
  const fresh = (times: number[]): number => (now ? times.filter((at) => now - at < 7 * 86400000).length : 0);
  const counts: MenuCount[] = [
    { tab: 'home', label: '진열', count: shownCount, fresh: 0 },
    { tab: 'goods', label: '굿즈', count: goods.length + miniatures.length, fresh: fresh(miniatures.map((mini) => mini.createdAt)) },
    { tab: 'diary', label: '덕질 일기', count: visibleDiary.length, fresh: fresh(visibleDiary.map((entry) => entry.createdAt)) },
    { tab: 'photos', label: '사진', count: photos.length, fresh: fresh(photos.map((photo) => photo.createdAt)) },
    { tab: 'guest', label: '방명록', count: guestbook.length, fresh: fresh(guestbook.map((entry) => entry.createdAt)) },
    { tab: 'home', label: '덕메 한마디', count: reviews.length, fresh: fresh(reviews.map((review) => review.at)) },
  ];

  /* ---------- 프로필 · 히스토리 · 덕력 지수 ---------- */
  const history = useMemo<HistoryLine[]>(() => {
    const short = (date: string): string => date.replace(/^\d{2}(\d{2})-(\d{2})-(\d{2})$/, '$1.$2.$3');
    const lines: { key: string; text: string }[] = [
      ...goods.map((item) => ({ key: item.purchasedAt, text: `${item.name} 득템` })),
      ...friends.map((friend) => ({ key: friend.since, text: `${friend.name}님과 덕메 (${friend.ilchonName})` })),
      ...miniatures.map((mini) => ({ key: isoDate(new Date(mini.createdAt)), text: `${mini.name} 미니어처 제작` })),
    ];
    if (owner.openedAt) lines.push({ key: owner.openedAt, text: '덕룸 오픈!' });
    return lines
      .filter((line) => /^\d{4}-\d{2}-\d{2}$/.test(line.key))
      .sort((a, b) => (a.key < b.key ? 1 : -1))
      .slice(0, 8)
      .map((line) => ({ date: short(line.key), text: line.text }));
  }, [goods, friends, miniatures, owner.openedAt]);

  const stats: DuckStat[] = [
    { label: '수집력', value: goods.length + miniatures.length, max: 20 },
    { label: '꾸밈력', value: shownCount, max: 20 },
    { label: '소통력', value: guestbook.length + reviews.length, max: 30 },
    { label: '기록력', value: diary.length + photos.length, max: 30 },
    { label: '덕메력', value: friends.length, max: 10 },
  ];
  const favoriteSeries = useMemo(() => {
    const tally: Record<string, number> = {};
    goods.forEach((item) => {
      tally[item.series] = (tally[item.series] ?? 0) + item.quantity;
    });
    return Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] ?? '';
  }, [goods]);

  /* ---------- 탭 ---------- */
  const goTab = useCallback((next: TabId): void => {
    setTab(next);
    if (typeof window !== 'undefined') {
      const top = document.querySelector('.duckroom-root .dk-nav');
      if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const closeSheet = useCallback((): void => {
    setSheet((current) => {
      if (current?.type === 'guide') storage.set(STORAGE_KEYS.guideSeen, '1');
      return null;
    });
  }, [storage]);

  /* ---------- 덕룸 투어 ---------- */
  const visitFriend = visitId ? friends.find((friend) => friend.id === visitId) : undefined;
  const surf = useCallback(
    (friendId: string): void => {
      setVisitId(friendId);
      setSheet(null);
    },
    [],
  );
  const randomSurf = useCallback((): void => {
    if (friends.length === 0) {
      showToast('아직 덕메가 없어요');
      return;
    }
    const pool = friends.filter((friend) => friend.id !== visitId);
    const pick = (pool.length > 0 ? pool : friends)[Math.floor(Math.random() * (pool.length > 0 ? pool.length : friends.length))];
    setVisitId(pick.id);
  }, [friends, visitId, showToast]);

  /* ---------- 시트 파생 ---------- */
  const sheetGoods = sheet?.type === 'goods' || sheet?.type === 'showcase' ? goods.find((item) => item.id === sheet.goodsId) : undefined;
  const sheetPost = sheetGoods ? goodsPosts.find((post) => post.goodsId === sheetGoods.id || post.title === sheetGoods.name) : undefined;
  const sheetMini = sheet?.type === 'mini' ? miniatures.find((item) => item.id === sheet.miniId) : undefined;
  const sheetPhoto = sheet?.type === 'photo' ? photos.find((photo) => photo.id === sheet.photoId) : undefined;
  const pendingBegs = commerce.begs.filter((beg) => beg.direction === 'in' && beg.status === 'pending').length;
  const visitShowroom = useMemo<ShowroomState | null>(() => {
    if (!visitFriend) return null;
    const allow = (id: string) => Boolean(catalog[id]) && catalog[id].kind !== 'decor';
    const opts = { maxBays: 3, ownsCabinet: () => true, ownsLight: () => true, canShow: allow, ownsFurniture: () => true, ownsProp: () => true };
    if (visitFriend.room.showroom) return normalizeShowroom(visitFriend.room.showroom, opts);
    const ids = legacyItemIds(visitFriend.room.layout, visitFriend.room.placement).filter(allow);
    /* 진열장 정보가 없는 덕메는 빈 원목 선반에서 시작 (구버전 배치가 있으면 그 굿즈만 자동 진열) */
    return autoArrange(normalizeShowroom(EMPTY_SHOWROOM, opts), ids, isBigItem, (id) => catalog[id]?.price ?? 0);
  }, [visitFriend, catalog, isBigItem]);
  const openShop = useCallback((category?: ShopCategory | 'all', sub: ShopSub = 'items'): void => {
    setShopSub(sub);
    setSheet({ type: 'shop', category });
  }, []);
  const playTrack = useCallback(
    (id: string): void => {
      setPreviewTrackId(null);
      setBgmTrackId(id);
      setBgmSource((prev) => ({ ...prev, kind: 'builtin', id }));
      handlers?.onBgmChange?.(id);
      onBgmSourceChange?.({ kind: 'builtin', id });
    },
    [setBgmTrackId, setBgmSource, handlers, onBgmSourceChange],
  );

  /** BGM 소스 바꾸기 — 덕룸 BGM / 유튜브(allowYoutube일 때만, 누구나 무료) */
  const changeBgmSource = useCallback(
    (next: BgmSource): void => {
      if (next.kind === 'youtube' && !allowYoutube) return;
      setBgmSource({ ...next, volume: next.volume ?? bgmVolume });
      onBgmSourceChange?.(next);
      if (next.kind === 'builtin') {
        setBgmTrackId(next.id);
        bgm.start();
      } else {
        bgm.stop();
        sfx.play('toggle');
      }
    },
    [setBgmSource, onBgmSourceChange, setBgmTrackId, bgm, bgmVolume, allowYoutube, sfx],
  );
  const giftOwner = (): void => setSheet({ type: 'gift', mode: 'gift', fixedFriendId: 'owner' });
  const editAvatar = (): void => goTab('avatar');
  const editProfile = (): void => {
    setAdminSub('profile');
    goTab('admin');
    setProfileEditRequest((value) => value + 1);
  };
  const light = LIGHT_MAP[showroom.light];

  const avatarPane = (
    <MinimiPane
      look={look}
      bubbleStyle={bubbleStyle}
      statusText={status.text}
      mood={status.mood}
      level={level}
      assetBasePath={assetBasePath}
      owns={owns}
      onOpenBadges={() => setSheet({ type: 'badges' })}
      onCheckout={(draft, itemIds) => openCheckout(itemIds, { kind: 'look', look: draft }, '덕캐 꾸미기 구매')}
      onSave={(draft) => {
        setLook(draft);
        handlers?.onAvatarSave?.(draft);
        showToast('덕캐를 저장했어요');
      }}
      onBubbleChange={(id) => applyItem(shopId('bb', id))}
      onBuyBubble={(id) => openCheckout([shopId('bb', id)], { kind: 'bubble', styleId: id })}
      onStatusChange={(text) => {
        setStatus((prev) => ({ ...prev, text }));
        handlers?.onStatusChange?.({ mood: status.mood, text, bubbleStyle });
      }}
      onMoodChange={(mood) => {
        setStatus((prev) => ({ ...prev, mood }));
        handlers?.onStatusChange?.({ mood, text: status.text, bubbleStyle });
      }}
    />
  );

  /* ---------- 렌더 ---------- */
  return (
    <div
      className={`duckroom-root skin-${skinDef.id}${skinDef.dark ? ' skin-dark' : ''}${skinDef.fx ? ` fx-${skinDef.fx}` : ''}${editing && isOwner ? ' is-editing' : ''}`}
      style={skinStyle(skinDef) as CSSProperties}
      data-theme={theme === 'system' ? undefined : theme}
    >
      {skinDef.art ? <img className="dk-skin-art" src={characterImageUrl(assetBasePath, skinDef.art)} alt="" aria-hidden="true" draggable={false} /> : null}
      {skinDef.fx === 'snow' ? <div className="dk-fx-snow" aria-hidden="true" /> : null}

      <TopBar
        viewer={viewer}
        ownerName={owner.name}
        handle={owner.handle}
        today={visits.today}
        total={visits.total}
        balance={commerce.balance}
        begCount={pendingBegs}
        level={level}
        levelTitle={levelTitle}
        assetBasePath={assetBasePath}
        badge={equippedBadge}
        bgm={{
          source: bgmSource,
          track: builtinTrack ?? currentTrack,
          trackCount: ownedTracks.length,
          playing: bgm.playing,
          volume: bgmVolume,
          ownsTrack: (id) => owns(shopId('bgm', id)),
          allowYoutube,
          onReport: onMediaReport ? (report) => onMediaReport({ ...report, roomHandle: owner.handle }) : undefined,
          onYoutubePlayingChange: setYoutubePlaying,
          onToggle: bgm.toggle,
          onNext: () => {
            if (ownedTracks.length < 2) return;
            const index = ownedTracks.findIndex((track) => track.id === currentTrack?.id);
            playTrack(ownedTracks[(index + 1) % ownedTracks.length].id);
          },
          onVolume: (volume) => setBgmVolume(volume),
          onBuyTrack: (trackId) => openCheckout([shopId('bgm', trackId)], { kind: 'apply', itemId: shopId('bgm', trackId) }, 'BGM 구매'),
          onOpenStore: () => openShop('bgm'),
          onOpenFurniture: () => openShop('audio'),
          onSourceChange: changeBgmSource,
          onToast: showToast,
        }}
        onOpenShop={() => openShop('all', pendingBegs > 0 ? 'gifts' : 'items')}
        onCharge={() => setSheet({ type: 'charge' })}
        onGiftOwner={giftOwner}
        onApplyIlchon={() => setSheet({ type: 'ilchonApply' })}
        onGuide={() => setSheet({ type: 'guide' })}
        onCopyAddress={copyAddress}
        onShare={shareRoom}
        onOpenBadges={() => setSheet({ type: 'badges' })}
        onToggleViewer={demoControls ? () => setViewer((value) => (value === 'owner' ? 'visitor' : 'owner')) : undefined}
      />

      <div className="dk-stage">
        {!isOwner ? (
          <div className="dk-visitor-banner" role="status">
            <b>{josa(viewerName, '으로/로')}</b> {owner.name}님의 덕룸을 구경하는 중이에요
          </div>
        ) : null}

        <NavPills tabs={tabs} active={tab} onChange={goTab} badges={isOwner ? { admin: requests.length } : undefined} />

        {tab === 'home' ? (
          <section className="dk-hero" aria-label={`${owner.name}의 진열장`}>
            <div className="dk-hero-head">
              <div>
                <h2>{owner.name}의 진열장</h2>
                <p>
                  진열 <b>{shownCount}</b>점 · 진열장 {showroom.bays.length}칸 · {light?.name ?? '기본 실내등'}
                </p>
              </div>
              {isOwner ? (
                <div className="dk-hero-actions">
                  {!editing ? (
                    <>
                      <button type="button" className="dk-btn sm" onClick={() => openShop('room')}>
                        진열장·조명 상점
                      </button>
                      <button type="button" className="dk-btn sm main" onClick={() => setEditing(true)}>
                        🏛 진열 꾸미기
                      </button>
                      <button type="button" className="dk-btn sm" onClick={() => setSfxMuted(sfxMuted === '1' ? '' : '1')} title="UI 효과음 켜기/끄기">
                        {sfxMuted === '1' ? '🔇 효과음' : '🔔 효과음'}
                      </button>
                    </>
                  ) : (
                    <span className="dk-editing-badge">꾸미는 중</span>
                  )}
                </div>
              ) : (
                <span className="tiny">굿즈를 누르면 자랑 카드가 열려요</span>
              )}
            </div>
            <ShowroomStudio
              state={showroom}
              catalog={catalog}
              editing={editing && isOwner}
              placingCabinet={placingCabinet}
              onPlacingCabinetChange={setPlacingCabinet}
              assetBasePath={assetBasePath}
              focusProp={focusProp}
              audio={showroom.audio}
              playing={bgm.playing || youtubePlaying}
              onAudioTap={() => {
                /* 오디오 가구 = 꾸미기 가구. 누르면 덕룸 BGM 재생/멈춤 */
                if (bgmSource.kind === 'youtube') showToast('유튜브는 위쪽 BGM 플레이어에서 재생해요');
                else bgm.toggle();
              }}
              emptyHint={
                isOwner ? (
                  <>
                    <b>{showroomItems.some((item) => item.kind !== 'badge') ? '아직 진열한 굿즈가 없어요' : '텅 빈 진열실이에요'}</b>
                    <p>
                      {showroomItems.some((item) => item.kind !== 'badge')
                        ? `내 굿즈 ${showroomItems.filter((item) => item.kind !== 'badge').length}개가 기다리고 있어요. 진열장에 올려 자랑해 보세요.`
                        : '첫 진열장을 들여놓거나, 굿즈 사진으로 미니어처를 만들어 세워 보세요. 진열장·조명·벽지는 모두 덕포인트로 꾸밀 수 있어요.'}
                    </p>
                    <div className="dk-empty-cta">
                      <button type="button" className="dk-btn sm main" onClick={() => setEditing(true)}>
                        🏛 진열 시작하기
                      </button>
                      <button type="button" className="dk-btn sm" onClick={() => openShop('showcase')}>
                        단독 진열대 보기
                      </button>
                      <button
                        type="button"
                        className="dk-btn sm"
                        onClick={() => {
                          setGoodsSub('studio');
                          setTab('goods');
                        }}
                      >
                        📸 미니어처 공방
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <b>아직 진열한 굿즈가 없어요</b>
                    <p>{owner.name}님의 첫 진열을 기다리는 중이에요.</p>
                  </>
                )
              }
              wallpapers={wallpapers}
              floors={floors}
              wallId={activeWallpaper.id}
              floorId={activeFloor.id}
              maxBays={maxBays}
              avatar={{ look, bubbleText: status.text, bubbleStyle, name: owner.name }}
              items={showroomItems}
              owns={owns}
              isBig={isBigItem}
              onChange={(next, message) => commitShowroom(next, message)}
              onBuy={(sid, context) => {
                if (context?.bay !== undefined) pendingBay.current = context.bay;
                openCheckout([sid], { kind: 'apply', itemId: sid });
              }}
              onWall={(id) => applyItem(shopId('wp', id))}
              onFloor={(id) => applyItem(shopId('fl', id))}
              onItemTap={(id) => {
                const item = catalog[id];
                if (item?.kind === 'goods') setSheet({ type: 'showcase', goodsId: id });
                else if (item?.kind === 'mini') setSheet({ type: 'mini', miniId: id });
              }}
              onDone={() => {
                setEditing(false);
                showToast('진열장 저장 완료!');
              }}
            />
          </section>
        ) : null}

        <div className="dk-cols">
          <aside className="dk-side">
            <ProfileCard
              owner={owner}
              viewer={viewer}
              look={look}
              mood={status.mood}
              statusText={status.text}
              intro={profile.intro}
              stats={stats}
              history={history}
              friends={friends}
              requestCount={requests.length}
              assetBasePath={assetBasePath}
              level={level}
              exp={exp}
              nextExp={nextExp}
              levelTitle={levelTitle}
              points={duckjiPoints}
              badge={equippedBadge}
              badgeCount={ownedBadges.length}
              onOpenBadges={() => setSheet({ type: 'badges' })}
              onCopyAddress={copyAddress}
              onShare={shareRoom}
              onMoodChange={(mood) => {
                setStatus((prev) => ({ ...prev, mood }));
                handlers?.onStatusChange?.({ mood, text: status.text, bubbleStyle });
              }}
              onEditAvatar={editAvatar}
              onEditProfile={editProfile}
              onOpenIlchon={() => setSheet({ type: 'ilchon' })}
              onApplyIlchon={() => setSheet({ type: 'ilchonApply' })}
              onVisitFriend={surf}
              onRandom={randomSurf}
            />
          </aside>

          <main className="dk-content">
            {tab === 'home' && allowThemeSong ? (
              <ThemeSongCard
                song={themeSong}
                viewer={viewer}
                onEdit={
                  isOwner
                    ? () => {
                        setAdminSub('bgm');
                        goTab('admin');
                      }
                    : undefined
                }
              />
            ) : null}
            {tab === 'home' && !allowThemeSong && homeTrack ? (
              <RoomBgmCard
                track={homeTrack}
                viewer={viewer}
                playing={bgm.playing && !previewTrackId}
                owned={owns(shopId('bgm', homeTrack.id))}
                price={BGM_PRICE[homeTrack.id] ?? 500}
                onToggle={() => {
                  setPreviewTrackId(null);
                  bgm.toggle();
                }}
                onBuy={() => openCheckout([shopId('bgm', homeTrack.id)], { kind: 'apply', itemId: shopId('bgm', homeTrack.id) }, 'BGM 구매')}
                onChange={
                  isOwner
                    ? () => {
                        setAdminSub('bgm');
                        goTab('admin');
                      }
                    : undefined
                }
                onShop={() => openShop('bgm')}
              />
            ) : null}
            {tab === 'home' ? (
              <HomePane
                viewer={viewer}
                news={news}
                counts={counts}
                reviews={reviews}
                viewerName={viewerName}
                viewerIlchonName={viewerIsIlchon ? '덕메' : '방문자'}
                onGoTab={goTab}
                onPostReview={(text) => {
                  const review: IlchonReview = { id: makeId('rv'), fromName: viewerName, ilchonName: viewerIsIlchon ? '덕메' : '방문자', text, at: Date.now(), mine: true };
                  setReviews((prev) => [review, ...prev]);
                  handlers?.onIlchonReviewPost?.('owner', text);
                  showToast('덕메 한마디를 남겼어요');
                }}
                onDeleteReview={(id) => {
                  setReviews((prev) => prev.filter((review) => review.id !== id));
                  handlers?.onIlchonReviewDelete?.(id);
                }}
                onReportReview={handlers?.onReport ? (id) => handlers.onReport?.({ kind: 'review', id }) : undefined}
              />
            ) : null}

            {tab === 'badges' ? (
              <BadgeBoardTab
                viewer={viewer}
                level={level}
                ownerName={owner.name}
                assetBasePath={assetBasePath}
                equippedId={badgePrefs.equipped ?? equippedBadge.id}
                placedIds={Array.from(shownIds)
                  .filter((id) => id.startsWith('bd:'))
                  .map((id) => id.slice(3))}
                onEquip={equipBadge}
                onPlace={placeBadgeFromBoard}
              />
            ) : null}

            {tab === 'avatar' && isOwner ? <div className="dk-card">{avatarPane}</div> : null}

            {tab === 'admin' && isOwner ? (
              <div className="dk-card">
                <AdminPane
                  sub={adminSub}
                  onSubChange={setAdminSub}
                  profile={
                    <ProfilePane
                      viewer={viewer}
                      owner={owner}
                      look={look}
                      mood={status.mood}
                      intro={profile.intro}
                      history={history}
                      editRequest={profileEditRequest}
                      facts={[
                        { label: '이름', value: owner.name },
                        { label: '덕룸 주소', value: `duckji.com/${owner.handle}` },
                        { label: '덕력', value: `Lv.${owner.level}` },
                        { label: '최애', value: owner.favorite ?? favoriteSeries ?? '-' },
                        { label: '굿즈', value: `${goods.length + miniatures.length}점` },
                        { label: '덕메', value: `${friends.length}명` },
                        ...(owner.openedAt ? [{ label: '덕룸 오픈', value: owner.openedAt.replace(/-/g, '.') }] : []),
                      ]}
                      onSaveIntro={(intro) => {
                        setProfile({ intro });
                        handlers?.onProfileChange?.({ intro });
                        showToast('소개글을 저장했어요');
                      }}
                    />
                  }
                  bgm={
                    <>
                      <JukeboxPane
                        viewer={viewer}
                        owned={ownedTracks}
                        current={currentTrack}
                        playing={bgm.playing}
                        onPlay={(id) => {
                          playTrack(id);
                          bgm.start();
                        }}
                        onOpenShop={() => openShop('bgm')}
                      />
                      {allowThemeSong ? <ThemeSongEditor song={themeSong} onSave={saveThemeSong} onToast={showToast} /> : null}
                    </>
                  }
                  skins={HOMPY_SKINS}
                  activeSkin={skinDef.id}
                  owns={owns}
                  assetBasePath={assetBasePath}
                  friendsCount={friends.length}
                  requestCount={requests.length}
                  balance={commerce.balance}
                  shownCount={shownCount}
                  onApplySkin={(id) => applyItem(shopId('skin', id))}
                  onBuySkin={(id) => openCheckout([shopId('skin', id)], { kind: 'apply', itemId: shopId('skin', id) })}
                  onEditRoom={() => {
                    goTab('home');
                    setEditing(true);
                  }}
                  onOpenIlchon={() => setSheet({ type: 'ilchon' })}
                  onCharge={() => setSheet({ type: 'charge' })}
                  onOpenLedger={() => openShop('all', 'ledger')}
                />
              </div>
            ) : null}

            {tab === 'goods' ? (
              <div className="dk-card">
                <GoodsPane
                  viewer={viewer}
                  sub={goodsSub}
                  onSubChange={setGoodsSub}
                  goods={goods}
                  miniatures={miniatures}
                  catalog={catalog}
                  isPlaced={(id) => shownIds.has(id)}
                  onTogglePlace={togglePlace}
                  onOpenGoods={(id) => setSheet({ type: 'showcase', goodsId: id })}
                  onOpenMini={(id) => setSheet({ type: 'mini', miniId: id })}
                  posts={goodsPosts}
                  onOpenPost={(postId) => {
                    const post = goodsPosts.find((item) => item.id === postId);
                    const target = post?.goodsId ?? goods.find((item) => item.name === post?.title)?.id;
                    if (target) setSheet({ type: 'showcase', goodsId: target });
                    else showToast('자랑 글의 굿즈를 찾지 못했어요');
                  }}
                  onStartStudio={() => {
                    setGoodsSub('studio');
                    setTab('goods');
                  }}
                  locked={lockedCollection}
                  goldEggs={goldEggs}
                  characters={characters}
                  pilgrimage={pilgrimage}
                  studio={
                    <MiniatureStudio
                      photos={photos}
                      assetBasePath={assetBasePath}
                      balance={commerce.balance}
                      provider3d={miniature3dProvider}
                      aiCutout={aiCutoutOptions}
                      segmentProvider={segmentProvider}
                      initialPhotoId={studioPhotoId}
                      sampleGoodsImage={goods.length > 0 ? goodsImageUrl(assetBasePath, (goods.find((item) => item.id === 'g2890') ?? goods[0]).image) : undefined}
                      onCreate={createMiniature}
                      onSavePhoto={(image, title) => void addPhoto(image, title, photoFolders[0] ?? '굿즈 인증샷')}
                      onPlace={placeLastMini}
                      onGoodsPostCreate={handleGoodsPost}
                      onNeedCharge={needCharge}
                      onToast={showToast}
                      onWalletSync={commerce.syncWallet}
                    />
                  }
                />
              </div>
            ) : null}

            {tab === 'diary' ? (
              <div className="dk-card">
                <DiaryPane
                  viewer={viewer}
                  viewerIsIlchon={viewerIsIlchon}
                  entries={diary}
                  onAdd={(entry) => {
                    const record: DiaryEntry = { ...entry, id: makeId('dy'), createdAt: Date.now() };
                    setDiary((prev) => [record, ...prev]);
                    handlers?.onDiarySave?.(record);
                    showToast('일기를 저장했어요');
                  }}
                  onDelete={(id) => {
                    setDiary((prev) => prev.filter((entry) => entry.id !== id));
                    handlers?.onDiaryDelete?.(id);
                    showToast('일기를 지웠어요');
                  }}
                />
              </div>
            ) : null}

            {tab === 'photos' ? (
              <div className="dk-card">
                <PhotoPane
                  viewer={viewer}
                  photos={photos}
                  folders={photoFolders}
                  assetBasePath={assetBasePath}
                  uploading={uploading}
                  onUpload={(file, title, folder) => void uploadPhoto(file, title, folder)}
                  onOpen={(photoId) => setSheet({ type: 'photo', photoId })}
                />
              </div>
            ) : null}

            {tab === 'guest' ? (
              <div className="dk-card">
                <GuestbookPane
                  viewer={viewer}
                  viewerName={viewerName}
                  viewerLook={viewerLook}
                  entries={guestbook}
                  assetBasePath={assetBasePath}
                  onPost={(text, secret) => {
                    const entry: GuestbookEntry = { id: makeId('gb'), name: viewerName, text, createdAt: Date.now(), look: viewerLook, secret, mine: true };
                    setGuestbook((prev) => [entry, ...prev]);
                    handlers?.onGuestbookPost?.(entry);
                    showToast('방명록을 남겼어요');
                  }}
                  onDelete={(id) => {
                    setGuestbook((prev) => prev.filter((entry) => entry.id !== id));
                    handlers?.onGuestbookDelete?.(id);
                    showToast('지웠어요');
                  }}
                  onReport={handlers?.onReport ? (id) => handlers.onReport?.({ kind: 'guestbook', id }) : undefined}
                  onReply={(id, text) => {
                    setGuestbook((prev) => prev.map((entry) => (entry.id === id ? { ...entry, reply: { text, at: Date.now() } } : entry)));
                    handlers?.onGuestbookReply?.(id, text);
                    showToast('답글을 달았어요');
                  }}
                />
              </div>
            ) : null}
          </main>
        </div>
        <p className="dk-footer">덕지 · 덕후들의 성지 — 굿즈 사진은 개인 소장·전시 용도로만 쓰여요</p>
      </div>

      {/* ---------------- 시트 ---------------- */}
      {sheet?.type === 'shop' && isOwner ? (
        <Sheet title="🎁 선물가게" onClose={closeSheet} size="lg">
          <ShopPane
            sub={shopSub}
            onSubChange={setShopSub}
            balance={commerce.balance}
            ledger={commerce.ledger}
            gifts={commerce.gifts}
            begs={commerce.begs}
            owns={owns}
            assetBasePath={assetBasePath}
            look={look}
            wallpaperId={activeWallpaper.id}
            floorId={activeFloor.id}
            isApplied={isApplied}
            initialCategory={sheet.category}
            onBuy={(itemId) => openCheckout([itemId], { kind: 'apply', itemId }, undefined, sheet)}
            onApply={applyItem}
            onGift={(itemId) => setSheet({ type: 'gift', mode: 'gift', itemId, returnTo: sheet })}
            onBeg={(itemId) => setSheet({ type: 'gift', mode: 'beg', itemId, returnTo: sheet })}
            onCharge={() => setSheet({ type: 'charge', returnTo: sheet })}
            onGiftBack={(beg) => setSheet({ type: 'gift', mode: 'gift', itemId: beg.itemId, fixedFriendId: beg.counterpartId, begId: beg.id, returnTo: sheet })}
            onDeclineBeg={(id) => {
              commerce.declineBeg(id);
              showToast('조르기를 거절했어요');
            }}
            onPreviewBgm={(trackId) => {
              setPreviewTrackId(trackId);
              if (!bgm.playing) bgm.start();
              if (previewTimer.current) clearTimeout(previewTimer.current);
              const seconds = trackPreviewSeconds(BGM_TRACKS.find((track) => track.id === trackId));
              previewTimer.current = setTimeout(() => setPreviewTrackId(null), seconds * 1000);
              showToast(`미리듣기 ${seconds}초 ♪`);
            }}
          />
        </Sheet>
      ) : null}

      {sheet?.type === 'showcase' && sheetGoods ? (
        <GoodsShowcase
          goods={sheetGoods}
          imageSrc={catalog[sheetGoods.id]?.image ?? ''}
          story={sheetPost?.story || comments[sheetGoods.id] || sheetGoods.comment}
          tags={sheetPost?.tags ?? [sheetGoods.series]}
          likes={likeOf(sheetGoods)}
          ownerName={owner.name}
          handle={owner.handle}
          placed={shownIds.has(sheetGoods.id)}
          isOwner={isOwner}
          onToggleLike={(kind) => toggleLike(sheetGoods, kind)}
          onMove={() => startMove(sheetGoods.id)}
          onRemove={() => {
            setSheet(null);
            removeItem(sheetGoods.id);
          }}
          onToast={showToast}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'badges' ? (
        <BadgeDrawer
          level={level}
          assetBasePath={assetBasePath}
          equippedId={badgePrefs.equipped ?? equippedBadge.id}
          placedIds={Array.from(shownIds).filter((id) => id.startsWith('bd:')).map((id) => id.slice(3))}
          onEquip={equipBadge}
          onPlace={placeBadge}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'goods' && sheetGoods ? (
        <GoodsSheet
          viewer={viewer}
          goods={sheetGoods}
          imageSrc={catalog[sheetGoods.id]?.image ?? ''}
          comment={comments[sheetGoods.id] ?? sheetGoods.comment}
          likes={likeOf(sheetGoods)}
          placed={shownIds.has(sheetGoods.id)}
          onChangeComment={(text) => {
            setComments((prev) => ({ ...prev, [sheetGoods.id]: text }));
            handlers?.onGoodsComment?.(sheetGoods.id, text);
          }}
          onToggleLike={(kind) => toggleLike(sheetGoods, kind)}
          onMoveItem={() => startMove(sheetGoods.id)}
          onRemoveItem={() => {
            setSheet(null);
            removeItem(sheetGoods.id);
          }}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'mini' && sheetMini ? (
        <MiniSheet
          viewer={viewer}
          mini={sheetMini}
          placed={shownIds.has(sheetMini.id)}
          onMoveItem={() => startMove(sheetMini.id)}
          onTogglePlace={() => {
            setSheet(null);
            togglePlace(sheetMini.id);
          }}
          onDelete={() => {
            if (shownIds.has(sheetMini.id)) commitShowroom(removeFromShowroom(showroom, sheetMini.id));
            setMiniatures((prev) => prev.filter((item) => item.id !== sheetMini.id));
            handlers?.onMiniatureDelete?.(sheetMini.id);
            setSheet(null);
            showToast('미니어처를 지웠어요');
          }}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'guide' ? <GuideSheet onClose={closeSheet} /> : null}

      {sheet?.type === 'charge' ? (
        <ChargeSheet
          balance={commerce.balance}
          packs={CHARGE_PACKS}
          shortfall={sheet.shortfall}
          busy={commerce.busy}
          demo={demoCommerce}
          onCharge={commerce.charge}
          onDone={() => {
            const back = sheet.returnTo;
            setSheet(back ?? null);
            showToast('덕포인트가 충전됐어요!');
          }}
          onClose={() => setSheet(sheet.returnTo?.type === 'shop' ? sheet.returnTo : null)}
        />
      ) : null}

      {sheet?.type === 'checkout' ? (
        <CheckoutSheet
          title={sheet.title}
          itemIds={sheet.itemIds}
          balance={commerce.balance}
          owns={owns}
          busy={commerce.busy}
          assetBasePath={assetBasePath}
          baseLook={sheet.after?.kind === 'look' ? sheet.after.look : look}
          onConfirm={async () => {
            const result = await commerce.purchase(sheet.itemIds);
            if (result?.status === 'ok' && sheet.after?.kind === 'look') runAfter(sheet.after);
            return result;
          }}
          onNeedCharge={needCharge}
          successAction={
            sheet.after && sheet.after.kind !== 'look'
              ? {
                  label: sheet.after.kind === 'bubble' ? '바로 쓰기' : sheet.itemIds[0]?.startsWith('ch:') ? '진열하기' : '바로 적용',
                  run: () => runAfter(sheet.after),
                }
              : undefined
          }
          onClose={() => setSheet(sheet.returnTo ?? null)}
        />
      ) : null}

      {sheet?.type === 'gift' ? (
        <GiftSheet
          mode={sheet.mode}
          itemId={sheet.itemId}
          friends={sheet.fixedFriendId === 'owner' ? [{ id: 'owner', name: owner.name, ilchonName: '방 주인' }] : friends}
          fixedFriendId={sheet.fixedFriendId}
          balance={commerce.balance}
          busy={commerce.busy}
          assetBasePath={assetBasePath}
          onNeedCharge={needCharge}
          onSubmit={async (itemId, friendId, message) => {
            const target = friendId === 'owner' ? { id: 'owner', name: owner.name } : friends.find((friend) => friend.id === friendId);
            if (!target) return null;
            const result = sheet.mode === 'gift' ? await commerce.gift(itemId, target, message, sheet.begId) : await commerce.beg(itemId, target, message);
            if (result?.status === 'ok') {
              setSheet(sheet.returnTo ?? null);
              showToast(sheet.mode === 'gift' ? `${target.name}님에게 선물을 보냈어요 🎁` : `${target.name}님에게 졸랐어요 🥺`);
            }
            return result;
          }}
          onClose={() => setSheet(sheet.returnTo ?? null)}
        />
      ) : null}

      {sheet?.type === 'photo' && sheetPhoto ? (
        <PhotoSheet
          viewer={viewer}
          viewerName={viewerName}
          photo={sheetPhoto}
          assetBasePath={assetBasePath}
          onComment={(text) => {
            setPhotos((prev) =>
              prev.map((photo) => (photo.id === sheetPhoto.id ? { ...photo, comments: [...photo.comments, { id: makeId('pc'), name: viewerName, text, at: Date.now(), mine: true }] } : photo)),
            );
            handlers?.onPhotoComment?.(sheetPhoto.id, text);
          }}
          onMakeMiniature={() => {
            setSheet(null);
            setStudioPhotoId(sheetPhoto.id);
            setGoodsSub('studio');
            setTab('goods');
          }}
          onDelete={() => {
            setPhotos((prev) => prev.filter((photo) => photo.id !== sheetPhoto.id));
            handlers?.onPhotoDelete?.(sheetPhoto.id);
            setSheet(null);
            showToast('사진을 지웠어요');
          }}
          onDeleteComment={
            handlers?.onPhotoCommentDelete
              ? (commentId) => {
                  setPhotos((prev) => prev.map((photo) => (photo.id === sheetPhoto.id ? { ...photo, comments: photo.comments.filter((c) => c.id !== commentId) } : photo)));
                  handlers.onPhotoCommentDelete?.(commentId);
                }
              : undefined
          }
          onReport={handlers?.onReport}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'ilchon' ? (
        <IlchonSheet
          friends={friends}
          requests={requests}
          onAccept={(request, mine, theirs) => {
            const friend: IlchonFriend = {
              id: `u_${request.id}`,
              name: request.fromName,
              handle: request.fromHandle,
              ilchonName: mine,
              myIlchonName: theirs,
              look: request.look,
              statusText: '',
              room: { wallpaperId: 'burgundy', floorId: 'oak', layout: [] },
              since: isoDate(new Date()),
            };
            setFriends((prev) => [...prev, friend]);
            setRequests((prev) => prev.filter((item) => item.id !== request.id));
            handlers?.onIlchonAccept?.(request, { myNameForThem: mine, theirNameForMe: theirs });
            showToast(`${request.fromName}님과 덕메가 됐어요! (${mine})`);
          }}
          onDecline={(id) => {
            setRequests((prev) => prev.filter((item) => item.id !== id));
            handlers?.onIlchonDecline?.(id);
            showToast('덕메 신청을 거절했어요');
          }}
          onVisit={surf}
          onBreak={(id) => {
            setFriends((prev) => prev.filter((friend) => friend.id !== id));
            handlers?.onIlchonBreak?.(id);
            showToast('덕메를 끊었어요');
          }}
          onClose={closeSheet}
        />
      ) : null}

      {sheet?.type === 'ilchonApply' ? (
        <IlchonApplySheet
          ownerName={owner.name}
          onSubmit={(mine, theirs, message) => {
            handlers?.onIlchonRequest?.({ myNameForOwner: mine, ownerNameForMe: theirs, message });
            setSheet(null);
            showToast(`${owner.name}님께 덕메 신청을 보냈어요 (${mine} ↔ ${theirs})`);
          }}
          onClose={closeSheet}
        />
      ) : null}

      {visitFriend ? (
        <VisitOverlay
          friend={visitFriend}
          friends={friends}
          showroom={visitShowroom ?? EMPTY_SHOWROOM}
          audio={visitShowroom?.audio}
          catalog={catalog}
          assetBasePath={assetBasePath}
          viewerName={viewerName}
          viewerLook={look}
          reactions={likes[`visit_${visitFriend.id}`] ?? visitFriend.reactions ?? (demo ? { envy: 12, god: 5, mine: '' } : { envy: 0, god: 0, mine: '' })}
          guestbook={handlers?.onGuestbookPost ? visitFriend.guestbook ?? [] : guestbook}
          onReact={(kind) => {
            const key = `visit_${visitFriend.id}`;
            const current = likes[key] ?? visitFriend.reactions ?? (demo ? { envy: 12, god: 5, mine: '' } : { envy: 0, god: 0, mine: '' });
            handlers?.onRoomReact?.(visitFriend.id, kind);
            const flag = kind === 'envy' ? 'e' : 'g';
            const liked = current.mine.includes(flag);
            setLikes((prev) => ({
              ...prev,
              [key]: {
                envy: kind === 'envy' ? Math.max(0, current.envy + (liked ? -1 : 1)) : current.envy,
                god: kind === 'god' ? Math.max(0, current.god + (liked ? -1 : 1)) : current.god,
                mine: liked ? current.mine.replace(flag, '') : current.mine + flag,
              },
            }));
            sfx.play('tap');
            showToast(liked ? '리액션을 취소했어요' : kind === 'envy' ? '부럽다! 리액션을 남겼어요 😲' : '갓생덕후! 리액션을 남겼어요 🔥');
          }}
          onGuestbook={(text, secret) => {
            const entry: GuestbookEntry = { id: makeId('gb'), name: viewerName, text, createdAt: Date.now(), look: viewerLook, secret, mine: true };
            if (handlers?.onGuestbookPost) handlers.onGuestbookPost(entry, visitFriend.id);
            else setGuestbook((prev) => [entry, ...prev]);
            sfx.play('tap');
            showToast('방명록을 남겼어요 💌');
          }}
          onReview={(text) => {
            handlers?.onIlchonReviewPost?.(visitFriend.id, text);
            showToast(`${visitFriend.name}님 덕룸에 덕메 한마디를 남겼어요`);
          }}
          onGift={() => {
            const id = visitFriend.id;
            setVisitId(null);
            setSheet({ type: 'gift', mode: 'gift', fixedFriendId: id });
          }}
          onBeg={() => {
            const id = visitFriend.id;
            setVisitId(null);
            setSheet({ type: 'gift', mode: 'beg', fixedFriendId: id });
          }}
          onNext={randomSurf}
          onSurf={surf}
          onCopyAddress={() => {
            const text = shareUrl ? `${shareUrl.split('?')[0]}?member=${encodeURIComponent(visitFriend.handle.replace(/^@/, ''))}` : `https://duckji.com/${visitFriend.handle.replace(/^@/, '')}/duckroom`;
            if (typeof navigator !== 'undefined' && navigator.clipboard) void navigator.clipboard.writeText(text).then(() => showToast('덕메 덕룸 주소를 복사했어요'), () => showToast(text));
            else showToast(text);
          }}
          onShare={shareRoom}
          onClose={() => setVisitId(null)}
        />
      ) : null}

      <Toast message={toast ?? ''} visible={toast !== null} />
    </div>
  );
}

const EMPTY_MINIS: MiniatureRecord[] = [];
const EMPTY_RECORD: Record<string, string> = {};
const EMPTY_LIKES: Record<string, LikeState> = {};
const EMPTY_GOODS: GoodsRecord[] = [];
const EMPTY_CHARACTERS: CharacterRecord[] = [];
const EMPTY_DECOR: DecorRecord[] = [];
const EMPTY_LOCKED: LockedCollectionItem[] = [];
const EMPTY_GOLD_EGGS: GoldEggRecord[] = [];
const EMPTY_DIARY: DiaryEntry[] = [];
const EMPTY_PHOTOS: PhotoRecord[] = [];
const EMPTY_GUESTBOOK: GuestbookEntry[] = [];
const EMPTY_FRIENDS: IlchonFriend[] = [];
const EMPTY_REQUESTS: IlchonRequest[] = [];
const EMPTY_REVIEWS: IlchonReview[] = [];
const EMPTY_GIFTS: GiftRecord[] = [];
const EMPTY_BEGS: BegRecord[] = [];
const EMPTY_OWNED: OwnedMap = {};
const EMPTY_POSTS: GoodsPost[] = [];

/** 신규 유저 — 아무것도 없는 빈 방에서 시작 */
const NEW_OWNER: DuckroomOwner = {
  name: '새 덕후',
  handle: '@me',
  characterImage: 'duckji.png',
  level: 1,
  statusTitle: '🌱 덕룸 시작',
  statusText: '첫 진열장을 들여놓아 보세요',
  friends: 0,
  dp: 0,
  intro: '내 덕룸에 오신 걸 환영해요!',
};

/** 데모 자랑 글 — ?demo=1 미리보기에서만 */
const DEMO_POSTS: GoodsPost[] = [
  {
    id: 'gp_demo_1',
    goodsId: 'g3513',
    title: '로보트 태권브이 50주년 35cm 대형 피규어',
    source: 'siaa.kr/shop · 태권브이',
    price: 138000,
    story: '3종 다 샀다. 셋이 나란히 서 있으면 방이 성지가 됨.',
    tags: ['태권브이', '50주년', '대형피규어'],
    image: 'g3513.png',
    shareToGallery: true,
    createdAt: Date.UTC(2026, 10, 2, 3, 0),
  },
  {
    id: 'gp_demo_2',
    goodsId: 'g994',
    title: '펭수 프라모델 2탄 복숭아펭',
    source: 'siaa.kr/shop · 펭수',
    price: 12000,
    story: '책상 위 귀요미 담당. 펭수는 못 참지.',
    tags: ['펭수', '프라모델'],
    image: 'g994.png',
    shareToGallery: false,
    createdAt: Date.UTC(2026, 10, 25, 5, 0),
  },
];

export default DuckroomPage;
