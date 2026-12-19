/* =====================================================================
   오디오 가구 & 유튜브 공식 플레이어
   ---------------------------------------------------------------------
   (v7) 오디오 가구는 '꾸미기 가구'입니다.
   · 턴테이블·카세트 데크·주크박스를 덕포인트로 사서 진열실에 놓으면, 음악이 나오는 동안
     LP가 돌고 테이프가 감기고 네온이 켜집니다. 가구가 있어야 재생되는 기능은 없습니다.
   · 유튜브 재생은 누구나 무료입니다. 유튜브 API 서비스 개발자 정책은 임베드 플레이어로
     콘텐츠를 보는 대가로 돈을 받는 것을 금지하므로, 가구 구매와 재생 권한을 묶지 않습니다.
   · 유튜브 플레이어 규칙: 공식 IFrame 플레이어만, 화면 최소 200×200px, 숨겨서(백그라운드) 재생 금지,
     소리만 분리 금지, 사용자가 누른 뒤 재생. 플레이어 패널을 닫으면 재생도 멈춥니다.
   ===================================================================== */


export type AudioFurnitureId = 'turntable' | 'jukebox' | 'cassette';

export interface AudioFurnitureDef {
  id: AudioFurnitureId;
  name: string;
  desc: string;
  price: number;
  /** 방 안 그림 스타일 클래스 */
  kind: 'turntable' | 'jukebox' | 'cassette';
}

export const AUDIO_FURNITURE: AudioFurnitureDef[] = [
  {
    id: 'turntable',
    name: '레트로 턴테이블',
    desc: '음악이 나오면 LP가 빙글빙글 도는 미니 턴테이블',
    price: 5000,
    kind: 'turntable',
  },
  {
    id: 'jukebox',
    name: '네온 주크박스',
    desc: '음악이 나오면 네온이 흐르는 레트로 주크박스',
    price: 7000,
    kind: 'jukebox',
  },
  {
    id: 'cassette',
    name: '카세트 데크',
    desc: '음악이 나오면 카세트테이프가 감기는 데크',
    price: 4500,
    kind: 'cassette',
  },
];

export const AUDIO_FURNITURE_MAP: Record<string, AudioFurnitureDef> = Object.fromEntries(AUDIO_FURNITURE.map((item) => [item.id, item]));

/** 상점 id — `af:turn330` 처럼 */
export function audioFurnitureShopId(id: string): string {
  return `af:${id}`;
}

export function isAudioFurnitureShopId(itemId: string): boolean {
  return itemId.startsWith('af:');
}

/** 유튜브 링크/ID → 11자리 영상 ID */
export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(value);
    if (match) return match[1];
  }
  return null;
}

/** 유튜브 IFrame 임베드 주소 — 최소 200×200, 권장 16:9 */
export function youtubeEmbedUrl(id: string, options: { autoplay?: boolean; muted?: boolean; loop?: boolean; origin?: string } = {}): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    rel: '0',
    playsinline: '1',
  });
  if (options.autoplay) params.set('autoplay', '1');
  if (options.muted) params.set('mute', '1');
  if (options.loop) {
    params.set('loop', '1');
    params.set('playlist', id);
  }
  if (options.origin) params.set('origin', options.origin);
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

/** 임베드 최소 크기 — 유튜브는 플레이어 화면이 가로세로 최소 200px이어야 합니다 (권장 480×270) */
export const YOUTUBE_MIN_WIDTH = 200;
export const YOUTUBE_MIN_HEIGHT = 200;

/** 유튜브 플레이어에 명령 보내기 (enablejsapi) */
export function youtubeCommand(iframe: HTMLIFrameElement | null, func: 'playVideo' | 'pauseVideo' | 'setVolume' | 'mute' | 'unMute', args: number[] = []): void {
  if (!iframe || !iframe.contentWindow) return;
  iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube.com');
}
