(function () {
  if (window.__DUCKJI_MBTI_COMPAT_PRO) return;
  window.__DUCKJI_MBTI_COMPAT_PRO = true;

  var API_BASE = "https://api.duckji.com/api/users/me/points/payments";
  var TYPES = [
    "INTJ", "INTP", "ENTJ", "ENTP",
    "INFJ", "INFP", "ENFJ", "ENFP",
    "ISTJ", "ISFJ", "ESTJ", "ESFJ",
    "ISTP", "ISFP", "ESTP", "ESFP"
  ];

  var unlocked = false;
  var myManualType = "";
  var partnerType = "ENFP";
  var activeTab = "personality";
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
    var hero = document.getElementById("resHero");
    var txt = hero ? hero.innerText : "";
    for (var i = 0; i < TYPES.length; i++) {
      if (txt.indexOf(TYPES[i]) !== -1) return TYPES[i];
    }
    return "INTJ";
  }

  function calcPairScore(a, b) {
    var score = 70;
    // N/S 공유는 대화 밀도를 높이고, E/I·J/P 보완은 긴장감과 시너지를 높임
    if (a[1] === b[1]) score += 12; else score -= 4;
    if (a[0] !== b[0]) score += 7; else score += 2;
    if (a[2] === b[2]) score += 5; else score += 3;
    if (a[3] !== b[3]) score += 6; else score += 2;
    if (a === b) score = 84;
    // 황금 조합 보정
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
        ? me + "와 " + other + "는 세상을 해석하는 렌즈(" + me[1] + ")가 같아, 말 한마디만 해도 맥락이 통하는 대화 궁합입니다."
        : me + "의 " + (me[1] === "N" ? "큰 그림 직관" : "현실 감각") + "과 " + other + "의 " + (other[1] === "N" ? "아이디어" : "디테일") + "이 만나 시야를 넓혀주는 보완형 궁합입니다.",
      triggers: [
        sameTF ? "둘 다 " + (me[2] === "T" ? "논리 우선이라 자존심 싸움으로 번질 때" : "감정선이 깊어 서운함을 속에 쌓아둘 때") : "한쪽은 해결책을 말하고, 한쪽은 공감을 원할 때",
        diffEI ? "에너지 충전 방식 차이 (밖에서 풀기 vs 혼자 쉬기)" : "둘 다 비슷한 템포라 분위기 전환 계기가 필요할 때",
        diffJP ? "일정·약속을 미리 확정하려는 쪽과 즉흥을 즐기는 쪽의 속도 차" : "둘 다 같은 방식이라 예상치 못한 변수에 동시 당황할 때"
      ],
      script: sameTF
        ? "화해 스크립트: “네 의도는 알겠어. 지금 옳고 그름보다 우리 편한 타협점부터 딱 하나만 정하자.”"
        : "화해 스크립트: “먼저 네 기분부터 들을게. 다 듣고 나서 해결 방법 같이 찾아보자.”"
    };

    var work = {
      score: Math.min(97, total + (diffJP ? 3 : 0)),
      summary: diffJP
        ? "기획·돌파와 마감·실행이 자연스럽게 분업되는 고효율 파트너십입니다."
        : "업무 속도와 기준이 비슷해 커뮤니케이션 비용이 매우 적게 드는 팀워크입니다.",
      roles: [
        me + " 추천 역할: " + (me[1] === "N" ? "전략 기획 · 방향 설계 · 핵심 아이디어 도출" : "실행 관리 · 디테일 검증 · 리스크 차단"),
        other + " 추천 역할: " + (other[0] === "E" ? "대외 소통 · 추진력 확보 · 분위기 리드" : "심층 리서치 · 집중 완성도 · 품질 마감"),
        "협업 지뢰: " + (sameTF ? "피드백을 너무 직설적/우회적으로만 던지는 패턴 주의" : "목표 합의 없이 각자 기준으로 먼저 움직이는 상황 주의")
      ]
    };

    var love = {
      score: Math.min(98, total + (diffEI ? 2 : -1)),
      summary: diffEI
        ? "서로의 빈틈에 자연스럽게 끌리는 자석형 케미입니다. 초반 텐션이 빠르게 올라갑니다."
        : "편안함과 동질감이 깊어질수록 신뢰가 단단해지는 안정형 연애 케미입니다.",
      points: [
        "연락 템포: " + (me[0] === "E" || other[0] === "E" ? "하루 2~3회 짧은 안부 + 밤 10분 집중 통화가 최적" : "부담 없는 비동기 톡 + 만났을 때 깊은 대화 집중"),
        "애정 스위치: " + (other[2] === "F" ? "구체적인 칭찬과 감정 확인 한 줄이 최고의 선물" : "말보다 행동으로 챙겨주는 신뢰와 시간 약속 엄수"),
        "장기 연애 비결: 서로의 ‘혼자만의 충전 시간’을 죄책감 없이 존중할 때 관계 수명이 2배로 늘어납니다."
      ]
    };

    var intimacyScore = Math.min(99, total + (me[1] === other[1] ? 3 : 1));
    var intimacy = {
      score: intimacyScore,
      summary: other[1] === "S"
        ? "오감 디테일·분위기·촉각적 몰입감이 강하게 작용하는 감각 밀착형 속궁합입니다."
        : "정서적 교감·아이컨택·대화 텐션이 먼저 달아오를수록 몰입도가 폭발하는 무드 교감형 속궁합입니다.",
      points: [
        "주도권 밸런스: " + (me[0] !== other[0] ? "자연스러운 리드와 호응이 번갈아 이어지는 황금 밸런스" : "서로 눈치 보지 말고 원하는 템포를 솔직히 신호로 줄 때 만족도 급상승"),
        "무드 스위치: " + (other[2] === "F" ? "스킨십 전 따뜻한 눈맞춤과 애정 표현이 긴장을 완전히 풀어줍니다" : "불필요한 돌림말보다 솔직하고 자신감 있는 리드가 텐션을 높입니다"),
        "핵심 포인트: " + (diffJP ? "익숙한 루틴에 가끔 예상 밖의 이벤트·장소 변화를 섞으면 설렘이 오래 유지됩니다" : "안정감 있는 호흡과 애프터케어(끝난 뒤 짧은 포옹·대화)가 만족도를 결정합니다")
      ]
    };

    // 16유형 전체 순위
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

  function checkUnlockStatus(cb) {
    var params = new URLSearchParams(window.location.search);
    var urlToken = params.get("unlock") || "";
    try {
      var saved = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
      if (saved.mbti_compat && saved.mbti_compat.token) {
        unlocked = true;
        if (!urlToken) urlToken = saved.mbti_compat.token;
      }
    } catch (_) {}

    var endpoint = API_BASE + "/fortune/unlocks" + (urlToken ? "?token=" + encodeURIComponent(urlToken) : "");
    fetch(endpoint, { credentials: "include" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.unlocks)) {
          for (var i = 0; i < d.unlocks.length; i++) {
            if (d.unlocks[i].product_code === "mbti_compat") {
              unlocked = true;
              try {
                var cur = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
                cur.mbti_compat = { token: d.unlocks[i].unlock_token, unlockedAt: Date.now() };
                localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(cur));
              } catch (_) {}
              // 로그인 회원이면 비회원 토큰 자동 귀속
              if (urlToken) {
                fetch(API_BASE + "/fortune/claim", {
                  method: "POST",
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ unlockToken: urlToken })
                }).catch(function () {});
              }
              break;
            }
          }
        }
      })
      .catch(function () {})
      .finally(function () { if (cb) cb(); });
  }

  function saveMbtiRecordIfMember(myMbti) {
    if (recordSaved) return;
    recordSaved = true;
    fetch(API_BASE + "/fortune/records", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "mbti",
        title: "심층 MBTI · " + myMbti,
        summary: "50문항 심층 분석 결과 (" + myMbti + ")",
        payload: { mbti: myMbti }
      })
    }).catch(function () {});
  }

  function injectStyles() {
    if (document.getElementById("djCompatProStyle")) return;
    var st = document.createElement("style");
    st.id = "djCompatProStyle";
    st.textContent =
      ".djcp-divider{display:flex;align-items:center;gap:10px;margin:26px 0 12px;font-size:11.5px;font-weight:900;letter-spacing:.06em;color:#fcd34d}" +
      ".djcp-divider::before,.djcp-divider::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(245,195,106,.65),transparent)}" +
      ".djcp-box{margin:20px 0;padding:22px 18px;border-radius:20px;background:linear-gradient(160deg,#1a132b 0%,#100c1c 100%);border:1.5px solid rgba(245,195,106,.45);box-shadow:0 16px 36px rgba(0,0,0,.45);color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Pretendard,sans-serif;text-align:left;word-break:keep-all;position:relative}" +
      ".djcp-box.is-premium{background:linear-gradient(160deg,#1f1609 0%,#140f1d 55%,#0c0a14 100%);border:2px solid #f5c36a;box-shadow:0 0 0 3px rgba(245,195,106,.16),0 20px 44px rgba(0,0,0,.55)}" +
      ".djcp-prem-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:-22px -18px 16px;padding:11px 18px;border-radius:18px 18px 0 0;background:linear-gradient(90deg,#f5c36a 0%,#d99b26 100%);color:#191104;font-size:12px;font-weight:900}" +
      ".djcp-kicker{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:900;color:#fcd34d;background:rgba(245,195,106,.14);border:1px solid rgba(245,195,106,.35);padding:3px 10px;border-radius:999px;margin-bottom:8px}" +
      ".djcp-h{margin:0 0 6px;font-size:19px;font-weight:900;color:#fff;line-height:1.35}" +
      ".djcp-sub{margin:0 0 14px;font-size:13px;color:#a1a1aa;line-height:1.55}" +
      ".djcp-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:14px}" +
      ".djcp-type{padding:7px 4px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#d4d4d8;font-size:12px;font-weight:800;cursor:pointer;transition:all .15s}" +
      ".djcp-type.on{background:#f5c36a;color:#140e06;border-color:#f5c36a}" +
      ".djcp-scorebar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:14px;background:rgba(245,195,106,.1);border:1px solid rgba(245,195,106,.3);margin-bottom:14px}" +
      ".djcp-scorebar strong{font-size:15px;color:#fff}" +
      ".djcp-scorebar em{font-style:normal;font-size:20px;font-weight:900;color:#fcd34d}" +
      ".djcp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}" +
      ".djcp-tab{padding:7px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#d4d4d8;font-size:12px;font-weight:800;cursor:pointer}" +
      ".djcp-tab.on{background:#fff;color:#111;border-color:#fff}" +
      ".djcp-panel{position:relative;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);padding:15px}" +
      ".djcp-blur{filter:blur(5px);user-select:none;pointer-events:none;opacity:.55}" +
      ".djcp-lock{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;background:radial-gradient(circle,rgba(16,12,28,.82) 0%,rgba(16,12,28,.95) 100%);border-radius:14px}" +
      ".djcp-lock-title{font-size:15px;font-weight:900;color:#fff}" +
      ".djcp-lock-desc{font-size:12px;color:#d4d4d8;line-height:1.5;max-width:360px}" +
      ".djcp-price-row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;width:100%;max-width:440px}" +
      ".djcp-btn{flex:1;min-width:165px;padding:11px 14px;border-radius:12px;border:none;font-size:13px;font-weight:900;cursor:pointer;text-align:center}" +
      ".djcp-btn.member{background:linear-gradient(135deg,#f7cf73,#eab346);color:#181107;box-shadow:0 8px 20px rgba(234,179,70,.3)}" +
      ".djcp-btn.guest{background:rgba(255,255,255,.1);color:#f4f4f5;border:1px solid rgba(255,255,255,.2)}" +
      ".djcp-list{margin:10px 0 0;padding-left:18px;font-size:13px;line-height:1.65;color:#e4e4e7}" +
      ".djcp-next{margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(56,189,248,.1);border:1px solid rgba(56,189,248,.3);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}" +
      ".djcp-next-btn{padding:8px 13px;border-radius:10px;border:none;background:#38bdf8;color:#082f49;font-size:12px;font-weight:900;cursor:pointer}";
    document.head.appendChild(st);
  }

  function renderWidget() {
    var resultScreen = document.getElementById("screenResult");
    var startScreen = document.getElementById("screenStart");
    var resultVisible = resultScreen && !resultScreen.classList.contains("hidden");

    // 결제 해금된 상태에서 시작 화면에 머물러 있다면:
    // 1) 이전 본인 결과가 저장되어 있으면 즉시 결과 화면으로 복원
    // 2) 아직 50문항을 풀지 않았더라도 결제한 멀티 궁합을 시작 화면에서 바로 쓸 수 있게 표시
    if (!resultVisible) {
      if (!unlocked) return;
      try {
        var lastCode = localStorage.getItem("duckji_mbti_last_code");
        if (lastCode && window.__saju && typeof window.__saju.openOwnResult === "function") {
          if (window.__saju.openOwnResult(lastCode)) {
            resultVisible = true;
          }
        }
      } catch (_) {}
    }

    var mountRoot = resultVisible ? resultScreen : startScreen;
    if (!mountRoot) return;
    injectStyles();

    var myMbti = detectMyMbti();
    if (resultVisible) saveMbtiRecordIfMember(myMbti);
    var rep = buildMultiReport(myMbti, partnerType);

    var host = document.getElementById("djCompatProHost");
    if (!host) {
      host = document.createElement("section");
      host.id = "djCompatProHost";
      host.className = "djcp-box";
      if (resultVisible) {
        var anchor = document.getElementById("resLove") || document.getElementById("resCompat") || resultScreen.firstChild;
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
        else resultScreen.appendChild(host);
      } else {
        mountRoot.insertBefore(host, mountRoot.firstChild);
      }
    } else if (host.parentNode !== mountRoot && !resultVisible) {
      mountRoot.insertBefore(host, mountRoot.firstChild);
    }

    var tabContentHtml = "";
    if (activeTab === "personality") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:14px;font-weight:800;color:#fcd34d'>성격·대화 궁합 " + rep.personality.score + "점</p>" +
        "<p style='margin:0;font-size:13px;line-height:1.65'>" + rep.personality.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.personality.triggers.map(function (x) { return "<li>갈등 포인트: " + x + "</li>"; }).join("") + "</ul>" +
        "<p style='margin:10px 0 0;font-size:12.5px;color:#fde68a;font-weight:700'>" + rep.personality.script + "</p>";
    } else if (activeTab === "work") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:14px;font-weight:800;color:#38bdf8'>업무·파트너 궁합 " + rep.work.score + "점</p>" +
        "<p style='margin:0;font-size:13px;line-height:1.65'>" + rep.work.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.work.roles.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else if (activeTab === "love") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:14px;font-weight:800;color:#f472b6'>연애·감정 궁합 " + rep.love.score + "점</p>" +
        "<p style='margin:0;font-size:13px;line-height:1.65'>" + rep.love.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.love.points.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else if (activeTab === "intimacy") {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:14px;font-weight:800;color:#fb7185'>연인 속궁합 · 무드 텐션 " + rep.intimacy.score + "점</p>" +
        "<p style='margin:0;font-size:13px;line-height:1.65'>" + rep.intimacy.summary + "</p>" +
        "<ul class='djcp-list'>" + rep.intimacy.points.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    } else {
      tabContentHtml =
        "<p style='margin:0 0 8px;font-size:14px;font-weight:800;color:#fcd34d'>" + myMbti + "와 최고의 궁합 TOP 3 & 주의 유형</p>" +
        "<ul class='djcp-list'>" +
        rep.best3.map(function (b, idx) { return "<li><b>BEST " + (idx + 1) + " · " + b.type + "</b> (" + b.score + "점) — 에너지·대화 시너지 최상</li>"; }).join("") +
        rep.worst2.map(function (w) { return "<li><b>주의 · " + w.type + "</b> (" + w.score + "점) — 소통 방식 조율 필요</li>"; }).join("") +
        "</ul>";
    }

    host.className = "djcp-box" + (unlocked ? " is-premium" : "");
    host.innerHTML =
      (unlocked
        ? "<div class='djcp-prem-bar'><span>👑 PREMIUM UNLOCKED · 유료 결제 전용 영역</span><span>✓ 평생 무제한 열람 가능</span></div>"
        : "") +
      "<div class='djcp-kicker'>" + (unlocked ? "✨ 결제 전용 심층 멀티 궁합 리포트 (무료 결과와 별도 제공)" : "💘 2인 정밀 멀티 궁합 · 나와 맞는 MBTI 분석") + "</div>" +
      "<h3 class='djcp-h'>" + myMbti + " × 상대방 멀티 궁합 리포트</h3>" +
      (!resultVisible
        ? "<p class='djcp-sub'>결제가 완료되어 50문항을 다시 풀지 않아도 아래에서 <b>내 MBTI와 상대방 MBTI</b>를 골라 4대 멀티 궁합을 바로 보실 수 있습니다.</p>" +
          "<div style='margin-bottom:8px;font-size:11.5px;font-weight:800;color:#38bdf8'>내 MBTI 선택:</div>" +
          "<div class='djcp-grid'>" +
          TYPES.map(function (t) {
            return "<button type='button' class='djcp-type" + (t === myMbti ? " on" : "") + "' data-me='" + t + "'>" + t + "</button>";
          }).join("") +
          "</div>" +
          "<div style='margin-bottom:8px;font-size:11.5px;font-weight:800;color:#fcd34d'>상대방 MBTI 선택:</div>"
        : "<p class='djcp-sub'>연인·썸·동료·친구의 MBTI를 선택하면 <b>성격 · 업무 · 연애 · 속궁합 · 16유형 베스트 매칭</b>까지 한 번에 분석합니다.</p>") +
      "<div class='djcp-grid'>" +
      TYPES.map(function (t) {
        return "<button type='button' class='djcp-type" + (t === partnerType ? " on" : "") + "' data-pt='" + t + "'>" + t + "</button>";
      }).join("") +
      "</div>" +
      "<div class='djcp-scorebar'><span><strong>" + myMbti + " ♥ " + partnerType + "</strong> 기본 종합 케미 (무료)</span><em>" + rep.total + "점</em></div>" +
      "<div class='djcp-tabs'>" +
      [
        ["personality", "성격·대화"],
        ["work", "업무·협업"],
        ["love", "연애·감정"],
        ["intimacy", "🔥 연인 속궁합"],
        ["ranking", "⭐ 베스트 MBTI"]
      ].map(function (tb) {
        return "<button type='button' class='djcp-tab" + (activeTab === tb[0] ? " on" : "") + "' data-tb='" + tb[0] + "'>" + tb[1] + "</button>";
      }).join("") +
      "</div>" +
      "<div class='djcp-panel'>" +
      "<div class='" + (unlocked ? "" : "djcp-blur") + "'>" + tabContentHtml + "</div>" +
      (unlocked
        ? ""
        : "<div class='djcp-lock'>" +
          "<div class='djcp-lock-title'>🔒 4대 멀티 궁합 + 16유형 베스트 매칭 잠금</div>" +
          "<div class='djcp-lock-desc'>1회 결제로 성격·업무·연애·연인 속궁합과 나와 맞는 MBTI 전체 순위를 무제한 조회하세요.</div>" +
          "<div class='djcp-price-row'>" +
          "<button type='button' class='djcp-btn member' id='djcpPayMember'>회원가 4,900원 열기<br/><span style='font-size:10.5px;font-weight:700'>2,000원 할인 · 평생 DB 보관</span></button>" +
          "<button type='button' class='djcp-btn guest' id='djcpPayGuest'>비회원 바로 결제 6,900원<br/><span style='font-size:10.5px;font-weight:600'>로그인 없이 즉시 열람</span></button>" +
          "</div>" +
          "<button type='button' id='djcpLoginHint' style='background:none;border:none;color:#fcd34d;font-size:11.5px;font-weight:700;cursor:pointer;text-decoration:underline'>10초 회원가입하면 게임 랭킹·일정 북마크·내 덕룸까지 무료!</button>" +
          "</div>") +
      "</div>" +
      "<div class='djcp-next'>" +
      "<span style='font-size:12.5px;color:#e0f2fe'><b>다음 단계:</b> 내 생년월일로 <b>심층 사주풀이(무료 맛보기)</b>까지 이어서 볼까요?</span>" +
      "<button type='button' class='djcp-next-btn' id='djcpGoSaju'>심층 사주풀이 바로가기 →</button>" +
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
        renderWidget();
      });
    });
    host.querySelectorAll("[data-tb]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-tb") || "personality";
        renderWidget();
      });
    });
    var payM = document.getElementById("djcpPayMember");
    if (payM) payM.addEventListener("click", function () { openParentPay("mbti_compat"); });
    var payG = document.getElementById("djcpPayGuest");
    if (payG) payG.addEventListener("click", function () { openParentPay("mbti_compat"); });
    var loginH = document.getElementById("djcpLoginHint");
    if (loginH) loginH.addEventListener("click", openParentLogin);
    var goS = document.getElementById("djcpGoSaju");
    if (goS) goS.addEventListener("click", function () { navigateParent("/saju/"); });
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
