/**
 * 덕구리(DUCKGURI) v2 — DOM 템플릿 (타이틀 · 메뉴 · 모달 · 터치 버튼)
 * 엔진이 .duckguri-root 안에 한 번 그려 넣고, 이후에는 속성/텍스트만 바꾼다.
 * 사용자 입력이 섞이는 곳이 없어서 innerHTML 로 넣어도 안전하다.
 */

import { FRUIT_LABEL, FRUIT_VALUE, STAGES } from './gameData';
import type { FruitKind } from './types';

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

/** 십자 패드 그림 (방향마다 data-dir 로 눌림 표시) */
const PAD_SVG = `
<svg class="dg-pad-svg" viewBox="0 0 120 120" aria-hidden="true">
  <circle class="dg-pad-ring" cx="60" cy="60" r="57"/>
  <path class="dg-pad-cross" d="M45 9h30a5 5 0 0 1 5 5v26h26a5 5 0 0 1 5 5v30a5 5 0 0 1-5 5H80v26a5 5 0 0 1-5 5H45a5 5 0 0 1-5-5V80H14a5 5 0 0 1-5-5V45a5 5 0 0 1 5-5h26V14a5 5 0 0 1 5-5z"/>
  <g class="dg-pad-arm" data-dir="up"><rect x="41" y="10" width="38" height="31" rx="4"/><path class="dg-pad-tri" d="M60 17l9 12H51z"/></g>
  <g class="dg-pad-arm" data-dir="down"><rect x="41" y="79" width="38" height="31" rx="4"/><path class="dg-pad-tri" d="M60 103l9-12H51z"/></g>
  <g class="dg-pad-arm" data-dir="left"><rect x="10" y="41" width="31" height="38" rx="4"/><path class="dg-pad-tri" d="M17 60l12-9v18z"/></g>
  <g class="dg-pad-arm" data-dir="right"><rect x="79" y="41" width="31" height="38" rx="4"/><path class="dg-pad-tri" d="M103 60l-12-9v18z"/></g>
  <circle class="dg-pad-hub" cx="60" cy="60" r="9"/>
</svg>`;

const FRUIT_ORDER: FruitKind[] = ['apple', 'cherry', 'strawberry', 'banana', 'egg'];

const fmtN = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const LEGEND = FRUIT_ORDER.map(
  (k) => `<span class="dg-legend-item"><img data-icon="${k}" alt="${FRUIT_LABEL[k].name}"><b>${fmtN(FRUIT_VALUE[k])}</b></span>`,
).join('') + '<span class="dg-legend-item"><img data-icon="pouch" alt="복주머니"><b>300~1,000</b></span>';

const FRUIT_ROWS = FRUIT_ORDER.map(
  (k) => `<div class="dg-pts"><img data-icon="${k}" alt=""><span>${FRUIT_LABEL[k].name}</span><b>${fmtN(FRUIT_VALUE[k])}</b></div>`,
).join('');

const STAGE_ROWS = STAGES.map(
  (s, i) => `<div class="dg-stage-row" data-stage-row="${i}"><span class="dg-stage-no">${String(i + 1).padStart(2, '0')}</span><span class="dg-stage-name">${s.name}</span><span class="dg-stage-meta">과일 ${s.fruits.length} · 복주머니 ${s.pots.length} · ${s.time}초</span></div>`,
).join('');

export const ROOT_HTML = `
<canvas class="dg-canvas" role="img" aria-label="덕구리 게임 화면. 방향키로 이동하고 사다리를 오르내리며, 스페이스로 점프합니다."></canvas>
<div class="dg-probe" aria-hidden="true"></div>

<div class="dg-topbtns">
  <button type="button" class="dg-iconbtn dg-only-play" data-act="pause" aria-label="일시정지" title="일시정지 (Esc)">${ICON.pause}</button>
  <button type="button" class="dg-iconbtn" data-act="sound" aria-label="소리 끄기" title="소리 (M)">${ICON.soundOn}</button>
  <button type="button" class="dg-iconbtn dg-only-menu" data-act="howto" aria-label="게임 방법" title="게임 방법">${ICON.help}</button>
  <button type="button" class="dg-iconbtn" data-act="settings" aria-label="설정" title="설정">${ICON.gear}</button>
  <button type="button" class="dg-iconbtn" data-act="fullscreen" aria-label="전체화면" title="전체화면" hidden>${ICON.full}</button>
</div>

<div class="dg-controls" aria-label="터치 조작">
  <div class="dg-pad" data-ctl="pad" role="group" aria-label="이동 · 사다리 십자키">${PAD_SVG}</div>
  <button type="button" class="dg-jump" data-ctl="jump" aria-label="점프">${ICON.jump}<b>JUMP</b></button>
</div>

<div class="dg-screen dg-loading" data-screen="loading">
  <div class="dg-loader">
    <div class="dg-logo dg-logo-sm"><span>덕구리</span></div>
    <div class="dg-loadbar"><i data-bind="loadbar"></i></div>
    <small>INSERT COIN…</small>
  </div>
</div>

<div class="dg-screen dg-screen-title" data-screen="title" hidden>
  <div class="dg-title" role="dialog" aria-modal="false" aria-label="덕구리 시작 화면">
    <div class="dg-title-art" aria-hidden="true">
      <div class="dg-halo"></div>
      <div class="dg-rays"></div>
      <img class="dg-villain" data-art="clow" alt="">
      <img class="dg-hero" data-art="hero" alt="">
      <div class="dg-stagefloor"></div>
    </div>
    <div class="dg-title-main">
      <p class="dg-kicker"><span>DUCKJI ARCADE</span><i></i><span>1 PLAYER</span></p>
      <h1 class="dg-logo"><span>덕구리</span><small>DUCKGURI</small></h1>
      <p class="dg-desc">자줏빛 사원의 황금 발판! 사다리를 오르내리며 <b>과일</b>과 <b>복주머니</b>를 모두 모으면 스테이지 클리어. 클로우와 타오르는 화로를 피해 4개 스테이지를 돌파하세요.</p>
      <div class="dg-charsel" role="radiogroup" aria-label="캐릭터 선택">
        <button type="button" role="radio" class="dg-char" data-char="duckji" aria-checked="true">
          <span class="dg-char-art"><img data-art="duckji" alt=""></span>
          <span class="dg-char-txt"><b>덕지</b><small>DUCKJI</small></span>
          <i class="dg-char-check" aria-hidden="true"></i>
        </button>
        <button type="button" role="radio" class="dg-char" data-char="ducksoon" aria-checked="false">
          <span class="dg-char-art"><img data-art="ducksoon" alt=""></span>
          <span class="dg-char-txt"><b>덕순</b><small>DUCKSOON</small></span>
          <i class="dg-char-check" aria-hidden="true"></i>
        </button>
      </div>
      <button type="button" class="dg-btn dg-btn-start dg-btn-main" data-act="start"><span>게임 시작</span><small>PRESS START</small></button>
      <div class="dg-btnrow">
        <button type="button" class="dg-btn dg-btn-sub" data-act="howto">${ICON.help}게임 방법</button>
        <button type="button" class="dg-btn dg-btn-sub" data-act="settings">${ICON.gear}설정</button>
      </div>
      <div class="dg-legend" aria-label="아이템 점수">${LEGEND}</div>
      <div class="dg-hiscore"><small>HI-SCORE</small><b data-bind="hi">0</b></div>
      <p class="dg-keyhint"><kbd>←</kbd><kbd>→</kbd> 이동 · <kbd>↑</kbd><kbd>↓</kbd> 사다리 · <kbd>Space</kbd> 점프 · <kbd>Enter</kbd> 시작</p>
    </div>
  </div>
</div>

<div class="dg-screen" data-screen="pause" hidden>
  <div class="dg-panel dg-panel-small" role="dialog" aria-modal="true" aria-labelledby="dg-pause-title">
    <h2 class="dg-h" id="dg-pause-title">PAUSE</h2>
    <p class="dg-sub" data-bind="pauseStage">STAGE 01 · 밤의 사원</p>
    <div class="dg-stats dg-stats-2">
      <div class="dg-stat"><small>SCORE</small><strong data-bind="pauseScore">0</strong></div>
      <div class="dg-stat"><small>남은 목숨</small><strong data-bind="pauseLives">3</strong></div>
    </div>
    <div class="dg-btncol">
      <button type="button" class="dg-btn dg-btn-main" data-act="resume">${ICON.play}계속하기</button>
      <button type="button" class="dg-btn dg-btn-sub" data-act="restart">처음부터 다시</button>
      <div class="dg-btnrow">
        <button type="button" class="dg-btn dg-btn-sub" data-act="howto">게임 방법</button>
        <button type="button" class="dg-btn dg-btn-sub" data-act="title">타이틀로</button>
      </div>
    </div>
    <p class="dg-keyhint"><kbd>Esc</kbd> 계속하기</p>
  </div>
</div>

<div class="dg-screen" data-screen="over" hidden>
  <div class="dg-panel dg-panel-over" role="dialog" aria-modal="false" aria-labelledby="dg-over-title">
    <div class="dg-over-art" aria-hidden="true"><img data-art="clow" alt=""><img class="dg-over-face" data-art="face" alt=""></div>
    <h2 class="dg-h dg-h-over" id="dg-over-title">GAME OVER</h2>
    <p class="dg-sub" data-bind="overStage">STAGE 01 · 밤의 사원</p>
    <div class="dg-final"><small>SCORE</small><strong data-bind="overScore">0</strong></div>
    <div class="dg-newbest" data-bind="overNew" hidden>🏆 NEW HI-SCORE!</div>
    <div class="dg-stats dg-stats-4">
      <div class="dg-stat"><small>도달</small><strong data-bind="rStage">1</strong></div>
      <div class="dg-stat"><small>클리어</small><strong data-bind="rCleared">0</strong></div>
      <div class="dg-stat"><small>과일</small><strong data-bind="rFruits">0</strong></div>
      <div class="dg-stat"><small>복주머니</small><strong data-bind="rPouches">0</strong></div>
    </div>
    <p class="dg-records">HI-SCORE <b data-bind="hi">0</b></p>
    <div class="dg-btnrow">
      <button type="button" class="dg-btn dg-btn-sub" data-act="title">처음 화면</button>
      <button type="button" class="dg-btn dg-btn-main" data-act="start">다시 도전</button>
    </div>
    <p class="dg-keyhint"><kbd>Enter</kbd> 다시 도전</p>
  </div>
</div>

<div class="dg-modal" data-modal="howto" hidden>
  <div class="dg-modal-card" role="dialog" aria-modal="true" aria-labelledby="dg-howto-title">
    <div class="dg-modal-head">
      <h2 id="dg-howto-title">게임 방법</h2>
      <button type="button" class="dg-chip" data-act="closeModal" aria-label="닫기">닫기 ✕</button>
    </div>
    <div class="dg-tabs" role="tablist" aria-label="게임 방법 항목">
      <button type="button" role="tab" data-tab="0" aria-selected="true">조작</button>
      <button type="button" role="tab" data-tab="1" aria-selected="false">점수</button>
      <button type="button" role="tab" data-tab="2" aria-selected="false">위험</button>
      <button type="button" role="tab" data-tab="3" aria-selected="false">스테이지</button>
    </div>
    <div class="dg-modal-body">
      <div data-tabpanel="0">
        <p class="dg-lead">사원의 <b>과일</b>과 <b>복주머니</b>를 하나도 남기지 않으면 스테이지 클리어! 목숨은 3개예요.</p>
        <div class="dg-guide-item"><div class="dg-guide-ico">↔</div><div><strong>이동</strong>좌우로 걷고, 발판 사이 틈은 점프로 넘어가요. <span class="dg-pc"><kbd>←</kbd><kbd>→</kbd> 또는 <kbd>A</kbd><kbd>D</kbd></span></div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">⇕</div><div><strong>사다리</strong>사다리 앞에서 위·아래를 누르면 오르내려요. 중간에 좌우를 누르면 옆으로 내려요. <span class="dg-pc"><kbd>↑</kbd><kbd>↓</kbd> 또는 <kbd>W</kbd><kbd>S</kbd></span></div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">⤴</div><div><strong>점프</strong>사다리 위에서도 뛸 수 있어요. 발판 끝에서 살짝 늦게, 착지 직전에 살짝 일찍 눌러도 점프가 돼요. <span class="dg-pc"><kbd>Space</kbd></span></div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">📱</div><div><strong>휴대폰</strong>왼쪽 십자키를 누른 채로 문지르면 방향이 바로 바뀌어요. 오른쪽 큰 버튼이 점프! 설정에서 좌우를 바꿀 수 있어요.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">⏸</div><div><strong>일시정지 · 소리</strong>위쪽 버튼이나 <kbd>Esc</kbd>/<kbd>P</kbd> 일시정지, <kbd>M</kbd> 소리 켜기/끄기. 다른 앱으로 넘어가면 자동으로 멈춰요.</div></div>
      </div>
      <div data-tabpanel="1" hidden>
        <div class="dg-pts-grid">${FRUIT_ROWS}</div>
        <div class="dg-guide-item"><div class="dg-guide-ico"><img data-icon="pouch" alt=""></div><div><strong>복주머니</strong>열면 +50점, 그리고 셋 중 하나! <b>300~1,000점 보너스</b> · <b>멈춤 방울</b> · <b>과일 자석</b></div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico"><img data-icon="bell" alt=""></div><div><strong>멈춤 방울</strong>5초 동안 클로우가 그 자리에서 쿨쿨 잠들어요. 자는 동안은 닿아도 괜찮아요.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico"><img data-icon="magnet" alt=""></div><div><strong>과일 자석</strong>5초 동안 주변 과일이 덕지에게 날아와요.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">🔥</div><div><strong>콤보</strong>쉬지 않고 연달아 먹으면 하나마다 +25점씩 더 붙어요 (최대 ×9). 화면의 콤보 게이지가 다 닳기 전에 다음 걸 먹으세요.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">⏱</div><div><strong>클리어 보너스</strong>남은 시간(초) × 10점이 더해져요. 빠를수록 이득!</div></div>
      </div>
      <div data-tabpanel="2" hidden>
        <div class="dg-guide-item"><div class="dg-guide-ico dg-ico-art"><img data-art="clowface" alt=""></div><div><strong>클로우</strong>발판 위를 왔다 갔다 해요. 닿으면 목숨 -1. 사다리로 피하거나 머리 위로 점프!</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico"><img data-icon="brazier" alt=""></div><div><strong>사원 화로</strong>일정한 박자로 꺼졌다가 깜빡이고, 활활 타올라요. 타오를 때 닿으면 목숨 -1. 불이 꺼진 틈에 지나가세요.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">🕳</div><div><strong>낭떠러지</strong>맨 아래 바닥의 끊긴 틈으로 떨어지면 목숨 -1.</div></div>
        <div class="dg-guide-item"><div class="dg-guide-ico">⌛</div><div><strong>TIME</strong>시간이 0이 되면 목숨 -1 (시간이 조금 다시 채워져요). 맞은 뒤 2초 동안은 무적이에요.</div></div>
      </div>
      <div data-tabpanel="3" hidden>
        <div class="dg-stage-list">${STAGE_ROWS}</div>
        <div class="dg-guide-item"><div class="dg-guide-ico">🏆</div><div><strong>LOOP</strong>4개 스테이지를 모두 돌파하면 LOOP 2부터 다시! 순회할수록 클로우가 빨라지고, 화로가 더 자주 타올라요.</div></div>
      </div>
    </div>
  </div>
</div>

<div class="dg-modal" data-modal="settings" hidden>
  <div class="dg-modal-card dg-modal-narrow" role="dialog" aria-modal="true" aria-labelledby="dg-settings-title">
    <div class="dg-modal-head">
      <h2 id="dg-settings-title">설정</h2>
      <button type="button" class="dg-chip" data-act="closeModal" aria-label="닫기">닫기 ✕</button>
    </div>
    <div class="dg-modal-body">
      <div class="dg-setrow"><span>배경음악</span><button type="button" class="dg-toggle" role="switch" aria-checked="true" aria-label="배경음악" data-setting="bgm"><i></i></button></div>
      <div class="dg-setrow"><span>효과음</span><button type="button" class="dg-toggle" role="switch" aria-checked="true" aria-label="효과음" data-setting="sfx"><i></i></button></div>
      <div class="dg-setrow" data-row="vibration"><span>진동 <small>(안드로이드)</small></span><button type="button" class="dg-toggle" role="switch" aria-checked="true" aria-label="진동" data-setting="vibration"><i></i></button></div>
      <div class="dg-setrow"><span>화면 흔들림</span><button type="button" class="dg-toggle" role="switch" aria-checked="true" aria-label="화면 흔들림" data-setting="shake"><i></i></button></div>
      <div class="dg-setrow"><span>터치 버튼 좌우 바꾸기 <small>(점프 왼쪽 · 십자키 오른쪽)</small></span><button type="button" class="dg-toggle" role="switch" aria-checked="false" aria-label="터치 버튼 좌우 바꾸기" data-setting="swap"><i></i></button></div>
      <div class="dg-setrow"><span>레트로 CRT 효과 <small>(주사선)</small></span><button type="button" class="dg-toggle" role="switch" aria-checked="false" aria-label="레트로 CRT 효과" data-setting="crt"><i></i></button></div>
      <div class="dg-setrow dg-setrow-col">
        <span>그래픽</span>
        <div class="dg-seg" role="radiogroup" aria-label="그래픽 품질">
          <button type="button" role="radio" data-setting="graphics" data-value="auto">자동</button>
          <button type="button" role="radio" data-setting="graphics" data-value="high">고화질</button>
          <button type="button" role="radio" data-setting="graphics" data-value="low">절전</button>
        </div>
        <small class="dg-setnote">자동: 기기 성능에 맞춰 해상도와 이펙트를 조절해요.</small>
      </div>
    </div>
  </div>
</div>
<div class="dg-sr" aria-live="polite" data-bind="live"></div>
`;
