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
  CharacterRecord,
  DecorRecord,
  DiaryEntry,
  FloorDef,
  GiftRecord,
  GoldEggRecord,
  GoodsRecord,
  GuestbookEntry,
  IlchonFriend,
  IlchonRequest,
  IlchonReview,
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
  ViewerMode,
  VisitCounts,
  WallpaperDef,
  WalletSnapshot,
  DuckroomOwner,
} from '../data/duckroomData';
import {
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
import { BGM_TRACKS, CHARGE_PACKS, DEMO_OWNED, HOMPY_SKINS, SHOP_ITEM_MAP, shopId, skinStyle, splitShopId } from '../data/shopCatalog';
import type { ShowroomState } from '../data/showroomCatalog';
import {
  BAY_EXPANSIONS,
  BASE_BAYS,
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
  onGoodsLike?: (goodsId: string, like: LikeState) => void;
  onAvatarSave?: (look: AvatarLook) => void;
  onStatusChange?: (status: { mood: string; text: string; bubbleStyle: string }) => void;
  onHompySkinChange?: (skinId: string) => void;
  onBgmChange?: (trackId: string) => void;
  onGuestbookPost?: (entry: GuestbookEntry) => void;
  onGuestbookDelete?: (entryId: string) => void;
  onGuestbookReply?: (entryId: string, text: string) => void;
  onDiarySave?: (entry: DiaryEntry) => void;
  onDiaryDelete?: (entryId: string) => void;
  /** 사진 업로드 — 서버(스토리지)에 올리고 URL을 돌려주세요. 없으면 브라우저에 data URL로 저장 */
  onPhotoUpload?: (image: Blob, meta: { title: string; folder: string }) => Promise<{ url: string }>;
  onPhotoDelete?: (photoId: string) => void;
  onPhotoComment?: (photoId: string, text: string) => void;
  /** 미니어처 저장 — PNG를 서버에 올리고 URL을 돌려주면 그 URL을 씁니다 */
  onMiniatureCreate?: (record: MiniatureRecord, png: Blob) => Promise<{ url?: string } | void>;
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
}

type ApplyAfter = { kind: 'look'; look: AvatarLook } | { kind: 'apply'; itemId: string } | { kind: 'bubble'; styleId: string };

type SheetState =
  | { type: 'goods'; goodsId: string }
  | { type: 'mini'; miniId: string }
  | { type: 'guide' }
  | { type: 'shop'; category?: ShopCategory | 'all' }
  | { type: 'charge'; shortfall?: number; returnTo?: SheetState }
  | { type: 'checkout'; itemIds: string[]; after?: ApplyAfter; title?: string; returnTo?: SheetState }
  | { type: 'gift'; mode: 'gift' | 'beg'; itemId?: string; fixedFriendId?: string; begId?: string; returnTo?: SheetState }
  | { type: 'photo'; photoId: string }
  | { type: 'ilchon' }
  | { type: 'ilchonApply' }
  | null;

const OWNER_TABS: TabId[] = ['home', 'goods', 'avatar', 'diary', 'photos', 'guest', 'admin'];
const VISITOR_TABS: TabId[] = ['home', 'goods', 'diary', 'photos', 'guest'];

/** 구버전 배치에서 진열할 아이템 id만 뽑기 */
function legacyItemIds(layout: RoomLayout | undefined, placement: SlotPlacement | undefined): string[] {
  const ids = [...(layout ?? []).map((entry) => entry.id), ...Object.values(placement ?? {})];
  return Array.from(new Set(ids.filter((id): id is string => typeof id === 'string' && !id.startsWith('x_') && !id.startsWith('__'))));
}
const VISITOR_DEFAULT_LOOK: AvatarLook = { ...DEFAULT_LOOK, body: 'body_choco', hat: 'hat_beanie', eyes: 'eyes_star', mouth: 'mouth_o', outfit: 'outfit_cheer', hand: 'hand_flag' };

/* ---------------------------- component ---------------------------- */

export function DuckroomPage({
  assetBasePath = '/images/duckroom',
  owner = DEMO_OWNER,
  goods = DEMO_GOODS,
  characters = DEMO_CHARACTERS,
  decor = DEMO_DECOR,
  wallpapers = WALLPAPERS,
  floors = FLOORS,
  initialShowroom,
  initialLayout,
  initialPlacement,
  initialSkin = DEFAULT_SKIN,
  lockedCollection = DEMO_LOCKED_COLLECTION,
  goldEggs = DEMO_GOLD_EGGS,
  pilgrimage = DEMO_PILGRIMAGE,
  look: lookProp = DEMO_OWNER_LOOK,
  bubbleStyle: bubbleProp = 'cloud',
  mood: moodProp,
  hompySkin: hompySkinProp = 'duckji',
  bgmTrack: bgmTrackProp = 'walk',
  wallet: walletProp,
  owned: ownedProp = DEMO_OWNED,
  gifts: giftsProp = DEMO_GIFTS,
  begs: begsProp = DEMO_BEGS,
  miniatures: miniaturesProp = EMPTY_MINIS,
  diary: diaryProp = DEMO_DIARY,
  photos: photosProp = DEMO_PHOTOS,
  photoFolders = PHOTO_FOLDERS,
  guestbook: guestbookProp = DEMO_GUESTBOOK,
  friends: friendsProp = DEMO_FRIENDS,
  ilchonRequests: requestsProp = DEMO_ILCHON_REQUESTS,
  ilchonReviews: reviewsProp = DEMO_ILCHON_REVIEWS,
  baseVisits = DEMO_VISITS,
  viewer: viewerProp = 'owner',
  viewerName: viewerNameProp = '성수동덕후',
  viewerLook: viewerLookProp = VISITOR_DEFAULT_LOOK,
  viewerIsIlchon = false,
  demoControls = false,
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
}: DuckroomPageProps) {
  const storage = useMemo(() => storageProp ?? createLocalStorage({ prefix: storageKeyPrefix }), [storageProp, storageKeyPrefix]);
  const walletInitial = useMemo<WalletSnapshot>(
    () => walletProp ?? (owner === DEMO_OWNER ? { balance: DEMO_BALANCE, ledger: DEMO_LEDGER } : { balance: owner.dp, ledger: [] }),
    [walletProp, owner],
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
  const rewardIds = useMemo(() => goldEggs.filter((egg) => egg.acquired).map((egg) => shopId('ch', egg.id)), [goldEggs]);
  const aiCutoutOptions = useMemo<AiCutoutOptions | null>(() => {
    if (aiCutout) return aiCutout;
    if (aiModelBasePath === null) return null;
    const base = aiModelBasePath.replace(/\/+$/, '');
    return { modelUrl: `${base}/u2netp.onnx`, wasmBaseUrl: `${base}/` };
  }, [aiModelBasePath, aiCutout]);

  const commerce = useCommerce({
    storage,
    initialWallet: walletInitial,
    initialOwned: ownedProp,
    initialGifts: giftsProp,
    initialBegs: begsProp,
    rewardIds,
    handlers,
    onSaveError,
  });
  const { owns } = commerce;
  const demoCommerce = !handlers?.onCharge;

  /* ---------- 상태 (저장소와 동기화) ---------- */
  const [miniatures, setMiniatures] = usePersistedState<MiniatureRecord[]>(storage, STORAGE_KEYS.miniatures, miniaturesProp, { onSaveError });
  const catalog = useMemo(() => buildCatalog({ goods, characters, decor, miniatures, assetBasePath }), [goods, characters, decor, miniatures, assetBasePath]);

  /* 진열장 배치 — 저장값은 그대로 두고, 읽을 때 카탈로그·보유 목록에 맞춰 정리합니다.
     (미니어처 목록이 늦게 복원돼도 배치가 사라지지 않도록) */
  const showroomInitial = useMemo<ShowroomState>(() => {
    if (initialShowroom) return initialShowroom;
    const legacy = legacyItemIds(initialLayout, initialPlacement);
    /* 데모 데이터(기본 props)로 띄울 때만 데모 주인의 진열장, 실제 사용자는 빈 진열장에서 시작 */
    if (legacy.length === 0) return goods === DEMO_GOODS ? DEMO_SHOWROOM : EMPTY_SHOWROOM;
    return autoArrange(
      EMPTY_SHOWROOM,
      legacy,
      (id) => Boolean(goods.find((item) => item.id === id && item.slots.length === 1 && item.slots[0] === 'floor')),
      (id) => goods.find((item) => item.id === id)?.price ?? 0,
    );
  }, [initialShowroom, initialLayout, initialPlacement, goods]);
  const [showroomRaw, setShowroom] = usePersistedState<ShowroomState>(storage, STORAGE_KEYS.showroom, showroomInitial, { onSaveError });
  const [roomSkin, setRoomSkin] = usePersistedState<RoomSkin>(storage, STORAGE_KEYS.skin, initialSkin, { onSaveError });
  const [look, setLook] = usePersistedState<AvatarLook>(storage, STORAGE_KEYS.look, lookProp, { revive: normalizeLook, onSaveError });
  const [bubbleStyle, setBubbleStyle] = usePersistedState<string>(storage, STORAGE_KEYS.bubble, bubbleProp, { onSaveError });
  const [status, setStatus] = usePersistedState<{ mood: string; text: string }>(
    storage,
    STORAGE_KEYS.status,
    useMemo(() => ({ mood: moodProp ?? owner.statusTitle, text: owner.statusText }), [moodProp, owner.statusTitle, owner.statusText]),
    { onSaveError },
  );
  const [hompySkin, setHompySkin] = usePersistedState<string>(storage, STORAGE_KEYS.hompySkin, hompySkinProp, { onSaveError });
  const [bgmTrackId, setBgmTrackId] = usePersistedState<string>(storage, STORAGE_KEYS.bgmTrack, bgmTrackProp, { onSaveError });
  const [comments, setComments] = usePersistedState<Record<string, string>>(storage, STORAGE_KEYS.comments, EMPTY_RECORD, { onSaveError });
  const [likes, setLikes] = usePersistedState<Record<string, LikeState>>(storage, STORAGE_KEYS.likes, EMPTY_LIKES, { onSaveError });
  const [guestbook, setGuestbook] = usePersistedState<GuestbookEntry[]>(storage, STORAGE_KEYS.guestbook, guestbookProp, { onSaveError });
  const [diary, setDiary] = usePersistedState<DiaryEntry[]>(storage, STORAGE_KEYS.diary, diaryProp, { onSaveError });
  const [photos, setPhotos] = usePersistedState<PhotoRecord[]>(storage, STORAGE_KEYS.photos, photosProp, { onSaveError });
  const [friends, setFriends] = usePersistedState<IlchonFriend[]>(storage, STORAGE_KEYS.friends, friendsProp, { onSaveError });
  const [requests, setRequests] = usePersistedState<IlchonRequest[]>(storage, STORAGE_KEYS.requests, requestsProp, { onSaveError });
  const [reviews, setReviews] = usePersistedState<IlchonReview[]>(storage, STORAGE_KEYS.reviews, reviewsProp, { onSaveError });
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
  const [profileEditRequest, setProfileEditRequest] = useState(0);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [visitId, setVisitId] = useState<string | null>(null);
  const [studioPhotoId, setStudioPhotoId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [visits, setVisits] = useState<VisitCounts>({ today: 0, total: baseVisits.total });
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

  /* ---------- BGM ---------- */
  const ownedTracks = useMemo(() => BGM_TRACKS.filter((track) => owns(shopId('bgm', track.id))), [owns]);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const currentTrack = ownedTracks.find((track) => track.id === bgmTrackId) ?? ownedTracks[0];
  const playingTrack = (previewTrackId ? BGM_TRACKS.find((track) => track.id === previewTrackId) : undefined) ?? currentTrack;
  const bgm = useBgm(playingTrack, (playing) => storage.set(STORAGE_KEYS.bgmOn, playing ? 'on' : 'off'));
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
    const total = stored ? Math.max(stored.total, baseVisits.total) : baseVisits.total;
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
      const sid = shopIdOfRoomItem(item);
      return sid ? owns(sid) : true;
    },
    [catalog, owns],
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
  const maxBays = BASE_BAYS + BAY_EXPANSIONS.filter((item) => owns(shopId('ex', item.id))).length;
  const showroom = useMemo(
    () =>
      normalizeShowroom(showroomRaw, {
        maxBays,
        ownsCabinet: (id) => owns(shopId('cb', id)),
        ownsLight: (id) => owns(shopId('lt', id)),
        canShow: canPlace,
      }),
    [showroomRaw, maxBays, owns, canPlace],
  );
  const shownIds = useMemo(() => displayedIds(showroom), [showroom]);
  const shownCount = shownIds.size;
  const showroomItems = useMemo(
    () => Object.values(catalog).filter((item) => (item.kind === 'goods' || item.kind === 'mini' || item.kind === 'char') && canPlace(item.id)),
    [catalog, canPlace],
  );

  const likeOf = useCallback(
    (record: GoodsRecord): LikeState => likes[record.id] ?? { envy: record.likes.envy, god: record.likes.god, mine: '' },
    [likes],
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

  const openCheckout = useCallback((itemIds: string[], after?: ApplyAfter, title?: string, returnTo?: SheetState): void => {
    setSheet({ type: 'checkout', itemIds, after, title, returnTo });
  }, []);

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
        case 'bgm':
          return currentTrack?.id === id;
        case 'skin':
          return skinDef.id === id;
        case 'bb':
          return bubbleStyle === id;
        default:
          return false;
      }
    },
    [look, activeWallpaper, activeFloor, showroom, shownIds, owns, currentTrack, skinDef, bubbleStyle],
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
          const bay = pendingBay.current ?? Math.max(0, showroom.bays.findIndex((item) => item.cabinet === 'wood'));
          pendingBay.current = null;
          const result = setCabinet(showroom, bay, id);
          commitShowroom(result.state, `${bay + 1}번 칸에 ${josa(cabinet.name, '을/를')} 세웠어요${result.returned.length ? ` · ${result.returned.length}개는 진열에서 내렸어요` : ''}`);
          setTab('home');
          setEditing(true);
          return;
        }
        case 'lt':
          if (!LIGHT_MAP[id]) return;
          commitShowroom({ ...showroom, light: id }, `조명을 ${josa(LIGHT_MAP[id].name, '으로/로')} 바꿨어요 ✨`);
          setTab('home');
          return;
        case 'ex':
          showToast('진열 칸이 하나 늘었어요! 새 칸에 진열장을 세워 보세요');
          setTab('home');
          setEditing(true);
          return;
        case 'ch':
          if (!shownIds.has(id)) placeItem(id);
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
        default:
      }
    },
    [setLook, setRoomSkin, setBgmTrackId, setHompySkin, setBubbleStyle, showroom, shownIds, placeItem, commitShowroom, bgm, handlers, status, showToast],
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
      handlers?.onGoodsLike?.(record.id, next);
    },
    [likeOf, setLikes, handlers],
  );

  /* ---------- 미니어처 ---------- */
  const createMiniature = useCallback(
    async (base: Omit<MiniatureRecord, 'id' | 'createdAt' | 'personalUseOnly'>, price: number): Promise<CreateOutcome> => {
      if (price > 0) {
        const paid = await commerce.spend(price, `미니어처 변환 · ${base.name}`, base.style);
        if (!paid) return 'error';
        if (paid.status === 'insufficient') return 'insufficient';
        if (paid.status === 'error') {
          showToast(paid.message);
          return 'error';
        }
      }
      let record: MiniatureRecord = { ...base, id: makeId('mini'), createdAt: Date.now(), personalUseOnly: true };
      if (handlers?.onMiniatureCreate) {
        try {
          const blob = await (await fetch(record.image)).blob();
          const result = await handlers.onMiniatureCreate(record, blob);
          if (result && result.url) record = { ...record, image: result.url };
        } catch {
          showToast('서버 저장에 실패했어요. 이 브라우저에만 남겨둘게요');
        }
      }
      setMiniatures((prev) => [record, ...prev]);
      lastMiniRef.current = record.id;
      return 'ok';
    },
    [commerce, handlers, setMiniatures, showToast],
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
  const sheetGoods = sheet?.type === 'goods' ? goods.find((item) => item.id === sheet.goodsId) : undefined;
  const sheetMini = sheet?.type === 'mini' ? miniatures.find((item) => item.id === sheet.miniId) : undefined;
  const sheetPhoto = sheet?.type === 'photo' ? photos.find((photo) => photo.id === sheet.photoId) : undefined;
  const pendingBegs = commerce.begs.filter((beg) => beg.direction === 'in' && beg.status === 'pending').length;
  const visitShowroom = useMemo<ShowroomState | null>(() => {
    if (!visitFriend) return null;
    const allow = (id: string) => Boolean(catalog[id]) && catalog[id].kind !== 'decor';
    const opts = { maxBays: 3, ownsCabinet: () => true, ownsLight: () => true, canShow: allow };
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
      handlers?.onBgmChange?.(id);
    },
    [setBgmTrackId, handlers],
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
      owns={owns}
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
      className={`duckroom-root skin-${skinDef.id}${skinDef.dark ? ' skin-dark' : ''}`}
      style={skinStyle(skinDef) as CSSProperties}
      data-theme={theme === 'system' ? undefined : theme}
    >
      {skinDef.art ? <img className="dk-skin-art" src={characterImageUrl(assetBasePath, skinDef.art)} alt="" aria-hidden="true" draggable={false} /> : null}

      <TopBar
        viewer={viewer}
        ownerName={owner.name}
        handle={owner.handle}
        today={visits.today}
        total={visits.total}
        balance={commerce.balance}
        track={currentTrack}
        tracks={ownedTracks}
        playing={bgm.playing}
        begCount={pendingBegs}
        onToggleBgm={bgm.toggle}
        onNextBgm={() => {
          if (ownedTracks.length < 2) return;
          const index = ownedTracks.findIndex((track) => track.id === currentTrack?.id);
          playTrack(ownedTracks[(index + 1) % ownedTracks.length].id);
        }}
        onOpenShop={() => openShop('all', pendingBegs > 0 ? 'gifts' : 'items')}
        onCharge={() => setSheet({ type: 'charge' })}
        onGiftOwner={giftOwner}
        onApplyIlchon={() => setSheet({ type: 'ilchonApply' })}
        onGuide={() => setSheet({ type: 'guide' })}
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
              emptyHint={
                isOwner ? (
                  <>
                    <b>아직 진열한 굿즈가 없어요</b>
                    <p>
                      {showroomItems.length > 0
                        ? `내 굿즈 ${showroomItems.length}개가 기다리고 있어요. 진열장에 올려 자랑해 보세요.`
                        : '덕지 스토어에서 산 굿즈가 자동으로 모여요. 굿즈 사진으로 미니어처를 만들어 올릴 수도 있어요.'}
                    </p>
                    <button type="button" className="dk-btn sm main" onClick={() => setEditing(true)}>
                      🏛 진열 시작하기
                    </button>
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
                if (item?.kind === 'goods') setSheet({ type: 'goods', goodsId: id });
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
                  onOpenGoods={(id) => setSheet({ type: 'goods', goodsId: id })}
                  onOpenMini={(id) => setSheet({ type: 'mini', miniId: id })}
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
              previewTimer.current = setTimeout(() => setPreviewTrackId(null), 15000);
              showToast('미리듣기 15초 ♪');
            }}
          />
        </Sheet>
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
              prev.map((photo) => (photo.id === sheetPhoto.id ? { ...photo, comments: [...photo.comments, { id: makeId('pc'), name: viewerName, text, at: Date.now() }] } : photo)),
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
          showroom={visitShowroom ?? EMPTY_SHOWROOM}
          catalog={catalog}
          onReview={(text) => {
            handlers?.onIlchonReviewPost?.(visitFriend.id, text);
            showToast(`${visitFriend.name}님 덕룸에 덕메 한마디를 남겼어요`);
          }}
          onGift={() => {
            const id = visitFriend.id;
            setVisitId(null);
            setSheet({ type: 'gift', mode: 'gift', fixedFriendId: id });
          }}
          onNext={randomSurf}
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

export default DuckroomPage;
