/* =====================================================================
   음악 연결 — 방 테마곡 링크 · 앞으로의 제휴 음원
   ---------------------------------------------------------------------
   덕룸은 기성곡 음원을 직접 틀지 않습니다.
   · 덕지 BGM 상점: 덕지 자작곡(수노 등 AI 포함)·8비트 사운드를 '내 덕룸에서 트는 이용권'으로 판매
   · 유튜브: 누구나 무료로, 공식 플레이어(최소 200px 높이)로만 재생 — 가구로 잠그지 않음
   · 방 테마곡: 주인이 고른 곡을 멜론·지니·플로 등 '각자의 앱에서 듣기' 링크로 연결
     → 방문자는 자기 앱·자기 이용권으로 듣기 때문에 덕지가 음원을 송출하지 않습니다.
   · 제휴 음원(나중에): 스트리밍사·권리자와 계약하면 BgmTrack.origin = 'partner' 곡을 추가하고,
     DuckroomPage의 resolveTrackSrc(서버가 서명한 재생 주소를 돌려주는 함수)를 넘기면 됩니다.
   ===================================================================== */

import type { ThemeSong } from './duckroomData';

export type ThemeServiceId = 'melon' | 'genie' | 'flo' | 'bugs' | 'vibe' | 'youtube_music' | 'apple_music' | 'spotify';

export interface ThemeServiceDef {
  id: ThemeServiceId;
  name: string;
  /** 버튼 색 */
  color: string;
  /** 허용 도메인 (이 주소로 시작하는 https 링크만 저장) */
  hosts: string[];
}

export const THEME_SERVICES: ThemeServiceDef[] = [
  { id: 'melon', name: '멜론', color: '#00cd3c', hosts: ['melon.com', 'www.melon.com', 'm2.melon.com', 'm.app.melon.com'] },
  { id: 'genie', name: '지니', color: '#2b8cff', hosts: ['genie.co.kr', 'www.genie.co.kr', 'm.genie.co.kr'] },
  { id: 'flo', name: '플로', color: '#3f3fff', hosts: ['music-flo.com', 'www.music-flo.com'] },
  { id: 'bugs', name: '벅스', color: '#ff3c2f', hosts: ['music.bugs.co.kr', 'm.bugs.co.kr', 'bugs.co.kr'] },
  { id: 'vibe', name: '바이브', color: '#ff2d55', hosts: ['vibe.naver.com'] },
  { id: 'youtube_music', name: '유튜브 뮤직', color: '#ff0000', hosts: ['music.youtube.com'] },
  { id: 'apple_music', name: '애플 뮤직', color: '#fa2d48', hosts: ['music.apple.com'] },
  { id: 'spotify', name: '스포티파이', color: '#1db954', hosts: ['open.spotify.com'] },
];

export const THEME_SERVICE_MAP: Record<string, ThemeServiceDef> = Object.fromEntries(THEME_SERVICES.map((item) => [item.id, item]));

/** 링크 주소 → 어느 서비스인지 (허용되지 않은 주소면 null) */
export function detectThemeService(url: string): ThemeServiceId | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  const found = THEME_SERVICES.find((service) => service.hosts.includes(host));
  return found ? found.id : null;
}

/** 저장 전 정리 — 제목·가수 길이, 허용된 서비스의 https 링크만 (서비스당 1개) */
export function sanitizeThemeSong(input: unknown): ThemeSong | null {
  if (!input || typeof input !== 'object') return null;
  const value = input as Partial<ThemeSong>;
  const title = typeof value.title === 'string' ? value.title.trim().slice(0, 40) : '';
  const artist = typeof value.artist === 'string' ? value.artist.trim().slice(0, 30) : '';
  if (!title) return null;
  const links: Partial<Record<string, string>> = {};
  if (value.links && typeof value.links === 'object') {
    Object.values(value.links).forEach((raw) => {
      if (typeof raw !== 'string' || raw.length > 500) return;
      const service = detectThemeService(raw);
      if (service && !links[service]) links[service] = new URL(raw.trim()).toString();
    });
  }
  const note = typeof value.note === 'string' ? value.note.trim().slice(0, 50) : undefined;
  return { title, artist, links, note: note || undefined };
}

/** 데모용 테마곡 — 링크는 각 서비스 검색 결과로 연결 (실제 곡 페이지 주소로 바꿔 쓰세요) */
export function themeSearchLinks(query: string): Partial<Record<ThemeServiceId, string>> {
  const q = encodeURIComponent(query);
  return {
    melon: `https://www.melon.com/search/total/index.htm?q=${q}`,
    genie: `https://www.genie.co.kr/search/searchMain?query=${q}`,
    youtube_music: `https://music.youtube.com/search?q=${q}`,
  };
}

/** 데모 주인의 테마곡 (링크는 각 서비스 검색 결과) */
export const DEMO_THEME_SONG: ThemeSong = {
  title: 'Y (Please Tell Me Why)',
  artist: '프리스타일',
  links: themeSearchLinks('프리스타일 Y'),
  note: '미니홈피 시절 BGM, 피규어 닦을 때 꼭 틀어요',
};
