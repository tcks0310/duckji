/* =====================================================================
   덕지 캐릭터 뱃지 도감 — 레벨업으로 얻는 세계관 캐릭터 뱃지
   ---------------------------------------------------------------------
   · 덕지 사이트(duckji.com) 회원 레벨이 오르면 덕지 세계관 캐릭터가 뱃지로 해금됩니다.
   · 뱃지는 네 곳에서 쓰입니다.
       ① 프로필 대표 뱃지 (에나멜 핀)   ② 진열장 아크릴 뱃지 스탠드 (item_type: 'badge')
       ③ 뱃지 도감(획득/다음 해금 레벨/스토리 툴팁)   ④ 해금 시 아바타 베이스 스킨
   · 뱃지 그림은 《DUCKJI & DUCKSOON 마스터 월드 바이블》의 공식 캐릭터 원본을 잘라 만든
     에나멜 핀 PNG 입니다. → public/images/duckroom/badges/badge_<badgeId>.png
                                       (진열장용) badge_<badgeId>_stand.png
   · 해금 계보 (Lv.1 → Lv.50) — 총 21종
       Lv.1  짹지            (지상계 정보통 참새 기자 · 첫 시작)
       Lv.3  덕지            (주인공 大吉)
       Lv.5  덕순            (주인공 大利)
       Lv.10 클로우          (여덟 번째 황금알의 수문장)
       Lv.12 덕찍 · 덕메     (11지신 쥐 · 소)
       Lv.14 덕흥 · 덕끼     (11지신 호랑이 · 토끼)
       Lv.16 덕비암 · 덕형   (11지신 뱀 · 말)
       Lv.18 덕쉽 · 덕후     (11지신 양 · 원숭이)
       Lv.20 덕끼오 · 덕독   (11지신 닭 · 개)
       Lv.22 덕꿀            (11지신 돼지 — 11지신 11명 완성)
       Lv.25 11지신 완성     (11명 문장을 모은 단체 뱃지)
       Lv.30 덕용            (천상계 1단계 · 수호황룡)
       Lv.35 덕바우          (천상계 2단계 · 실행과 정리의 신)  ← 시크릿
       Lv.40 덕양이(덕냥이)  (천상계 3단계 · 지혜의 신)       ← 시크릿
       Lv.45 덕수리          (천상계 4단계 · 제작자)           ← 시크릿
       Lv.50 덕킹            (천상계 5단계 · 최고 군주)        ← 시크릿
   · 덕용(Lv.30)까지는 미해금이어도 일러스트·이름·스토리가 보이고(잠금 표시),
     덕바우(Lv.35)부터는 미해금 상태에서 시크릿(`?`)으로 가려집니다.
   ===================================================================== */

import type { AvatarLook, SeasonalKey } from './duckroomData';
import { assetUrl } from './duckroomData';

export type BadgeCharacter =
  | 'jjaekji'
  | 'duckji'
  | 'ducksoon'
  | 'clow'
  | 'duckjjeok'
  | 'duckheung'
  | 'duckme'
  | 'duckkki'
  | 'duckbiyam'
  | 'duckhyung'
  | 'duckship'
  | 'duckhu'
  | 'duckkkio'
  | 'duckdok'
  | 'duckkkul'
  | 'jisin'
  | 'duckyong'
  | 'duckbow'
  | 'ducknyang'
  | 'ducksuri'
  | 'duckking'
  | 'blaze'
  | 'siren'
  | 'nox';

export interface CharacterInfo {
  id: BadgeCharacter;
  name: string;
  hanja?: string;
  /** 한 줄 소개 (도감·툴팁) */
  tagline: string;
  /** 공식 세계관 설명 (뱃지 도감 상세) */
  lore: string;
  /** 캐릭터 상징색 */
  color: string;
  color2: string;
  /** 뱃지에 쓸 글자 (그림이 없을 때만 쓰는 대체 표시) */
  glyph: string;
  /** 공식 캐릭터 이미지 (public/images/duckroom/chars/) — 아바타 이미지 베이스로도 씀 */
  image?: string;
  /** 이미지가 없는 캐릭터의 아바타 프리셋 (덕캐 파츠 조합) */
  preset?: Partial<AvatarLook>;
}

export const CHARACTERS: CharacterInfo[] = [
  {
    id: 'jjaekji',
    name: '짹지',
    hanja: 'JJAEKJI',
    tagline: '지상계 정보통 · 참새 기자',
    lore: '팝업·신상품·희귀 굿즈·팬덤 현장을 취재하는 참새 기자. 현장에 가장 빠르고, 코믹한 실수를 해도 결정적 정보는 놓치지 않는다. 황금알 소문과 클로우의 흔적을 가장 먼저 물어 온다.',
    color: '#E8A34A',
    color2: '#6B3A0C',
    glyph: '짹',
  },
  {
    id: 'duckji',
    name: '덕지',
    hanja: '大吉',
    tagline: '덕질의 시작, 노란 오리 덕후',
    lore: '덕지 세계관의 주인공. 큰 길(大吉)을 여는 노란 오리. 어떤 굿즈든 처음 만나는 순간을 가장 소중히 여긴다. 용 8자 금목걸이와 빨간 후드가 트레이드마크.',
    color: '#F2C14E',
    color2: '#8a5c0a',
    glyph: '덕',
    image: 'duckji.png',
  },
  {
    id: 'ducksoon',
    name: '덕순',
    hanja: '大利',
    tagline: '구름방의 큐레이터, 복을 부르는 덕순',
    lore: '큰 이로움(大利)을 나누는 덕순. 타로·명리·관상·동양학을 마스터한 조력자이자 숨은 덕후 은둔고수. 남의 진열장도 내 것처럼 예쁘게 꾸며 주고, 덕메의 자랑을 가장 크게 박수 쳐 준다.',
    color: '#FFC2D6',
    color2: '#b33a6c',
    glyph: '순',
    image: 'ducksoon.png',
  },
  {
    id: 'clow',
    name: '클로우',
    hanja: 'CLOW',
    tagline: '여덟 번째 황금알의 수문장 · 까마귀',
    lore: '다크 디워르의 핵심 수족. 검은 깃털 · 보랏빛 눈 · 황금 왕관 · 보라 망토 · 해골 목걸이. 황금알을 지상계 여덟 곳에 흩어 일곱 악당에게 맡기고, 여덟 번째 알은 직접 지킨다.',
    color: '#7B5CA8',
    color2: '#2A1440',
    glyph: '광',
    image: 'clow.png',
  },
  {
    id: 'duckjjeok',
    name: '덕찍',
    hanja: '子 · 쥐',
    tagline: '11지신 · 찰나를 기록하는 탐색자',
    lore: '“사진 찍는 게 취미! 어디든 출동하는 포토덕!” 11지신의 첫 번째, 쥐 덕찍. 카메라와 찰칵 렌즈로 희귀 굿즈의 순간을 기록한다.',
    color: '#4A4A58',
    color2: '#1C1C26',
    glyph: '찍',
  },
  {
    id: 'duckheung',
    name: '덕흥',
    hanja: '寅 · 호랑이',
    tagline: '11지신 선봉장 · 승부를 여는 자',
    lore: '“게임은 인생! 승부욕 최강!” 11지신의 호랑이 덕흥. 적의 공격 타이밍을 읽는 게임 컨트롤러 ‘승부패드’로 권능 호왕돌파(虎王突破)를 펼친다.',
    color: '#3FA34D',
    color2: '#123A1C',
    glyph: '흥',
  },
  {
    id: 'duckme',
    name: '덕메',
    hanja: '丑 · 소',
    tagline: '11지신 방패 · 끝까지 버티는 자',
    lore: '“근육은 배신하지 않아! 운동하는 게 제일 좋아!” 11지신의 소 덕메. 황금 완갑을 맞대 방패로 삼아 권능 대지버팀(大地支撐)으로 동료를 지킨다.',
    color: '#E8D6A8',
    color2: '#8A6A1F',
    glyph: '메',
  },
  {
    id: 'duckkki',
    name: '덕끼',
    hanja: '卯 · 토끼',
    tagline: '11지신 레이더 · 숨은 수집품을 찾는 자',
    lore: '“좋아하는 건 다 수집! 덕질은 행복이야♡” 11지신의 토끼 덕끼. 숨은 물건의 기운을 감지하는 수집 스캐너로 희귀 굿즈를 찾아낸다.',
    color: '#7BD389',
    color2: '#1E4A2A',
    glyph: '끼',
  },
  {
    id: 'duckbiyam',
    name: '덕비암',
    hanja: '巳 · 뱀',
    tagline: '11지신 독니 · 독을 다루는 자',
    lore: '“쉿— 천천히 다가갈게. 덕질도 때가 있어.” 11지신의 뱀 덕비암. 레드 버킷햇과 하얀 뱀 몸통에 새빨간 웨이브를 두르고, 비밀 리스트가 적힌 토큰을 쥔다. 권능 사린(巳鱗)의 독무로 소문의 진위를 가린다.',
    color: '#D64562',
    color2: '#4A0A18',
    glyph: '암',
  },
  {
    id: 'duckhyung',
    name: '덕형',
    hanja: '午 · 말',
    tagline: '11지신 질주 · 가장 빨리 도착하는 자',
    lore: '“정보는 달리는 놈이 먼저 잡아!” 11지신의 말 덕형. 긴 갈기에 선글라스를 얹고 골드 크라운 가방을 멘 질주 담당. 권능 천리질풍(千里疾風)으로 팝업 오픈런의 맨 앞자리를 지킨다.',
    color: '#B5713A',
    color2: '#3A1E08',
    glyph: '형',
  },
  {
    id: 'duckship',
    name: '덕쉽',
    hanja: '未 · 양',
    tagline: '11지신 포근 · 모두를 감싸는 자',
    lore: '“따뜻하게 덮어 줄게, 푹 쉬어.” 11지신의 양 덕쉽. 뽀글뽀글 양털과 그린 버킷햇, 셰이크를 든 화사한 분위기. 권능 포근포옹(抱擁)으로 지친 덕후의 마음을 달랜다.',
    color: '#8FBF7A',
    color2: '#22401C',
    glyph: '쉽',
  },
  {
    id: 'duckhu',
    name: '덕후',
    hanja: '申 · 원숭이',
    tagline: '11지신 재주 · 무엇이든 해내는 자',
    lore: '“이것도 저것도 다 내 덕질!” 11지신의 원숭이 덕후. 크라운 볼캡을 쓰고 바나나를 든 장난꾸러기. 권능 백변재주(百變才藝)로 어떤 굿즈든 개조해 자기 것으로 만든다.',
    color: '#E9C46A',
    color2: '#5A3A08',
    glyph: '후',
  },
  {
    id: 'duckkkio',
    name: '덕끼오',
    hanja: '酉 · 닭',
    tagline: '11지신 확성 · 소식을 전파하는 자',
    lore: '“새 소식 들었어? 내가 제일 먼저 알려 줬지!” 11지신의 닭 덕끼오. 붉은 볏과 미러 선글라스, 메가폰으로 덕룸 대소식을 1초 만에 전한다. 권능 신단타(晨旦打)로 새벽 줄서기의 시작을 알린다.',
    color: '#E4762E',
    color2: '#5A1408',
    glyph: '오',
  },
  {
    id: 'duckkkul',
    name: '덕꿀',
    hanja: '亥 · 돼지',
    tagline: '11지신 달콤 · 마지막을 닫는 자',
    lore: '“헤헤, 오늘도 달콤해! 달콤함은 나의 것.” 11지신의 돼지 덕꿀. 핑크 버킷햇에 하트를 뿌리고 도넛을 들고 다니는 11지신의 막내. 권능 감미선회(甘味旋回)로 덕질의 하루를 달콤하게 마무리한다.',
    color: '#F08FB2',
    color2: '#5A1030',
    glyph: '꿀',
  },
  {
    id: 'duckdok',
    name: '덕독',
    hanja: '戌 · 개',
    tagline: '11지신 수호대장 · 끝까지 놓치지 않는 추적자',
    lore: '“게임도 덕질도 만렙이다!” 11지신의 개 덕독. 게임 패드형 추적 패드와 마력 흔적 트래커로 권능 천리추적(千里追跡)을 쓴다.',
    color: '#E4572E',
    color2: '#5A1208',
    glyph: '독',
  },
  {
    id: 'jisin',
    name: '11지신',
    hanja: '十一支神',
    tagline: '열한 명의 덕지 프렌즈 · 완성 뱃지',
    lore: '쥐·소·호랑이·토끼·뱀·말·양·원숭이·닭·개·돼지 — 열한 명의 11지신 문장을 한자리에 모은 단체 뱃지. 열한 명이 모두 모이면 덕룸은 그 어떤 위협에도 흔들리지 않는다.',
    color: '#E9C46A',
    color2: '#5A3A08',
    glyph: '吉',
  },
  {
    id: 'duckyong',
    name: '덕용',
    hanja: '德龍',
    tagline: '천상계 수호황룡 · 12지신의 완성',
    lore: '세계관의 궁극적인 초월 존재. 황금·백금빛 비늘과 붉은 장식, 길고 유려한 동양식 몸체. 지상계와 천상계의 균형을 지키며, 힘은 지배가 아니라 생명을 지키는 데 쓰여야 한다고 믿는다. 12지신의 용 자리.',
    color: '#F7CF5B',
    color2: '#6d4a0b',
    glyph: '용',
    preset: { body: 'body_gold', hat: 'hat_crown', outfit: 'outfit_hanbok', aura: 'aura_dragon', title: 'title_sage', eyes: 'eyes_heart' },
  },
  {
    id: 'duckbow',
    name: '덕바우',
    hanja: 'DUCKBAO',
    tagline: '천상계 실행과 정리의 신 · 제작·유통',
    lore: '천상계의 실행과 정리를 맡은 신. 제작·유통을 총괄해 덕후의 굿즈가 세상에 나오게 한다. “이건 뜯지 않고 모신다”가 좌우명인 수집가이기도 하다.',
    color: '#4C7A3E',
    color2: '#1B2F14',
    glyph: '바',
    preset: { body: 'body_choco', hat: 'hat_beanie', outfit: 'outfit_overall', hand: 'hand_photocard', eyes: 'eyes_star' },
  },
  {
    id: 'ducknyang',
    name: '덕양이',
    hanja: 'DUCKYANGI',
    tagline: '천상계 지혜의 신 · 천상점성 카드게임',
    lore: '천상계의 지혜를 맡은 고양이 신, 덕양이(덕냥이). 천상점성 카드게임으로 별자리와 앞날의 덕질을 읽어 준다. 조용하지만 굿즈 앞에서는 눈이 별이 된다.',
    color: '#B58CFF',
    color2: '#43287f',
    glyph: '냥',
    preset: { body: 'body_purple', hat: 'hat_cat', outfit: 'outfit_hoodie', eyes: 'eyes_star', mouth: 'mouth_grin' },
  },
  {
    id: 'ducksuri',
    name: '덕수리',
    hanja: '天上界',
    tagline: '천상의 제작자 · 굿즈 기획',
    lore: '천상계의 제작자. 굿즈·카드·의류·카드게임 구성물을 기획하고 개발한다. 87장 월드 바이블과 3시즌 36화 애니의 첫 장면을 쓴 존재.',
    color: '#E8EEFF',
    color2: '#3d5a98',
    glyph: '수',
    preset: { body: 'body_cream', hat: 'hat_halo', outfit: 'outfit_suit', aura: 'aura_constellation', title: 'title_creator', eyes: 'eyes_smile' },
  },
  {
    id: 'duckking',
    name: '덕킹',
    hanja: 'DUCKKING',
    tagline: '천상계 최고 군주 · 설계자',
    lore: '천상계의 설계자이자 사자왕. 덕크라운 창립자로 브랜드 철학과 장기 전략, 세계관과 팬덤 문화의 연결 방향을 정한다. 덕질 생태계의 정점.',
    color: '#631221',
    color2: '#ffd15c',
    glyph: '킹',
    preset: { body: 'body_black', hat: 'hat_crown', outfit: 'outfit_suit', aura: 'aura_neon', title: 'title_king', eyes: 'eyes_heart', hand: 'hand_egg' },
  },
  {
    id: 'blaze',
    name: '블레이즈',
    tagline: '8황금알 수호자 · 불꽃 늑대',
    lore: '황금알 #1의 수호자. 화염 벽과 폭발성 불꽃, 분노할수록 강해진다.',
    color: '#E63946',
    color2: '#6e0f18',
    glyph: '화',
    image: 'blaze.png',
  },
  {
    id: 'siren',
    name: '세이렌',
    tagline: '8황금알 수호자 · 바다 뱀',
    lore: '황금알 #2의 수호자. 물살·환영·안개로 방향 감각과 신뢰를 흐린다.',
    color: '#3dbbe8',
    color2: '#1e3f72',
    glyph: '해',
    image: 'siren.png',
  },
  {
    id: 'nox',
    name: '녹스',
    tagline: '8황금알 수호자 · 밤의 존재',
    lore: '황금알 #6의 수호자. 밤의 진열장을 지키는 별의 존재.',
    color: '#7b4fd6',
    color2: '#1a0e38',
    glyph: '야',
    image: 'nox.png',
  },
];

export const CHARACTER_MAP: Record<string, CharacterInfo> = Object.fromEntries(CHARACTERS.map((item) => [item.id, item]));

/* ------------------------------ 뱃지 라인업 ------------------------------ */

export type BadgeGrade = 'seed' | 'gold' | 'growth' | 'cat' | 'master' | 'curator' | 'collector' | 'midnight' | 'guardian' | 'creator' | 'myth';

export interface LevelBadgeDef {
  id: string;
  /** 필요 덕지 레벨 */
  level: number;
  character: BadgeCharacter;
  name: string;
  grade: BadgeGrade;
  /** 에나멜 핀 재질 설명 */
  material: string;
  story: string;
  /** 공식 캐릭터 일러스트 뱃지 PNG (public/images/duckroom/badges/) */
  image: string;
  /** 5대 핵심 라인업 단계 (1~5, 없으면 일반 뱃지) */
  coreStep?: number;
  /** 시크릿 뱃지 — 미해금 상태에서는 일러스트·이름·스토리를 ?로 가린다 */
  secret?: boolean;
  /** 해금 시 함께 열리는 아바타 베이스 id */
  avatarBase?: string;
  /** 해금 시 함께 주는 오라·칭호 파츠 */
  aura?: string;
  titlePart?: string;
  /** 진열장 아크릴 뱃지 스탠드 스타일 */
  stand: 'acrylic' | 'gold' | 'velvet' | 'hologram';
}

/** 뱃지 그림 경로 — assetBasePath(기본 /images/duckroom) 기준 */
export function badgeImageUrl(base: string | undefined, badge: LevelBadgeDef): string {
  return assetUrl(base ?? '/images/duckroom', `badges/${badge.image}`);
}

/** 진열장 아크릴 스탠드에 세운 모습의 그림 경로 */
export function badgeStandUrl(base: string | undefined, badge: LevelBadgeDef): string {
  return assetUrl(base ?? '/images/duckroom', `badges/${badge.image.replace(/\.png$/, '_stand.png')}`);
}

/** 레벨 해금표 — 공식 계보 순서 (Lv.1 짹지 → Lv.50 덕킹) */
export const LEVEL_BADGES: LevelBadgeDef[] = [
  /* ── 입문 · 수문장 ───────────────────────────────────────────── */
  {
    id: 'bd_jjaekji_press',
    level: 1,
    character: 'jjaekji',
    name: '짹지 프레스 뱃지',
    grade: 'seed',
    material: '브론즈 에나멜 + 참새 깃 장식',
    story: '덕룸을 처음 연 덕후에게 짹지가 취재 수첩과 함께 건네는 첫 뱃지. 팝업·신상품·희귀 굿즈 소식이 가장 먼저 도착한다.',
    image: 'badge_bd_jjaekji_press.png',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckji_start',
    level: 3,
    character: 'duckji',
    name: '덕지 대길 뱃지',
    grade: 'seed',
    material: '덕 옐로우 에나멜 + 24K 골드',
    story: '세계관의 주인공, 큰 길(大吉)을 여는 노란 오리. 덕질의 첫걸음을 함께한 증표이며 덕지 아바타 베이스가 함께 열린다.',
    image: 'badge_bd_duckji_start.png',
    avatarBase: 'base_duckji',
    stand: 'gold',
  },
  {
    id: 'bd_ducksoon_luck',
    level: 5,
    character: 'ducksoon',
    name: '덕순 대리 뱃지',
    grade: 'gold',
    material: '크림 에나멜 + 로즈골드',
    story: '큰 이로움(大利)을 나누는 덕순. 남의 진열장도 내 것처럼 꾸며 주는 큐레이터의 뱃지. 덕순 아바타 베이스와 벚꽃 오라가 열린다.',
    image: 'badge_bd_ducksoon_luck.png',
    avatarBase: 'base_ducksoon',
    aura: 'aura_petal',
    stand: 'gold',
  },
  {
    id: 'bd_clow_gate',
    level: 10,
    character: 'clow',
    name: '클로우 수문장 뱃지',
    grade: 'midnight',
    material: '블랙 미러 + 자수정 + 앤티크 브라스',
    story: '여덟 번째 황금알의 수문장, 까마귀 클로우. 그의 문을 통과한 덕후만이 지하계의 소문을 읽을 수 있다.',
    image: 'badge_bd_clow_gate.png',
    stand: 'velvet',
  },

  /* ── 11지신 11명 — Lv.12 ~ Lv.22 ─────────────────────────────── */
  {
    id: 'bd_duckjjeok_shutter',
    level: 12,
    character: 'duckjjeok',
    name: '덕찍 렌즈 뱃지',
    grade: 'growth',
    material: '실버 에나멜 + 카메라 렌즈',
    story: '11지신 · 子 쥐 덕찍. 찰나를 기록하는 탐색자. 어디든 출동해 희귀 굿즈의 순간을 렌즈에 남긴다.',
    image: 'badge_bd_duckjjeok_shutter.png',
    aura: 'aura_sparkle',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckme_shield',
    level: 12,
    character: 'duckme',
    name: '덕메 방패 뱃지',
    grade: 'guardian',
    material: '화이트 에나멜 + 황금 완갑',
    story: '11지신 · 丑 소 덕메. 끝까지 버티는 방패. 황금 완갑을 맞대어 대지버팀(大地支撐)으로 동료를 지킨다.',
    image: 'badge_bd_duckme_shield.png',
    stand: 'velvet',
  },
  {
    id: 'bd_duckheung_vanguard',
    level: 14,
    character: 'duckheung',
    name: '덕흥 선봉 뱃지',
    grade: 'growth',
    material: '그린 에나멜 + 골드',
    story: '11지신 · 寅 호랑이 덕흥. 승부를 여는 선봉장. 게임 컨트롤러 승부패드로 적의 빈틈을 찌른다.',
    image: 'badge_bd_duckheung_vanguard.png',
    aura: 'aura_ember',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckkki_scanner',
    level: 14,
    character: 'duckkki',
    name: '덕끼 스캐너 뱃지',
    grade: 'growth',
    material: '그린 에나멜 + 홀로그램 렌즈',
    story: '11지신 · 卯 토끼 덕끼. 숨은 수집품을 찾는 레이더. 수집 스캐너가 희귀 굿즈의 기운을 감지한다.',
    image: 'badge_bd_duckkki_scanner.png',
    aura: 'aura_wave',
    stand: 'hologram',
  },
  {
    id: 'bd_duckbiyam_venom',
    level: 16,
    character: 'duckbiyam',
    name: '덕비암 베놈 뱃지',
    grade: 'collector',
    material: '레드 에나멜 + 루비 아이',
    story: '11지신 · 巳 뱀 덕비암. 소문의 진위를 가리는 독니. 사린(巳鱗)의 독무로 가짜 정보를 걸러 낸다.',
    image: 'badge_bd_duckbiyam_venom.png',
    aura: 'aura_ember',
    stand: 'velvet',
  },
  {
    id: 'bd_duckhyung_charge',
    level: 16,
    character: 'duckhyung',
    name: '덕형 질주 뱃지',
    grade: 'growth',
    material: '브론즈 에나멜 + 골드 크라운',
    story: '11지신 · 午 말 덕형. 가장 빨리 도착하는 질주 담당. 천리질풍(千里疾風)으로 오픈런의 맨 앞자리를 잡는다.',
    image: 'badge_bd_duckhyung_charge.png',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckship_fluff',
    level: 18,
    character: 'duckship',
    name: '덕쉽 플러피 뱃지',
    grade: 'curator',
    material: '민트 에나멜 + 자개 단추',
    story: '11지신 · 未 양 덕쉽. 모두를 감싸는 포근함. 방울포옹으로 지친 덕후의 마음을 달랜다.',
    image: 'badge_bd_duckship_fluff.png',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckhu_banana',
    level: 18,
    character: 'duckhu',
    name: '덕후 바나나 뱃지',
    grade: 'gold',
    material: '바나나 크림 에나멜 + 골드',
    story: '11지신 · 申 원숭이 덕후. 무엇이든 해내는 재주꾼. 백변재주(百變才藝)로 굿즈를 새로 개조한다.',
    image: 'badge_bd_duckhu_banana.png',
    aura: 'aura_sparkle',
    stand: 'hologram',
  },
  {
    id: 'bd_duckkkio_crow',
    level: 20,
    character: 'duckkkio',
    name: '덕끼오 크로우 뱃지',
    grade: 'collector',
    material: '코랄 에나멜 + 미러 렌즈',
    story: '11지신 · 酉 닭 덕끼오. 소식을 전파하는 확성기. 신단타(晨旦打)로 새벽 줄서기의 시작을 알린다.',
    image: 'badge_bd_duckkkio_crow.png',
    aura: 'aura_ember',
    stand: 'acrylic',
  },
  {
    id: 'bd_duckdok_tracker',
    level: 20,
    character: 'duckdok',
    name: '덕독 추적 뱃지',
    grade: 'collector',
    material: '레드 에나멜 + 브라스 트래커',
    story: '11지신 · 戌 개 덕독. 11지신의 수호대장. 천리추적(千里追跡)으로 냄새와 마력 흔적을 끝까지 따라간다.',
    image: 'badge_bd_duckdok_tracker.png',
    aura: 'aura_ember',
    stand: 'velvet',
  },
  {
    id: 'bd_duckkkul_donut',
    level: 22,
    character: 'duckkkul',
    name: '덕꿀 도넛 뱃지',
    grade: 'cat',
    material: '핑크 에나멜 + 도넛 참',
    story: '11지신 · 亥 돼지 덕꿀. 11지신의 막내. 감미선회(甘味旋回)로 덕질의 하루를 달콤하게 닫는다. 이 뱃지로 11지신 11명이 모두 모인다.',
    image: 'badge_bd_duckkkul_donut.png',
    aura: 'aura_petal',
    stand: 'velvet',
  },
  {
    id: 'bd_jisin_complete',
    level: 25,
    character: 'jisin',
    name: '11지신 완성 뱃지',
    grade: 'master',
    material: '버건디 에나멜 + 11개 금테 문장',
    story: '11지신 전원의 문장을 한자리에 모은 완성 뱃지. 열한 명의 덕지 프렌즈가 덕룸을 함께 지킨다. 사방신·11지신 수호 칭호가 열린다.',
    image: 'badge_bd_jisin_complete.png',
    aura: 'aura_halo',
    titlePart: 'title_master',
    stand: 'gold',
  },

  /* ── 천상계 5단계 — Lv.30 ~ Lv.50 (Lv.35부터 시크릿) ──────────── */
  {
    id: 'bd_duckyong_guardian',
    level: 30,
    character: 'duckyong',
    name: '덕용 수호 뱃지',
    grade: 'guardian',
    material: '황금 용비늘 에나멜 + 루비',
    story: '천상계 1단계. 수호황룡 덕용 — 12지신의 완성. 진열장을 노리는 어떤 위협도 이 뱃지 앞에서는 물러난다.',
    image: 'badge_bd_duckyong_guardian.png',
    coreStep: 1,
    avatarBase: 'base_duckyong',
    aura: 'aura_dragon',
    titlePart: 'title_sage',
    stand: 'gold',
  },
  {
    id: 'bd_duckbow_organizer',
    level: 35,
    character: 'duckbow',
    name: '덕바우 정리 뱃지',
    grade: 'collector',
    material: '그린 에나멜 + 월넛',
    story: '천상계 2단계. 실행과 정리의 신 덕바우. 제작과 유통을 맡아 덕후의 굿즈가 세상에 나오게 한다.',
    image: 'badge_bd_duckbow_organizer.png',
    coreStep: 2,
    secret: true,
    avatarBase: 'base_duckbow',
    aura: 'aura_sparkle',
    stand: 'velvet',
  },
  {
    id: 'bd_ducknyang_wisdom',
    level: 40,
    character: 'ducknyang',
    name: '덕양이 지혜 뱃지',
    grade: 'cat',
    material: '오로라 아크릴 + 자수정',
    story: '천상계 3단계. 지혜의 신 덕양이(덕냥이). 천상점성 카드게임으로 앞날의 덕질을 읽어 준다.',
    image: 'badge_bd_ducknyang_wisdom.png',
    coreStep: 3,
    secret: true,
    avatarBase: 'base_ducknyang',
    aura: 'aura_neon',
    titlePart: 'title_night',
    stand: 'hologram',
  },
  {
    id: 'bd_ducksuri_creator',
    level: 45,
    character: 'ducksuri',
    name: '덕수리 제작 뱃지',
    grade: 'creator',
    material: '성운 유리 + 은',
    story: '천상계 4단계. 천상의 제작자 덕수리. 굿즈·카드·의류·카드게임 구성물을 직접 기획하는 창작자의 증표.',
    image: 'badge_bd_ducksuri_creator.png',
    coreStep: 4,
    secret: true,
    avatarBase: 'base_ducksuri',
    aura: 'aura_constellation',
    titlePart: 'title_creator',
    stand: 'hologram',
  },
  {
    id: 'bd_duckking_myth',
    level: 50,
    character: 'duckking',
    name: '덕킹 신화 뱃지',
    grade: 'myth',
    material: '루비 + 24K 골드 크라운',
    story: '천상계 최종 5단계. 최고 군주이자 설계자 덕킹 — 덕크라운 창립자. Lv.50, 모든 덕후가 꿈꾸는 진열의 정점.',
    image: 'badge_bd_duckking_myth.png',
    coreStep: 5,
    secret: true,
    avatarBase: 'base_duckking',
    aura: 'aura_dragon',
    titlePart: 'title_king',
    stand: 'gold',
  },
];

export const BADGE_MAP: Record<string, LevelBadgeDef> = Object.fromEntries(LEVEL_BADGES.map((item) => [item.id, item]));

/** 레벨로 얻는 뱃지 (그 레벨 이상이면 전부 보유) */
export function badgesForLevel(level: number): LevelBadgeDef[] {
  return LEVEL_BADGES.filter((badge) => level >= badge.level);
}

/** 뱃지 공개 상태 — 보유 / 미해금 공개(흑백 잠금) / 시크릿(? 가림) */
export type BadgeLockState = 'owned' | 'preview' | 'secret';

export function badgeLockState(badge: LevelBadgeDef, level: number): BadgeLockState {
  if (level >= badge.level) return 'owned';
  return badge.secret ? 'secret' : 'preview';
}

/** 덕바우(Lv.35) 이상 시크릿 뱃지가 아직 안 열렸는지 */
export function isBadgeSecretLocked(badge: LevelBadgeDef, level: number): boolean {
  return Boolean(badge.secret) && level < badge.level;
}

/** 화면에 보여 줄 뱃지 이름 — 시크릿이면 정체를 숨긴다 */
export function badgeDisplayName(badge: LevelBadgeDef, level: number): string {
  if (!isBadgeSecretLocked(badge, level)) return badge.name;
  return badge.coreStep ? `시크릿 캐릭터 · 천상계 ${badge.coreStep}단계` : '시크릿 캐릭터';
}

/** 시크릿 슬롯 한 줄 안내 */
export function badgeSecretHint(badge: LevelBadgeDef): string {
  return `Lv.${badge.level} 달성 시 정체가 공개됩니다`;
}

/** 뱃지 수집 보드 섹션 — 입문·수문장 / 11지신 11+1 / 천상계 5단계 */
export interface BadgeSection {
  id: 'intro' | 'jisin' | 'heaven';
  title: string;
  desc: string;
  badges: LevelBadgeDef[];
}

export const BADGE_SECTIONS: BadgeSection[] = [
  {
    id: 'intro',
    title: '입문 · 수문장',
    desc: '덕룸을 열고 첫 덕질을 시작한 증표',
    badges: LEVEL_BADGES.filter((badge) => badge.level <= 10),
  },
  {
    id: 'jisin',
    title: '11지신 11명 + 완성 문장',
    desc: '쥐·소·호랑이·토끼·뱀·말·양·원숭이·닭·개·돼지 + 11지신 완성',
    badges: LEVEL_BADGES.filter((badge) => badge.level >= 12 && badge.level <= 25),
  },
  {
    id: 'heaven',
    title: '천상계 5단계',
    desc: '덕용 → 덕바우 → 덕양이 → 덕수리 → 덕킹 · Lv.35부터 시크릿',
    badges: LEVEL_BADGES.filter((badge) => Boolean(badge.coreStep)),
  },
];

/** 다음에 열릴 뱃지 */
export function nextBadge(level: number): LevelBadgeDef | undefined {
  return LEVEL_BADGES.find((badge) => badge.level > level);
}

/** 대표 뱃지 — 장착 값이 없으면 가장 높은 레벨 뱃지 */
export function equippedBadgeFor(level: number, equippedId?: string): LevelBadgeDef {
  const owned = badgesForLevel(level);
  const picked = equippedId ? owned.find((badge) => badge.id === equippedId) : undefined;
  return picked ?? owned[owned.length - 1] ?? LEVEL_BADGES[0];
}

/** 5대 핵심 라인업만 (도감 상단 강조) — 덕용 → 덕바우 → 덕양이 → 덕수리 → 덕킹 */
export const CORE_LINEUP: LevelBadgeDef[] = LEVEL_BADGES.filter((badge) => Boolean(badge.coreStep)).sort((a, b) => (a.coreStep ?? 0) - (b.coreStep ?? 0));

/* ------------------------------ 아바타 베이스 ------------------------------ */

export interface AvatarBaseDef {
  id: string;
  name: string;
  /** 이 베이스가 열리는 뱃지 */
  badgeId: string;
  character: BadgeCharacter;
  kind: 'image' | 'preset';
  /** kind === 'image' 이면 chars/ 파일명 */
  image?: string;
  /** kind === 'preset' 이면 덕캐 파츠 프리셋 */
  preset?: Partial<AvatarLook>;
  desc: string;
}

export const AVATAR_BASES: AvatarBaseDef[] = [
  { id: 'base_duck', name: '기본 덕캐', badgeId: '', character: 'duckji', kind: 'preset', desc: '직접 파츠로 꾸미는 기본 덕캐' },
  { id: 'base_duckji', name: '덕지', badgeId: 'bd_duckji_start', character: 'duckji', kind: 'image', image: 'duckji.png', desc: '공식 캐릭터 덕지 그대로 (오라·칭호로 꾸미기)' },
  { id: 'base_ducksoon', name: '덕순', badgeId: 'bd_ducksoon_luck', character: 'ducksoon', kind: 'image', image: 'ducksoon.png', desc: '공식 캐릭터 덕순 그대로' },
  { id: 'base_duckyong', name: '덕용', badgeId: 'bd_duckyong_guardian', character: 'duckyong', kind: 'preset', desc: '황금 용기운 덕캐 프리셋' },
  { id: 'base_duckbow', name: '덕바우', badgeId: 'bd_duckbow_organizer', character: 'duckbow', kind: 'preset', desc: '초코 수집가 덕캐 프리셋' },
  { id: 'base_ducknyang', name: '덕양이', badgeId: 'bd_ducknyang_wisdom', character: 'ducknyang', kind: 'preset', desc: '고양이 귀 + 별빛 눈 덕캐 프리셋' },
  { id: 'base_ducksuri', name: '덕수리', badgeId: 'bd_ducksuri_creator', character: 'ducksuri', kind: 'preset', desc: '천상계 제작자 덕캐 프리셋' },
  { id: 'base_duckking', name: '덕킹', badgeId: 'bd_duckking_myth', character: 'duckking', kind: 'preset', desc: '블랙 & 골드 군주 덕캐 프리셋' },
];

export const AVATAR_BASE_MAP: Record<string, AvatarBaseDef> = Object.fromEntries(AVATAR_BASES.map((item) => [item.id, item]));

/** 레벨로 열린 아바타 베이스 */
export function avatarBasesForLevel(level: number): AvatarBaseDef[] {
  const owned = new Set(badgesForLevel(level).map((badge) => badge.id));
  return AVATAR_BASES.filter((base) => base.badgeId === '' || owned.has(base.badgeId));
}

/**
 * 레벨로 열린 아바타 베이스의 프리셋 파츠 id (상점 id `av:`).
 * 베이스를 고르면 이 파츠들은 구매 없이 입을 수 있습니다 (뱃지 보상).
 */
export function avatarBasePartIds(level: number): string[] {
  const ids = new Set<string>();
  avatarBasesForLevel(level).forEach((base) => {
    const preset = base.preset ?? CHARACTER_MAP[base.character]?.preset;
    if (!preset) return;
    Object.values(preset).forEach((value) => {
      if (typeof value === 'string') ids.add(`av:${value}`);
    });
  });
  return Array.from(ids);
}

/* ------------------------------ 뱃지 메달 그림 (그림 파일이 없을 때 대체) ------------------------------ */

export interface BadgeVisual {
  ring: string;
  face: string;
  ink: string;
  ribbon: string;
  shine: string;
}

const GRADE_VISUALS: Record<BadgeGrade, BadgeVisual> = {
  seed: { ring: '#9bd65b', face: '#e8f7d4', ink: '#2f5b17', ribbon: '#5f9b2f', shine: '#ffffff' },
  gold: { ring: '#e0a91f', face: '#fff3c4', ink: '#6b4a00', ribbon: '#631221', shine: '#fff8dc' },
  growth: { ring: '#b07a4a', face: '#f3e2cf', ink: '#4a2a12', ribbon: '#6b4223', shine: '#fff2e2' },
  cat: { ring: '#b58cff', face: '#efe6ff', ink: '#43287f', ribbon: '#6b3a94', shine: '#ffffff' },
  master: { ring: '#c9a24a', face: '#631221', ink: '#ffe9a8', ribbon: '#3d0a14', shine: '#ffe9a8' },
  curator: { ring: '#c9d6e8', face: '#ffffff', ink: '#2f4a6b', ribbon: '#8fa8c8', shine: '#ffffff' },
  collector: { ring: '#a9822f', face: '#f7ecd2', ink: '#5a3d0a', ribbon: '#7a5a1e', shine: '#fff7de' },
  midnight: { ring: '#3a3a52', face: '#12121c', ink: '#cfd6ff', ribbon: '#6b5f83', shine: '#9fb0ff' },
  guardian: { ring: '#f7cf5b', face: '#8a5c0a', ink: '#fff3c4', ribbon: '#631221', shine: '#fff8dc' },
  creator: { ring: '#a9c4ff', face: '#f2f6ff', ink: '#2f4a8a', ribbon: '#3d5a98', shine: '#ffffff' },
  myth: { ring: '#ffd15c', face: '#631221', ink: '#ffe9a8', ribbon: '#2b0a10', shine: '#fff3c4' },
};

export function badgeVisual(badge: LevelBadgeDef): BadgeVisual {
  return GRADE_VISUALS[badge.grade];
}

/** 뱃지 메달 SVG path (24×24 기준) */
export function badgeMedalPaths(): { ribbon: string; ring: string; face: string } {
  return {
    ribbon: 'M8 14 L5 22 L10 20 L12 23 L14 20 L19 22 L16 14 Z',
    ring: 'M12 1.6 A10.4 10.4 0 1 0 12 22.4 A10.4 10.4 0 1 0 12 1.6 Z',
    face: 'M12 4.2 A7.8 7.8 0 1 0 12 19.8 A7.8 7.8 0 1 0 12 4.2 Z',
  };
}

/** 진열장 아이템 id — 뱃지는 `bd:<뱃지id>` (구매 상품 아님 · 레벨로만) */
export function badgeItemId(badgeId: string): string {
  return `bd:${badgeId}`;
}

export function isBadgeItemId(itemId: string): boolean {
  return itemId.startsWith('bd:');
}

/** 뱃지 스탠드 */
export const BADGE_STAND_INFO: Record<LevelBadgeDef['stand'], { name: string; desc: string }> = {
  acrylic: { name: '아크릴 스탠드', desc: '투명 아크릴에 세운 뱃지' },
  gold: { name: '골드 트로피', desc: '황금 받침대에 세운 뱃지' },
  velvet: { name: '벨벳 케이스', desc: '벨벳 쿠션 위의 뱃지' },
  hologram: { name: '홀로그램 케이스', desc: '빛에 따라 색이 흐르는 뱃지' },
};

/** 시즌 한정 뱃지 케이스 안내 */
export const SEASON_BADGE_NOTE: Record<SeasonalKey, string> = {
  winter2026: '겨울 한정 뱃지 스탠드 · 눈꽃 오라',
  newyear2027: '새해 한정 복주머니 뱃지 케이스',
  festival2026: '페스티벌 한정 스팟라이트 뱃지',
  halloween2026: '할로윈 한정 호박 뱃지 케이스',
  cyberpunk: '사이버펑크 한정 홀로그램 뱃지',
};
