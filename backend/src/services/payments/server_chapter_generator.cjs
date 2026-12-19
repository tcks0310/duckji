/* ══════════════════════════════════════════════════════════════════════
   덕지·덕순 · 시그니처 실전사주 감정서 — 유료 CH03~CH08 생성 모듈
   파일: server_chapter_generator.js
   용도: Node.js(Express 등) 서버에서 결제 검증이 끝난 뒤 유료 본문(JSON/HTML)을
         생성해 돌려주는 단일 모듈. 외부 의존성 없음.
   사용:
     const gen = require('./server_chapter_generator.js');
     const out = gen.generatePaidChapters({ birthDate:'1992-05-15', calendar:'solar',
                    timeIdx:7, gender:'M', name:'', focus:'' });
     // out = { ok:true, chapters:[{n:3..8, hanja, kicker, title, sub, html, sum}], summary, generatedAt }
   주의:
     · 이 모듈은 결제 검증을 하지 않습니다. 반드시 라우트에서 orderToken 검증 뒤 호출하세요.
     · 클라이언트 index.html과 같은 만세력/분석 엔진(SajuCore)을 내장해 계산이 일치합니다.
     · API 키·시크릿 없음.
   ══════════════════════════════════════════════════════════════════════ */
'use strict';

/* ── [1] 공용 만세력/분석 엔진 (index.html에 인라인된 것과 동일 소스) ── */
var __coreModule = { exports: {} };
(function (module, exports) {
/* ══════════════════════════════════════════════════════════════════════
   SAJU CORE · 덕지·덕순 시그니처 실전사주 — 공용 만세력/분석 엔진
   클라이언트(index.html)와 서버(server_chapter_generator.js)가 같은 계산을
   쓰도록 한 벌의 코드를 양쪽에 동일하게 싣습니다. (UMD: window / module.exports)
   ※ 이 파일에는 유료 CH03~CH08 본문 생성 로직이 없습니다. (무료 계산 전용)
   ══════════════════════════════════════════════════════════════════════ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SajuCore = factory();
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* ── 0. 기본 상수 ─────────────────────────────────────────────── */
  var EL_ORDER = ["목", "화", "토", "금", "수"];
  var STEM_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  var STEM_KOR = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
  var BRANCH_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  var BRANCH_KOR = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
  var STEM_ELEM = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
  var STEM_YY = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0];
  var BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];
  var BRANCH_ELEM = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"];
  var ELEM_HANJA = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
  var ELEM_COLOR = { 목: "#8ce0ac", 화: "#ff9c83", 토: "#eccf92", 금: "#cfd9e8", 수: "#9cc4ff" };
  var JIJANGGAN = [
    [8, 9], [9, 7, 5], [4, 2, 0], [0, 1], [1, 9, 4], [4, 6, 2],
    [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, 7], [7, 3, 4], [4, 0, 8]
  ];
  var UNSEONG_NAMES = ["장생", "목욕", "관대", "건록", "제왕", "쇠", "병", "사", "묘", "절", "태", "양"];
  var UNSEONG_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
  var SINSAL12_NAMES = ["겁살", "재살", "천살", "지살", "년살", "월살", "망신", "장성", "반안", "역마", "육해", "화개"];
  var SINSAL12_LABEL = {
    "겁살": "겁살", "재살": "재살", "천살": "천살", "지살": "지살", "년살": "도화살",
    "월살": "월살", "망신": "망신살", "장성": "장성살", "반안": "반안살",
    "역마": "역마살", "육해": "육해살", "화개": "화개살"
  };
  var HOUR_CENTER = [0.5, 2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5, 16.5, 18.5, 20.5, 22.5];
  var HOUR_LABELS = [
    "자시 23:30~01:30", "축시 01:30~03:30", "인시 03:30~05:30", "묘시 05:30~07:30",
    "진시 07:30~09:30", "사시 09:30~11:30", "오시 11:30~13:30", "미시 13:30~15:30",
    "신시 15:30~17:30", "유시 17:30~19:30", "술시 19:30~21:30", "해시 21:30~23:30"
  ];

  /* 지지 관계 */
  var BR_CHUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
  var BR_YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
  var BR_SAMHAP = [[8, 0, 4, "수"], [2, 6, 10, "화"], [5, 9, 1, "금"], [11, 3, 7, "목"]];
  var BR_HYEONG = [[2, 5], [5, 8], [1, 10], [10, 7], [7, 1], [0, 3]];
  var BR_PA = [[0, 9], [1, 8], [2, 7], [3, 6], [4, 5], [10, 11]];
  var BR_HAE = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
  var BR_WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
  var BR_GUIMUN = [[0, 9], [1, 6], [2, 7], [3, 8], [4, 11], [5, 10]];
  var STEM_HAP = [[0, 5], [1, 6], [2, 7], [3, 8], [4, 9]];

  /* 귀인 · 신살 조견표 (정통) */
  var GWIGWI_CHEONEUL = { 0: [1, 7], 1: [0, 8], 2: [11, 9], 3: [11, 9], 4: [1, 7], 5: [0, 8], 6: [1, 7], 7: [2, 6], 8: [3, 5], 9: [3, 5] };
  var GWIGWI_MUNCHANG = { 0: 5, 1: 6, 2: 8, 3: 9, 4: 8, 5: 9, 6: 11, 7: 0, 8: 2, 9: 3 };
  var GWIGWI_TAEGEUK = { 0: [0, 6], 1: [0, 6], 2: [3, 9], 3: [3, 9], 4: [4, 10, 1, 7], 5: [4, 10, 1, 7], 6: [2, 11], 7: [2, 11], 8: [5, 8], 9: [5, 8] };
  var GWAEGANG_PAIRS = [[6, 4], [6, 10], [8, 4], [8, 10], [4, 10]];
  var BAEKHO_PAIRS = [[0, 4], [1, 7], [2, 10], [3, 1], [4, 4], [5, 7], [6, 4], [7, 1], [8, 10], [9, 1]];
  var YANGIN_MAP = { 0: 3, 1: 4, 2: 6, 3: 7, 4: 6, 5: 7, 6: 9, 7: 10, 8: 0, 9: 1 };
  var HONGYEOM_MAP = { 0: 6, 1: 6, 2: 2, 3: 7, 4: 4, 5: 4, 6: 10, 7: 9, 8: 0, 9: 8 };
  var HYEONCHIM_STEM = [0, 7];
  var HYEONCHIM_BR = [3, 6, 8];

  /* 음양력 테이블 (1930~2040) */
  var LUNAR_DATA = [[29,6,3366],[47,0,1319],[36,0,2647],[25,5,4790],[44,0,2778],[34,0,1748],[23,3,3753],[41,0,1865],[30,7,5779],[49,0,2707],[38,0,1323],[26,6,2651],[45,0,2413],[35,0,2922],[25,4,6996],[43,0,2980],[32,0,2889],[21,2,6803],[40,0,2709],[28,7,5419],[47,0,1325],[36,0,2733],[26,5,5482],[44,0,3506],[34,0,3492],[23,3,7497],[42,0,3402],[30,8,6805],[49,0,2710],[38,0,1366],[27,6,2741],[45,0,2773],[35,0,1746],[24,4,3749],[43,0,3749],[32,0,3658],[21,3,3222],[39,0,2715],[29,7,5462],[47,0,1386],[36,0,2905],[26,5,5970],[45,0,1874],[33,0,1829],[22,4,5707],[41,0,2635],[30,8,4779],[48,0,685],[37,0,1387],[27,6,2921],[46,0,3497],[35,0,3474],[24,4,6949],[43,0,3365],[32,10,6733],[50,0,2646],[39,0,694],[28,6,5549],[48,0,1748],[36,0,3497],[26,5,7570],[45,0,3730],[34,0,3366],[22,3,2646],[40,0,2647],[30,8,4790],[49,0,2906],[38,0,1748],[27,5,3785],[46,0,1865],[35,0,1683],[23,4,5415],[42,0,1323],[31,0,2651],[21,2,5466],[39,0,874],[28,7,6997],[48,0,2980],[37,0,2889],[25,5,6803],[44,0,2709],[33,0,1325],[22,3,2653],[40,0,2733],[30,9,5546],[49,0,1490],[38,0,3493],[27,5,7498],[46,0,3402],[35,0,2709],[24,4,5421],[42,0,1366],[31,0,2741],[21,2,5546],[40,0,1746],[28,6,3749],[47,0,3749],[37,0,3658],[26,5,3222],[43,0,3227],[33,0,1370],[22,3,2773],[41,0,2921],[30,11,5970],[49,0,1874],[38,0,2853],[27,6,5707],[45,0,2635],[34,0,1195],[23,5,1371],[42,0,1389]];

  /* ── 1. 만세력 계산 ─────────────────────────────────────────── */
  function getTenGod(dayStem, targetStem) {
    var de = Math.floor(dayStem / 2), te = Math.floor(targetStem / 2);
    var sameYY = STEM_YY[dayStem] === STEM_YY[targetStem];
    var diff = (te - de + 5) % 5;
    if (diff === 0) return sameYY ? "비견" : "겁재";
    if (diff === 1) return sameYY ? "식신" : "상관";
    if (diff === 2) return sameYY ? "편재" : "정재";
    if (diff === 3) return sameYY ? "편관" : "정관";
    return sameYY ? "편인" : "정인";
  }
  function getTenGodGroup(tg) {
    if (tg === "비견" || tg === "겁재") return "비겁";
    if (tg === "식신" || tg === "상관") return "식상";
    if (tg === "편재" || tg === "정재") return "재성";
    if (tg === "편관" || tg === "정관") return "관성";
    return "인성";
  }
  function get12Unseong(dayStem, branch) {
    var start = UNSEONG_START[dayStem];
    var isYang = STEM_YY[dayStem] === 1;
    var idx = isYang ? ((branch - start + 12) % 12) : ((start - branch + 12) % 12);
    return UNSEONG_NAMES[idx];
  }
  function get12Sinsal(baseBranch, targetBranch) {
    var start = 8;
    if ([8, 0, 4].indexOf(baseBranch) >= 0) start = 5;
    else if ([2, 6, 10].indexOf(baseBranch) >= 0) start = 11;
    else if ([5, 9, 1].indexOf(baseBranch) >= 0) start = 2;
    return SINSAL12_NAMES[(targetBranch - start + 12) % 12];
  }
  function getGongmang(stem, branch) {
    var xunStart = ((branch - stem) % 12 + 12) % 12;
    return [(xunStart + 10) % 12, (xunStart + 11) % 12];
  }
  function lunarToSolar(y, m, d, isLeap) {
    if (y < 1930 || y > 2040) return null;
    var row = LUNAR_DATA[y - 1930];
    if (!row) return null;
    var nyDoy = row[0], leapM = row[1], bits = row[2];
    var daysOffset = 0, bitIdx = 0;
    for (var cm = 1; cm < m; cm++) {
      daysOffset += (bits & (1 << bitIdx)) ? 30 : 29; bitIdx++;
      if (leapM === cm) { daysOffset += (bits & (1 << bitIdx)) ? 30 : 29; bitIdx++; }
    }
    if (isLeap && leapM === m) { daysOffset += (bits & (1 << bitIdx)) ? 30 : 29; }
    var utc = Date.UTC(y, 0, 1) + (nyDoy + daysOffset + d - 1) * 86400000;
    var dt = new Date(utc);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  /* 절입(節入) 정밀 계산 — 태양 황경 기반 */
  var SOLAR_TERM_LON = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
  function sunApparentLongitude(jd) {
    var T = (jd - 2451545.0) / 36525;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var Mr = M * Math.PI / 180;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
      + 0.000289 * Math.sin(3 * Mr);
    var omega = 125.04 - 1934.136 * T;
    return ((L0 + C - 0.00569 - 0.00478 * Math.sin(omega * Math.PI / 180)) % 360 + 360) % 360;
  }
  function solarTermMs(year, month) {
    var target = SOLAR_TERM_LON[month - 1];
    var jd = 2440587.5 + Date.UTC(year, month - 1, 6) / 86400000;
    for (var i = 0; i < 8; i++) {
      var diff = ((target - sunApparentLongitude(jd)) % 360 + 540) % 360 - 180;
      jd += diff / 0.9856473;
    }
    return (jd - 2440587.5) * 86400000;
  }
  function solarToLunarDate(y, m, d) {
    /* 표시용: 음력 변환은 범위 안에서만 근사 없이 지원하지 않고, 양력만 그대로 돌려줍니다. */
    return { y: y, m: m, d: d };
  }
  function calcSajuFromSolar(y, m, d, timeIdx) {
    var utcTarget = Date.UTC(y, m - 1, d);
    var utcAnchor = Date.UTC(2024, 0, 1);
    var diffDays = Math.round((utcTarget - utcAnchor) / 86400000);
    var dayIdx60 = ((diffDays % 60) + 60) % 60;
    var dayStem = dayIdx60 % 10, dayBranch = dayIdx60 % 12;

    var ti = (timeIdx === undefined || timeIdx === null) ? -1 : timeIdx;
    var birthHour = ti >= 0 ? HOUR_CENTER[ti] : 12;
    var birthMs = utcTarget + (birthHour - 9) * 3600000;

    var sajuYear = birthMs < solarTermMs(y, 2) ? y - 1 : y;
    var yearStem = ((sajuYear - 4) % 10 + 10) % 10;
    var yearBranch = ((sajuYear - 4) % 12 + 12) % 12;

    var monthBranch = birthMs >= solarTermMs(y, m) ? m % 12 : (m + 11) % 12;
    var monthOffset = (monthBranch - 2 + 12) % 12;
    var monthStemStart = ((yearStem % 5) * 2 + 2) % 10;
    var monthStem = (monthStemStart + monthOffset) % 10;

    var hour = null;
    if (ti >= 0 && ti <= 11) {
      var hourStemStart = ((dayStem % 5) * 2) % 10;
      hour = { stem: (hourStemStart + ti) % 10, branch: ti };
    }
    return {
      year: { stem: yearStem, branch: yearBranch },
      month: { stem: monthStem, branch: monthBranch },
      day: { stem: dayStem, branch: dayBranch },
      hour: hour, solarYear: y, solarMonth: m, solarDay: d, timeIdx: ti
    };
  }
  function calcDaeunList(saju, gender, birthYear) {
    var isYangYear = STEM_YY[saju.year.stem] === 1;
    var forward = (isYangYear && gender === "M") || (!isYangYear && gender === "F");
    var sy = saju.solarYear || birthYear || 1990;
    var sm = saju.solarMonth || 1;
    var sd = saju.solarDay || 1;
    var ti = (saju.timeIdx === undefined || saju.timeIdx === null) ? -1 : saju.timeIdx;
    var birthHour = ti >= 0 ? HOUR_CENTER[ti] : 12;
    var birthMs = Date.UTC(sy, sm - 1, sd) + (birthHour - 9) * 3600000;

    var thisTermMs = solarTermMs(sy, sm);
    var prevTermMs, nextTermMs;
    if (birthMs >= thisTermMs) {
      prevTermMs = thisTermMs;
      nextTermMs = sm === 12 ? solarTermMs(sy + 1, 1) : solarTermMs(sy, sm + 1);
    } else {
      nextTermMs = thisTermMs;
      prevTermMs = sm === 1 ? solarTermMs(sy - 1, 12) : solarTermMs(sy, sm - 1);
    }
    var diffDays = (forward ? nextTermMs - birthMs : birthMs - prevTermMs) / 86400000;
    var startAge = Math.max(1, Math.min(10, Math.round(diffDays / 3)));
    var list = [];
    for (var i = 1; i <= 9; i++) {
      var s = forward ? (saju.month.stem + i) % 10 : ((saju.month.stem - i) % 10 + 10) % 10;
      var b = forward ? (saju.month.branch + i) % 12 : ((saju.month.branch - i) % 12 + 12) % 12;
      list.push({ age: startAge + (i - 1) * 10, stem: s, branch: b });
    }
    var nowAge = new Date().getFullYear() - (birthYear || sy) + 1;
    return { forward: forward, startAge: startAge, list: list, nowAge: nowAge };
  }

  function branchRels(a, b) {
    /* a, b: 지지 인덱스. 관계 이름 배열 반환 */
    if (a === b) {
      if (a === 4 || a === 6 || a === 9 || a === 11) return [{ t: "형", n: BRANCH_KOR[a] + " 자형" }];
      return [];
    }
    var lo = Math.min(a, b), hi = Math.max(a, b), out = [];
    var k = lo + "-" + hi;
    var RS = { "0-6": "자오충", "1-7": "축미충", "2-8": "인신충", "3-9": "묘유충", "4-10": "진술충", "5-11": "사해충" };
    var YH = { "0-1": "자축합", "2-11": "인해합", "3-10": "묘술합", "4-9": "진유합", "5-8": "사신합", "6-7": "오미합" };
    var HY = { "1-10": "축술형", "2-5": "인사형", "5-8": "사신형", "7-10": "술미형", "0-3": "자묘형" };
    var PA = { "0-9": "자유파", "1-4": "축진파", "2-11": "인해파", "3-6": "묘오파", "5-8": "사신파", "7-10": "술미파" };
    var HA = { "0-7": "자미해", "1-6": "축오해", "2-5": "인사해", "3-4": "묘진해", "8-11": "신해해", "9-10": "유술해" };
    var WJ = { "0-7": "자미원진", "1-6": "축오원진", "2-9": "인유원진", "3-8": "묘신원진", "4-11": "진해원진", "5-10": "사술원진" };
    if (RS[k]) out.push({ t: "chung", n: RS[k] });
    if (YH[k]) out.push({ t: "hap", n: YH[k] });
    if (HY[k]) out.push({ t: "hyung", n: HY[k] });
    if (PA[k]) out.push({ t: "pa", n: PA[k] });
    if (HA[k]) out.push({ t: "hae", n: HA[k] });
    if (WJ[k]) out.push({ t: "wonjin", n: WJ[k] });
    return out;
  }
  function natalBranches(saju) {
    var arr = [];
    ["year", "month", "day", "hour"].forEach(function (k) { if (saju[k]) arr.push(saju[k].branch); });
    return arr;
  }
  function branchHits(a, b) {
    /* 기존 규격 호환: 관계 종류만 배열로 */
    return branchRels(a, b).map(function (r) {
      return r.t === "chung" ? "충" : r.t === "hap" ? "육합" : r.t === "hyung" ? "형"
        : r.t === "pa" ? "파" : r.t === "hae" ? "해" : "원진";
    });
  }

  /* ── 2. 신살 · 귀인 요약 ─────────────────────────────────────── */
  function buildSinsal(saju) {
    var ds = saju.day.stem, db = saju.day.branch;
    var yb = saju.year.branch;
    var gong = getGongmang(ds, db);
    var byPillar = { hour: [], day: [], month: [], year: [] };
    var cols = [["hour", saju.hour], ["day", saju.day], ["month", saju.month], ["year", saju.year]];
    cols.forEach(function (c) {
      var key = c[0], p = c[1];
      if (!p) return;
      var names = [];
      var add = function (n) { if (names.indexOf(n) < 0) names.push(n); };
      if ((GWIGWI_CHEONEUL[ds] || []).indexOf(p.branch) >= 0) add("천을귀인");
      if (GWIGWI_MUNCHANG[ds] === p.branch) add("문창귀인");
      if ((GWIGWI_TAEGEUK[ds] || []).indexOf(p.branch) >= 0) add("태극귀인");
      /* 12신살 — 년지 기준 */
      add(SINSAL12_LABEL[get12Sinsal(yb, p.branch)] || "");
      if (p.branch === db) add(SINSAL12_LABEL[get12Sinsal(db, p.branch)] || "");
      /* 괴강 · 백호 · 양인 · 홍염 · 현침 */
      for (var i = 0; i < GWAEGANG_PAIRS.length; i++) if (GWAEGANG_PAIRS[i][0] === p.stem && GWAEGANG_PAIRS[i][1] === p.branch) add("괴강살");
      for (var j = 0; j < BAEKHO_PAIRS.length; j++) if (BAEKHO_PAIRS[j][0] === p.stem && BAEKHO_PAIRS[j][1] === p.branch) add("백호살");
      if (YANGIN_MAP[ds] === p.branch) add("양인살");
      if (HONGYEOM_MAP[ds] === p.branch) add("홍염살");
      if (HYEONCHIM_STEM.indexOf(p.stem) >= 0 || HYEONCHIM_BR.indexOf(p.branch) >= 0) add("현침살");
      if (gong.indexOf(p.branch) >= 0) add("공망");
      BR_GUIMUN.forEach(function (pr) { if (pr[0] === p.branch || pr[1] === p.branch) { /* 짝이 원국에 있을 때만 */ } });
      byPillar[key] = names.filter(Boolean);
    });
    /* 귀문관살 — 원국 지지 안에 짝이 함께 있을 때 */
    var nat = natalBranches(saju);
    BR_GUIMUN.forEach(function (pr) {
      if (nat.indexOf(pr[0]) >= 0 && nat.indexOf(pr[1]) >= 0) {
        cols.forEach(function (c) {
          if (c[1] && (c[1].branch === pr[0] || c[1].branch === pr[1]) && byPillar[c[0]].indexOf("귀문관살") < 0) byPillar[c[0]].push("귀문관살");
        });
      }
    });
    var ORDER = ["천을귀인", "태극귀인", "문창귀인", "화개살", "반안살", "장성살", "역마살", "도화살", "지살", "홍염살", "현침살",
      "괴강살", "백호살", "양인살", "육해살", "겁살", "재살", "천살", "월살", "망신살", "원진", "귀문관살", "공망"];
    var all = [];
    cols.forEach(function (c) { (byPillar[c[0]] || []).forEach(function (n) { if (all.indexOf(n) < 0) all.push(n); }); });
    all.sort(function (a, b) { var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b); if (ia < 0) ia = 99; if (ib < 0) ib = 99; return ia - ib; });
    return {
      byPillar: byPillar,
      list: all,
      cheoneul: (GWIGWI_CHEONEUL[ds] || []).slice(),
      gongAll: gong,
      hasYukhae: all.indexOf("육해살") >= 0
    };
  }

  /* ── 3. 분석 (무료 구간 · 서버 공용) ──────────────────────────── */
  var LUCKY_TABLE = {
    목: { color: "올리브그린·에메랄드·청록", number: "3, 8", dir: "동쪽·동북쪽", fashion: "자연스러운 리넨·코튼, 깔끔한 셔츠·편안하고 지적인 룩", food: "신선한 녹색 채소·새콤한 과일(레몬·키위·매실)·허브차·견과류", habit: "아침 산책과 식물 가꾸기, 가벼운 스트레칭으로 막힌 기운을 뻗어 주기", time: "오전 5~11시", space: "동쪽 창가의 키 큰 화초, 나무 소재 가구, 녹색 러그", act: "아침 산책과 스트레칭으로 몸을 세우기" },
    화: { color: "버건디·레드·코랄·따뜻한 오렌지", number: "2, 7", dir: "남쪽·동남쪽", fashion: "포인트 컬러 니트, 화사한 스카프·골드 악세서리, 생기 있는 세미 캐주얼", food: "따뜻한 성질의 음식(생강차·대추차·삼계탕·구운 채소·적당한 매운맛)", habit: "몸을 따뜻하게 유지하고 햇볕을 자주 쬐기, 차가운 야식 줄이기", time: "오전 11시~오후 3시", space: "따뜻한 조명(2700K), 붉은·주황 포인트 소품, 향초", act: "햇볕을 15분 쬐고 몸을 따뜻하게 유지하기" },
    토: { color: "머스타드·베이지·브라운·테라코타", number: "5, 0", dir: "중앙·서북/동남쪽", fashion: "탄탄한 핏의 트렌치·자켓, 뉴트럴 톤의 클래식·미니멀 룩", food: "곡물·고구마·단호박·된장국·대추 등 속을 편안하게 데워 주는 한식", habit: "규칙적인 식사와 방 정리, 명상으로 중심 잡기", time: "오후 1~5시", space: "도자기·테라코타 오브제, 황토·베이지 패브릭, 낮은 가구", act: "흙을 밟는 20분 걷기와 규칙적인 식사" },
    금: { color: "화이트·실버·아이보리·샴페인골드", number: "4, 9", dir: "서쪽·서북쪽", fashion: "칼각 잡힌 블레이저, 메탈 시계·실버 주얼리, 모던한 올드머니 룩", food: "무·도라지·배·생선·담백한 단백질과 따뜻한 백차", habit: "불필요한 인간관계와 물건을 비우고 결단력 있게 정리하기", time: "오후 3~7시", space: "금속·유리 오브제, 화이트·아이보리, 서랍과 서류 정리", act: "공간과 서류를 비우고 결단해 정리하기" },
    수: { color: "블랙·딥네이비·차콜·사파이어블루", number: "1, 6", dir: "북쪽·북서쪽", fashion: "흐르는 실루엣의 실크·슬랙스, 세련된 모노톤·도시적인 시크 룩", food: "해조류(미역·김)·검은콩·흑임자·충분한 맑은 물·해산물", habit: "충분한 수면과 반신욕·명상으로 머리의 열 식히기", time: "밤 9시~새벽 1시", space: "작은 물그릇·어항, 블랙·네이비 패브릭, 북쪽의 조용한 자리", act: "충분한 수면과 반신욕으로 머리의 열 식히기" }
  };

  function keyRole(a, el) {
    if (!el) return "중간";
    if (el === a.yongsinEl) return "용신";
    if (el === a.heesinEl) return "희신";
    if (a.gisinEls.indexOf(el) >= 0) return "기신";
    if (el === a.hansinEl) return "한신";
    return "중간";
  }
  function analyzeSaju(saju, gender, birthYear) {
    var ds = saju.day.stem, db = saju.day.branch, mb = saju.month.branch;
    var pillars = [saju.year, saju.month, saju.day];
    if (saju.hour) pillars.push(saju.hour);

    var elemCounts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    var tgCounts = { 비겁: 0, 식상: 0, 재성: 0, 관성: 0, 인성: 0 };
    var tg10Counts = { 비견: 0, 겁재: 0, 식신: 0, 상관: 0, 편재: 0, 정재: 0, 편관: 0, 정관: 0, 편인: 0, 정인: 0 };
    pillars.forEach(function (p, idx) {
      elemCounts[STEM_ELEM[p.stem]]++;
      elemCounts[BRANCH_ELEM[p.branch]]++;
      if (idx !== 2) {
        var tgs = getTenGod(ds, p.stem);
        tg10Counts[tgs]++; tgCounts[getTenGodGroup(tgs)]++;
      }
      var tgb = getTenGod(ds, BRANCH_MAIN_STEM[p.branch]);
      tg10Counts[tgb]++; tgCounts[getTenGodGroup(tgb)]++;
    });

    var tenGodCombos = [];
    if (tg10Counts["식신"] > 0 && tg10Counts["편관"] > 0) tenGodCombos.push("식신제살(전문성·카리스마 성취)");
    if (tg10Counts["편관"] > 0 && (tg10Counts["정인"] > 0 || tg10Counts["편인"] > 0)) tenGodCombos.push("살인상생(위기를 명예·지혜로 승화)");
    if (tg10Counts["정관"] > 0 && tg10Counts["정인"] > 0) tenGodCombos.push("관인상생(신뢰·승진·안정적 성취)");
    if (tg10Counts["상관"] > 0 && (tg10Counts["편재"] > 0 || tg10Counts["정재"] > 0)) tenGodCombos.push("상관생재(재능·언변의 즉각적 현금화)");
    if (tg10Counts["상관"] > 0 && tg10Counts["정관"] > 0) tenGodCombos.push("상관견관(기존 틀 깨는 자유업·혁신가)");
    if (tgCounts["비겁"] >= 3 && tgCounts["재성"] > 0) tenGodCombos.push("군비쟁재(자산 분산 필수)");
    if (tg10Counts["편인"] > 0 && tg10Counts["식신"] > 0) tenGodCombos.push("편인도식(깊은 영감·전문 상담/창작)");

    /* 격국 · 신강약 */
    var monthMainTG = getTenGod(ds, BRANCH_MAIN_STEM[mb]);
    var otherStems = [saju.year.stem, saju.month.stem, saju.hour ? saju.hour.stem : -1].filter(function (x) { return x >= 0; });
    var monthHiddenRev = JIJANGGAN[mb].slice().reverse();
    var gyeokStem = BRANCH_MAIN_STEM[mb];
    for (var gi = 0; gi < monthHiddenRev.length; gi++) {
      if (otherStems.indexOf(monthHiddenRev[gi]) >= 0 && monthHiddenRev[gi] !== ds) { gyeokStem = monthHiddenRev[gi]; break; }
    }
    var gyeokTG = getTenGod(ds, gyeokStem);
    var gyeok = gyeokTG + "격";
    if (monthMainTG === "비견" && gyeokStem === BRANCH_MAIN_STEM[mb]) gyeok = "건록격";
    if (monthMainTG === "겁재" && gyeokStem === BRANCH_MAIN_STEM[mb]) gyeok = "양인격";
    var deukryeong = ["비겁", "인성"].indexOf(getTenGodGroup(monthMainTG)) >= 0;
    var supportScore = tgCounts["비겁"] + tgCounts["인성"] + (deukryeong ? 1.5 : 0);
    var drainScore = tgCounts["식상"] + tgCounts["재성"] + tgCounts["관성"];
    var strength = "중화";
    if (supportScore >= drainScore + 1.5) strength = "신강";
    else if (drainScore >= supportScore + 1.5) strength = "신약";

    var myEl = STEM_ELEM[ds];
    var myIdx = EL_ORDER.indexOf(myEl);
    var resourceEl = EL_ORDER[(myIdx + 4) % 5];
    var outputEl = EL_ORDER[(myIdx + 1) % 5];
    var wealthEl = EL_ORDER[(myIdx + 2) % 5];
    var powerEl = EL_ORDER[(myIdx + 3) % 5];
    var seasonCold = [10, 11, 0, 1, 8, 9].indexOf(mb) >= 0;
    var seasonHot = [4, 5, 6, 7].indexOf(mb) >= 0;
    var coldCount = elemCounts["금"] + elemCounts["수"];
    var hotCount = elemCounts["목"] + elemCounts["화"];
    var johuNote = "";

    var yongEl = "", heeEl = "", giEls = [], hanEl = "";
    var branches = pillars.map(function (p) { return p.branch; });
    var stems = pillars.map(function (p) { return p.stem; });
    var hasFloatingFire = stems.some(function (s) { return STEM_ELEM[s] === "화"; }) && branches.filter(function (b) { return [2, 5, 6].indexOf(b) >= 0; }).length === 0;

    /* 종격 판정 (기존 규격) */
    var myRootInBranch = branches.some(function (b) { return JIJANGGAN[b].some(function (hs) { return STEM_ELEM[hs] === myEl; }); });
    var isJongWeak = !myRootInBranch && tgCounts["비겁"] === 0 && tgCounts["인성"] <= 1 && drainScore >= 5;
    var isJongStrong = (tgCounts["비겁"] + tgCounts["인성"]) >= 6 && drainScore <= 1;

    if (isJongWeak) {
      strength = "종격";
      if (tgCounts["재성"] >= tgCounts["관성"] && tgCounts["재성"] >= tgCounts["식상"]) {
        gyeok = "종재격"; yongEl = wealthEl; heeEl = outputEl; giEls = [myEl, resourceEl]; hanEl = powerEl;
        johuNote = "중심 글자의 뿌리 없이 재물의 큰 흐름을 따르는 종재격 — 시장과 사람의 흐름을 그대로 탈 때 빛납니다.";
      } else if (tgCounts["관성"] >= tgCounts["재성"] && tgCounts["관성"] >= tgCounts["식상"]) {
        gyeok = "종살격"; yongEl = powerEl; heeEl = wealthEl; giEls = [outputEl, myEl]; hanEl = resourceEl;
        johuNote = "큰 조직·명예의 흐름에 몸을 실어 출세하는 종살격 — 큰 무대에서 빛납니다.";
      } else {
        gyeok = "종아격"; yongEl = outputEl; heeEl = wealthEl; giEls = [resourceEl, powerEl]; hanEl = myEl;
        johuNote = "재능·표현이 끝없이 흘러넘치는 종아격 — 내 창작을 세상에 뿜을 때 재물이 따릅니다.";
      }
    } else if (isJongStrong) {
      strength = "종격"; gyeok = "종왕·전왕격";
      yongEl = myEl; heeEl = resourceEl; giEls = [powerEl]; hanEl = wealthEl;
      johuNote = "한 가지 오행의 기운이 하늘을 찌르는 종왕격 — 내 주체성과 전문성을 끝까지 밀고 갈 때 정상에 섭니다.";
    } else if (myEl === "수" && coldCount >= 4 && (branches.indexOf(10) >= 0 || stems.indexOf(4) >= 0)) {
      yongEl = "토"; heeEl = "화"; giEls = ["금", "수"]; hanEl = "목";
      johuNote = "차가운 금수 기운을 다스리는 제방 토(土)가 나를 살리고, 냉기를 데우는 화(火)가 돕습니다.";
    } else if ([11, 0, 1].indexOf(mb) >= 0 && (coldCount >= 3 || branches.filter(function (b) { return [11, 0, 1].indexOf(b) >= 0; }).length >= 2) && (elemCounts["화"] === 0 || hasFloatingFire || elemCounts["화"] <= 1)) {
      yongEl = "화"; heeEl = "목"; giEls = ["수", "금"]; hanEl = "토";
      johuNote = "한겨울에 태어나 얼어붙기 쉬운 결 — 대지를 데우는 화(火)가 조후용신, 불씨를 살리는 목(木)이 돕습니다.";
    } else if ([5, 6, 7].indexOf(mb) >= 0 && (hotCount >= 3 || elemCounts["토"] >= 3 || branches.filter(function (b) { return [5, 6, 7, 10].indexOf(b) >= 0; }).length >= 2) && elemCounts["수"] <= 2) {
      yongEl = "수"; heeEl = "금"; giEls = ["화", "토"]; hanEl = "목";
      johuNote = "한여름의 열기와 마른 흙의 기운이 강한 결 — 갈증을 식히는 수(水)가 조후용신, 물을 살리는 금(金)이 돕습니다.";
    } else if (gyeok === "건록격" || gyeok === "양인격") {
      var pickEl = elemCounts[powerEl] > 0 ? powerEl : (elemCounts[wealthEl] > 0 ? wealthEl : outputEl);
      var pIdx = EL_ORDER.indexOf(pickEl);
      yongEl = pickEl; heeEl = EL_ORDER[(pIdx + 4) % 5]; giEls = [EL_ORDER[(pIdx + 3) % 5]];
      hanEl = EL_ORDER.filter(function (e) { return e !== yongEl && e !== heeEl && giEls.indexOf(e) < 0; })[0] || "";
      johuNote = "월지에 강한 뿌리를 둔 자립형 결 — 기운을 값지게 다듬어 주는 " + yongEl + " 기운이 나를 살립니다.";
    } else if (elemCounts["목"] >= 3 && elemCounts["토"] >= 3 && elemCounts["화"] <= 1) {
      yongEl = "화"; heeEl = "목"; giEls = ["수"]; hanEl = "금";
      johuNote = "목(木)과 토(土)가 맞서는 결 — 둘 사이를 이어 주는 화(火)가 핵심 열쇠입니다.";
    } else if (elemCounts["수"] >= 3 && elemCounts["화"] >= 3 && elemCounts["목"] <= 1) {
      yongEl = "목"; heeEl = "수"; giEls = ["금"]; hanEl = "화";
      johuNote = "수(水)와 화(火)가 정면으로 만나는 결 — 흐름을 터 주는 목(木)이 나를 살립니다.";
    } else if (strength === "신강") {
      var pickS = tgCounts["비겁"] > tgCounts["인성"] ? (elemCounts[powerEl] > 0 ? powerEl : outputEl) : wealthEl;
      var psIdx = EL_ORDER.indexOf(pickS);
      yongEl = pickS; heeEl = EL_ORDER[(psIdx + 4) % 5]; giEls = [EL_ORDER[(psIdx + 3) % 5]];
      hanEl = EL_ORDER.filter(function (e) { return e !== yongEl && e !== heeEl && giEls.indexOf(e) < 0; })[0] || "";
      johuNote = "중심 글자의 기운이 탄탄한 기세가 센 결 — 내 에너지를 값지게 다듬어 주는 " + yongEl + " 기운이 나를 살립니다.";
    } else {
      var pickW = elemCounts[resourceEl] > 0 ? resourceEl : myEl;
      var pwIdx = EL_ORDER.indexOf(pickW);
      yongEl = pickW; heeEl = (pickW === resourceEl ? myEl : resourceEl); giEls = [EL_ORDER[(pwIdx + 3) % 5]];
      hanEl = EL_ORDER.filter(function (e) { return e !== yongEl && e !== heeEl && giEls.indexOf(e) < 0; })[0] || "";
      johuNote = "섬세하고 여린 기운을 든든히 받쳐 주는 " + yongEl + " 기운이 나를 살리고, 주체성을 세워 주는 " + heeEl + " 기운이 돕습니다.";
    }

    /* 재물 창고 */
    var jaegoBranchMap = { 수: 10, 화: 1, 토: 4, 금: 7 };
    var targetJaego = jaegoBranchMap[myEl];
    var dayHourBranches = [saju.day.branch];
    if (saju.hour) dayHourBranches.push(saju.hour.branch);
    var hasJaego = (myEl === "목" && dayHourBranches.some(function (b) { return [1, 4, 7, 10].indexOf(b) >= 0; }))
      || (targetJaego !== undefined && dayHourBranches.indexOf(targetJaego) >= 0);

    var sinsal = buildSinsal(saju);
    var daeun = calcDaeunList(saju, gender || saju.gender || "F", birthYear || saju.solarYear);
    var nowAge = daeun.nowAge;
    var nowDaeun = daeun.list.filter(function (d) { return nowAge >= d.age && nowAge < d.age + 10; })[0] || daeun.list[daeun.list.length - 1];

    /* 원국 관계 요약 */
    var relations = [];
    var stemPairs = [];
    for (var a1 = 0; a1 < stems.length; a1++) for (var b1 = a1 + 1; b1 < stems.length; b1++) {
      STEM_HAP.forEach(function (pr) {
        if ((pr[0] === stems[a1] && pr[1] === stems[b1]) || (pr[1] === stems[a1] && pr[0] === stems[b1])) {
          var nm = STEM_HANJA[pr[0]] + STEM_HANJA[pr[1]] + "합";
          if (relations.indexOf(nm) < 0) relations.push(nm); stemPairs.push(nm);
        }
      });
    }
    for (var a2 = 0; a2 < branches.length; a2++) for (var b2 = a2 + 1; b2 < branches.length; b2++) {
      branchRels(branches[a2], branches[b2]).forEach(function (r) { if (relations.indexOf(r.n) < 0) relations.push(r.n); });
    }
    BR_SAMHAP.forEach(function (g) {
      var have = branches.filter(function (b) { return g.slice(0, 3).indexOf(b) >= 0; });
      if (have.length === 3) { var nm = g[3] + " 삼합"; if (relations.indexOf(nm) < 0) relations.push(nm); }
    });

    /* 부족 오행 (원국 8글자 기준 — 동률이면 용신을 먼저) */
    var lackEl = EL_ORDER.slice().sort(function (x, y) {
      if (elemCounts[x] !== elemCounts[y]) return elemCounts[x] - elemCounts[y];
      if (x === yongEl) return -1; if (y === yongEl) return 1;
      return EL_ORDER.indexOf(x) - EL_ORDER.indexOf(y);
    })[0];
    var overEl = EL_ORDER.slice().sort(function (x, y) { return elemCounts[y] - elemCounts[x]; })[0];

    /* 건강: 약한 오행 순위 (적은 순 → 같으면 기신 우선) */
    var weakOrder = EL_ORDER.slice().sort(function (x, y) {
      if (elemCounts[x] !== elemCounts[y]) return elemCounts[x] - elemCounts[y];
      var gx = giEls.indexOf(x) >= 0 ? 0 : 1, gy = giEls.indexOf(y) >= 0 ? 0 : 1;
      if (gx !== gy) return gx - gy;
      return EL_ORDER.indexOf(x) - EL_ORDER.indexOf(y);
    });

    var luck = LUCKY_TABLE[yongEl] || LUCKY_TABLE["토"];
    var lucky = {
      color: luck.color, number: luck.number, dir: luck.dir, fashion: luck.fashion,
      food: luck.food, habit: luck.habit, time: luck.time, space: luck.space, act: luck.act
    };

    var a = {
      myEl: myEl, elemCounts: elemCounts, tgCounts: tgCounts, tg10Counts: tg10Counts,
      tenGodCombos: tenGodCombos, gyeok: gyeok, gyeokTG: gyeokTG,
      gyeokGroup: getTenGodGroup(gyeokTG), strength: strength,
      yongsinEl: yongEl, heesinEl: heeEl, gisinEls: giEls, hansinEl: hanEl,
      johuNote: johuNote, johuNote2: "",
      hasFloatingFire: hasFloatingFire, hasJaego: hasJaego,
      sinsalReport: sinsal, sinsal: sinsal.list,
      relations: relations, supportScore: supportScore, drainScore: drainScore,
      daeun: daeun, nowDaeun: nowDaeun, nowAge: nowAge,
      lackEl: lackEl, overEl: overEl, weakOrder: weakOrder, lucky: lucky,
      dayUnseong: get12Unseong(ds, db),
      myElLabel: myEl + "(" + ELEM_HANJA[myEl] + ")",
      yongsin: yongEl + "(" + ELEM_HANJA[yongEl] + ")",
      heesin: heeEl + "(" + ELEM_HANJA[heeEl] + ")",
      gisin: giEls.map(function (e) { return e + "(" + ELEM_HANJA[e] + ")"; }).join("·"),
      hansin: hanEl + "(" + ELEM_HANJA[hanEl] + ")"
    };

    return a;
  }

  /* ── 4. 진로 적성 7분야 (무료 CH01 · 결재서 요약 공용) ─────────── */
  var MX_FIELDS = [
    { k: "plan", i: "①", name: "콘텐츠 기획·브랜딩·PD·카피라이터", short: "콘텐츠·브랜딩·PD",
      core: { 식신: 1.35, 상관: 1.05, 편인: 0.85, 편재: 0.70 }, sup: { 정인: 0.2, 비견: 0.2, 정재: 0.2 },
      els: ["화", "목"], need: ["식상"], gyeok: { 상관격: 9, 식신격: 8, 편인격: 5, 종아격: 6 },
      stars: { 화개살: 0.7, 도화살: 0.5, 홍염살: 0.4, 현침살: 0.5, 문창귀인: 0.5 },
      combos: [["편인도식", 5], ["상관견관", 3], ["상관생재", 3], ["종아", 5]],
      lead: "재능은 발행된 것만 값이 됩니다 — 이 명식의 콘텐츠는 취미가 아니라 현금줄입니다.",
      fit: "콘텐츠 기획자 · 브랜드 PD · 카피라이터 · 1인 미디어 — 남이 만든 판을 운영하기보다 판을 새로 짜는 자리에서 이깁니다.",
      start: "기획서 한 편을 2주 안에 완성해 세상에 내놓으십시오. 완벽한 기획서보다 발행된 기획서가 다음 기회를 부릅니다.",
      risk: "완성도에 대한 집착으로 발행이 늦어지는 것. 80%에서 공개하는 규칙을 두십시오." },
    { k: "counsel", i: "②", name: "상담·교육·심리·코칭·라이프 디렉팅", short: "상담·교육·코칭",
      core: { 편인: 1.6, 정인: 0.55, 정관: 0.35 }, sup: { 편관: 0.35, 식신: 0.45, 상관: 0.4, 편재: 0.2 },
      els: ["화", "토"], need: ["인성"], gyeok: { 편인격: 9, 정인격: 6, 정관격: 4, 식신격: 3 },
      stars: { 화개살: 0.8, 도화살: 0.6, 귀문관살: 1.2, 육해살: 0.8, 현침살: 0.4, 괴강살: 0.65, 태극귀인: 0.5 },
      combos: [["살인상생", 4], ["관인상생", 3]],
      lead: "남의 고민을 들어주는 눈은 이 명식의 본업 재능입니다 — 무료로 들어주는 순간 그 값은 0이 됩니다.",
      fit: "상담 · 교육 · 심리 · 코칭 · 라이프 디렉팅 — 사람의 말 속에서 결을 읽고, 그 사람이 스스로 길을 찾게 만드는 자리입니다.",
      start: "무료로 해 준 상담을 상품으로 다시 설계하십시오 — 60분 1회, 가격, 남길 기록지 세 가지를 정해 이번 주에 공개하십시오.",
      risk: "남의 감정을 다 담으려다 내 기운이 먼저 마르는 것. 하루 상담 인원과 시간을 정해 두십시오." },
    { k: "sales", i: "③", name: "B2B 영업·총판·무역·이커머스 운영", short: "B2B영업·총판·무역",
      core: { 편재: 1.6, 상관: 0.6 }, sup: { 정재: 0.6, 식신: 0.5, 겁재: 0.45, 비견: 0.35, 편관: 0.3 },
      els: ["수", "화"], need: ["재성", "식상"], gyeok: { 편재격: 9, 정재격: 7, 상관격: 5, 편관격: 5, 양인격: 5 },
      stars: { 역마살: 1.0, 도화살: 0.4, 홍염살: 0.3 },
      combos: [["상관생재", 4], ["군비쟁재", 3]],
      lead: "사람과 돈을 잇는 순발력이 이 명식의 현금줄입니다 — 많이 만나는 게 아니라 계약으로 끝내야 남습니다.",
      fit: "B2B 영업 · 총판 · 무역 · 이커머스 운영 — 혼자 잘하기보다 거래처·고객과 잇는 순발력이 돈이 됩니다.",
      start: "거래처·고객 명단 5곳을 적고 이번 달 안에 한 번씩 연락해 보십시오.",
      risk: "만남을 많이 한 것을 성과로 착각하는 것. 횟수보다 실제 계약 수로 재십시오." },
    { k: "tech", i: "④", name: "세무·회계·법무·자격직·연구직", short: "세무·회계·자격직",
      core: { 정인: 1.1, 정관: 1.0 }, sup: { 식신: 0.75, 편인: 0.35, 편관: 0.3, 정재: 0.35, 상관: -0.3 },
      els: ["금", "수"], need: ["인성", "관성"], gyeok: { 정인격: 8, 정관격: 7, 식신격: 6, 편관격: 4, 편인격: 2 },
      stars: { 문창귀인: 0.9, 학당귀인: 0.7, 관귀학관: 0.6, 태극귀인: 0.3 },
      combos: [["식신제살", 3], ["관인상생", 3], ["살인상생", 2]],
      lead: "자격이 벽이 되고 시간이 내 편이 되는 자리입니다 — 준비가 길어질수록 값이 아니라 습관이 됩니다.",
      fit: "세무 · 회계 · 법무 · 자격직 · 연구직 — 자격이 벽이 되고, 시간이 내 편이 되는 자리입니다.",
      start: "지금 하는 일과 연결된 자격·과정 하나를 정해 접수하십시오.",
      risk: "준비만 길어지고 시장에 나가지 않는 것. 자격과 동시에 사례 1건을 만들어야 값을 받습니다." },
    { k: "org", i: "⑤", name: "공기업·행정·인사(HR)·총무", short: "공기업·행정·HR",
      core: { 정관: 1.45, 편관: 0.35 }, sup: { 정인: 0.65, 편인: 0.2, 식신: 0.3, 겁재: 0.2 },
      els: ["금", "토"], need: ["관성"], gyeok: { 정관격: 8, 편관격: 6, 정인격: 5 },
      stars: { 관귀학관: 0.7, 문창귀인: 0.4, 학당귀인: 0.4, 천을귀인: 0.4 },
      combos: [["관인상생", 5]],
      lead: "절차와 문서로 신뢰를 쌓는 자리입니다 — 옳은 말보다 순서로 이겨야 오래 갑니다.",
      fit: "공기업 · 행정 · 인사(HR) · 총무 — 통제 없이 절차와 문서로 신뢰를 쌓는 자리입니다.",
      start: "맡은 일의 절차를 한 장으로 정리해 상사에게 먼저 보여 주십시오.",
      risk: "옳은 말을 하되 사람을 잃는 것. 이기려 하지 말고 절차로 설득하십시오." },
    { k: "shop", i: "⑥", name: "매장·프랜차이즈·식당·뷰티숍 운영", short: "매장·프랜차이즈",
      core: { 정재: 1.3, 편재: 1.05, 식신: 0.75 }, sup: { 상관: 0.5, 비견: 0.4, 겁재: 0.3 },
      els: ["토", "화"], need: ["재성", "식상"], gyeok: { 정재격: 9, 편재격: 8, 식신격: 7, 상관격: 4 },
      stars: { 도화살: 0.3, 홍염살: 0.3, 역마살: 0.3, 백호살: 0.2 },
      combos: [["상관생재", 5], ["식신생재", 5]],
      lead: "사람이 오는 판에서 감각이 살아나는 명식입니다 — 매출보다 고정비를 먼저 이겨야 남습니다.",
      fit: "매장 · 프랜차이즈 · 식당 · 뷰티숍 — 현금이 매일 도는 판에서 감각이 살아나고, 단골이 오래 받쳐 줍니다.",
      start: "작은 규모의 임시 판매(팝업·위탁·공동매장)로 실제 수요를 먼저 확인하십시오.",
      risk: "임대료와 인건비가 매출보다 먼저 커지는 것. 고정비 3개월치를 확보한 뒤 문을 여십시오." },
    { k: "solo", i: "⑦", name: "독립·프리랜서·1인 사업", short: "1인 사업",
      core: { 비견: 0.85, 겁재: 0.8, 상관: 0.75, 식신: 0.65, 편재: 0.6 }, sup: { 정재: 0.2, 편인: 0.25 },
      els: ["목", "화"], need: ["식상", "비겁"], gyeok: { 건록격: 8, 양인격: 8, 편재격: 6, 상관격: 6, 편관격: 4 },
      stars: { 괴강살: 0.9, 양인살: 0.6, 백호살: 0.4, 역마살: 0.3, 홍염살: 0.2 },
      combos: [["상관견관", 3], ["군비쟁재", 3], ["상관생재", 3]],
      lead: "내 이름이 곧 상품인 명식입니다 — 실력보다 값을 매기는 용기가 먼저입니다.",
      fit: "내 이름과 내 판단이 곧 상품이 되는 자리입니다. 혼자서도 굴러가는 힘과 표현력이 함께 있어야 합니다.",
      start: "지금 받는 월급의 20%를 다른 경로로 만들어 보십시오 — 부업이 아니라 두 번째 수도관입니다.",
      risk: "수입이 한 곳에만 매달리는 것. 고정비를 최소로 두고 3개월치 생활비를 확보한 뒤 뛰어드십시오." }
  ];

  function careerScores(a, saju) {
    var tg = a.tgCounts || {}, t10 = a.tg10Counts || {};
    var GOD_GROUP = { 비견: "비겁", 겁재: "비겁", 식신: "식상", 상관: "식상", 편재: "재성", 정재: "재성", 편관: "관성", 정관: "관성", 편인: "인성", 정인: "인성" };
    var groupEl = function (g) {
      var d = ["비겁", "식상", "재성", "관성", "인성"].indexOf(g);
      return EL_ORDER[(EL_ORDER.indexOf(a.myEl) + d + 5) % 5];
    };
    var roleW = {};
    ["비겁", "식상", "재성", "관성", "인성"].forEach(function (g) {
      var r = keyRole(a, groupEl(g));
      roleW[g] = r === "용신" ? 1.25 : r === "희신" ? 1.15 : r === "기신" ? 0.72 : r === "한신" ? 0.92 : 1.0;
    });
    /* 지장간(여기·중기) 가중 */
    var hid = {};
    ["year", "month", "day", "hour"].forEach(function (k) {
      var p = saju[k]; if (!p) return;
      JIJANGGAN[p.branch].slice(0, -1).forEach(function (hs) {
        var g = getTenGod(saju.day.stem, hs);
        hid[g] = (hid[g] || 0) + 1;
      });
    });
    var god = {};
    Object.keys(t10).forEach(function (g) { god[g] = (t10[g] || 0) + 0.55 * (hid[g] || 0); });
    var salN = function (n) { return Math.min(2, (a.sinsal || []).filter(function (x) { return x === n; }).length); };
    var hasCombo = function (s) { return (a.tenGodCombos || []).some(function (x) { return x.indexOf(s) >= 0; }); };

    return MX_FIELDS.map(function (f, order) {
      var coreV = 0, supV = 0;
      Object.keys(f.core || {}).forEach(function (g) {
        var wt = f.core[g], c = Math.min(3, god[g] || 0);
        if (!wt || c <= 0) return;
        coreV += wt * c * roleW[GOD_GROUP[g]];
      });
      Object.keys(f.sup || {}).forEach(function (g) {
        var wt = f.sup[g], c = Math.min(2, god[g] || 0);
        if (!wt || c <= 0) return;
        supV += wt * c * roleW[GOD_GROUP[g]];
      });
      var ten = coreV + supV * 0.4;
      var score = 18 + ten * 8.5;

      var env = 0;
      (f.els || []).forEach(function (e) {
        var r = keyRole(a, e);
        env += r === "용신" ? 4.5 : r === "희신" ? 3 : r === "기신" ? -4.5 : r === "한신" ? -1.5 : 0;
      });
      env = Math.max(-6, Math.min(6, env)); score += env;

      var gyeokB = 0;
      Object.keys(f.gyeok || {}).forEach(function (k) { if (a.gyeok === k || a.gyeokTG === k) gyeokB = Math.max(gyeokB, f.gyeok[k]); });
      score += gyeokB;

      var star = 0;
      Object.keys(f.stars || {}).forEach(function (n) { star += f.stars[n] * salN(n); });
      star = Math.max(-9, Math.min(9, star)); score += star;

      var combo = 0;
      (f.combos || []).forEach(function (c) { if (hasCombo(c[0])) combo += c[1]; });
      if (f.k === "plan" && (t10["편재"] || 0) >= 1 && ((t10["편인"] || 0) >= 1 || salN("화개살"))) combo += 3;
      if (f.k === "solo" && a.strength === "신강" && (salN("괴강살") || salN("양인살"))) combo += 4;
      if (f.k === "solo" && a.strength === "신강" && (t10["편재"] || 0) >= 1) combo += 3;
      combo = Math.max(-9, Math.min(13, combo)); score += combo;

      var lack = 0;
      (f.need || []).forEach(function (n) {
        var vis = (tg[n] || 0) > 0;
        if (!vis) lack += (hid) ? 4 : 8;
      });
      score -= lack;

      var over = 0;
      var ins = tg["인성"] || 0, sik = tg["식상"] || 0;
      if (f.k === "org" && !((t10["정관"] || 0) > 0)) over -= 3;
      if (f.k === "solo" && a.strength === "신약") over -= 4;
      var outFlow = (sik + (tg["재성"] || 0)) - (ins + (tg["관성"] || 0));
      if (outFlow >= 2 && (f.k === "tech" || f.k === "org")) over -= 4;
      if (outFlow <= -2 && (f.k === "sales" || f.k === "shop")) over -= 3;
      if ((f.k === "plan" || f.k === "solo") && ins >= 3 && sik <= 1) over -= 3;
      over = Math.max(-12, over); score += over;

      var fit = Math.max(6, Math.min(96, Math.round(score)));
      return Object.assign({}, f, { order: order, fit: fit, score: fit });
    }).sort(function (p, q) { return q.fit - p.fit || p.order - q.order; });
  }

  /* ── 6. 입력 정규화 ──────────────────────────────────────────── */
  function resolveInput(inp) {
    inp = inp || {};
    var cal = inp.calendar || "solar";
    var bd = inp.birthDate || "";
    var mm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(bd).trim());
    if (!mm) return { ok: false, error: "생년월일을 YYYY-MM-DD 형식으로 넣어 주세요." };
    var y = Number(mm[1]), mo = Number(mm[2]), d = Number(mm[3]);
    if (y < 1930 || y > 2025 || mo < 1 || mo > 12 || d < 1 || d > 31) return { ok: false, error: "생년월일 범위를 확인해 주세요 (1930~2025년)." };
    var sy = y, sm = mo, sd = d;
    if (cal === "lunar" || cal === "leap") {
      var conv = lunarToSolar(y, mo, d, cal === "leap");
      if (!conv) return { ok: false, error: "음력 변환 범위(1930~2040년)를 벗어났습니다." };
      sy = conv.y; sm = conv.m; sd = conv.d;
    }
    var ti = (inp.timeIdx === undefined || inp.timeIdx === null) ? -1 : Number(inp.timeIdx);
    if (!(ti === -1 || (ti >= 0 && ti <= 11))) ti = -1;
    var gender = inp.gender === "M" ? "M" : (inp.gender === "F" ? "F" : "");
    if (!gender) return { ok: false, error: "성별을 먼저 선택해 주세요 (여 / 남)." };
    var saju = calcSajuFromSolar(sy, sm, sd, ti);
    saju.timeIdx = ti;
    saju.gender = gender;
    return { ok: true, saju: saju, solar: { y: sy, m: sm, d: sd }, solarDate: sy + "-" + String(sm).padStart(2, "0") + "-" + String(sd).padStart(2, "0"), timeIdx: ti, gender: gender, birthYear: sy };
  }

  function ganji(stem, branch) { return STEM_HANJA[stem] + BRANCH_HANJA[branch]; }
  function sajuSummary(saju) {
    return [saju.year, saju.month, saju.day, saju.hour].map(function (p) { return p ? ganji(p.stem, p.branch) : "—"; }).join(" ");
  }

  return {
    EL_ORDER: EL_ORDER, STEM_HANJA: STEM_HANJA, STEM_KOR: STEM_KOR,
    BRANCH_HANJA: BRANCH_HANJA, BRANCH_KOR: BRANCH_KOR,
    STEM_ELEM: STEM_ELEM, BRANCH_ELEM: BRANCH_ELEM, BRANCH_MAIN_STEM: BRANCH_MAIN_STEM,
    JIJANGGAN: JIJANGGAN, ELEM_HANJA: ELEM_HANJA, ELEM_COLOR: ELEM_COLOR,
    HOUR_LABELS: HOUR_LABELS, LUCKY_TABLE: LUCKY_TABLE,
    MX_FIELDS: MX_FIELDS, STEM_HAP: STEM_HAP, BR_SAMHAP: BR_SAMHAP,
    getTenGod: getTenGod, getTenGodGroup: getTenGodGroup, get12Unseong: get12Unseong,
    get12Sinsal: get12Sinsal, getGongmang: getGongmang, lunarToSolar: lunarToSolar,
    calcSajuFromSolar: calcSajuFromSolar, calcDaeunList: calcDaeunList,
    solarTermMs: solarTermMs, branchRels: branchRels, branchHits: branchHits,
    natalBranches: natalBranches, buildSinsal: buildSinsal,
    analyzeSaju: analyzeSaju, careerScores: careerScores,
    resolveInput: resolveInput, ganji: ganji, sajuSummary: sajuSummary,
    keyRole: keyRole
  };
});

})(__coreModule, __coreModule.exports);
var __SajuCore = __coreModule.exports;

/* ── [1-b] 서버 전용 확장 (세운·월운·건강 사전 — 클라이언트에는 미포함) ── */
var __attachServerExtras = (function () {
/* ══════════════════════════════════════════════════════════════════════
   SAJU CORE — 서버 전용 확장 (세운·월운·건강 사전)
   클라이언트 index.html에는 이 파일이 포함되지 않습니다. (유료 CH03~CH08 전용 계산)
   ══════════════════════════════════════════════════════════════════════ */
function attachServerExtras(Core) {
  "use strict";
  var STEM_ELEM = Core.STEM_ELEM, BRANCH_ELEM = Core.BRANCH_ELEM, BRANCH_MAIN_STEM = Core.BRANCH_MAIN_STEM;
  var STEM_HANJA = Core.STEM_HANJA, BRANCH_HANJA = Core.BRANCH_HANJA, STEM_KOR = Core.STEM_KOR, BRANCH_KOR = Core.BRANCH_KOR;
  var STEM_HAP = Core.STEM_HAP, BR_SAMHAP = Core.BR_SAMHAP;
  var getTenGod = Core.getTenGod, getTenGodGroup = Core.getTenGodGroup, natalBranches = Core.natalBranches, branchHits = Core.branchHits, keyRole = Core.keyRole;

  var HX_EL = {
    목: { organ: "간·담낭 · 눈 · 힘줄", sign: "눈이 쉽게 피로하고 목·어깨가 뻣뻣해지며, 짜증이 잘 오릅니다.", good: "신선한 녹색 채소·새콤한 과일·허브차", bad: "기름진 야식·과한 술·탄 음식", fix: "30분마다 눈을 감고 10초, 목·어깨를 뒤로 젖혀 폅니다. 신맛은 소량만." },
    화: { organ: "심장·혈압 · 혈액순환 · 수면", sign: "손발이 차고 가슴이 두근거리거나 잠이 얕아집니다.", good: "생강차·대추차·따뜻한 국물·구운 채소", bad: "얼음 음료·찬 디저트·밤 카페인", fix: "아침 햇볕 10분, 배와 손발을 따뜻하게. 찬 음료는 하루 한 번으로 줄이십시오." },
    토: { organ: "위장·소화기 · 피부", sign: "먹고 나면 더부룩하고 아침에 얼굴·다리가 붑니다.", good: "된장국·단호박·고구마·쌀죽", bad: "밀가루 과자·찬 샐러드·단 음료", fix: "정해진 시간에 세 끼, 찬 음식은 데워서. 밥알을 30번 씹는 습관이 약보다 낫습니다." },
    금: { organ: "폐·기관지 · 코 · 피부 · 대장", sign: "목이 마르고 기침·비염이 잦으며, 피부가 건조하고 변이 굳습니다.", good: "무·도라지·배·미역국·담백한 생선", bad: "튀김·마른 과자·과한 매운맛", fix: "물을 자주, 방은 건조하지 않게. 하루 10분 깊은 호흡으로 폐를 적십니다." },
    수: { organ: "신장·방광 · 허리·무릎 · 호르몬", sign: "허리·무릎이 시리고 밤에 소변이 잦거나 잘 붑니다.", good: "검은콩·흑임자·미역·따뜻한 물", bad: "찬 음료 폭음·짠 국물·야식", fix: "허리·무릎을 보온하고 밤 11시 전에 눕습니다. 소금은 줄이고 물은 따뜻하게." }
  };
  var HX_SEASON = { 목: "봄(2~4월)", 화: "여름(5~7월)", 토: "환절기(4·7·10·1월)", 금: "가을(8~10월)", 수: "겨울(11~1월)" };

  function keyOf(a, el) {
    var r = keyRole(a, el);
    if (r === "용신") return 2.2;
    if (r === "희신") return 1.2;
    if (r === "기신") return -2.0;
    if (r === "한신") return -0.6;
    return 0;
  }

  function gaegoOf(saju, yb) {
    /* 庫宜沖開 — 원국 지지 辰戌丑未 중 세운 지지와 충/형이 닿는 자리를 찾는다 */
    var nat = natalBranches(saju).filter(function (b) { return [4, 10, 1, 7].indexOf(b) >= 0; });
    var hit = nat.filter(function (b) { return branchHits(yb, b).some(function (h) { return h === "충" || h === "형"; }); });
    if (!hit.length) return null;
    var store = {};
    store[10] = "술토(戌·화고)"; store[4] = "진토(辰·수고)"; store[1] = "축토(丑·금고)"; store[7] = "미토(未·목고)";
    return { branch: hit[0], name: store[hit[0]] };
  }

  function seunInfo(saju, a, year) {
    var ds = saju.day.stem;
    var ys = ((year - 4) % 10 + 10) % 10;
    var yb = ((year - 4) % 12 + 12) % 12;
    var elS = STEM_ELEM[ys], elB = BRANCH_ELEM[yb];
    var tgS = getTenGod(ds, ys), tgB = getTenGod(ds, BRANCH_MAIN_STEM[yb]);
    var grp = getTenGodGroup(tgS), grpB = getTenGodGroup(tgB);
    var sc = keyOf(a, elS) * 0.7 + keyOf(a, elB) * 0.9;
    /* 신강약 보정 */
    var favGrp = a.strength === "신강" ? ["식상", "재성", "관성"] : ["인성", "비겁"];
    if (favGrp.indexOf(grp) >= 0) sc += 0.35;
    if (favGrp.indexOf(grpB) >= 0) sc += 0.35;
    var rels = [];
    var nat = natalBranches(saju);
    nat.forEach(function (b) { branchHits(yb, b).forEach(function (h) { if (rels.indexOf(h) < 0) rels.push(h); }); });
    if (rels.indexOf("충") >= 0) sc -= 1.0;
    if (rels.indexOf("형") >= 0) sc -= 0.4;
    if (rels.indexOf("원진") >= 0) sc -= 0.4;
    if (rels.indexOf("파") >= 0) sc -= 0.2;
    if (rels.indexOf("육합") >= 0) sc += 0.3;
    if (STEM_HAP.some(function (pr) { return (pr[0] === ds && pr[1] === ys) || (pr[1] === ds && pr[0] === ys); })) sc += 0.6;
    var g = gaegoOf(saju, yb);
    if (g) sc += 0.4;
    if (a.sinsalReport.gongAll.indexOf(yb) >= 0) sc -= 0.8;
    if (a.yongsinEl === elS) sc += 0.5;
    if (a.gisinEls.indexOf(elB) >= 0) sc -= 0.5;
    sc = Math.round(Math.max(-4, Math.min(4.2, sc)) * 10) / 10;
    return {
      year: year, ys: ys, yb: yb, stem: ys, branch: yb,
      label: STEM_HANJA[ys] + BRANCH_HANJA[yb], kor: STEM_KOR[ys] + BRANCH_KOR[yb],
      tg: tgS, tgB: tgB, grp: grp, elS: elS, elB: elB, rels: rels, gaego: g, score: sc
    };
  }

  /* ── 5. 월운 12개월 (서버 CH04 · 참고용) ──────────────────────── */
  var MX_MONTH_ACT = {
    비견: { adv: "내 이름을 걸고 새 일을 시작", tune: "동업·분배 조건을 문서로", hold: "경쟁·비교에 체력 낭비 금지" },
    겁재: { adv: "인맥으로 판을 넓히되 지출 상한 설정", tune: "공동 지출·보증은 정산 규칙부터", hold: "충동지출·공동투자 금지" },
    식신: { adv: "새 수익원·콘텐츠를 하나 시작", tune: "먹고 쉬는 리듬을 먼저", hold: "과식·나태로 흐르지 않기" },
    상관: { adv: "이직·발표·새 프로젝트 착수", tune: "말을 다듬고 서면으로 확인", hold: "구설·윗사람 마찰 피하기" },
    편재: { adv: "영업·투자·새 거래처 공략", tune: "수입·지출 장부 정리", hold: "과욕·도박성 베팅 금지" },
    정재: { adv: "계약·월급·저축을 확정", tune: "고정비와 구독 점검", hold: "작은 돈에 얽매이지 않기" },
    편관: { adv: "승진·자격·난제 돌파", tune: "압박을 나누고 서류 정비", hold: "소송·건강·무리한 승부 금지" },
    정관: { adv: "공식 계약·합격·혼인 절차 진행", tune: "규칙과 절차를 지키기", hold: "체면·규정 위반 주의" },
    편인: { adv: "공부·자격·기획에 몰입", tune: "생각을 문서로 꺼내기", hold: "불면·생각 과다 주의" },
    정인: { adv: "문서·계약·후원을 받아들이기", tune: "배움과 정리를 병행", hold: "의존·우유부단 주의" }
  };

  function monthData(saju, a, year, month, baseDate) {
    var ds = saju.day.stem;
    var sexYear = (month >= 2) ? year : year - 1;
    var yStem = ((sexYear - 4) % 10 + 10) % 10;
    var mStart = ((yStem % 5) * 2 + 2) % 10;
    var br = (month + 12) % 12;
    var st = (mStart + ((br - 2 + 12) % 12)) % 10;
    var elS = STEM_ELEM[st], elB = BRANCH_ELEM[br];
    var tgS = getTenGod(ds, st), tgB = getTenGod(ds, BRANCH_MAIN_STEM[br]);
    var score = keyOf(a, elS) * 0.9 + keyOf(a, elB) * 1.1;
    var rels = [];
    var nat = natalBranches(saju);
    nat.forEach(function (b) {
      var hits = branchHits(br, b);
      if (!hits.length) return;
      hits.forEach(function (h) {
        var w = h === "충" ? (b === saju.day.branch ? 2.0 : 1.1) : h === "육합" ? -1.0 : h === "형" ? 0.6 : h === "원진" ? 0.8 : 0.4;
        score += w; rels.push({ h: h, b: b });
      });
    });
    BR_SAMHAP.forEach(function (g) {
      var trio = g.slice(0, 3);
      if (trio.indexOf(br) < 0) return;
      var have = trio.filter(function (x) { return x !== br && nat.indexOf(x) >= 0; }).length;
      if (have === 2) { score += 1.3; rels.push({ h: g[3] + " 삼합" }); }
      else if (have === 1) { score += 0.3; rels.push({ h: g[3] + " 반합" }); }
    });
    if (STEM_HAP.some(function (pr) { return (pr[0] === st && pr[1] === ds) || (pr[1] === st && pr[0] === ds); })) score += 0.7;
    if (a.sinsalReport.gongAll.indexOf(br) >= 0) { score -= 1.0; rels.push({ h: "공망" }); }
    if (tgS === "정관" || tgS === "편관") score += 0.35;
    var grade = score >= 2.4 ? "대박" : score >= 1.0 ? "상승" : score >= -0.4 ? "무난" : score >= -1.9 ? "주의" : "조심";
    var tag = (grade === "대박" || grade === "상승") ? "adv" : grade === "무난" ? "tune" : "hold";
    var tagLabel = tag === "adv" ? "🚀 진격" : tag === "tune" ? "⚖️ 조율" : "🛡️ 수성";
    var acts = MX_MONTH_ACT[tgS] || MX_MONTH_ACT["정인"];
    var act = acts[tag === "adv" ? "adv" : tag === "tune" ? "tune" : "hold"];
    return {
      year: year, month: month, ym: year + "." + String(month).padStart(2, "0"),
      label: STEM_HANJA[st] + BRANCH_HANJA[br], st: st, br: br, tgS: tgS, tgB: tgB,
      elS: elS, elB: elB, score: Math.round(score * 10) / 10, grade: grade, tag: tag, tagLabel: tagLabel, act: act, rels: rels
    };
  }
  function monthList(saju, a, count, baseDate) {
    var now = baseDate ? new Date(baseDate) : new Date();
    var out = [];
    for (var i = 0; i < (count || 12); i++) {
      var d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      var row = monthData(saju, a, d.getFullYear(), d.getMonth() + 1);
      row.isNow = (i === 0);
      out.push(row);
    }
    return out;
  }


  Core.HX_EL = HX_EL;
  Core.HX_SEASON = HX_SEASON;
  Core.keyOf = keyOf;
  Core.gaegoOf = gaegoOf;
  Core.seunInfo = seunInfo;
  Core.MX_MONTH_ACT = MX_MONTH_ACT;
  Core.monthData = monthData;
  Core.monthList = monthList;
  return Core;
}

  return attachServerExtras;
})();
__attachServerExtras(__SajuCore);

/* ── [2] 유료 CH03~CH08 생성기 ── */
var __chapterFactory = (function () {
/* ══════════════════════════════════════════════════════════════════════
   덕지·덕순 · 시그니처 실전사주 감정서 — 유료 CH03~CH08 생성기
   ※ 서버 전용 모듈입니다. 이 코드/본문은 index.html(클라이언트)에 절대 들어가지 않습니다.
   ※ Node.js(Express 등)에서 require("../server_chapter_generator.js") 로 사용합니다.
   ══════════════════════════════════════════════════════════════════════ */
function buildChapterGenerator(Core) {
  "use strict";
  var EL = Core.EL_ORDER;
  var HANJA = Core.STEM_HANJA, B_HANJA = Core.BRANCH_HANJA;
  var B_KOR = Core.BRANCH_KOR, S_KOR = Core.STEM_KOR;
  var ELEM_HANJA = Core.ELEM_HANJA;

  /* ── 공통 조각 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ro(word) { /* 받침에 따라 으로/로 */
    var s = String(word || "").replace(/[\s)"'·]+$/, "");
    var c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) ? "으로" : "로";
    return "로";
  }
  function eul(word) {
    var s = String(word || "").replace(/[\s)"'·]+$/, "");
    var c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) ? "을" : "를";
    return "를";
  }
  function josa(word, kind) {
    var s = String(word || "").replace(/[\s)"'·]+$/, "");
    if (!s) return kind.split("/")[0];
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return kind.split("/")[0];
    var jong = (c - 0xAC00) % 28;
    if (kind === "을/를") return jong ? "을" : "를";
    if (kind === "으로/로") return jong ? "으로" : "로";
    if (kind === "이/가") return jong ? "이" : "가";
    if (kind === "은/는") return jong ? "은" : "는";
    if (kind === "과/와") return jong ? "과" : "와";
    return "";
  }
  function ganji(s, b) { return HANJA[s] + B_HANJA[b]; }
  function elLabel(e) { return e + "(" + ELEM_HANJA[e] + ")"; }
  function tgPlain(tg) {
    var m = {
      비견: "내 힘으로 밀고 가는 기운", 겁재: "판을 키우는 승부의 기운",
      식신: "꾸준히 만들어 내는 기운", 상관: "말과 재능이 밖으로 뻗는 기운",
      편재: "기회와 돈이 크게 도는 기운", 정재: "실속과 계약을 지키는 기운",
      편관: "책임과 압박을 뚫는 기운", 정관: "직함과 질서를 세우는 기운",
      편인: "영감과 직관이 깊어지는 기운", 정인: "배움과 문서·귀인이 들어오는 기운"
    };
    return m[tg] || tg;
  }
  function scoreGrade(sc) {
    if (sc >= 2.4) return "높음 — 조건만 맞으면 성사됩니다";
    if (sc >= 1.0) return "중상 — 준비한 만큼 열립니다";
    if (sc >= -0.4) return "중 — 무리 없이 진행됩니다";
    return "낮음 — 시기를 미루는 편이 낫습니다";
  }
  function head(kicker, title, sub) {
    return '<header class="ch-head"><span class="ch-kicker">' + kicker + '</span>'
      + '<h3 class="ch-title">' + title + '</h3>'
      + (sub ? '<p class="ch-sub">' + sub + '</p>' : '') + '</header>';
  }
  function metrics(items) {
    return '<div class="ch-metrics">' + items.map(function (it) {
      return '<div class="ch-metric"><div class="k">' + it[0] + '</div><div class="v">' + it[1] + '</div><div class="s">' + (it[2] || "") + '</div></div>';
    }).join("") + '</div>';
  }
  function call(k, body) {
    return '<div class="ch-call"><span class="ch-call-k">' + k + '</span><p>' + body + '</p></div>';
  }
  function sec(title, inner) { if (String(title || '').indexOf('이번 주 숙제') !== -1) return ''; return '<section class="ch-sec"><h4 class="ch-h">' + title + '</h4>' + inner + '</section>'; }
  function plist(items) { return '<ul class="ch-list">' + items.map(function (x) { return '<li>' + x + '</li>'; }).join("") + '</ul>'; }
  function shell(n, hanja, kicker, title, sub, lead, inner, reason) {
    return '<article class="ch-card" data-ch="' + n + '" id="paidCh' + n + '">'
      + '<div class="ch-num" aria-hidden="true">' + hanja + '</div>'
      + head(kicker, title, sub)
      + (lead ? '<p class="ch-lead">' + lead + '</p>' : '')
      + inner
      + (reason ? '<details class="ch-reason"><summary>📖 계산 근거 보기</summary><div class="ch-reason-body">' + reason + '</div></details>' : '')
      + '<footer class="ch-foot"><span class="ch-seal" aria-label="덕지·덕순 공식 옥새 인장 大吉大利">大吉大利</span><span>DUCKJI · DUCKSOON ATELIER · 덕지·덕순</span></footer>'
      + '</article>';
  }
  function plainRel(rels) {
    if (!rels || !rels.length) return "원국과 부딪힘이 없습니다";
    return rels.map(function (h) { return h === "충" ? "맞부딪힘(충)" : h === "형" ? "어긋남(형)" : h === "육합" ? "묶임(육합)" : h === "원진" ? "서린 인연(원진)" : h === "공망" ? "비어 있음(공망)" : h; }).join(" · ");
  }

  /* ══════════ CH03 · 두 해의 승부처 (歲運勝負) ══════════ */
  function ch03(saju, a) {
    var tg = a.tgCounts || {};
    var y26 = Core.seunInfo(saju, a, 2026), y27 = Core.seunInfo(saju, a, 2027);
    var g26 = y26.gaego, g27 = y27.gaego;
    var gap = Math.round((y27.score - y26.score) * 10) / 10;
    var better = gap >= 0.8 ? 2027 : gap <= -0.8 ? 2026 : 0;

    function gain(y) {
      if (y.tg === "편재" || y.tg === "정재") return "돈·계약·성과가 숫자로 나타납니다";
      if (y.tg === "정관" || y.tg === "편관") return "직함·명예·공식 절차가 열립니다";
      if (y.tg === "식신" || y.tg === "상관") return "재능과 표현이 밖에서 평가받습니다";
      if (y.tg === "정인" || y.tg === "편인") return "배움·문서·사람의 도움이 들어옵니다";
      return "내 이름으로 새 판을 여는 힘이 붙습니다";
    }
    function keepGain(y) {
      if (y.tg === "편재" || y.tg === "정재") return "이미 들어온 돈을 확정하고 잠그는 데 유리합니다.";
      if (y.tg === "정관" || y.tg === "편관") return "직책과 절차를 안정시키는 데 유리합니다.";
      if (y.tg === "식신" || y.tg === "상관") return "벌여 둔 작업을 다듬어 값을 올리는 데 유리합니다.";
      if (y.tg === "정인" || y.tg === "편인") return "문서·자격·도움을 정비하는 데 유리합니다.";
      return "내 자리와 사람을 지키는 데 유리합니다.";
    }
    function pushGain(y) {
      if (y.tg === "편재" || y.tg === "정재") return "새 계약·새 거래처로 매출의 폭을 넓히는 데 유리합니다.";
      if (y.tg === "정관" || y.tg === "편관") return "승진·직책·공식 무대를 여는 데 유리합니다.";
      if (y.tg === "식신" || y.tg === "상관") return "발표·이직·새 프로젝트로 이름을 올리는 데 유리합니다.";
      if (y.tg === "정인" || y.tg === "편인") return "배움과 도움을 받아들이는 데 유리합니다.";
      return "새 판을 여는 데 유리합니다.";
    }
    function lose(y) {
      var t = [];
      if (y.rels.indexOf("충") >= 0) t.push("관계·거처의 변동");
      if (y.rels.indexOf("형") >= 0 || y.rels.indexOf("원진") >= 0) t.push("감정 소모와 구설");
      if (a.gisinEls.indexOf(y.elS) >= 0 || a.gisinEls.indexOf(y.elB) >= 0) t.push("체력·판단력의 소모");
      if (!t.length) t.push("특별한 손실 없이 담담하게 지나감");
      return t.join(" · ");
    }
    function cond(y) {
      if (y.score >= 2.4) return "준비된 것이 있으면 크게 밀어도 되는 조건";
      if (y.score >= 1.0) return "한 걸음씩 실행을 쌓으면 결실이 보이는 조건";
      if (y.score >= -0.4) return "새 판보다 벌여 둔 일의 마무리에 힘이 실리는 조건";
      return "지출·계약·말을 아끼고 몸을 먼저 챙겨야 하는 조건";
    }
    var verdict = better === 2027
      ? "2027 정미년이 더 밝습니다. 2026년 남은 기간은 <b>정비</b>, 2027년 상반기는 <b>실행</b>입니다."
      : better === 2026
        ? "2026 병오년이 더 밝습니다. 결정은 올해 안에, 2027년은 <b>지키며 다지는 해</b>로 쓰십시오."
        : "두 해의 온도 차가 크지 않습니다. <b>2026년에 결정하고 2027년에 넓히는</b> 2단 구성이 안전합니다.";

    function yrCard(y, isBetter, tag) {
      var clash = y.rels.indexOf("충") >= 0;
      return '<div class="ch-yr' + (isBetter ? ' on' : '') + '">'
        + '<div class="ch-yr-k">' + y.year + ' · ' + tag + '</div>'
        + '<div class="ch-yr-g">' + y.label + ' <em>' + y.kor + '</em></div>'
        + '<div class="ch-yr-badges"><span class="ch-b ' + (clash ? 'care' : isBetter ? 'go' : 'hold') + '">'
        + (clash ? '맞부딪힘' : isBetter ? '승부는 이 해' : '정비') + '</span>'
        + '<span class="ch-b score">' + y.score.toFixed(1) + '점</span></div>'
        + '<p class="ch-yr-t">' + tgPlain(y.tg) + ' — ' + (isBetter ? '계약·발표·지원을 이 해에 몰아넣으십시오.' : '지출을 줄이고 준비에 쓰는 해입니다.') + '</p>'
        + '<p class="ch-yr-r">' + plainRel(y.rels) + '</p>'
        + '</div>';
    }
    function duo(isA) {
      var y = isA ? y26 : y27;
      var lowYear = y.score < -0.4;
      var gainTxt = isA ? keepGain(y26) : (lowYear ? "조건이 맞을 때만 — " + pushGain(y27) : pushGain(y27));
      var costTxt = isA ? "기회비용 — 옆에서 판이 벌어질 때 늦게 합류합니다." : (lose(y27) + " · 고정비 증가");
      var condTxt = isA ? "현금 3개월치와 서류 정리가 끝나 있을 때" : (cond(y27) + " — 그리고 미는 달에 착수할 때");
      return '<div class="ch-duo' + (isA ? '' : ' on') + '">'
        + '<div class="ch-duo-h"><span>' + (isA ? 'A · 지키기' : 'B · 밀기') + '</span><em>' + y.label + ' ' + y.score.toFixed(1) + '</em></div>'
        + '<div class="ch-duo-s">' + scoreGrade(y.score) + '</div>'
        + '<div class="ch-duo-r gain"><i></i><span>' + gainTxt + '</span></div>'
        + '<div class="ch-duo-r cost"><i></i><span>' + costTxt + '</span></div>'
        + '<div class="ch-duo-f">조건 — ' + condTxt + '</div>'
        + '</div>';
    }

    var storeTxt = (g26 || g27)
      ? '사주에는 돈과 결과를 담아 두는 <b>창고</b>가 있습니다. 창고는 안과 밖이 부딪힐 때 열리고, 열리면 쌓아 둔 것이 나옵니다. '
        + (g26 ? '2026년에는 <b>' + g26.name + '</b>의 문이 열립니다. ' : '')
        + (g27 ? '2027년에는 <b>' + g27.name + '</b>의 문이 열립니다.' : '')
      : '이 사주의 창고(辰戌丑未)는 두 해 모두 활짝 열리지 않습니다. 창고를 억지로 여는 충보다, 벌여 둔 것을 정리해 잠그는 편이 남습니다.';

    var hw = [
      '2026년 안에 결정할 것 1개를 종이에 적어 두기',
      '2027년 상반기에 실행할 일 3개를 미리 정하기',
      (g27 ? g27.name + '의 문이 열리기 전에 현금을 잠글 통장·계약 그릇 준비하기' : '현금 3개월치를 잠글 통장 하나를 이번 달에 만들기')
    ];

    var inner = metrics([
      ['2026 병오', y26.label + ' · ' + y26.score.toFixed(1) + '점', tgPlain(y26.tg)],
      ['2027 정미', y27.label + ' · ' + y27.score.toFixed(1) + '점', tgPlain(y27.tg)],
      ['승부의 해', better === 2027 ? '2027 정미' : better === 2026 ? '2026 병오' : '두 해 모두', '점수 차 ' + Math.abs(gap).toFixed(1) + '점']
    ])
      + '<div class="ch-yrs">' + yrCard(y26, better === 2026, '올해') + yrCard(y27, better === 2027, '다음 해') + '</div>'
      + call('덕순이 결론', verdict)
      + sec('두 해를 나눠 쓰는 순서', '<div class="ch-duo2">' + duo(true) + duo(false) + '</div>')
      + sec('창고의 문이 열리는 때', '<p class="ch-p">' + storeTxt + '</p>')
      + sec('두 해의 승부', '<div class="ch-verdict"><span class="ch-vtag">두 해의 승부</span>'
        + '<p>' + (a.strength === '신약'
          ? '체력과 추진력이 여린 편이라 두 해 모두 <b>무리한 확장은 금지</b>입니다. 작은 성공을 여러 번 쌓아 신뢰를 만드십시오.'
          : '힘이 있으니 <b>미루는 것이 더 큰 비용</b>입니다. 조건이 맞는 해에 결정하고, 다른 해는 지키며 다음 판을 준비하십시오.') + '</p></div>')
      + sec('이번 주 숙제 3', plist(hw));

    var reason = '2026 ' + y26.label + ' ' + y26.score.toFixed(1) + ' · 2027 ' + y27.label + ' ' + y27.score.toFixed(1)
      + ' — 각 해의 천간·지지 오행이 용신(' + elLabel(a.yongsinEl) + ')·희신(' + elLabel(a.heesinEl) + ')·기신(' + (a.gisinEls.map(elLabel).join('·') || '—') + ') 중 어디에 닿는지, 원국 지지와 충·형·합·공망이 있는지, 창고가 열리는지를 합산한 계산 점수입니다.';

    return {
      n: 3, hanja: '三', kicker: 'CHAPTER 03 · 歲運勝負', title: '올해와 다음 해, 어디에 걸까',
      sub: y26.label + ' · ' + y27.label + ' — 계산 점수 ' + y26.score.toFixed(1) + ' / ' + y27.score.toFixed(1),
      html: shell(3, '三', 'CHAPTER 03 · 歲運勝負', '올해와 다음 해, 어디에 걸까',
        y26.label + ' · ' + y27.label + ' — 계산 점수 ' + y26.score.toFixed(1) + ' / ' + y27.score.toFixed(1),
        '순서를 바꾸면 같은 운도 흩어집니다. 두 해를 나눠 쓰는 법을 먼저 정합니다.', inner, reason),
      sum: '세운 승부처 — ' + (better === 2027 ? '2027 실행, 2026 정비' : better === 2026 ? '2026 결정, 2027 확장' : '2026 결정·2027 확장') + '.'
    };
  }

  /* ══════════ CH04 · 12개월 달력 (十二月運) ══════════ */
  function ch04(saju, a, ctx) {
    var months = Core.monthList(saju, a, 12, ctx && ctx.baseDate);
    var cnt = { adv: 0, tune: 0, hold: 0 };
    months.forEach(function (m) { cnt[m.tag]++; });
    var gong = a.sinsalReport.gongAll || [];
    function docMonth(m) {
      return m.rels.some(function (r) { return r.h === '충'; }) || gong.indexOf(m.br) >= 0
        || ((m.tgS === '정인' || m.tgS === '편인') && (a.gisinEls.indexOf(m.elS) >= 0 || a.gisinEls.indexOf(m.elB) >= 0));
    }
    function relTxt(m) {
      if (!m.rels.length) return '마찰 없음';
      return m.rels.map(function (r) {
        if (r.h === '공망') return '약속이 붕 뜨기 쉬움';
        if (r.h.indexOf('삼합') >= 0 || r.h.indexOf('반합') >= 0) return '기운이 모이는 달';
        return '원국과 ' + r.h;
      }).join(' · ');
    }
    var cells = months.map(function (m) {
      var badges = [];
      if (m.isNow) badges.push('<span class="ch-bd now">지금</span>');
      if (m.tag === 'adv') badges.push('<span class="ch-bd seed">씨앗</span>');
      if (m.tgS === '정관' || m.tgS === '편관') badges.push('<span class="ch-bd seal">도장</span>');
      if (docMonth(m)) badges.push('<span class="ch-bd doc">서류주의</span>');
      return '<div class="ch-month ' + m.tag + (m.isNow ? ' is-now' : '') + '" data-ym="' + m.ym + '">'
        + '<div class="ch-mh"><span class="m">' + m.ym + '</span><span class="g">' + m.label + '</span></div>'
        + '<span class="ch-stamp">' + m.tagLabel + '</span>'
        + '<div class="ch-act">' + m.act + '</div>'
        + '<div class="ch-mmeta">' + tgPlain(m.tgS) + ' · ' + m.elS + m.elB + ' 기운 · ' + relTxt(m) + '</div>'
        + (badges.length ? '<div class="ch-badges">' + badges.join('') + '</div>' : '')
        + '</div>';
    }).join('');
    var adv = months.filter(function (m) { return m.tag === 'adv'; }).map(function (m) { return m.ym; });
    var hold = months.filter(function (m) { return m.tag === 'hold'; }).map(function (m) { return m.ym; });
    var strip = months.map(function (m) {
      return '<i class="' + (m.tag === 'adv' ? 'go' : m.tag === 'hold' ? 'care' : '') + '" title="' + m.ym + ' ' + m.label + '">' + Number(m.ym.slice(5)) + '</i>';
    }).join('');

    var inner = '<div class="ch-strip">' + strip + '</div>'
      + '<div class="ch-strip-cap">' + months[0].ym + ' → ' + months[months.length - 1].ym + ' · 금색으로 켜진 달이 <b>움직일 달</b>, 붉은 달이 <b>지킬 달</b>입니다.</div>'
      + call('한 줄 결론', (adv.length ? '<b>' + adv.join(' · ') + '</b>에 승부를 걸고, ' : '') + (hold.length ? '<b>' + hold.join(' · ') + '</b>에는 새 일을 벌이지 마십시오.' : '새 일을 벌이는 달과 접는 달의 차이가 크지 않으니 꾸준함이 답입니다.'))
      + metrics([
        ['움직일 달', cnt.adv + '개월', adv.join(' · ') || '없음'],
        ['조율의 달', cnt.tune + '개월', '쌓고 다지는 달'],
        ['지킬 달', cnt.hold + '개월', hold.join(' · ') || '없음']
      ])
      + '<div class="ch-legend"><span><i class="go"></i>🚀 진격 — 계약·발표·지원</span><span><i class="tune"></i>⚖️ 조율 — 쌓고 다지기</span><span><i class="hold"></i>🛡️ 수성 — 서명·지출 금지</span></div>'
      + '<div class="ch-months">' + cells + '</div>'
      + '<p class="ch-note"><b>읽는 법</b> — <b>씨앗</b>은 새 일을 심기 좋은 달, <b>도장</b>은 계약·서류에 유리한 달, <b>서류주의</b>는 서명을 미뤄야 하는 달입니다. 달이 바뀌는 날(절입) 전후 3일은 큰 서명과 결정을 피하십시오.</p>'
      + sec('12개월 운용', '<div class="ch-verdict"><span class="ch-vtag">12개월 운용</span><p>'
        + (adv.length ? '<b>' + adv.join(' · ') + '</b>에 승부를 걸고, ' : '')
        + (hold.length ? '<b>' + hold.join(' · ') + '</b>에는 새 일을 벌이지 마십시오.' : '새 일을 벌이는 달과 접는 달의 차이가 크지 않으니 꾸준함이 답입니다.') + '</p></div>')
      + sec('이번 주 숙제 3', plist([
        adv[0] ? '<b>' + adv[0] + '</b>에 계약·발표·지원을 몰아넣기' : '매달 하나씩 세상에 내놓기',
        hold[0] ? '<b>' + hold[0] + '</b>에는 새 지출과 새 약속을 만들지 않기' : '지킬 달에는 새 일을 벌이지 않기',
        '달이 바뀌는 날 전후 3일은 큰 서명과 결정을 피하기'
      ]));

    var reason = '기준 월 ' + months[0].ym + '부터 12개월. 각 달의 월간·월지가 용신·희신·기신 중 어디에 닿는지와 원국 지지와의 충·형·합·삼합·공망을 합산해 진격(' + cnt.adv + ') · 조율(' + cnt.tune + ') · 수성(' + cnt.hold + ')으로 나눴습니다.';
    return {
      n: 4, hanja: '四', kicker: 'CHAPTER 04 · 十二月運', title: '앞으로 12개월 달력',
      sub: months[0].ym + ' ~ ' + months[months.length - 1].ym + ' · 달이 바뀌는 날 기준',
      html: shell(4, '四', 'CHAPTER 04 · 十二月運', '앞으로 12개월 달력',
        months[0].ym + ' ~ ' + months[months.length - 1].ym + ' · 달이 바뀌는 날 기준',
        (adv[0] ? '움직일 달은 ' + adv.slice(0, 2).join(' · ') : '움직일 달이 드뭅니다') + '. 나머지 달은 벌이지 말고 지키는 쪽이 이깁니다.',
        inner, reason),
      sum: '12개월 월운 — 움직일 달 ' + cnt.adv + '·조율 ' + cnt.tune + '·지킬 달 ' + cnt.hold + '. 움직일 달 ' + (adv.slice(0, 2).join('·') || '—') + ', 지킬 달 ' + (hold.slice(0, 2).join('·') || '—') + '.',
      _months: months
    };
  }

  /* ══════════ CH05 · 귀인 3유형 · 경계인 4유형 (貴人與警戒人) ══════════ */
  var EL_PERSON = {
    목: { type: '성장을 설계하는 기획형', trait: '새 판을 그리고 사람을 키우는 말과 아이디어가 많은 사람', place: '교육·콘텐츠·기획 모임, 아침 산책을 함께하는 사람' },
    화: { type: '열정으로 판을 밝히는 추진형', trait: '먼저 나서서 분위기를 데우고 결론을 밀어붙이는 사람', place: '발표·행사·영업의 자리, 사람이 모이는 저녁 자리' },
    토: { type: '말수 적고 약속을 지키는 신뢰형', trait: '화려하지 않으나 한 번 맺은 약속을 끝까지 지키는 사람', place: '오래된 동료·가족 모임, 조용한 식사 자리' },
    금: { type: '기준이 분명한 실무형', trait: '숫자와 서류로 확인하고 선을 분명히 긋는 사람', place: '계약·정산·검토의 자리, 전문가 모임' },
    수: { type: '정보와 흐름을 읽는 지혜형', trait: '말없이 판을 읽고 결정적인 순간에 길을 열어 주는 사람', place: '온라인 커뮤니티·연구 모임, 이동이 많은 자리' }
  };
  function ch05(saju, a) {
    var ds = saju.day.stem, tg = a.tgCounts || {};
    var yEl = a.yongsinEl, hEl = a.heesinEl, gEl = a.gisinEls[0] || a.hansinEl || '화';
    var cheonul = (a.sinsalReport.cheoneul || []);
    var dayBr = saju.day.branch;
    var nat = Core.natalBranches(saju);
    var yukhap = [], samhap = [];
    [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]].forEach(function (pr) {
      if (pr[0] === dayBr && yukhap.indexOf(pr[1]) < 0) yukhap.push(pr[1]);
      if (pr[1] === dayBr && yukhap.indexOf(pr[0]) < 0) yukhap.push(pr[0]);
    });
    [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]].forEach(function (trio) {
      if (trio.indexOf(dayBr) >= 0) trio.forEach(function (b) { if (b !== dayBr && samhap.indexOf(b) < 0) samhap.push(b); });
    });
    var partnerBr = yukhap.concat(samhap).filter(function (b) { return nat.indexOf(b) < 0; });
    if (!partnerBr.length) partnerBr = yukhap.concat(samhap);
    var friction = [];
    nat.forEach(function (b) {
      Core.branchRels(b, dayBr).forEach(function (r) {
        if (r.t === 'chung' || r.t === 'hyung' || r.t === 'wonjin') {
          [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11], [2, 5], [5, 8], [1, 10], [10, 7], [7, 1], [0, 3], [2, 9], [3, 8], [4, 11]].forEach(function (pr) {
            if (pr[0] === b && friction.indexOf(pr[1]) < 0 && nat.indexOf(pr[1]) < 0) friction.push(pr[1]);
            if (pr[1] === b && friction.indexOf(pr[0]) < 0 && nat.indexOf(pr[0]) < 0) friction.push(pr[0]);
          });
        }
      });
    });
    friction = friction.filter(function (b, i, arr) { return arr.indexOf(b) === i && partnerBr.indexOf(b) < 0; }).slice(0, 3);
    var p1 = EL_PERSON[yEl] || EL_PERSON['토'];
    var p2 = EL_PERSON[hEl] || p1;
    var gp = EL_PERSON[gEl] || EL_PERSON['화'];
    var bigi = tg['비겁'] || 0;

    function personCard(icon, tag, title, body, warn) {
      return '<div class="ch-person' + (warn ? ' warn' : '') + '"><div class="ch-pico">' + icon + '</div><div class="ch-pb"><span class="ch-ptag">' + tag + '</span><b>' + title + '</b><p>' + body + '</p></div></div>';
    }
    var habit = [];
    if ((tg['식상'] || 0) <= 1) habit.push('<b>말로 꺼내기</b> — 생각이 많고 표현이 적은 편입니다. 하루 한 번, 결론부터 말하는 연습이 오해를 줄입니다.');
    else habit.push('<b>한 박자 쉬기</b> — 표현이 빠른 편입니다. 상대 말이 끝난 뒤 3초를 세고 답하십시오.');
    if ((tg['인성'] || 0) >= 3) habit.push('<b>72시간 규칙</b> — 정보를 더 모으려는 습관이 있습니다. 결정한 뒤 72시간 안에 첫 실행을 하지 않으면 접으십시오.');
    else habit.push('<b>기록 남기기</b> — 배운 것을 그날 한 줄로 남기십시오. 남긴 것만 자산이 됩니다.');
    if (bigi >= 3) habit.push('<b>분배 먼저</b> — 베풀다 내 몫이 사라지는 패턴이 있습니다. 돈과 시간은 약속 전에 비율로 정하십시오.');
    else habit.push('<b>도움 요청</b> — 혼자 해결하려는 습관이 있습니다. 막히면 30분 안에 한 사람에게 도움을 청하십시오.');

    var inner = metrics([
      ['🤝 귀인', p1.type, (cheonul.length ? cheonul.map(function (b) { return B_KOR[b] + '띠'; }).join('·') + ' · ' : '') + '부족한 ' + yEl + ' 기운을 채우는 사람'],
      ['💘 인연', partnerBr.length ? partnerBr.map(function (b) { return B_KOR[b] + '띠'; }).join('·') : p2.type, '배우자 자리 ' + B_KOR[dayBr] + '와 잘 맞는 띠'],
      ['🚫 경계', gp.type, '경쟁심 ' + bigi + ' · 속도와 몫이 다른 사람']
    ])
      + call('한 줄 결론', '좋은 사람은 <b>나를 좋게 봐 주는 사람</b>이 아니라 <b>내 부족한 ' + yEl + ' 기운을 채워 주는 사람</b>입니다. 화려한 사람보다 <b>약속이 남는 사람</b>을 곁에 두십시오.')
      + sec('귀인 3유형 — 이 세 사람을 먼저 챙기세요', '<div class="ch-persons">'
        + personCard('貴', '① 채워 주는 귀인', p1.type, '약속을 지키는 실무형입니다. ' + p1.trait + '. ' + p1.place + '에서 만날 확률이 높습니다. 이 사람 곁에 있으면 내가 과하게 쓰던 기운이 절로 채워집니다.')
        + personCard('貴', '② 위기 때 나타나는 귀인', (cheonul.length ? cheonul.map(function (b) { return B_KOR[b] + '띠'; }).join('·') : yEl + ' 기운'), '평소에는 티가 나지 않다가 크게 막혔을 때 한 번 나타나 길을 열어 주는 유형입니다. 인맥의 넓이보다 <b>이 띠의 오래된 지인</b>을 챙기십시오.')
        + personCard('貴', '③ 결이 맞는 시너지형', partnerBr.length ? partnerBr.map(function (b) { return B_KOR[b] + '띠'; }).join('·') : p2.type, '배우자 자리 ' + B_KOR[dayBr] + josa(B_KOR[dayBr], '과/와') + ' 잘 맞는 띠입니다. 함께 있으면 말이 통하고 일이 빨리 굴러갑니다.')
        + '</div>')
      + sec('경계인 4유형 — 나쁜 사람이 아니라 속도와 몫이 다른 사람', '<div class="ch-persons">'
        + personCard('警', '① 같은 판을 노리는 경쟁형', '경쟁심 ' + bigi, bigi >= 3 ? '경쟁심이 ' + bigi + '개로 많은 사주입니다. 동업은 지분·정산·탈퇴 조건을 서면으로 남기고, 돈은 한 통장에 섞지 마십시오.' : '경쟁 부담은 크지 않지만, 돈이 오가는 자리에서는 늘 서면을 남기십시오.')
        + personCard('警', '② 자꾸 부딪히는 사이', friction.length ? friction.map(function (b) { return B_KOR[b]; }).join('·') : '원진', friction.length ? '미워하면서도 끌리고, 배울 점은 분명한 대신 감정 소모가 큽니다. 정을 주더라도 <b>돈과 일은 분리</b>하십시오.' : '특정 띠보다 감정이 급해지는 순간의 말투를 조심하십시오.')
        + personCard('警', '③ 속도가 다른 사람', gp.type, gp.trait + '. ' + gEl + ' 기운이 강한 사람은 나쁜 사람이 아니라 <b>속도가 다른 사람</b>입니다. 함께하면 판단이 급해지고 지출이 커집니다. 동행은 좋으나 <b>결정은 따로</b> 하십시오.')
        + personCard('警', '④ 내 몫을 대신 정해 주려는 사람', '과한 조언 · 대리 결정', '내 이름과 서명이 걸린 일에 대신 결정해 주겠다고 나서는 사람은, 편해서가 아니라 책임의 방향이 다르기 때문입니다. 위임 범위를 글로 정하고 서명은 내 손으로 하십시오.')
        + '</div>')
      + sec('관계 습관 — 점수와 분리된 실행법', plist(habit.slice(0, 3)))
      + sec('이번 주 숙제 3', plist([
        (cheonul[0] !== undefined ? B_KOR[cheonul[0]] + '띠' : yEl + ' 기운') + '의 오래된 지인 한 명에게 먼저 연락하기',
        '동업·공동지출은 시작 전에 지분·정산·탈퇴를 서면으로 남기기',
        '이번 주 만난 사람 중 한 명만 골라 깊게 만나기'
      ]));

    var reason = '채울 기운 ' + elLabel(yEl) + '의 사람 유형, 일주 ' + B_HANJA[dayBr] + '(' + B_KOR[dayBr] + ')와 육합·삼합이 맞는 띠, 천을귀인 ' + (cheonul.map(function (b) { return B_KOR[b]; }).join('·') || '—') + ', 비겁 ' + bigi + '개와 원국 지지 충·형·원진으로 경계 유형을 나눴습니다.';
    return {
      n: 5, hanja: '五', kicker: 'CHAPTER 05 · 貴人與警戒人', title: '나를 돕는 사람, 조심할 사람',
      sub: '채울 기운 ' + yEl + ' · 위기 때 도와주는 ' + (cheonul.map(function (b) { return B_KOR[b]; }).join('·') || '—'),
      html: shell(5, '五', 'CHAPTER 05 · 貴人與警戒人', '나를 돕는 사람, 조심할 사람',
        '채울 기운 ' + yEl + ' · 위기 때 도와주는 ' + (cheonul.map(function (b) { return B_KOR[b]; }).join('·') || '—'),
        '곁에 둘 사람은 ' + p1.type + '. 피할 사람은 됨됨이가 아니라 <b>속도와 몫이 다른 사람</b>입니다.', inner, reason),
      sum: '사람의 지도 — 곁에 둘 사람은 ' + p1.type + '·' + (cheonul.map(function (b) { return B_KOR[b] + '띠'; }).join('·') || '—') + ', 경계는 속도와 몫.'
    };
  }

  /* ══════════ CH06 · 재물 수비와 계약 (財物守備) ══════════ */
  function ch06(saju, a, ctx) {
    var tg = a.tgCounts || {};
    var wealth = tg['재성'] || 0, bigi = tg['비겁'] || 0, insung = tg['인성'] || 0, siksang = tg['식상'] || 0;
    var gunbi = (a.tenGodCombos || []).some(function (x) { return x.indexOf('군비쟁재') >= 0; }) || bigi >= 3;
    var saengjae = siksang > 0 && wealth > 0;
    var gong = a.sinsalReport.gongAll || [];
    var wealthEl = EL[(EL.indexOf(a.myEl) + 2) % 5];
    var wealthRole = Core.keyRole(a, wealthEl);
    var dayClash = (a.relations || []).some(function (x) { return x.indexOf('충') >= 0; });
    var jaegoHard = !!(a.hasJaego && (wealthRole === '기신' || gong.indexOf(saju.day.branch) >= 0 || dayClash));
    var wealthOverBad = (wealth >= 3 && wealthRole === '기신') || (wealth >= 2 && bigi >= 2);
    var docRisk = insung === 0 || [saju.day.branch, saju.year.branch].some(function (b) { return gong.indexOf(b) >= 0; });
    var months = ctx && ctx._months ? ctx._months : Core.monthList(saju, a, 12, ctx && ctx.baseDate);
    var warnMonths = months.filter(function (m) {
      var docTg = (m.tgS === '정인' || m.tgS === '편인');
      var badEl = a.gisinEls.indexOf(m.elS) >= 0 || a.gisinEls.indexOf(m.elB) >= 0;
      var gongHit = gong.indexOf(m.br) >= 0;
      var clash = m.rels.some(function (r) { return r.h === '충'; });
      return (docTg && badEl) || gongHit || clash;
    }).slice(0, 3);

    function flowNow() {
      var now = new Date().getFullYear(), out = [];
      [2026, 2027].forEach(function (y) {
        var sp = { stem: ((y - 4) % 10 + 10) % 10, branch: ((y - 4) % 12 + 12) % 12 };
        var tgS = Core.getTenGod(saju.day.stem, sp.stem), tgB = Core.getTenGod(saju.day.stem, Core.BRANCH_MAIN_STEM[sp.branch]);
        var gS = Core.getTenGodGroup(tgS), gB = Core.getTenGodGroup(tgB);
        var hasJae = gS === '재성' || gB === '재성', hasSik = gS === '식상' || gB === '식상';
        var hasBi = gS === '비겁' || gB === '비겁', hasIn = gS === '인성' || gB === '인성';
        var hits = Core.branchHits(sp.branch, saju.day.branch) || [];
        var badRel = hits.some(function (x) { return /충|형|파/.test(x); });
        var isGong = gong.indexOf(sp.branch) >= 0;
        var type, text;
        if (hasJae && (hasBi || bigi >= 1 || badRel || isGong || insung >= 3)) {
          type = '유출입 교차형';
          text = '큰돈이 손에 들어오긴 하는데, 들어온 그대로 잠기지 않고 지출·정산·투자 쪽으로 크게 빠져나갔다가 다시 들어오는 출렁임이 큽니다. 72시간 안에 묶지 않으면 손에서 흩어집니다.';
        } else if (hasSik && hasJae && !badRel && !isGong && !hasBi) {
          type = '순유입·축적형';
          text = '일·계약·재능으로 들어온 돈이 중간에 새지 않고 내 몫·통장 잔고로 묵직하게 남는 해입니다.';
        } else if (hasBi || (hasJae && badRel) || (hasIn && hasJae)) {
          type = '누수·손실형';
          text = '돈이 들어오는 것보다 가족·계약 정리·예상 못 한 지출로 빠져나가는 구멍이 더 큰 해입니다. 보증·선금·투자는 절대 금물입니다.';
        } else if (hasJae) {
          type = '재성 투출형';
          text = '큰돈이 들어오는 문은 열리지만 지키는 힘까지는 약한 해입니다. 들어온 돈은 72시간 안에 적금·예치로 묶으십시오.';
        } else {
          type = '현금 흐름 점검형';
          text = '큰 돈이 직접 오가기보다 월급·계약·생활비 정산처럼 작은 흐름이 반복되는 해입니다. 고정지출부터 점검하십시오.';
        }
        out.push('<b>' + y + '년 ' + S_KOR[sp.stem] + B_KOR[sp.branch] + '</b> — <b>' + type + '</b> · ' + text);
      });
      return out.join('<br>');
    }

    var warnTxt = warnMonths.length
      ? '<div class="ch-carelist">' + warnMonths.map(function (m) {
        return '<div class="ch-cl"><span class="ch-cl-m">' + m.ym + '</span><span class="ch-b care">신중 관망</span><span class="ch-cl-t">' + m.label + ' — '
          + (m.rels.some(function (r) { return r.h === '충'; }) ? '기존 계약이 흔들리는 달, 서명을 미루십시오.' : gong.indexOf(m.br) >= 0 ? '공망이 겹치는 달, 구두 약속을 피하십시오.' : '서류·문서에서 실수가 나기 쉬운 달입니다.') + '</span></div>';
      }).join('') + '</div>'
      : '<p class="ch-p">계산상 서류가 크게 흔들리는 달은 없습니다. 다만 서명 전 하루를 두고 읽는 습관만 지키면 충분합니다.</p>';

    var rows = [
      ['① 계약서', docRisk ? '서류에서 힘이 약한 구조입니다' : '서류를 다룰 힘이 있습니다',
        docRisk ? '특약·해지·위약까지 원본으로 받고, 구두 약속은 문자로 남기십시오.' : '표준 계약서라도 특약·해지 조항은 한 줄씩 읽고 사인하십시오.'],
      ['② 보증·연대', gunbi ? '부탁이 들어올 자리가 있습니다' : '큰 주의는 낮습니다',
        gunbi ? '보증·연대는 금액과 관계없이 거절 기준을 먼저 정하십시오.' : '지인 부탁이라도 금액은 서면으로 남기고, 정하지 않은 보증은 하지 마십시오.'],
      ['③ 지분·동업', gunbi ? '내 돈을 나눠 가지려는 자리가 있습니다' : '동업보다 혼자 하는 구조가 유리',
        gunbi ? '지분·정산·탈퇴·의결권을 시작 전에 문서로 확정하고, 공동 통장은 만들지 마십시오.' : '동업하더라도 지분·정산·탈퇴 조건을 문서로 정하고 공동 통장은 나누십시오.'],
      ['④ 현금흐름', jaegoHard ? '창고형이나 자리가 흔들려 새는 구멍을 먼저 봐야 합니다' : a.hasJaego ? '창고형 — 채우는 만큼 남습니다' : wealthOverBad ? '재물이 겹쳐도 새는 구멍이 먼저 큽니다' : '돌려서 남기는 돈',
        jaegoHard ? '수입의 30%를 자동이체로 먼저 묶고, 남은 돈으로 생활하십시오.' : a.hasJaego ? '수입의 20%를 자동이체로 잠그고 창고를 비워 두지 마십시오.' : '수입의 20% 자동이체 + 고정비 목록을 이번 달에 정리하십시오.']
    ];

    var inner = metrics([
      ['💰 돈 붙는 방식', saengjae ? '재능·기술을 팔아 버는 돈' : (a.hasJaego ? '한 번 채워 잠그는 돈' : '돌려서 남기는 돈'), '재성 ' + wealth + ' · 식상 ' + siksang],
      ['⛔ 피할 투자', gunbi ? '지인 보증 · 공동명의 · 동업 지분' : '코인 · 레버리지 · 단기 베팅', '경쟁(비겁) ' + bigi],
      ['🔒 잠글 비율', jaegoHard ? '수입 30% 자동이체' : '수입 20% 자동이체', a.hasJaego ? '재물 창고 있음' : '잠글 그릇 필요']
    ])
      + call('오늘 할 일', '수입의 <b>20%</b>를 자동이체로 잠그십시오. ' + (jaegoHard ? '창고가 있어도 잠금장치가 없으면 돈이 먼저 나갑니다.' : a.hasJaego ? '이 사주는 창고를 만든 순간부터 돈이 남기 시작합니다.' : '돈이 도는 통로와 새는 구멍을 동시에 눈으로 봐야 남습니다.'))
      + call('올해·내년 돈 흐름 — 들어오고 나가는 패턴', flowNow())
      + sec('계약·돈에서 볼 네 가지', '<div class="ch-table-wrap"><table class="ch-table"><thead><tr><th>항목</th><th>내 사주의 판정</th><th>실행 지침</th></tr></thead><tbody>'
        + rows.map(function (r) { return '<tr><td class="f">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('')
        + '</tbody></table></div>')
      + sec('서명을 미룰 달', warnTxt)
      + sec('개운·보안법 — 이번 주에 세팅할 네 가지', plist([
        '적금 통장 하나를 따로 떼어 월급날 자동이체로 잠그십시오 — 들어온 돈이 마르기 전에 새는 걸 막는 장치입니다.',
        '서류·계약은 사인 전에 한 번 더, 조건은 문자로 남기십시오.',
        '밤 11시 전 눕기·몸 온기 지키기 — 찬 음식과 찬 음료는 실온으로 두십시오.',
        '부족한 ' + a.lackEl + ' 기운 채우기 — ' + (a.lucky.act || '') + '.'
      ]))
      + sec('이번 주 숙제 3', plist([
        '수입의 20%를 자동이체로 잠글 통장 하나 만들기',
        '보증·연대는 금액과 관계없이 거절하는 기준을 정해 두기',
        warnMonths[0] ? warnMonths[0].ym + '에는 새 계약의 최종 서명을 미루기' : '서명 전 하루를 두고 조항을 다시 읽기'
      ]));

    var conclusion = jaegoHard
      ? '이 사주는 <b>창고가 있어도 자리가 흔들려 돈을 오래 붙잡기 어려운 구조</b>입니다. 크게 벌기보다 새는 구멍을 먼저 막고, 들어온 돈은 바로 잠그십시오.'
      : a.hasJaego
        ? '이 사주는 <b>채워서 잠그는 돈</b>입니다. 창고를 비워 두지 말고, 들어온 돈을 72시간 안에 잠그는 규칙이 승부를 가릅니다.'
        : wealthOverBad
          ? '이 사주는 <b>들어오는 돈보다 새는 구멍이 먼저 보이는 구조</b>입니다. 벌이를 늘리기 전에 지출의 규칙을 먼저 정하십시오.'
          : '이 사주는 <b>돌려서 남기는 돈</b>입니다. 한곳에 묶어 두기보다, 도는 주기를 짧게 하면서 남는 비율을 늘리십시오.';
    inner += sec('재물의 법칙', '<div class="ch-verdict"><span class="ch-vtag">재물의 법칙</span><p>' + conclusion + '</p></div>');

    var reason = '재물 ' + wealth + ' · 표현 ' + siksang + ' · 경쟁 ' + bigi + ' · 서류 ' + insung + ', 재물 오행 ' + elLabel(wealthEl) + '은 ' + wealthRole + ', 재물 창고 ' + (a.hasJaego ? '있음' : '없음') + ', 서류 점검 ' + (docRisk ? '높음' : '보통') + '으로 계산했습니다.';
    return {
      n: 6, hanja: '六', kicker: 'CHAPTER 06 · 財物守備', title: '재물 수비와 계약',
      sub: '돈 버는 힘 ' + wealth + ' · 경쟁 ' + bigi + ' · 서류 ' + insung + (a.hasJaego ? ' · 창고 있음' : ''),
      html: shell(6, '六', 'CHAPTER 06 · 財物守備', '재물 수비와 계약',
        '돈 버는 힘 ' + wealth + ' · 경쟁 ' + bigi + ' · 서류 ' + insung + (a.hasJaego ? ' · 창고 있음' : ''),
        (jaegoHard ? '창고가 있어도 새는 돈' : a.hasJaego ? '채워서 지키는 돈' : wealthOverBad ? '들어오는 돈보다 새는 구멍이 큰 돈' : '돌려서 남기는 돈') + ' — 버는 힘보다 잠그는 그릇이 오래갑니다.',
        inner, reason),
      sum: '재물 수비 — ' + (gunbi ? '내 돈을 나눠 가지려는 자리 주의, 지분·보증 서면화' : '서류·서면 습관이 핵심') + ', 주의 달 ' + (warnMonths.map(function (m) { return m.ym; }).join('·') || '없음') + '.'
    };
  }

  /* ══════════ CH07 · 건강 · 체질 처방 (健康處方) ══════════ */
  function ch07(saju, a) {
    var tg = a.tgCounts || {};
    var weak = a.weakOrder.slice(0, 3);
    var HX = Core.HX_EL;
    var w0 = weak[0], w1 = weak[1], w2 = weak[2];
    var gEl = a.gisinEls[0] || a.overEl;
    var season = Core.HX_SEASON[gEl] || '환절기';
    var yEl = a.yongsinEl;

    function card(el, tag) {
      var h = HX[el];
      return '<div class="ch-hx"><div class="ch-hx-k">' + tag + ' · ' + el + '(' + ELEM_HANJA[el] + ') ' + a.elemCounts[el] + '/8</div>'
        + '<div class="ch-hx-n">' + h.organ + '</div>'
        + '<div class="ch-hx-s">' + h.sign + '</div>'
        + '<div class="ch-hx-f">' + h.fix + '</div></div>';
    }
    /* 술·담배·카페인 */
    var waterN = a.elemCounts['수'] || 0, fireN = a.elemCounts['화'] || 0, metalN = a.elemCounts['금'] || 0;
    var alcohol = (waterN >= 3 || a.gisinEls.indexOf('수') >= 0)
      ? { v: '독', cls: 'bad', line: '주 1회 이하 · 빈속 금지', why: '차가운 수(水) 기운이 이미 많은 결 — 술이 수분 균형과 잠을 먼저 흔듭니다.' }
      : (a.strength === '신약' && fireN <= 1)
        ? { v: '조심', cls: 'warn', line: '주 2회 이내 · 한 잔까지', why: '기운이 여린 결 — 알코올이 회복력(인성)을 먼저 깎습니다.' }
        : { v: '소량', cls: 'ok', line: '주 2회 이내 · 폭음 금지', why: '기운이 받쳐 주는 편이지만, 폭음은 판단력을 먼저 흔듭니다.' };
    var tobacco = (metalN <= 1 || weak[0] === '금')
      ? { v: '절대 금연', cls: 'bad', line: '한 대도 기준 밖', why: '폐·기관지(금)가 약한 결 — 담배가 가장 먼저 닿는 자리입니다.' }
      : { v: '금연 기준', cls: 'warn', line: '줄이는 것도 처방', why: '피부·기관지가 먼저 건조해집니다. 금연이 가장 값싼 보약입니다.' };
    var caffeine = (fireN >= 3 || a.gisinEls.indexOf('화') >= 0)
      ? { v: '오후 2시 이후 금지', cls: 'bad', line: '오전 한 잔까지만', why: '열이 위로 뜨는 결 — 오후 카페인이 잠을 깎아 판단을 흐립니다.' }
      : (waterN <= 1 ? { v: '조심', cls: 'warn', line: '하루 1~2잔 · 물도 같이', why: '수(水)가 적은 결 — 커피만 마시면 몸이 더 마릅니다.' } : { v: '오전 한 잔', cls: 'ok', line: '오전 한 잔까지', why: '수(水)가 받쳐 주는 편이라 오전 한 잔은 괜찮습니다.' });
    function vice(label, o, emoji) {
      return '<div class="ch-vice"><div class="ch-vk">' + emoji + ' ' + label + '</div><div class="ch-vv ' + o.cls + '">' + o.v + '</div><div class="ch-vl">' + o.line + '</div><div class="ch-vw">' + o.why + '</div></div>';
    }
    var goodFood = HX[weak[0]].good, badFood = HX[weak[0]].bad;
    var routine = [
      { k: '잠', v: '밤 11시 전 눕기 · 7시간' },
      { k: '밥', v: goodFood.split('·')[0] + ' 매일 한 가지' },
      { k: '움직임', v: (weak[0] === '목' ? '빠르게 걷기 30분 · 목·어깨 스트레칭' : weak[0] === '수' ? '반신욕 15분 · 하체 근력' : '주 3회 땀이 날 만큼 · 30분 걷기') },
      { k: '온도', v: '배·발은 늘 따뜻하게, 찬 음료는 실온으로' }
    ];
    var riskYears = [2026, 2027].map(function (y) { return Core.seunInfo(saju, a, y); }).filter(function (s) { return s.rels.indexOf('충') >= 0; }).map(function (s) { return s.year + '년 ' + s.kor; });

    var inner = metrics([
      ['🫀 조심 부위', HX[w0].organ.split('·')[0].trim(), w0 + ' ' + a.elemCounts[w0] + '/8'],
      ['⚠️ 구체 증상', HX[w0].sign.split('·')[0].slice(0, 22), HX[w1].organ.split('·')[0].trim() + ' 다음'],
      ['✅ 생활 처방', HX[w0].fix.slice(0, 22), '채울 기운 ' + yEl + ' · 줄일 기운 ' + gEl]
    ])
      + call('체질 한 줄', '<b>' + a.myEl + ' 중심 ' + a.strength + '</b>입니다. ' + '가장 약한 곳은 <b>' + HX[w0].organ + '</b>, 조심할 계절은 <b>' + season + '</b>입니다. 채워야 할 기운은 <b>' + yEl + '</b>, 줄일 기운은 <b>' + gEl + '</b>입니다.')
      + sec('어디가 약하고, 어떤 신호가 오는가', '<div class="ch-hxgrid">' + card(w0, '① 지금 가장 먼저') + card(w1, '② 다음에 오는 신호') + card(w2, '③ 평소에 챙길 곳') + '</div>')
      + sec('언제 조심해야 하는가', '<div class="ch-carelist">'
        + '<div class="ch-cl"><span class="ch-cl-m">' + season + '</span><span class="ch-b care">계절 주의</span><span class="ch-cl-t">' + gEl + ' 기운이 강해지는 계절 — ' + HX[gEl].organ.split('·')[0].trim() + josa(HX[gEl].organ.split('·')[0].trim(), '이/가') + ' 먼저 신호를 보냅니다. 이 계절엔 무리한 일정을 몰아넣지 마십시오.</span></div>'
        + (riskYears.length ? '<div class="ch-cl"><span class="ch-cl-m">' + riskYears.join(' · ') + '</span><span class="ch-b care">해운 주의</span><span class="ch-cl-t">일주와 부딪히는 해 — 이 해에는 검진과 수면을 먼저 챙기십시오.</span></div>' : '')
        + '<div class="ch-cl"><span class="ch-cl-m">입춘 전후</span><span class="ch-b care">환절기</span><span class="ch-cl-t">해가 바뀌는 2월 초, 일교차가 가장 큰 3일입니다. 이때 몸이 한 번 흔들리면 1년이 무겁습니다.</span></div>'
        + '</div>')
      + sec('술 · 담배 · 카페인, 내 사주에는 약인가 독인가', '<div class="ch-vices">' + vice('술', alcohol, '🥃') + vice('담배', tobacco, '🚬') + vice('카페인', caffeine, '☕') + '</div>')
      + sec('살리는 밥상 ↔ 몸을 망치는 밥상', '<div class="ch-foods"><div class="ch-food good"><b>살리는 밥상</b><span>' + goodFood + '</span></div><div class="ch-food bad"><b>줄일 밥상</b><span>' + badFood + '</span></div></div>')
      + sec('매일 지킬 네 가지', '<div class="ch-routine">' + routine.map(function (r) { return '<div class="ch-rt"><span>' + r.k + '</span><b>' + r.v + '</b></div>'; }).join('') + '</div>')
      + sec('몸에 얹는 개운 처방', '<div class="ch-table-wrap"><table class="ch-table"><thead><tr><th>구분</th><th>내 사주에 맞는 처방</th></tr></thead><tbody>'
        + '<tr><td class="f">색</td><td>' + a.lucky.color + '</td></tr>'
        + '<tr><td class="f">방위·시간</td><td>' + a.lucky.dir + ' · 중요한 결정은 ' + a.lucky.time + '</td></tr>'
        + '<tr><td class="f">공간</td><td>' + a.lucky.space + '</td></tr>'
        + '<tr><td class="f">하루 한 가지</td><td>' + a.lucky.act + '</td></tr>'
        + '</tbody></table></div>')
      + call('몸 개운·보안법', '잠이 먼저 무너지면 몸이 다 무너집니다 — 밤 11시 전 눕기, 배·발 보온, 찬 음료는 실온으로. ' + HX[w0].organ + ' 쪽은 검진 한 번으로 미리 넘기시고, 부족한 ' + a.lackEl + ' 기운은 ' + a.lucky.act + '.')
      + sec('이번 주 숙제 3', plist([
        routine[0].v,
        '술은 ' + alcohol.v + ' 기준으로 — ' + alcohol.line,
        '밥상에 ' + goodFood.split('·')[0] + ' 한 가지를 더하고, ' + badFood.split('·')[0] + '은 이번 주에 끊기'
      ]));

    var reason = '원국 오행 분포 목 ' + a.elemCounts['목'] + ' 화 ' + a.elemCounts['화'] + ' 토 ' + a.elemCounts['토'] + ' 금 ' + a.elemCounts['금'] + ' 수 ' + a.elemCounts['수'] + '에서 적은 오행부터 약한 곳으로 정했고, 채울 기운 ' + elLabel(yEl) + ' · 줄일 기운 ' + elLabel(gEl) + '을 기준으로 밥상·생활 처방을 골랐습니다.';
    return {
      n: 7, hanja: '七', kicker: 'CHAPTER 07 · 健康處方', title: '내 몸 사용설명서',
      sub: '약한 곳 ' + HX[w0].organ.split('·')[0].trim() + ' · 조심 ' + season,
      html: shell(7, '七', 'CHAPTER 07 · 健康處方', '내 몸 사용설명서',
        '약한 곳 ' + HX[w0].organ.split('·')[0].trim() + ' · 조심 ' + season,
        '약한 곳은 ' + HX[w0].organ + '. ' + season + '만 넘기면 1년이 편합니다.', inner, reason),
      sum: '건강 — 약한 곳 ' + HX[w0].organ.split('·')[0].trim() + ', 조심 ' + season + ', 술 ' + alcohol.v + ', 담배 ' + tobacco.v + '.'
    };
  }

  /* ══════════ CH08 · 최종 결재서 (決裁書) ══════════ */
  function ch08(saju, a, ctx) {
    var ds = saju.day.stem;
    var fields = Core.careerScores(a, saju);
    var top = fields[0], second = fields[1];
    var tg = a.tgCounts || {};
    var months = ctx && ctx._months ? ctx._months : Core.monthList(saju, a, 12, ctx && ctx.baseDate);
    var adv = months.filter(function (m) { return m.tag === 'adv'; });
    var hold = months.filter(function (m) { return m.tag === 'hold'; });
    var sealMonths = months.filter(function (m) { return (m.tgS === '정관' || m.tgS === '편관') && m.tag !== 'hold'; });
    var y26 = Core.seunInfo(saju, a, 2026), y27 = Core.seunInfo(saju, a, 2027);
    var remain = Math.max(1, a.nowDaeun.age + 10 - a.nowAge);
    var seedMonth = adv[0] || null;
    var sealMonth = sealMonths[0] || adv[1] || adv[0] || null;
    var weakEl = a.weakOrder[0];
    var W0Organ = Core.HX_EL[weakEl].organ.split('·')[0].trim();
    var season = Core.HX_SEASON[a.gisinEls[0] || a.overEl] || '환절기';
    var decide = (a.strength === '신약' || hold.length >= 5) ? '신중' : (adv.length >= 4 ? '통과' : '보완');
    var decideWhy = decide === '통과'
      ? '여덟 장의 조건이 서로 어긋나지 않습니다. 움직일 달에 결정하고 결재대로 밀어 두십시오.'
      : decide === '신중'
        ? '지킬 달이 많습니다. 서두르지 말고 서류와 현금을 먼저 갖춘 뒤 서명하십시오.'
        : '한두 장이 비어 있습니다. 아래 세 가지를 채운 뒤 결재를 실행에 옮기십시오.';
    var baseField = fields.filter(function (f) { return f.k === a.gyeokGroup || f.short === a.gyeokGroup; })[0];
    if (!baseField) baseField = fields[1].k === top.k ? fields[2] : fields[1];
    var clientName = (ctx && ctx.name && String(ctx.name).trim()) ? esc(String(ctx.name).trim()) + ' 님' : '의뢰인';
    var ask = [
      (top.k === 'plan' || top.k === 'solo' || top.k === 'counsel')
        ? '이 일의 성과를 무엇으로 측정하고, 그 지표에 내 이름이 남습니까?'
        : (top.k === 'shop')
          ? '이 계약에서 내가 잃을 수 있는 최대 금액은 얼마이며, 해지 조건은 무엇입니까?'
          : '이 자리에서 내가 결정할 수 있는 권한은 어디까지이며, 책임은 어떻게 나뉩니까?',
      '이 사람과의 약속이 서면으로 남아 있습니까? 남아 있지 않다면 오늘 문자로 정리해도 괜찮습니까?',
      '이번 결정을 3개월 뒤에 돌아봤을 때, 무엇이 되어 있으면 성공입니까?'
    ];
    var weak = ['식상', '재성', '관성', '인성', '비겁'].reduce(function (lo, k) { return (tg[k] || 0) < (tg[lo] || 0) ? k : lo; }, '식상');
    var weakAct = {
      식상: '내 생각을 말이나 글로 하루 1회 밖으로 꺼내기',
      재성: '수입·지출·빚을 한 장에 적고 남는 비율 확인하기',
      관성: '약속 시간과 마감을 지키는 일을 이번 주 3회 실천하기',
      인성: '내 일과 연결된 자료·강의 1편을 끝까지 정독하기',
      비겁: '혼자 막힌 일 하나를 사람에게 도움 청하기'
    }[weak];

    var summaryRows = [
      ['01 업', top.name + ' 1순위', top.fit + '점 · ' + top.short],
      ['02 10년', a.nowDaeun.age + '세 ' + ganji(a.nowDaeun.stem, a.nowDaeun.branch) + ' · 남은 ' + remain + '년', a.daeun.forward ? '순행 대운' : '역행 대운'],
      ['03 두 해', y26.label + ' ' + y26.score.toFixed(1) + ' → ' + y27.label + ' ' + y27.score.toFixed(1), (y27.score >= y26.score ? '2027 이 더 밝음' : '2026 이 더 밝음')],
      ['04 달력', '움직일 달 ' + adv.length + '개월 · 지킬 달 ' + hold.length + '개월', seedMonth ? seedMonth.ym + '부터' : '절입 기준'],
      ['05 인연', (EL_PERSON[a.yongsinEl] || EL_PERSON['토']).type, a.yongsinEl + ' 기운 · 위기 때 도와주는 사람'],
      ['06 재물', a.hasJaego ? '채워서 지키는 돈' : '돌려서 남기는 돈', '돈 버는 힘 ' + (tg['재성'] || 0) + ' · 경쟁 ' + (tg['비겁'] || 0)],
      ['07 건강', W0Organ + ' · ' + season, '약한 기운 ' + weakEl + ' ' + a.elemCounts[weakEl] + '/8'],
      ['08 개운', a.lackEl + ' 부족 → ' + a.lackEl + ' 기운 보충', a.lucky.color.split('·')[0] + ' · ' + a.lucky.dir.split('·')[0]]
    ];

    var inner = metrics([
      ['결재 판정', decide, decideWhy.slice(0, 26)],
      ['1순위', top.short, top.fit + '점'],
      ['채울 기운', a.yongsinEl + '(' + ELEM_HANJA[a.yongsinEl] + ')', '부족 오행 ' + a.lackEl + ' ' + a.elemCounts[a.lackEl] + '/8']
    ])
      + '<div class="ch-board">'
      + '<div class="ch-bcol"><div class="ch-bk">의뢰인</div><div class="ch-bv">' + clientName + '</div><div class="ch-bs">' + (saju.hour ? '사주 8글자' : '세 기둥 기준') + ' · 사주 감정</div></div>'
      + '<div class="ch-bcol seal"><div class="ch-bk">결재</div><div class="ch-bv"><span class="ch-seal big">大吉大利</span></div><div class="ch-bs">덕지·덕순</div></div>'
      + '<div class="ch-bcol"><div class="ch-bk">적기(때)</div><div class="ch-bv">' + (seedMonth ? seedMonth.ym : '—') + '</div><div class="ch-bs">' + (seedMonth ? seedMonth.label + ' · 적극 추진' : '움직일 달 없음') + '</div></div>'
      + '</div>'
      + '<div class="ch-decide"><div><div class="ch-dl">결재 판정 · DECISION</div><div class="ch-dv">결재 : ' + decide + '</div><div class="ch-dr">' + decideWhy + '</div></div><span class="ch-seal big">大吉大利</span></div>'
      + sec('최종 결재 요약판', '<div class="ch-table-wrap"><table class="ch-table"><thead><tr><th>장</th><th>핵심 판정</th><th>판정의 열쇠</th></tr></thead><tbody>'
        + summaryRows.map(function (r) { return '<tr><td class="f">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table></div>')
      + sec('갈 방향 — 지킬 자리와 섞을 자리', '<div class="ch-dirs"><div class="ch-dir"><div class="ch-dk">지금 · 기반 분야</div><div class="ch-dn">' + baseField.i + ' ' + baseField.name + '</div><div class="ch-ds">' + baseField.fit + '점</div></div>'
        + '<div class="ch-dir-arrow">＋</div>'
        + '<div class="ch-dir seed"><div class="ch-dk">섞을 1순위</div><div class="ch-dn">' + top.i + ' ' + top.name + '</div><div class="ch-ds">' + top.fit + '점</div></div></div>'
        + '<p class="ch-note"><b>읽는 법</b> — 기반은 이미 쌓은 신뢰를 지키는 자리, 1순위는 새 값을 만드는 자리입니다. 기반을 버리지 말고 1순위를 <b>얹는</b> 구조로 가십시오.</p>')
      + sec('이번 주에 바로 하는 일', '<ol class="ch-timeline">'
        + '<li><span class="ch-tlnum">1</span><div><b class="ch-tlh">이번 주 실행 3가지</b><p class="ch-tlb">셋만 끝내도 이번 주는 남습니다. 순서를 지키십시오.</p>'
        + '<div class="ch-check"><span class="ch-bx"></span><span><b>' + top.short + '</b> 결과물 1개를 7일 안에 내놓기</span></div>'
        + '<div class="ch-check"><span class="ch-bx"></span><span><b>' + (Core.HX_EL[weakEl].fix.split('.')[0]) + '</b></span></div>'
        + '<div class="ch-check"><span class="ch-bx"></span><span><b>' + (hold[0] ? hold[0].ym + '에는 새 지출·새 약속을 만들지 않기' : '큰 결정 전 하루 두기') + '</b></span></div>'
        + '</div></li>'
        + '<li><span class="ch-tlnum">2</span><div><b class="ch-tlh">씨 뿌릴 달 <small>' + (seedMonth ? seedMonth.ym + ' · ' + seedMonth.label : '해당 없음') + '</small></b>'
        + '<p class="ch-tlb">' + (seedMonth ? '<b>' + seedMonth.ym + '</b>에 첫 일감·첫 제안·첫 발송을 심으십시오.' : '움직일 달이 드무니 매달 하나씩 심으십시오.') + (adv[1] ? ' 이어서 <b>' + adv[1].ym + '</b>에 두 번째 씨를 뿌리십시오.' : '') + '</p></div></li>'
        + '<li><span class="ch-tlnum">3</span><div><b class="ch-tlh">결정 전 확인할 세 가지 <small>상대·현장에서 확인</small></b>'
        + '<p class="ch-tlb">계약서에 도장을 찍기 전에 이 세 가지를 먼저 물으십시오. 답이 문서로 남지 않으면 서명도 미루십시오.</p>'
        + ask.map(function (q) { return '<div class="ch-q"><i>?</i><span>' + q + '</span></div>'; }).join('') + '</div></li>'
        + '<li><span class="ch-tlnum">4</span><div><b class="ch-tlh">도장 · 계약 적기 <small>' + (sealMonth ? sealMonth.ym : '—') + '</small></b>'
        + '<p class="ch-tlb">' + (sealMonth ? '<b>' + sealMonth.ym + '</b>(' + sealMonth.label + ')은 계약·서류에 힘이 실리는 달입니다.' : '계약에 힘이 실리는 달이 뚜렷하지 않으니, 움직일 달에 절차를 함께 처리하십시오.') + ' 서명은 오전, 서류는 두 번 읽고 하십시오.</p></div></li>'
        + '</ol>')
      + sec('개운·보안법 — 결재서에 함께 찍는 네 가지', plist([
        '적금 통장 따로 떼기 — 월급날 자동이체로 묶으면 ' + (a.hasJaego ? '창고에 든 돈이 잠깁니다' : '새는 돈이 그 자리에서 멈춥니다') + '.',
        '서류·계약 사인 전 한 번 더 확인 — 조건은 말이 아니라 문자로 남기십시오.',
        '밤 11시 전 눕기·몸 온기 지키기 — 판단이 흔들리는 날은 몸이 먼저 신호를 보냅니다.',
        '부족한 ' + a.lackEl + ' 기운 채우기 — ' + a.lucky.act + '.'
      ]))
      + '<blockquote class="ch-single">이 감정서는 예언이 아니라 <b>조건부 지도</b>입니다 — 조건이 바뀌면 결론도 바뀝니다.</blockquote>'
      + '<div class="ch-decree"><div class="ch-dc-k">DUCKJI · DUCKSOON ATELIER · FINAL DECREE</div><h4>최종 결재서(決裁書)</h4>'
      + '<p class="ch-p">위 여덟 장의 판정을 <b>' + clientName + '</b>의 사주 <b>'
      + (saju.hour ? ganji(saju.hour.stem, saju.hour.branch) + ' ' : '') + ganji(saju.day.stem, saju.day.branch) + ' ' + ganji(saju.month.stem, saju.month.branch) + ' ' + ganji(saju.year.stem, saju.year.branch)
      + '</b> 기준으로 접었습니다. 이번 주 셋만 끝내면 결재는 실행됩니다.</p>'
      + '<div class="ch-decree-seal"><span class="ch-seal big">大吉大利</span></div>'
      + '<div class="ch-sign">덕지·덕순<span>DUCKJI · DUCKSOON ATELIER</span></div></div>'
      + call('최종 한 줄', '“결재서를 뽑았으면, 이번 주 셋만 끝내고 문을 나서십시오.”');

    var reason = 'CH01~CH07의 계산 결과(1순위 ' + top.short + ' ' + top.fit + '점, 현재 대운 ' + a.nowDaeun.age + '세 ' + ganji(a.nowDaeun.stem, a.nowDaeun.branch) + ', 세운 ' + y26.label + ' ' + y26.score.toFixed(1) + ' → ' + y27.label + ' ' + y27.score.toFixed(1) + ', 움직일 달 ' + adv.length + ' · 지킬 달 ' + hold.length + ')를 한 장으로 접었습니다.';

    return {
      n: 8, hanja: '八', kicker: 'CHAPTER 08 · 決裁書', title: '최종 결재서',
      sub: '여덟 장을 한 장으로 접은 결재',
      html: shell(8, '八', 'CHAPTER 08 · 決裁書', '최종 결재서', '여덟 장을 한 장으로 접은 결재',
        '결재는 <b>' + decide + '</b>입니다 — ' + top.short + ro(top.short) + ' 벌고 · ' + a.yongsinEl + josa(a.yongsinEl, '을/를') + ' 채우고 · ' + season + josa(season, '을/를') + ' 조심하십시오.',
        inner, reason),
      sum: '최종 결재 — ' + top.name + ', ' + a.yongsinEl + ' 보충, 숙제 3가지.'
    };
  }

  /* ══════════ 조립 (서버 공개 API) ══════════ */
  function generatePaidChapters(input, opts) {
    opts = opts || {};
    var res = Core.resolveInput(input || {});
    if (!res.ok) return { ok: false, error: res.error };
    var saju = res.saju, gender = res.gender, birthYear = res.birthYear;
    var a = Core.analyzeSaju(saju, gender, birthYear);
    var ctx = { name: input && input.name, baseDate: opts.baseDate || (input && input.baseDate) };
    var chapters = [];
    var c3 = ch03(saju, a); chapters.push(c3);
    var c4 = ch04(saju, a, ctx); chapters.push(c4); ctx._months = c4._months;
    var c5 = ch05(saju, a); chapters.push(c5);
    var c6 = ch06(saju, a, ctx); chapters.push(c6);
    var c7 = ch07(saju, a); chapters.push(c7);
    var c8 = ch08(saju, a, ctx); chapters.push(c8);
    var outChapters = chapters.map(function (c) {
      return { n: c.n, hanja: c.hanja, kicker: c.kicker, title: c.title, sub: c.sub, html: c.html, sum: c.sum };
    });
    var summary = {
      saju: Core.sajuSummary(saju),
      pillars: {
        hour: saju.hour ? ganji(saju.hour.stem, saju.hour.branch) : null,
        day: ganji(saju.day.stem, saju.day.branch),
        month: ganji(saju.month.stem, saju.month.branch),
        year: ganji(saju.year.stem, saju.year.branch)
      },
      dayMaster: { stem: HANJA[saju.day.stem], kor: S_KOR[saju.day.stem], element: a.myEl },
      strength: a.strength, gyeok: a.gyeok,
      yongsinEl: a.yongsinEl, heesinEl: a.heesinEl, gisinEls: a.gisinEls,
      lackEl: a.lackEl, elemCounts: a.elemCounts,
      nowDaeun: { age: a.nowDaeun.age, label: ganji(a.nowDaeun.stem, a.nowDaeun.branch) },
      seun: { y2026: { label: Core.seunInfo(saju, a, 2026).label, score: Core.seunInfo(saju, a, 2026).score }, y2027: { label: Core.seunInfo(saju, a, 2027).label, score: Core.seunInfo(saju, a, 2027).score } }
    };
    return { ok: true, chapters: outChapters, summary: summary, generatedAt: new Date().toISOString() };
  }

  function generateChapter(n, input, opts) {
    var all = generatePaidChapters(input, opts);
    if (!all.ok) return all;
    var one = all.chapters.filter(function (c) { return Number(c.n) === Number(n); })[0];
    if (!one) return { ok: false, error: "유료 챕터 번호는 3~8만 가능합니다." };
    return { ok: true, chapter: one, summary: all.summary };
  }

  return {
    generatePaidChapters: generatePaidChapters,
    generateChapter: generateChapter,
    PAID_CHAPTER_NUMBERS: [3, 4, 5, 6, 7, 8]
  };
}


  return buildChapterGenerator;
})();
var __gen = __chapterFactory(__SajuCore);

module.exports = {
  generatePaidChapters: __gen.generatePaidChapters,
  generateChapter: __gen.generateChapter,
  PAID_CHAPTER_NUMBERS: __gen.PAID_CHAPTER_NUMBERS,
  /* 개발자 편의: 라우트에서 입력 정규화·로그용으로 엔진을 직접 쓸 수 있게 노출 */
  SajuCore: __SajuCore,
  version: '1.0.0'
};
