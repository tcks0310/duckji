(function () {
  if (window.__DUCKJI_MBTI_COMPAT_PRO) return;
  window.__DUCKJI_MBTI_COMPAT_PRO = true;

  var API_BASE = (/duckji\.com$/i.test(window.location.hostname) ? "" : "https://api.duckji.com") + "/api/users/me/points/payments";
  var TYPES = [
    "INTJ", "INTP", "ENTJ", "ENTP",
    "INFJ", "INFP", "ENFJ", "ENFP",
    "ISTJ", "ISFJ", "ESTJ", "ESFJ",
    "ISTP", "ISFP", "ESTP", "ESFP"
  ];

  var isTiktokMode = (function () {
    try { return new URLSearchParams(window.location.search).get("mode") === "tiktok"; } catch (_) { return false; }
  })();
  var unlocked = isTiktokMode;
  var myManualType = "";
  var partnerType = "";
  var partnerManualSelected = false;
  var activeTab = "love";
  var recordSaved = false;

  function openParentPay(product) {
    try {
      var st = window.__saju && window.__saju.state;
      if (st && st.result && st.result.code) {
        localStorage.setItem("duckji_mbti_last_code", String(st.result.code));
      }
    } catch (_) {}
    var msg = { type: "DUCKJI_OPEN_PAY", product: product, next: "/saju-mbti/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/pay/?tab=saju&product=" + encodeURIComponent(product) + "&next=" + encodeURIComponent("/saju-mbti/");
    }
  }

  function openParentLogin() {
    var msg = { type: "DUCKJI_OPEN_LOGIN", next: "/saju-mbti/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/login/?next=" + encodeURIComponent("/saju-mbti/");
    }
  }

  function navigateParent(href) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "DUCKJI_NAVIGATE", href: href }, window.location.origin);
    } else {
      window.location.href = href;
    }
  }

  function detectMyMbti() {
    if (myManualType) return myManualType;
    try {
      if (window.__saju && typeof window.__saju.getLastMbtiCode === "function") {
        var exact = String(window.__saju.getLastMbtiCode() || "").toUpperCase();
        if (TYPES.indexOf(exact) !== -1) return exact;
      }
      var st = window.__saju && window.__saju.state;
      var codeFromState = st && st.result && st.result.mbti && st.result.mbti.code;
      if (codeFromState && TYPES.indexOf(String(codeFromState).toUpperCase()) !== -1) {
        return String(codeFromState).toUpperCase();
      }
    } catch (_) {}
    var hero = document.getElementById("resHero");
    var txt = hero ? hero.innerText : "";
    for (var i = 0; i < TYPES.length; i++) {
      if (txt.indexOf(TYPES[i]) !== -1) return TYPES[i];
    }
    return "INTJ";
  }

  function defaultPartnerFor(me) {
    var bestMap = {
      INTJ: "ENFP", INTP: "ENTJ", ENTJ: "INTP", ENTP: "INFJ",
      INFJ: "ENTP", INFP: "ENFJ", ENFJ: "INFP", ENFP: "INTJ",
      ISTJ: "ESFP", ISFJ: "ESTP", ESTJ: "ISTP", ESFJ: "ISFP",
      ISTP: "ESTJ", ISFP: "ESFJ", ESTP: "ISFJ", ESFP: "ISTJ"
    };
    return bestMap[me] || (me === "ENFP" ? "INTJ" : "ENFP");
  }

  function calcPairScore(a, b) {
    var score = 70;
    if (a[1] === b[1]) score += 12; else score -= 4;
    if (a[0] !== b[0]) score += 7; else score += 2;
    if (a[2] === b[2]) score += 5; else score += 3;
    if (a[3] !== b[3]) score += 6; else score += 2;
    if (a === b) score = 84;
    var pair = [a, b].sort().join("-");
    var golden = {
      "ENFP-INTJ": 97, "ENFJ-INFP": 96, "ENTP-INFJ": 96, "ENTJ-INTP": 95,
      "ESFP-ISTJ": 94, "ESFJ-ISFP": 93, "ESTP-ISFJ": 93, "ESTJ-ISTP": 92
    };
    if (golden[pair]) score = golden[pair];
    return Math.max(58, Math.min(98, score));
  }

  function buildMultiReport(me, other) {
    var total = calcPairScore(me, other);
    var sameNS = me[1] === other[1];
    var sameTF = me[2] === other[2];
    var diffEI = me[0] !== other[0];
    var diffJP = me[3] !== other[3];

    var personality = {
      score: Math.min(98, total + (sameNS ? 2 : -4)),
      summary: sameNS
        ? me + "와 " + other + "는 세상을 바라보는 결(" + me[1] + ")이 같아, 길게 설명하지 않아도 속마음이 통하는 대화 궁합입니다."
        : me + "의 " + (me[1] === "N" ? "큰 그림" : "현실 감각") + "과 " + other + "의 " + (other[1] === "N" ? "직관" : "디테일") + "이 서로의 사각지대를 메워주는 보완형 궁합입니다.",
      triggers: [
        sameTF ? "둘 다 " + (me[2] === "T" ? "논리 우선이라 옳고 그름 다툼으로 번질 때" : "감정선이 깊어 서운함을 혼자 삭일 때") : "한쪽은 해결책을 주고, 한쪽은 내 편이 되어주길 바랄 때",
        diffEI ? "에너지 회복 방식 차이 (만나서 풀기 vs 혼자 쉬며 충전)" : "비슷한 템포라 관계에 새로운 환기가 필요할 때",
        diffJP ? "미리 확정하려는 쪽과 상황에 맞춰 유연하게 움직이는 쪽의 속도 차" : "예상 밖 변수가 생겼을 때 둘 다 동시에 경직될 때"
      ],
      script: sameTF
        ? "💬 실전 화해 한 마디: “네 생각도 맞아. 누가 맞는지보다 우리 둘 다 편한 답부터 하나만 정하자.”"
        : "💬 실전 화해 한 마디: “먼저 네 기분부터 다 들을게. 얘기 끝나면 같이 해결해 보자.”"
    };

    var work = {
      score: Math.min(97, total + (diffJP ? 3 : 0)),
      summary: diffJP
        ? "방향 설계와 마감 실행이 자연스럽게 맞물려, 함께 일할수록 성과가 배가 되는 파트너십입니다."
        : "일하는 호흡과 기준이 비슷해 불필요한 감정 소모 없이 빠르게 결과를 내는 팀워크입니다.",
      roles: [
        me + "의 최적 포지션: " + (me[1] === "N" ? "전략 설계 · 핵심 방향 도출 · 문제 정의" : "실행 관리 · 디테일 완성 · 리스크 차단"),
        other + "의 최적 포지션: " + (other[0] === "E" ? "대외 소통 · 추진력 리드 · 분위기 활성화" : "심층 분석 · 집중 완성도 · 최종 검증"),
        "피해야 할 지뢰: " + (sameTF ? "피드백이 지나치게 날카롭거나 반대로 모호해지는 패턴 주의" : "목표 합의 없이 각자 기준으로 먼저 실행하는 상황 주의")
      ]
    };

    var love = {
      score: Math.min(98, total + (diffEI ? 2 : -1)),
      summary: diffEI
        ? "서로에게 없는 매력에 강하게 끌리는 자석형 케미입니다. 초반 설렘과 몰입 속도가 매우 빠릅니다."
        : "시간이 쌓일수록 편안함과 깊은 신뢰가 단단해지는 안정형 연애 케미입니다.",
      points: [
        "가장 잘 맞는 연락 템포: " + (me[0] === "E" || other[0] === "E" ? "낮엔 짧은 안부 2~3번 + 밤 10분 집중 통화" : "부담 없는 여유로운 톡 + 만났을 때 깊은 대화 몰입"),
        "상대의 마음을 여는 스위치: " + (other[2] === "F" ? "구체적인 칭찬과 진심 어린 감정 표현 한 줄" : "말보다 일관된 행동과 약속을 지키는 신뢰감"),
        "오래가는 연애 공식: 서로의 ‘혼자 쉬는 시간’을 서운해하지 않고 존중할 때 관계 만족도가 가장 높아집니다."
      ]
    };

    var intimacyScore = Math.min(99, total + (me[1] === other[1] ? 3 : 1));
    var intimacy = {
      score: intimacyScore,
      summary: other[1] === "S"
        ? "조명·향기·터치 등 오감 디테일과 직접적인 교감에서 몰입도가 폭발하는 감각 밀착형 속궁합입니다."
        : "눈빛·대화 텐션·정서적 안정감이 먼저 채워질수록 깊이 빠져드는 무드 교감형 속궁합입니다.",
      points: [
        "주도권 밸런스: " + (me[0] !== other[0] ? "자연스러운 리드와 호응이 교차하는 이상적인 텐션" : "눈치 보지 않고 원하는 속도를 솔직히 신호로 줄 때 만족도 급상승"),
        "결정적 무드 스위치: " + (other[2] === "F" ? "스킨십 전 따뜻한 시선과 애정 어린 말 한마디가 긴장을 완전히 녹입니다" : "망설임 없는 자신감 있는 리드와 솔직한 반응이 텐션을 끌어올립니다"),
        "관계 만족도 핵심: " + (diffJP ? "익숙한 패턴에 가끔 새로운 장소·분위기 변화를 더하면 설렘이 오래 유지됩니다" : "편안한 호흡과 끝난 뒤의 짧은 포옹·대화가 깊은 여운을 남깁니다")
      ]
    };

    var ranked = TYPES.map(function (t) {
      return { type: t, score: calcPairScore(me, t) };
    }).sort(function (x, y) { return y.score - x.score; });

    return {
      total: total,
      personality: personality,
      work: work,
      love: love,
      intimacy: intimacy,
      best3: ranked.slice(0, 3),
      worst2: ranked.slice(-2).reverse()
    };
  }

  function isLocalLoggedIn() {
    try {
      var raw = localStorage.getItem("dukji_user");
      if (!raw || raw === "null" || raw === "undefined") return false;
      var u = JSON.parse(raw);
      return Boolean(u && (u.id || u.email || u.nickname));
    } catch (_) { return false; }
  }

  function checkUnlockStatus(cb) {
    unlocked = isTiktokMode;
    window.__djTiktokSajuUnlocked = Boolean(window.__djTiktokSajuUnlocked);
    var params = new URLSearchParams(window.location.search);
    var urlToken = params.get("unlock") || "";
    var loggedIn = isLocalLoggedIn();
    var verifyToken = urlToken;
    var sajuGuestToken = "";

    if (!loggedIn) {
      try {
        if (urlToken) sessionStorage.setItem("duckji_guest_mbti_token", urlToken);
        else verifyToken = sessionStorage.getItem("duckji_guest_mbti_token") || "";
        sajuGuestToken = sessionStorage.getItem("duckji_guest_saju_token") || "";
        if (!sajuGuestToken) {
          var savedUl = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
          var hitUl = savedUl.tiktok_saju || savedUl.test_100 || savedUl.saju_deep || savedUl.saju_samhap;
          if (hitUl && hitUl.token) sajuGuestToken = String(hitUl.token);
        }
      } catch (_) {}
    }

    var effectiveToken = verifyToken || sajuGuestToken;
    // 비로그인 상태이고 검증할 토큰도 없으면 서버 호출 없이 종료
    if (!loggedIn && !effectiveToken) {
      if (cb) cb();
      return;
    }

    var endpoint = API_BASE + "/fortune/unlocks" + (!loggedIn && effectiveToken ? "?token=" + encodeURIComponent(effectiveToken) : "");
    fetch(endpoint, { credentials: "include" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var found = null;
        var foundSaju = false;
        if (d && d.ok && Array.isArray(d.unlocks)) {
          for (var i = 0; i < d.unlocks.length; i++) {
            var pc = d.unlocks[i].product_code;
            if (pc === "mbti_compat") {
              found = d.unlocks[i];
            }
            if (pc === "tiktok_saju" || pc === "test_100" || pc === "saju_deep" || pc === "saju_samhap" || pc === "saju_samhap_upgrade") {
              foundSaju = true;
            }
          }
        }
        window.__djTiktokSajuUnlocked = Boolean(window.__djTiktokSajuUnlocked || foundSaju);
        if (window.__djTiktokSajuUnlocked && window.__saju && typeof window.__saju.rerenderCross === "function") {
          window.__saju.rerenderCross();
        }
        if (found) {
          unlocked = true;
          try {
            var cur = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
            cur.mbti_compat = { token: found.unlock_token, unlockedAt: Date.now(), isGuest: !loggedIn };
            localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(cur));
          } catch (_) {}
          if (urlToken && loggedIn) {
            fetch(API_BASE + "/fortune/claim", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ unlockToken: urlToken })
            }).catch(function () {});
          }
        } else {
          unlocked = isTiktokMode;
          try {
            var cur2 = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
            if (cur2.mbti_compat) {
              delete cur2.mbti_compat;
              localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(cur2));
            }
          } catch (_) {}
        }
      })
      .catch(function () { unlocked = isTiktokMode; })
      .finally(function () { if (cb) cb(); });
  }

  function saveMbtiRecordIfMember(myMbti) {
    if (recordSaved || !isLocalLoggedIn()) return;
    recordSaved = true;
    var fullCode = "";
    try {
      fullCode = (window.__saju && window.__saju.state && window.__saju.state.result && window.__saju.state.result.code)
        || localStorage.getItem("duckji_mbti_last_code")
        || "";
    } catch (_) {}
    fetch(API_BASE + "/fortune/records", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "mbti",
        title: "심층 MBTI · " + myMbti,
        summary: "심층 MBTI 분석 결과 (" + myMbti + ")",
        payload: { mbti: myMbti, code: fullCode }
      })
    }).catch(function () {});
  }

  function injectStyles() {
    if (document.getElementById("djCompatProStyle")) return;
    var st = document.createElement("style");
    st.id = "djCompatProStyle";
    st.textContent =
      ".djcp-box{margin:24px 0;padding:24px 20px;border-radius:22px;background:linear-gradient(165deg,#171326 0%,#0f0c18 100%);border:1.5px solid rgba(245,195,106,.45);box-shadow:0 18px 42px rgba(0,0,0,.5);color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Pretendard,sans-serif;text-align:left;word-break:keep-all;position:relative}" +
      ".djcp-box.is-premium{background:linear-gradient(165deg,#1d1508 0%,#130f1c 55%,#0b0912 100%);border:2px solid #f5c36a;box-shadow:0 0 0 3px rgba(245,195,106,.16),0 22px 48px rgba(0,0,0,.6)}" +
      ".djcp-prem-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:-24px -20px 18px;padding:12px 20px;border-radius:20px 20px 0 0;background:linear-gradient(90deg,#f7d176 0%,#d99b26 100%);color:#191104;font-size:12.5px;font-weight:900}" +
      ".djcp-kicker{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:800;color:#fcd34d;background:rgba(245,195,106,.12);border:1px solid rgba(245,195,106,.3);padding:4px 11px;border-radius:999px;margin-bottom:10px}" +
      ".djcp-h{margin:0 0 6px;font-size:21px;font-weight:900;color:#fff;line-height:1.35;letter-spacing:-.02em}" +
      ".djcp-sub{margin:0 0 16px;font-size:13.5px;color:#cbd5e1;line-height:1.6}" +
      ".djcp-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:16px}" +
      ".djcp-type{padding:8px 4px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#d4d4d8;font-size:12.5px;font-weight:800;cursor:pointer;transition:all .15s}" +
      ".djcp-type:hover{border-color:rgba(245,195,106,.5);color:#fff}" +
      ".djcp-type.on{background:#f5c36a;color:#140e06;border-color:#f5c36a;box-shadow:0 4px 12px rgba(245,195,106,.28)}" +
      ".djcp-scorebar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(245,195,106,.3);margin-bottom:14px}" +
      ".djcp-scorebar strong{font-size:15px;color:#fff}" +
      ".djcp-scorebar em{font-style:normal;font-size:22px;font-weight:900;color:#fcd34d}" +
      ".djcp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}" +
      ".djcp-tab{padding:8px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#cbd5e1;font-size:12.5px;font-weight:800;cursor:pointer;transition:all .15s}" +
      ".djcp-tab.on{background:#fff;color:#111;border-color:#fff}" +
      ".djcp-panel{position:relative;border-radius:16px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);padding:18px;min-height:230px}" +
      ".djcp-blur{filter:blur(5.5px);user-select:none;pointer-events:none;opacity:.45}" +
      ".djcp-lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px 16px;text-align:center;background:radial-gradient(circle,rgba(15,12,24,.84) 0%,rgba(12,10,20,.96) 100%);border-radius:16px}" +
      ".djcp-lock-title{font-size:16px;font-weight:900;color:#fff;line-height:1.4}" +
      ".djcp-lock-checks{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;font-size:11.5px;color:#fde68a;font-weight:700}" +
      ".djcp-lock-checks span{padding:3px 9px;border-radius:999px;background:rgba(245,195,106,.12);border:1px solid rgba(245,195,106,.28)}" +
      ".djcp-price-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;max-width:460px;margin-top:2px}" +
      ".djcp-btn{flex:1;min-width:175px;padding:13px 14px;border-radius:13px;border:none;font-size:13.5px;font-weight:900;cursor:pointer;text-align:center;line-height:1.35;transition:transform .12s}" +
      ".djcp-btn:active{transform:scale(.98)}" +
      ".djcp-btn.member{background:linear-gradient(135deg,#f8d479 0%,#e5a62d 100%);color:#191104;box-shadow:0 10px 24px rgba(229,166,45,.34)}" +
      ".djcp-btn.guest{background:rgba(255,255,255,.08);color:#e4e4e7;border:1px solid rgba(255,255,255,.2)}" +
      ".djcp-trust{font-size:11px;color:#94a3b8;display:flex;gap:10px;flex-wrap:wrap;justify-content:center}" +
      ".djcp-list{margin:10px 0 0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#e4e4e7}" +
      ".djcp-next{margin-top:16px;padding:14px 16px;border-radius:14px;background:linear-gradient(90deg,rgba(56,189,248,.12),rgba(168,85,247,.12));border:1px solid rgba(56,189,248,.32);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}" +
      ".djcp-next-btn{padding:9px 14px;border-radius:10px;border:none;background:#fff;color:#0f172a;font-size:12.5px;font-weight:900;cursor:pointer}";
    document.head.appendChild(st);
  }

  var forceStartCompatOpen = false;

  function renderWidget() {
    var resultScreen = document.getElementById("screenResult");
    var startScreen = document.getElementById("screenStart");
    var resultVisible = resultScreen && !resultScreen.classList.contains("hidden");
    var hasUnlockParam = Boolean(new URLSearchParams(window.location.search).get("unlock"));

    if (!resultVisible) {
      var existingHost = document.getElementById("djCompatProHost");
      if (!unlocked || isTiktokMode) {
        if (existingHost) existingHost.remove();
        var oldPill = document.getElementById("djCompatQuickOpen");
        if (oldPill) oldPill.remove();
        return;
      }
      // 결제 완료 복귀(?unlock=) 시 직전 MBTI 결과가 있으면 자동으로 결과 화면 복원
      if (hasUnlockParam) {
        try {
          var lastCode = localStorage.getItem("duckji_mbti_last_code");
          if (lastCode && window.__saju && typeof window.__saju.openOwnResult === "function") {
            if (window.__saju.openOwnResult(lastCode)) resultVisible = true;
          }
        } catch (_) {}
      }
      // 인트로 화면에서 결제 직후 복귀나 직접 열기 클릭이 아니면, 상단을 덮지 않고 하단에 콤팩트 바로가기 버튼만 표시
      if (!resultVisible && !hasUnlockParam && !forceStartCompatOpen) {
        if (existingHost) existingHost.remove();
        if (startScreen && !document.getElementById("djCompatQuickOpen")) {
          injectStyles();
          var pill = document.createElement("div");
          pill.id = "djCompatQuickOpen";
          pill.style.cssText = "margin:16px auto 0;max-width:460px;padding:12px 16px;border-radius:14px;background:rgba(245,195,106,.12);border:1px solid rgba(245,195,106,.45);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap";
          pill.innerHTML =
            "<span style='font-size:12.5px;font-weight:800;color:#fcd34d'>👑 유료 심층 멀티 궁합 해금 완료</span>" +
            "<button type='button' style='padding:8px 14px;border-radius:10px;border:none;background:linear-gradient(135deg,#f8d479,#e5a62d);color:#191104;font-size:12px;font-weight:900;cursor:pointer'>바로 열어보기 →</button>";
          pill.querySelector("button").addEventListener("click", function () {
            forceStartCompatOpen = true;
            pill.remove();
            renderWidget();
          });
          startScreen.appendChild(pill);
        }
        return;
      }
    }

    var mountRoot = resultVisible ? resultScreen : startScreen;
    if (!mountRoot) return;
    injectStyles();

    var myMbti = detectMyMbti();
    if (!partnerManualSelected || !partnerType || partnerType === myMbti) {
      partnerType = defaultPartnerFor(myMbti);
    }
    if (resultVisible) saveMbtiRecordIfMember(myMbti);
    var rep = buildMultiReport(myMbti, partnerType);

    var host = document.getElementById("djCompatProHost");
    if (!host) {
      host = document.createElement("section");
      host.id = "djCompatProHost";
      if (resultVisible) {
        // 연애·인간관계(#resPeople) 바로 아래, 사주 프리미엄(#resCross/#resMoney) 바로 위로 문맥상 자연스럽게 배치
        var anchor = document.getElementById("resPeople") || document.getElementById("resVerdict") || document.getElementById("resHero") || resultScreen.firstChild;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
        else resultScreen.appendChild(host);
      } else {
        mountRoot.appendChild(host);
      }
    } else if (host.parentNode !== mountRoot && !resultVisible) {
      mountRoot.appendChild(host);
    }

    var tabContentHtml = "";
    if (activeTab === "personality") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:15px;font-weight:900;color:#fcd34d'>성격·대화 궁합 " + rep.personality.score + "점</p>" +
        "<p style='margin:0;font-size:13.5px;line-height:1.7'>" + rep.personality.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.personality.triggers.map(function (x) { return "<li>갈등 포인트: " + x + "</li>"; }).join("") + "</ul>" +
        "<p style='margin:12px 0 0;font-size:13px;color:#fde68a;font-weight:800;padding:10px 12px;border-radius:10px;background:rgba(245,195,106,.1)'>" + rep.personality.script + "</p>";
    } else if (activeTab === "work") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:15px;font-weight:900;color:#38bdf8'>업무·파트너 궁합 " + rep.work.score + "점</p>" +
        "<p style='margin:0;font-size:13.5px;line-height:1.7'>" + rep.work.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.work.roles.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else if (activeTab === "love") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:15px;font-weight:900;color:#f472b6'>연애·감정 궁합 " + rep.love.score + "점</p>" +
        "<p style='margin:0;font-size:13.5px;line-height:1.7'>" + rep.love.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.love.points.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else if (activeTab === "intimacy") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:15px;font-weight:900;color:#fb7185'>연인 속궁합 · 무드 텐션 " + rep.intimacy.score + "점</p>" +
        "<p style='margin:0;font-size:13.5px;line-height:1.7'>" + rep.intimacy.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.intimacy.points.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:15px;font-weight:900;color:#fcd34d'>" + myMbti + "와 최고의 궁합 TOP 3 & 주의 유형</p>" +
        "<ul class='djcp-list'>" +
        rep.best3.map(function (b, idx) { return "<li><b>BEST " + (idx + 1) + " · " + b.type + "</b> (" + b.score + "점) — 대화·감정·호흡 시너지 최상</li>"; }).join("") +
        rep.worst2.map(function (w) { return "<li><b>주의 · " + w.type + "</b> (" + w.score + "점) — 서로의 속도·표현 방식 조율 필요</li>"; }).join("") +
        "</ul>";
    }

    if (isTiktokMode && activeTab === "intimacy") activeTab = "love";
    var tabList = isTiktokMode
      ? [
          ["love", "💘 연애·감정"],
          ["personality", "💬 성격·대화"],
          ["work", "💼 업무·협업"],
          ["ranking", "⭐ 찰떡 MBTI TOP 3"]
        ]
      : [
          ["love", "💘 연애·감정"],
          ["intimacy", "🔥 연인 속궁합"],
          ["personality", "💬 성격·대화"],
          ["work", "💼 업무·협업"],
          ["ranking", "⭐ 찰떡 MBTI TOP 3"]
        ];

    host.className = "djcp-box" + (unlocked ? " is-premium" : "");
    host.innerHTML =
      (unlocked
        ? (isTiktokMode
            ? "<div class='djcp-prem-bar'><span>🎁 크리에이터 기념 무료 · 심층 멀티 궁합</span><span>✓ 16유형 전체 무료 확인</span></div>"
            : "<div class='djcp-prem-bar'><span>👑 PREMIUM · 결제 전용 심층 멀티 궁합</span><span>✓ 16유형 전체 무제한 확인</span></div>")
        : "") +
      "<div class='djcp-kicker'>" + (unlocked ? (isTiktokMode ? "✨ 크리에이터 기념 무료 오픈 · 심층 멀티 궁합" : "✨ 무료 기본 결과와 구분되는 유료 전용 리포트") : "💘 지금 떠오르는 그 사람과 몇 점일까?") + "</div>" +
      "<h3 class='djcp-h'>" + myMbti + " × " + partnerType + " 심층 궁합 리포트</h3>" +
      (!resultVisible
        ? "<p class='djcp-sub'>결제가 완료되어 50문항을 다시 풀지 않아도 아래에서 <b>내 MBTI와 상대방 MBTI</b>를 골라 바로 확인하실 수 있어요.</p>" +
          "<div style='margin-bottom:6px;font-size:12px;font-weight:800;color:#38bdf8'>1. 내 MBTI 선택</div>" +
          "<div class='djcp-grid'>" +
          TYPES.map(function (t) {
            return "<button type='button' class='djcp-type" + (t === myMbti ? " on" : "") + "' data-me='" + t + "'>" + t + "</button>";
          }).join("") +
          "</div>" +
          "<div style='margin-bottom:6px;font-size:12px;font-weight:800;color:#fcd34d'>2. 상대방 MBTI 선택</div>"
        : "<p class='djcp-sub'>연인·썸·동료·친구의 유형을 눌러보세요. 기본 케미 점수는 무료로 바로 보여드려요.</p>") +
      "<div class='djcp-grid'>" +
      TYPES.map(function (t) {
        return "<button type='button' class='djcp-type" + (t === partnerType ? " on" : "") + "' data-pt='" + t + "'>" + t + "</button>";
      }).join("") +
      "</div>" +
      "<div style='margin:-4px 0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:9px 12px;border-radius:11px;background:rgba(255,255,255,.04);border:1px dashed rgba(212,175,55,.35)'>" +
      "<span style='font-size:12px;color:#d4d4d8'>상대방 MBTI를 모른다면?</span>" +
      "<button type='button' id='djcpInviteBtn' style='padding:6px 12px;border-radius:9px;border:1px solid rgba(212,175,55,.5);background:rgba(212,175,55,.14);color:#f4d692;font-size:12px;font-weight:800;cursor:pointer'>💌 상대 유형을 모를 때 무료 검사 초대 링크 보내기</button>" +
      "</div>" +
      "<div class='djcp-scorebar'><span><strong>" + myMbti + " ♥ " + partnerType + "</strong> 기본 궁합 지수 <span style='font-size:11px;color:#94a3b8'>(무료)</span></span><em>" + rep.total + "점</em></div>" +
      (!unlocked
        ? "<div style='margin:0 0 12px;padding:12px 14px;border-radius:12px;background:rgba(245,195,106,.1);border:1px solid rgba(245,195,106,.32);font-size:13px;line-height:1.6;color:#fef3c7'>" +
          "<b style='color:#fcd34d'>✨ 무료 1줄 맛보기 · " + myMbti + " × " + partnerType + ":</b> " + rep.love.summary +
          "</div>"
        : "") +
      "<div class='djcp-tabs'>" +
      tabList.map(function (tb) {
        return "<button type='button' class='djcp-tab" + (activeTab === tb[0] ? " on" : "") + "' data-tb='" + tb[0] + "'>" + tb[1] + "</button>";
      }).join("") +
      "</div>" +
      "<div class='djcp-panel'>" +
      "<div class='" + (unlocked ? "" : "djcp-blur") + "'>" + tabContentHtml + "</div>" +
      (unlocked
        ? ""
        : "<div class='djcp-lock'>" +
          "<div class='djcp-lock-title'>커피 한 잔 값으로 이 사람과의 진짜 궁합 5가지를 모두 열어보세요</div>" +
          "<div class='djcp-lock-checks'><span>✓ 연애·연락 템포</span><span>✓ 연인 속궁합</span><span>✓ 갈등·화해 대사</span><span>✓ 업무 시너지</span><span>✓ 16유형 무제한</span></div>" +
          "<div class='djcp-price-row'>" +
          "<button type='button' class='djcp-btn member' id='djcpPayMember'>회원가 4,900원으로 바로 열기<br/><span style='font-size:11px;font-weight:700;opacity:.85'><s>6,900원</s> 29% 할인 · 평생 보관</span></button>" +
          "<button type='button' class='djcp-btn guest' id='djcpPayGuest'>비회원 바로 열기 6,900원<br/><span style='font-size:11px;font-weight:600;opacity:.8'>로그인 없이 3초 결제</span></button>" +
          "</div>" +
          "<div class='djcp-trust'><span>🔒 공식 안전결제</span><span>⚡ 결제 후 3초 즉시 열람</span><span>♻️ 16유형 무제한 비교</span></div>" +
          "</div>") +
      "</div>" +
      "<div class='djcp-next'>" +
      (isTiktokMode
        ? "<span style='font-size:13px;color:#e0f2fe'><b>성향 다음은 타고난 사주!</b> <b>틱톡 사주(9,900원)</b>에서 내 사주를 불러오면 위 SAJU×MBTI 본체 비교도 함께 열립니다.</span>" +
          "<button type='button' class='djcp-next-btn' id='djcpGoSaju'>틱톡 사주 보러가기 (9,900원) →</button>"
        : "<span style='font-size:13px;color:#e0f2fe'><b>성향 다음은 타이밍!</b> 생년월일로 <b>심층 사주풀이(무료 맛보기)</b>도 바로 확인해 보세요.</span>" +
          "<button type='button' class='djcp-next-btn' id='djcpGoSaju'>무료 사주 보러가기 →</button>") +
      "</div>";

    host.querySelectorAll("[data-me]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        myManualType = btn.getAttribute("data-me") || "INTJ";
        renderWidget();
      });
    });
    host.querySelectorAll("[data-pt]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        partnerType = btn.getAttribute("data-pt") || "ENFP";
        partnerManualSelected = true;
        renderWidget();
      });
    });
    var invBtn = document.getElementById("djcpInviteBtn");
    if (invBtn) {
      invBtn.addEventListener("click", function () {
        var baseInvite = isTiktokMode ? "https://www.duckji.com/tiktok/mbti/" : "https://www.duckji.com/saju-mbti/";
        var inviteUrl = baseInvite + "?ref=compat_invite&from=" + encodeURIComponent(myMbti);
        var shareText = "나랑 궁합 보려고 덕지 무료 MBTI 초대 보냈어! 1분이면 끝나고 결과 무료야 👉 " + inviteUrl;
        if (navigator.share) {
          navigator.share({ title: "덕지 심층 MBTI 무료 검사 초대", text: shareText, url: inviteUrl }).catch(function () {});
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(inviteUrl).then(function () {
            invBtn.textContent = "✓ 초대 링크 복사 완료! 상대방에게 붙여넣기 하세요";
            setTimeout(function () { invBtn.textContent = "💌 상대 유형을 모를 때 무료 검사 초대 링크 보내기"; }, 2600);
          }).catch(function () {});
        }
      });
    }
    host.querySelectorAll("[data-tb]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-tb") || "love";
        renderWidget();
      });
    });
    var payM = document.getElementById("djcpPayMember");
    if (payM) payM.addEventListener("click", function () { openParentPay("mbti_compat"); });
    var payG = document.getElementById("djcpPayGuest");
    if (payG) payG.addEventListener("click", function () { openParentPay("mbti_compat"); });
    var goS = document.getElementById("djcpGoSaju");
    if (goS) goS.addEventListener("click", function () {
      navigateParent(isTiktokMode ? ("/tiktok/saju/?from=love&mbti=" + encodeURIComponent(myType || "INTJ")) : "/saju/");
    });
  }

  checkUnlockStatus(function () {
    renderWidget();
    if (unlocked && new URLSearchParams(window.location.search).get("unlock")) {
      setTimeout(function () {
        var el = document.getElementById("djCompatProHost");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 350);
    }
  });
  var obs = new MutationObserver(function () {
    var rs = document.getElementById("screenResult");
    if (rs && !rs.classList.contains("hidden") && !document.getElementById("djCompatProHost")) {
      renderWidget();
    }
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
})();
