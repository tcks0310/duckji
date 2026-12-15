/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — DOM 템플릿 (타이틀 · 메뉴 · 모달 · 터치 버튼)
 * 엔진이 .duckjiduckji-root 안에 한 번 넣고, 이후에는 속성 · 텍스트만 바꾼다.
 * 사용자 입력이 섞이는 곳이 없어 innerHTML 로 넣어도 안전하다.
 */

import { ITEM_LABEL, ITEM_VALUE, ZONE_STRIP } from './gameData';
import type { ItemKind } from './types';

export const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="s" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/><path class="s" d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7.6 7.6 0 0 1-1.8 1l-.4 2h-3.6l-.4-2a7.6 7.6 0 0 1-1.8-1l-1.9.6L5.6 14.7l1.6-1.2a7 7 0 0 1 0-2.9L5.6 9.3l1.8-3.1 1.9.6a7.6 7.6 0 0 1 1.8-1l.4-2h3.6l.4 2a7.6 7.6 0 0 1 1.8 1l1.9-.6 1.8 3.1-1.6 1.2a7 7 0 0 1 0 2.9z"/></svg>',
  help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="s" cx="12" cy="12" r="8.5"/><path class="s" d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/><circle cx="12" cy="17" r="1.1"/></svg>',
  full: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  unfull: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  jump: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M12 19V6M6.5 11.5L12 6l5.5 5.5"/></svg>',
};

const fmtN = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const ITEM_ORDER: ItemKind[] = ['peach', 'apple', 'cherry', 'strawberry', 'melon', 'egg'];

/** 좌우 이동 패드 */
const PAD2_SVG = `
<svg class="dd-pad-svg" viewBox="0 0 200 92" aria-hidden="true">
  <rect class="dd-pad-base" x="2" y="2" width="196" height="88" rx="44"/>
  <g class="dd-pad-arm" data-dir="left"><rect x="8" y="8" width="88" height="76" rx="38"/><path class="dd-pad-tri" d="M34 46l20-15v30z"/></g>
  <g class="dd-pad-arm" data-dir="right"><rect x="104" y="8" width="88" height="76" rx="38"/><path class="dd-pad-tri" d="M166 46l-20-15v30z"/></g>
  <rect class="dd-pad-mid" x="97" y="22" width="6" height="48" rx="3"/>
</svg>`;

const ROSTER = ZONE_STRIP.map(
  (z, i) => `
  <div class="dd-zc${z.final ? ' dd-zc-final' : ''}" data-zone="${i}" style="--dd-zc:${z.color}">
    <span class="dd-zc-tag">${z.tag}</span>
    <span class="dd-zc-art"><img data-boss="${z.key}" alt=""></span>
    <span class="dd-zc-txt"><b>${z.keeper}</b><small>${z.range}</small></span>
  </div>`,
).join('');

const LEGEND = `
  <span class="dd-chip"><img data-icon="trapped" alt="">졸개 팝 100</span>
  <span class="dd-chip"><img data-icon="egg" alt="">황금알 1,000</span>
  <span class="dd-chip"><b>×2</b>연쇄 팝 +50%</span>
  <span class="dd-chip"><b>⏱</b>남은 시간 × 10</span>`;

const ITEM_ROWS = ITEM_ORDER.map(
  (k) => `<div class="dd-pts"><img data-icon="${k}" alt=""><span>${ITEM_LABEL[k].name}</span><b>${fmtN(ITEM_VALUE[k])}</b></div>`,
).join('');

const ZONE_ROWS = ZONE_STRIP.map(
  (z) => `<div class="dd-zrow${z.final ? ' dd-zrow-final' : ''}" style="--dd-zc:${z.color}"><img data-boss="${z.key}" alt=""><span class="dd-zt"><b>${z.final ? `최종 · ${z.keeper}` : z.keeper}</b><small>${z.final ? '지하계 최심부 · ALL CLEAR' : z.range}</small></span><span class="dd-zn">${z.final ? '100판' : `${z.tag.replace('-', '–')}판`}</span></div>`,
).join('');

const guide = (ico: string, title: string, desc: string): string =>
  `<div class="dd-guide-item"><div class="dd-guide-ico">${ico}</div><div><strong>${title}</strong>${desc}</div></div>`;

export const ROOT_HTML = `
<canvas class="dd-canvas" role="img" aria-label="덕지덕지 게임 화면. 좌우로 이동하고 점프하며 거품을 쏴서 적을 가둡니다."></canvas>
<div class="dd-probe" aria-hidden="true"></div>

<div class="dd-topbtns">
  <button type="button" class="dd-iconbtn dd-only-play" data-act="pause" aria-label="일시정지" title="일시정지 (Esc)">${ICON.pause}</button>
  <button type="button" class="dd-iconbtn" data-act="sound" aria-label="소리 끄기" title="소리 (M)">${ICON.soundOn}</button>
  <button type="button" class="dd-iconbtn dd-only-menu" data-act="howto" aria-label="게임 방법" title="게임 방법 (?)">${ICON.help}</button>
  <button type="button" class="dd-iconbtn" data-act="settings" aria-label="설정" title="설정">${ICON.gear}</button>
  <button type="button" class="dd-iconbtn" data-act="fullscreen" aria-label="전체화면" title="전체화면" hidden>${ICON.full}</button>
</div>

<div class="dd-controls" aria-label="터치 조작">
  <div class="dd-pad" data-ctl="pad" role="group" aria-label="좌우 이동">${PAD2_SVG}</div>
  <button type="button" class="dd-act dd-act-fire" data-ctl="fire" aria-label="거품 발사"><i class="dd-act-bub" aria-hidden="true"></i><b>거품</b></button>
  <button type="button" class="dd-act dd-act-jump" data-ctl="jump" aria-label="점프">${ICON.jump}<b>점프</b></button>
</div>

<div class="dd-toast" role="status" aria-live="polite" data-bind="toast"></div>

<div class="dd-screen dd-loading" data-screen="loading">
  <div class="dd-loader">
    <div class="dd-logo dd-logo-sm"><span>덕지덕지</span></div>
    <div class="dd-loadbar"><i data-bind="loadbar"></i></div>
    <small>INSERT COIN…</small>
  </div>
</div>

<div class="dd-screen dd-screen-title" data-screen="title" hidden>
  <div class="dd-title" role="dialog" aria-modal="false" aria-label="덕지덕지 시작 화면">
    <div class="dd-title-top">
      <div class="dd-title-art" aria-hidden="true">
        <div class="dd-halo"></div>
        <i class="dd-fbub dd-fb1"></i><i class="dd-fbub dd-fb2"></i><i class="dd-fbub dd-fb3"></i><i class="dd-fbub dd-fb4"></i>
        <img class="dd-hero" data-art="hero" alt="">
        <div class="dd-floor"></div>
      </div>
      <div class="dd-title-main">
        <p class="dd-kicker"><span>황금알 수문장 대소동</span><i></i><span>전 100판</span></p>
        <h1 class="dd-logo"><span>덕지덕지</span><small>DUCKJI DUCKJI</small></h1>
        <p class="dd-desc">거품을 쏴서 <b>황금알 수문장</b>을 가두고, 터뜨려 <b>과일·황금알</b>로 되돌려라! 8길 수문장 8명의 구역을 지나 <b>100판 다크 디워르</b>와 최후의 결전.</p>
        <div class="dd-charsel" role="radiogroup" aria-label="캐릭터 선택">
          <button type="button" role="radio" class="dd-char" data-char="duckji" aria-checked="true">
            <span class="dd-char-art"><img data-art="duckji" alt=""></span>
            <span class="dd-char-txt"><b>덕지</b><small>DUCKJI</small></span>
            <i class="dd-char-check" aria-hidden="true"></i>
          </button>
          <button type="button" role="radio" class="dd-char" data-char="ducksoon" aria-checked="false">
            <span class="dd-char-art"><img data-art="ducksoon" alt=""></span>
            <span class="dd-char-txt"><b>덕순</b><small>DUCKSOON</small></span>
            <i class="dd-char-check" aria-hidden="true"></i>
          </button>
        </div>
        <div class="dd-startrow">
          <button type="button" class="dd-btn dd-btn-start dd-btn-main" data-act="start"><span>게임 시작</span><small>PRESS START · STAGE 01</small></button>
          <button type="button" class="dd-btn dd-btn-cont" data-act="continue" hidden><small>이어하기</small><b data-bind="contStage">STAGE 01</b><small>부터</small></button>
        </div>
        <div class="dd-btnrow">
          <button type="button" class="dd-btn dd-btn-sub" data-act="howto">${ICON.help}게임 방법</button>
          <button type="button" class="dd-btn dd-btn-sub" data-act="settings">${ICON.gear}설정</button>
        </div>
        <div class="dd-records">
          <div><small>HI-SCORE</small><b data-bind="hi">0</b></div>
          <div><small>BEST STAGE</small><b data-bind="best">-</b></div>
        </div>
      </div>
    </div>
    <div class="dd-roster">
      <div class="dd-roster-head"><b>8길 수문장 · 100판 지도</b><span class="dd-roster-hint">옆으로 넘겨 보세요 →</span></div>
      <div class="dd-strip">${ROSTER}</div>
    </div>
    <div class="dd-legend">${LEGEND}</div>
    <p class="dd-keyhint"><kbd>←</kbd><kbd>→</kbd> 이동 · <kbd>Space</kbd> 점프 · <kbd>Z</kbd> 거품 · <kbd>Esc</kbd> 일시정지 · <kbd>Enter</kbd> 시작</p>
  </div>
</div>

<div class="dd-screen" data-screen="pause" hidden>
  <div class="dd-panel dd-panel-small" role="dialog" aria-modal="true" aria-labelledby="dd-pause-title">
    <h2 class="dd-h" id="dd-pause-title">PAUSE</h2>
    <p class="dd-sub" data-bind="pauseStage">STAGE 01 · 1길 불꽃의 길</p>
    <div class="dd-stats dd-stats-3">
      <div class="dd-stat"><small>SCORE</small><strong data-bind="pauseScore">0</strong></div>
      <div class="dd-stat"><small>남은 목숨</small><strong data-bind="pauseLives">3</strong></div>
      <div class="dd-stat"><small>남은 적</small><strong data-bind="pauseLeft">0</strong></div>
    </div>
    <div class="dd-btncol">
      <button type="button" class="dd-btn dd-btn-main" data-act="resume">${ICON.play}계속하기</button>
      <div class="dd-btnrow">
        <button type="button" class="dd-btn dd-btn-sub" data-act="howto">게임 방법</button>
        <button type="button" class="dd-btn dd-btn-sub" data-act="title">그만하기</button>
      </div>
    </div>
    <p class="dd-keyhint"><kbd>Esc</kbd> 계속하기</p>
  </div>
</div>

<div class="dd-screen" data-screen="over" hidden>
  <div class="dd-panel dd-panel-over" role="dialog" aria-modal="false" aria-labelledby="dd-over-title">
    <div class="dd-over-art" aria-hidden="true"><img class="dd-over-boss" data-art="zoneboss" alt=""><img class="dd-over-face" data-art="face" alt=""></div>
    <h2 class="dd-h dd-h-over" id="dd-over-title">GAME OVER</h2>
    <p class="dd-sub" data-bind="overStage">STAGE 01 · 1길 불꽃의 길</p>
    <div class="dd-final"><small>SCORE</small><strong data-bind="overScore">0</strong></div>
    <div class="dd-newbest" data-bind="overNew" hidden>🏆 NEW HI-SCORE!</div>
    <div class="dd-stats dd-stats-4">
      <div class="dd-stat"><small>BEST</small><strong data-bind="rBest">1</strong></div>
      <div class="dd-stat"><small>클리어</small><strong data-bind="rCleared">0</strong></div>
      <div class="dd-stat"><small>팝</small><strong data-bind="rPops">0</strong></div>
      <div class="dd-stat"><small>연쇄</small><strong data-bind="rChains">0</strong></div>
    </div>
    <p class="dd-records-line">HI-SCORE <b data-bind="hi">0</b></p>
    <div class="dd-btnrow">
      <button type="button" class="dd-btn dd-btn-sub" data-act="title">처음 화면</button>
      <button type="button" class="dd-btn dd-btn-main dd-btn-stack" data-act="restart"><span>다시 도전</span><small data-bind="restartStage">STAGE 01</small></button>
    </div>
    <p class="dd-keyhint"><kbd>Enter</kbd> 다시 도전</p>
  </div>
</div>

<div class="dd-screen dd-screen-ending" data-screen="ending" hidden>
  <div class="dd-panel dd-panel-ending" role="dialog" aria-modal="false" aria-labelledby="dd-end-title">
    <div class="dd-end-art" aria-hidden="true"><img class="dd-end-hero" data-art="hero" alt=""><img class="dd-end-boss" data-boss="dark_dewar" alt=""></div>
    <h2 class="dd-h dd-h-end" id="dd-end-title">ALL CLEAR</h2>
    <p class="dd-sub">100 STAGE CLEAR · 다크 디워르 봉인!</p>
    <div class="dd-final"><small>SCORE</small><strong data-bind="endScore">0</strong></div>
    <div class="dd-stats dd-stats-4">
      <div class="dd-stat"><small>클리어</small><strong data-bind="eCleared">0</strong></div>
      <div class="dd-stat"><small>팝</small><strong data-bind="ePops">0</strong></div>
      <div class="dd-stat"><small>황금알</small><strong data-bind="eGolden">0</strong></div>
      <div class="dd-stat"><small>연쇄</small><strong data-bind="eChains">0</strong></div>
    </div>
    <p class="dd-records-line" data-bind="endNote">다크 디워르 봉인! 8길에 평화가 돌아왔다.</p>
    <div class="dd-btnrow">
      <button type="button" class="dd-btn dd-btn-sub" data-act="title">처음 화면</button>
      <button type="button" class="dd-btn dd-btn-main" data-act="loop2">2회차 시작</button>
    </div>
  </div>
</div>

<div class="dd-modal" data-modal="howto" hidden>
  <div class="dd-modal-card" role="dialog" aria-modal="true" aria-labelledby="dd-howto-title">
    <div class="dd-modal-head">
      <h2 id="dd-howto-title">게임 방법</h2>
      <button type="button" class="dd-chip-btn" data-act="closeModal" aria-label="닫기">닫기 ✕</button>
    </div>
    <div class="dd-tabs" role="tablist" aria-label="게임 방법 항목">
      <button type="button" role="tab" data-tab="0" aria-selected="true">조작</button>
      <button type="button" role="tab" data-tab="1" aria-selected="false">거품 기술</button>
      <button type="button" role="tab" data-tab="2" aria-selected="false">특수·아이템</button>
      <button type="button" role="tab" data-tab="3" aria-selected="false">100판 지도</button>
    </div>
    <div class="dd-modal-body">
      <div data-tabpanel="0">
        <p class="dd-lead">거품으로 <b>황금알 수문장</b>을 가두고 터뜨려 <b>과일과 황금알</b>로 되돌리면 스테이지 클리어. 전 100판, 목숨 3개!</p>
        ${guide('↔', '이동', '좌우로 걸어 다녀요. 발판 끝에서 떨어지면 아래층으로 내려가요. <span class="dd-pc"><kbd>←</kbd><kbd>→</kbd> / <kbd>A</kbd><kbd>D</kbd></span>')}
        ${guide('⤒', '점프', '발판 아래에서 뛰면 <b>발판을 뚫고</b> 윗층으로 올라가요 (2칸 높이까지). 벽돌·거품을 디디면 더 높이! <span class="dd-pc"><kbd>Space</kbd> / <kbd>↑</kbd> / <kbd>W</kbd></span>')}
        ${guide('<img data-icon="bubble" alt="">', '거품 발사', '바라보는 쪽으로 거품을 쏴요. 맞은 적은 거품에 갇혀 떠올라요. <span class="dd-pc"><kbd>Z</kbd> / <kbd>X</kbd> / <kbd>Ctrl</kbd> / <kbd>Enter</kbd></span>')}
        ${guide('<img data-icon="trapped" alt="">', '터뜨리기', '거품에 닿거나 위에서 밟으면 팡! 갇힌 적이 과일로 변해 떨어져요.')}
        ${guide('⏱', '제한시간', '25초가 남으면 "서둘러요!" 경고가 떠요. 0이 되면 바닥부터 어둠의 물이 차올라요.')}
        ${guide('📱', '휴대폰', '왼쪽 패드를 누른 채 문지르면 방향이 바로 바뀌어요. 오른쪽 <b>거품</b>·<b>점프</b> 버튼은 동시에 누를 수 있어요. 설정에서 좌우 바꾸기 가능.')}
        ${guide('⏸', '일시정지 · 소리', '<kbd>Esc</kbd>/<kbd>P</kbd> 일시정지, <kbd>M</kbd> 소리, <kbd>?</kbd> 게임 방법. 다른 앱으로 넘어가면 자동으로 멈춰요.')}
      </div>
      <div data-tabpanel="1" hidden>
        <p class="dd-lead">덕지덕지의 핵심은 <b>가두고 · 밟고 · 연쇄</b>. 세 가지만 익히면 100판이 열려요.</p>
        ${guide('<img data-icon="trapped" alt="">', '① 가두기', '거품을 적에게 맞히면 적이 갇혀 위로 둥실 떠올라요. 6초쯤 지나면 거품이 붉어지며 적이 화가 나서 탈출해요.')}
        ${guide('<img data-icon="bubble" alt="">', '② 밟고 오르기', '빈 거품은 발판처럼 밟을 수 있어요. 갇힌 적이 든 거품을 위에서 밟으면 터뜨리면서 크게 튀어올라요.')}
        ${guide('×2', '③ 연쇄 팝', '1.8초 안에 연달아 터뜨리면 CHAIN! 연쇄가 이어질 때마다 점수가 +50%씩 불어나고, 보스에게 주는 피해도 커져요.')}
        ${guide('👑', '보스전', '구역 마지막 판(12·24·36·48·60·72·84·99)은 수문장 보스전. 거품을 맞혀 HP를 0으로 만들면 보너스 5,000점과 황금알이 쏟아져요. 100판은 다크 디워르(20,000점) 최종 결전.')}
        ${guide('<img data-icon="egg" alt="">', '황금알', '보스를 쓰러뜨리면 떨어지는 황금알은 하나에 1,000점! 사라지기 전에 주워요.')}
      </div>
      <div data-tabpanel="2" hidden>
        <p class="dd-lead">가끔 <b>특수 거품</b>이 떠내려와요. 몸으로 닿거나 거품을 맞혀 터뜨리면 판이 뒤집혀요!</p>
        ${guide('<img data-icon="ice" alt="">', '얼음 거품', '모든 졸개가 4초 동안 꽁꽁 얼어요. 얼어 있는 동안은 닿아도 안전! 보스는 2.5초 멈추고 날아오던 공격도 깨져요.')}
        ${guide('<img data-icon="whirl" alt="">', '회오리 거품', '주변의 졸개를 한꺼번에 거품 속으로 빨아들여요. 바로 밟아서 연쇄 팝! 가까운 보스에게는 2 피해.')}
        ${guide('<img data-icon="tide" alt="">', '어둠의 물', '시간이 0이 되면 바닥부터 차올라요. 잠기면 목숨 -1. 맨 윗층까지는 올라오지 않으니 피하거나, 그 전에 판을 끝내요.')}
        ${guide('<img data-icon="brick" alt="">', '벽돌 · 구멍', '허공 벽돌은 딛고 오를 수 있고, 바닥 구멍에 빠지면 목숨을 잃어요.')}
        <div class="dd-subhead">아이템 점수</div>
        <div class="dd-pts-grid">${ITEM_ROWS}</div>
      </div>
      <div data-tabpanel="3" hidden>
        <p class="dd-lead">전 100판. 8길을 12판씩 지나며 구역 수문장을 꺾고, 마지막 <b>100판</b>에서 다크 디워르와 결전해요. (8길은 85~99판)</p>
        <div class="dd-zlist">${ZONE_ROWS}</div>
        ${guide('↻', '이어하기', '도달한 최고 스테이지가 기록돼요. 타이틀의 <b>이어하기</b>로 그 판부터 다시 시작할 수 있어요.')}
      </div>
    </div>
  </div>
</div>

<div class="dd-modal" data-modal="settings" hidden>
  <div class="dd-modal-card dd-modal-narrow" role="dialog" aria-modal="true" aria-labelledby="dd-settings-title">
    <div class="dd-modal-head">
      <h2 id="dd-settings-title">설정</h2>
      <button type="button" class="dd-chip-btn" data-act="closeModal" aria-label="닫기">닫기 ✕</button>
    </div>
    <div class="dd-modal-body">
      <div class="dd-setrow"><span>배경음악</span><button type="button" class="dd-toggle" role="switch" aria-checked="true" aria-label="배경음악" data-setting="bgm"><i></i></button></div>
      <div class="dd-setrow"><span>효과음</span><button type="button" class="dd-toggle" role="switch" aria-checked="true" aria-label="효과음" data-setting="sfx"><i></i></button></div>
      <div class="dd-setrow" data-row="vibration"><span>진동 <small>(안드로이드)</small></span><button type="button" class="dd-toggle" role="switch" aria-checked="true" aria-label="진동" data-setting="vibration"><i></i></button></div>
      <div class="dd-setrow"><span>화면 흔들림</span><button type="button" class="dd-toggle" role="switch" aria-checked="true" aria-label="화면 흔들림" data-setting="shake"><i></i></button></div>
      <div class="dd-setrow"><span>터치 버튼 좌우 바꾸기 <small>(버튼 왼쪽 · 이동 오른쪽)</small></span><button type="button" class="dd-toggle" role="switch" aria-checked="false" aria-label="터치 버튼 좌우 바꾸기" data-setting="swap"><i></i></button></div>
      <div class="dd-setrow"><span>레트로 CRT 효과 <small>(주사선)</small></span><button type="button" class="dd-toggle" role="switch" aria-checked="false" aria-label="레트로 CRT 효과" data-setting="crt"><i></i></button></div>
      <div class="dd-setrow dd-setrow-col">
        <span>그래픽</span>
        <div class="dd-seg" role="radiogroup" aria-label="그래픽 품질">
          <button type="button" role="radio" data-setting="graphics" data-value="auto">자동</button>
          <button type="button" role="radio" data-setting="graphics" data-value="high">고화질</button>
          <button type="button" role="radio" data-setting="graphics" data-value="low">절전</button>
        </div>
        <small class="dd-setnote">자동: 기기 성능에 맞춰 해상도와 이펙트를 조절해요.</small>
      </div>
    </div>
  </div>
</div>
<div class="dd-sr" aria-live="polite" data-bind="live"></div>
`;
