(function () {
  if (window.__DUCKJI_SAJU_COMMERCE) return;
  window.__DUCKJI_SAJU_COMMERCE = true;

  var API_BASE = "https://api.duckji.com/api/users/me/points/payments";
  var isTiktokMode = (function () {
    try { return new URLSearchParams(window.location.search).get("mode") === "tiktok"; } catch (_) { return false; }
  })();
  var unlockedDeep = false;
  var unlockedSamhap = false;
  var savedKey = "";

  var samhapState = {
    nose: "콧대·콧방울 탄탄 (재물궁 강함)",
    eyes: "또렷하고 맑음 (통찰·인연운)",
    moneyLine: "선명하게 상승 (재물 축적형)",
    heartLine: "깊고 뻗어있음 (진심·헌신형)"
  };

  function openParentPay(product) {
    try {
      var bEl = document.getElementById("birthInput");
      var tEl = document.getElementById("timeInput");
      if (bEl && bEl.value) {
        localStorage.setItem("duckji_saju_last_input", JSON.stringify({
          birth: bEl.value,
          time: tEl ? tEl.value : "-1"
        }));
      }
    } catch (_) {}
    var msg = { type: "DUCKJI_OPEN_PAY", product: product, next: "/play/saju-deep/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/mypage/charge/?product=" + encodeURIComponent(product) + "&next=" + encodeURIComponent("/play/saju-deep/");
    }
  }

  function openParentLogin() {
    var msg = { type: "DUCKJI_OPEN_LOGIN", next: "/play/saju-deep/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/login/?next=" + encodeURIComponent("/play/saju-deep/");
    }
  }

  function navigateParent(href) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "DUCKJI_NAVIGATE", href: href }, window.location.origin);
    } else {
      window.location.href = href;
    }
  }

  function applyUnlockToPage() {
    var loggedIn = isLocalLoggedIn();
    var paid = unlockedDeep || unlockedSamhap;

    // 0. 바디 상태 클래스 적용 (renderAll 재렌더링 시에도 CSS 레벨에서 즉시 잠금 유지)
    try {
      document.body.classList.toggle("djsc-paid-member", paid);
      document.body.classList.toggle("djsc-free-member", !paid && loggedIn);
      document.body.classList.toggle("djsc-guest", !paid && !loggedIn);
    } catch (_) {}

    // 0-1. 진입 동선 최적화: 명식 입력 패널(#birthInput 포함 섹션)을 사전질문 즉답·직구짤보다 위쪽 최상단으로 이동
    try {
      var bIn = document.getElementById("birthInput");
      var inputSec = bIn && bIn.closest ? bIn.closest("section, .panel, .card, form") : null;
      var qAns = document.getElementById("djQAnsCard");
      var hkCard = document.getElementById("djHkViralCard");
      var firstTop = qAns || hkCard;
      if (inputSec && firstTop && inputSec.parentNode === firstTop.parentNode) {
        if (firstTop.compareDocumentPosition(inputSec) & Node.DOCUMENT_POSITION_FOLLOWING) {
          firstTop.parentNode.insertBefore(inputSec, firstTop);
        }
      }
    } catch (_) {}

    // 1. 시그니처 8챕터 봉인 제어 (기본 잠금, 서버 검증된 결제 회원만 해제)
    try {
      if (typeof window.__setSajuSeal === "function") {
        window.__setSajuSeal(!paid);
      }
    } catch (_) {}

    // 2. 3단계 엄격 게이팅:
    // - 비회원: 원국 8글자 + CH 01 핵심 30%만 공개 (사전질문 즉답·CH 01 하단·CH 02·감정실·대운·총평 모두 완전 가림 + 10초 무료 가입 유도)
    // - 무료회원: 사전질문 즉답 + CH 01~02 + 감정실 + 대운 흐름 무료 해금 / CH 03~08 + 총평은 유료 잠금
    // - 결제회원: 전체 해금
    try {
      // 사전 질문 즉답 (#mxFocus): 비회원은 가림, 회원/결제회원은 복원
      var focusEl = document.getElementById("mxFocus");
      if (focusEl) {
        if (!loggedIn && !paid) {
          focusEl.style.display = "none";
        } else if (focusEl.innerHTML && focusEl.innerHTML.trim()) {
          focusEl.style.display = "";
        }
      }

      // CH 01 (30% 미리보기 제한) & CH 02 (비회원 가입 잠금)
      var ch1 = document.querySelector('#masterChapters .mx-chapter[data-ch="1"]');
      if (ch1) {
        var oldCh1Gate = ch1.querySelector(".djsc-ch1-gate");
        if (oldCh1Gate) oldCh1Gate.remove();
        if (!loggedIn && !paid) {
          ch1.style.position = "relative";
          ch1.style.maxHeight = "380px";
          ch1.style.overflow = "hidden";
          var g1 = document.createElement("div");
          g1.className = "djsc-ch1-gate";
          g1.style.cssText =
            "position:absolute;left:0;right:0;bottom:0;height:210px;z-index:12;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:10px;padding:20px 16px;text-align:center;background:linear-gradient(180deg,rgba(14,11,22,0) 0%,rgba(14,11,22,.92) 45%,rgba(14,11,22,.99) 100%);color:#fff";
          g1.innerHTML =
            "<div style='font-size:14.5px;font-weight:900;color:#fcd34d'>🔒 CH 01 나머지 70% + CH 02 + 아홉 개의 감정실 무료 열람</div>" +
            "<p style='margin:0;font-size:12px;color:#cbd5e1;max-width:340px;line-height:1.5'>10초 무료 회원가입하시면 내 고민 즉답과 핵심 감정실·대운 흐름이 바로 열립니다.</p>" +
            "<button type='button' class='djsc-btn gold' style='max-width:260px'>10초 무료 가입하고 계속 읽기 →</button>";
          g1.querySelector("button").addEventListener("click", openParentLogin);
          ch1.appendChild(g1);
        } else {
          ch1.style.maxHeight = "";
          ch1.style.overflow = "";
        }
      }

      var ch2 = document.querySelector('#masterChapters .mx-chapter[data-ch="2"]');
      if (ch2) {
        var oldCh2Gate = ch2.querySelector(".djsc-ch2-gate");
        if (oldCh2Gate) oldCh2Gate.remove();
        if (!loggedIn && !paid) {
          ch2.style.position = "relative";
          ch2.style.maxHeight = "260px";
          ch2.style.overflow = "hidden";
          var g2 = document.createElement("div");
          g2.className = "djsc-ch2-gate";
          g2.style.cssText =
            "position:absolute;inset:0;z-index:12;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;text-align:center;background:rgba(12,10,20,.95);color:#fff;border-radius:14px";
          g2.innerHTML =
            "<div style='font-size:15px;font-weight:900;color:#fcd34d'>🔒 CH 02 · 무료 회원 전용 구간</div>" +
            "<p style='margin:0;font-size:12.5px;color:#cbd5e1;max-width:320px'>10초 무료 가입 후 바로 무료로 이어보실 수 있습니다.</p>" +
            "<button type='button' class='djsc-btn gold' style='max-width:240px'>10초 무료 가입하기 →</button>";
          g2.querySelector("button").addEventListener("click", openParentLogin);
          ch2.appendChild(g2);
        } else {
          ch2.style.maxHeight = "";
          ch2.style.overflow = "";
        }
      }

      var panels = document.querySelectorAll("section.panel");
      // 아홉 개의 감정실, 대운·세운의 흐름, 덕지·덕순 최종 총평 — 내용 누수 ZERO (maxHeight + overflow:hidden + 95% 다크 쉴드)
      panels.forEach(function (sec) {
        var txt = (sec.querySelector("h2") && sec.querySelector("h2").textContent) || "";
        var isGrid = txt.indexOf("아홉 개의 감정실") !== -1;
        var isFlow = txt.indexOf("대운") !== -1;
        var isEssay = txt.indexOf("총평") !== -1;
        if (!isGrid && !isFlow && !isEssay) return;

        var oldGate = sec.querySelector(".djsc-panel-gate");
        if (oldGate) oldGate.remove();
        sec.style.position = "relative";

        if (paid) {
          sec.classList.remove("djsc-locked-panel");
          sec.style.maxHeight = "";
          sec.style.minHeight = "";
          sec.style.overflow = "";
          Array.prototype.forEach.call(sec.children, function (ch) {
            ch.style.filter = "";
            ch.style.opacity = "";
            ch.style.pointerEvents = "";
            ch.style.userSelect = "";
          });
          return;
        }

        var needLogin = !loggedIn && (isGrid || isFlow || isEssay);
        var needPay = loggedIn && isEssay;

        if (needLogin || needPay) {
          sec.classList.add("djsc-locked-panel");
          var gate = document.createElement("div");
          gate.className = "djsc-panel-gate";
          gate.style.cssText =
            "position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;text-align:center;background:rgba(11,9,18,.95);border-radius:16px;color:#fff";
          gate.innerHTML = needLogin
            ? "<div style='font-size:15px;font-weight:900;color:#fcd34d'>🔒 " + txt + " — 무료 회원가입 시 즉시 공개</div>" +
              "<p style='margin:0;font-size:12.5px;color:#cbd5e1;max-width:340px;line-height:1.55'>10초 무료 가입하시면 <b>사전 질문 즉답 · 아홉 개의 감정실 · 대운 흐름</b>이 무료로 열리고, 유료 사주도 <b>" + (isTiktokMode ? "틱톡 크리에이터 특별가(9,900원)" : "회원 할인가(19,800원)") + "</b>가 적용됩니다.</p>" +
              "<button type='button' class='djsc-btn gold' style='max-width:260px' data-gate-act='login'>10초 무료 가입하고 바로 열기 →</button>"
            : "<div style='font-size:15px;font-weight:900;color:#fcd34d'>👑 심층 사주풀이 결제 전용 최종 총평</div>" +
              "<p style='margin:0;font-size:12.5px;color:#cbd5e1;max-width:340px;line-height:1.55'>CH 03~08 여섯 장과 덕지·덕순 최종 총평을 한 번에 열람하실 수 있습니다.</p>" +
              "<button type='button' class='djsc-btn gold' style='max-width:260px' data-gate-act='pay'>" + (isTiktokMode ? "틱톡 특별가 9,900원으로 전체 해금 →" : "회원가 19,800원으로 전체 해금 →") + "</button>";
          gate.querySelector("button").addEventListener("click", function () {
            if (needLogin) openParentLogin();
            else openParentPay(isTiktokMode ? "tiktok_saju" : "saju_deep");
          });
          sec.appendChild(gate);
        } else {
          sec.classList.remove("djsc-locked-panel");
          sec.style.maxHeight = "";
          sec.style.minHeight = "";
          sec.style.overflow = "";
        }
      });
    } catch (_) {}

    if (paid) {
      try {
        localStorage.setItem("dy_final_unlock", "1");
        localStorage.setItem("duckji_saju_unlocked", "1");
        document.querySelectorAll(".seal-card").forEach(function (el) {
          el.style.display = "none";
        });
        document.querySelectorAll(".sealed, .is-sealed").forEach(function (el) {
          el.classList.remove("sealed", "is-sealed");
          el.classList.add("djsc-unlocked-ch");
        });
        var chWrap = document.getElementById("masterChapters");
        if (chWrap) {
          chWrap.querySelectorAll("section, article, .chap, .ch-card").forEach(function (card, idx) {
            if (idx >= 2 && !card.classList.contains("djsc-unlocked-ch")) {
              card.classList.add("djsc-unlocked-ch");
            }
          });
        }
        var sticky = document.getElementById("djSajuStickyCta");
        if (sticky) sticky.remove();
      } catch (_) {}
    }
  }

  function isLocalLoggedIn() {
    try {
      var raw = localStorage.getItem("dukji_user");
      if (!raw || raw === "null" || raw === "undefined") return false;
      var u = JSON.parse(raw);
      return Boolean(u && (u.id || u.email || u.nickname));
    } catch (_) {
      return false;
    }
  }

  function checkUnlocks(cb) {
    unlockedDeep = false;
    unlockedSamhap = false;
    var params = new URLSearchParams(window.location.search);
    var urlToken = params.get("unlock") || "";
    var loggedIn = isLocalLoggedIn();
    var tokens = [];
    if (urlToken) tokens.push(urlToken);

    if (loggedIn) {
      try {
        var saved = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
        ["saju_samhap", "saju_samhap_upgrade", "saju_deep", "tiktok_saju", "saju_extra_person"].forEach(function (k) {
          if (saved[k] && saved[k].token && tokens.indexOf(saved[k].token) === -1) {
            tokens.push(saved[k].token);
          }
        });
      } catch (_) {}
    } else {
      // 비회원은 URL ?unlock= 또는 현재 탭 세션(sessionStorage) 결제 토큰만 허용 (과거 localStorage 잔존 토큰으로 유료 노출 원천 차단)
      try {
        if (urlToken) {
          sessionStorage.setItem("duckji_guest_unlock_token", urlToken);
        } else {
          var sessTok = sessionStorage.getItem("duckji_guest_unlock_token") || "";
          if (sessTok && tokens.indexOf(sessTok) === -1) tokens.push(sessTok);
        }
      } catch (_) {}
    }

    if (!loggedIn && tokens.length === 0) {
      try {
        localStorage.removeItem("dy_final_unlock");
        localStorage.removeItem("duckji_saju_unlocked");
        // 로그아웃 상태에서는 비회원 토큰(isGuest:true) 외 잔존 회원 토큰 정리
        var st = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
        var changed = false;
        Object.keys(st).forEach(function (k) {
          if (!st[k] || st[k].isGuest !== true) { delete st[k]; changed = true; }
        });
        if (changed) localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(st));
      } catch (_) {}
      applyUnlockToPage();
      if (cb) cb();
      return;
    }

    var reqs = [];
    if (loggedIn) {
      reqs.push(
        fetch(API_BASE + "/fortune/unlocks", { credentials: "include" })
          .then(function (r) { return r.json(); })
          .catch(function () { return null; })
      );
    }
    tokens.forEach(function (tok) {
      reqs.push(
        fetch(API_BASE + "/fortune/unlocks?token=" + encodeURIComponent(tok), { credentials: "include" })
          .then(function (r) { return r.json(); })
          .catch(function () { return null; })
      );
    });

    Promise.all(reqs)
      .then(function (results) {
        results.forEach(function (d) {
          if (d && d.ok && Array.isArray(d.unlocks)) {
            for (var i = 0; i < d.unlocks.length; i++) {
              var code = d.unlocks[i].product_code;
              var tok = d.unlocks[i].unlock_token;
              if (code === "saju_deep" || code === "saju_extra_person" || code === "tiktok_saju") unlockedDeep = true;
              if (code === "saju_samhap" || code === "saju_samhap_upgrade") {
                unlockedSamhap = true;
                unlockedDeep = true;
              }
              if (code === "saju_deep" || code === "tiktok_saju" || code === "saju_samhap" || code === "saju_samhap_upgrade" || code === "saju_extra_person") {
                try {
                  var cur = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
                  cur[code] = { token: tok, unlockedAt: Date.now(), isGuest: !loggedIn };
                  localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(cur));
                  if (!loggedIn && tok) sessionStorage.setItem("duckji_guest_saju_token", tok);
                } catch (_) {}
              }
            }
          }
        });
        if (!unlockedDeep && !unlockedSamhap) {
          try {
            localStorage.removeItem("dy_final_unlock");
            localStorage.removeItem("duckji_saju_unlocked");
          } catch (_) {}
        }
        if (urlToken && loggedIn) {
          fetch(API_BASE + "/fortune/claim", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ unlockToken: urlToken })
          }).catch(function () {});
        }
      })
      .catch(function () {})
      .finally(function () {
        applyUnlockToPage();
        if (cb) cb();
      });
  }

  function saveSajuRecordIfMember() {
    try {
      var birthEl = document.getElementById("birthInput");
      if (!birthEl || !birthEl.value) return;
      var an = typeof currentAnalysis !== "undefined" ? currentAnalysis : null;
      var yongsin = an && an.yongsin ? String(typeof an.yongsin === "object" ? (an.yongsin.el || an.yongsin.name || "") : an.yongsin) : "";
      var key = birthEl.value + "|" + yongsin;
      if (key === savedKey) return;
      savedKey = key;
      try {
        localStorage.setItem("duckji_my_yongsin", yongsin || "수");
        if (window.__djUserSubmittedBirth === true && birthEl.value !== "1995-05-15" && birthEl.value !== "1992-05-14" && typeof currentSaju !== "undefined" && currentSaju && currentSaju.day && an) {
          var ds = Number(currentSaju.day.stem);
          var STEMS = ["갑(甲)목", "을(乙)목", "병(丙)화", "정(丁)화", "무(戊)토", "기(己)토", "경(庚)금", "신(辛)금", "임(壬)수", "계(癸)수"];
          localStorage.setItem("duckji_saju_real_profile", JSON.stringify({
            birth: birthEl.value,
            userSubmitted: true,
            dayStemIdx: ds,
            dayStemName: STEMS[ds] || "",
            isYang: ds % 2 === 0,
            tgCounts: an.tgCounts || {},
            gyeok: String(an.gyeok || ""),
            strength: String(an.strength || ""),
            yongsin: yongsin || "",
            verified: Boolean(an._duckjiApiVerified)
          }));
        }
      } catch (_) {}
      fetch(API_BASE + "/fortune/records", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: unlockedSamhap ? "samhap" : "saju",
          title: "심층 사주풀이 (" + birthEl.value + ")",
          summary: "용신: " + (yongsin || "분석 완료"),
          yongsin: yongsin,
          weakElement: yongsin,
          payload: { birth: birthEl.value, yongsin: yongsin }
        })
      }).catch(function () {});
    } catch (_) {}
  }

  function injectStyles() {
    if (document.getElementById("djSajuComStyle")) return;
    var st = document.createElement("style");
    st.id = "djSajuComStyle";
    st.textContent =
      ".djsc-wrap{margin:26px 0;padding:24px 20px;border-radius:22px;background:linear-gradient(165deg,#18121f 0%,#0f0b15 100%);border:1.5px solid rgba(245,195,106,.5);box-shadow:0 18px 42px rgba(0,0,0,.5);color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Pretendard,sans-serif;word-break:keep-all}" +
      "body.djsc-guest #masterChapters .mx-chapter[data-ch='1']{max-height:360px !important;overflow:hidden !important;position:relative !important}" +
      "body.djsc-guest #masterChapters .mx-chapter[data-ch='1'] > *:nth-child(n+5):not(.djsc-ch1-gate){filter:blur(9px) !important;opacity:.14 !important;pointer-events:none !important;user-select:none !important}" +
      "body.djsc-guest #masterChapters .mx-chapter[data-ch='2']{max-height:220px !important;overflow:hidden !important;position:relative !important}" +
      "body.djsc-guest .djsc-locked-panel,body.djsc-free-member .djsc-locked-panel{max-height:220px !important;min-height:210px !important;overflow:hidden !important;position:relative !important}" +
      "body.djsc-guest .djsc-locked-panel > *:not(.djsc-panel-gate),body.djsc-free-member .djsc-locked-panel > *:not(.djsc-panel-gate){filter:blur(12px) !important;opacity:.05 !important;pointer-events:none !important;user-select:none !important}" +
      "body.djsc-paid-member .djsc-locked-panel{max-height:none !important;min-height:0 !important;overflow:visible !important}" +
      "body.djsc-paid-member .djsc-locked-panel > *{filter:none !important;opacity:1 !important;pointer-events:auto !important;user-select:auto !important}" +
      "body.djsc-paid-member .djsc-panel-gate,body.djsc-paid-member .djsc-ch1-gate,body.djsc-paid-member .djsc-ch2-gate{display:none !important}" +
      "#masterChapters .mx-chapter[hidden],#masterChapters .mx-chapter:not(.is-active){display:none !important}" +
      ".djsc-wrap.is-premium{background:linear-gradient(165deg,#20170a 0%,#140f1d 55%,#0c0a14 100%);border:2px solid #f5c36a;box-shadow:0 0 0 3px rgba(245,195,106,.16),0 22px 48px rgba(0,0,0,.6)}" +
      ".djsc-prem-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:-24px -20px 18px;padding:12px 20px;border-radius:20px 20px 0 0;background:linear-gradient(90deg,#f7d176 0%,#d99b26 100%);color:#191104;font-size:12.5px;font-weight:900}" +
      ".djsc-unlocked-ch{border-left:4px solid #f5c36a !important;box-shadow:inset 0 0 0 1px rgba(245,195,106,.28) !important}" +
      ".djsc-kicker{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:rgba(245,195,106,.14);border:1px solid rgba(245,195,106,.35);color:#fcd34d;font-size:11.5px;font-weight:900;margin-bottom:10px}" +
      ".djsc-h{margin:0 0 6px;font-size:21px;font-weight:900;color:#fff;line-height:1.35;letter-spacing:-.02em}" +
      ".djsc-sub{margin:0 0 16px;font-size:13.5px;color:#cbd5e1;line-height:1.65}" +
      ".djsc-anchor{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:12px;color:#a1a1aa;margin-bottom:16px}" +
      ".djsc-anchor b{color:#fcd34d}" +
      ".djsc-tiers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}" +
      "@media(max-width:640px){.djsc-tiers{grid-template-columns:1fr}}" +
      ".djsc-tier{border-radius:18px;padding:18px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.035);display:flex;flex-direction:column;justify-content:space-between;gap:14px}" +
      ".djsc-tier.best{border-color:rgba(245,195,106,.85);background:linear-gradient(160deg,rgba(245,195,106,.14),rgba(168,85,247,.08));box-shadow:0 12px 30px rgba(245,195,106,.12)}" +
      ".djsc-badge{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:900;background:#f5c36a;color:#171005;margin-bottom:8px}" +
      ".djsc-tier h4{margin:0 0 8px;font-size:17px;font-weight:900;color:#fff;line-height:1.35}" +
      ".djsc-ul{margin:0;padding-left:17px;font-size:13px;line-height:1.7;color:#e4e4e7}" +
      ".djsc-price{padding:12px 14px;border-radius:12px;background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.08)}" +
      ".djsc-price .mem{font-size:20px;font-weight:900;color:#fcd34d;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}" +
      ".djsc-price .mem s{font-size:13px;color:#71717a;font-weight:600}" +
      ".djsc-price .gst{font-size:11.5px;color:#94a3b8;margin-top:3px}" +
      ".djsc-btn{width:100%;padding:13px 14px;border-radius:13px;border:none;font-size:14px;font-weight:900;cursor:pointer;text-align:center;transition:transform .12s}" +
      ".djsc-btn:active{transform:scale(.98)}" +
      ".djsc-btn.gold{background:linear-gradient(135deg,#f8d479 0%,#e5a62d 100%);color:#191104;box-shadow:0 10px 24px rgba(229,166,45,.34)}" +
      ".djsc-btn.sub{background:#fff;color:#0f172a}" +
      ".djsc-trust{margin-top:14px;display:flex;gap:12px;flex-wrap:wrap;justify-content:center;font-size:11.5px;color:#94a3b8}" +
      ".djsc-samhap{margin-top:18px;padding:18px;border-radius:18px;background:rgba(12,10,20,.88);border:1px solid rgba(245,195,106,.35)}" +
      ".djsc-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}" +
      "@media(max-width:640px){.djsc-form-grid{grid-template-columns:1fr}}" +
      ".djsc-field{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:700;color:#d4d4d8}" +
      ".djsc-field select,.djsc-field input[type=file]{padding:9px 10px;border-radius:10px;background:#18181b;border:1px solid #3f3f46;color:#fff;font-size:12.5px}" +
      ".djsc-syn{margin-top:14px;padding:16px;border-radius:14px;background:rgba(245,195,106,.08);border:1px solid rgba(245,195,106,.4);font-size:13.5px;line-height:1.75;color:#f4f4f5}" +
      ".djsc-sticky{position:fixed;left:12px;right:12px;bottom:12px;z-index:999;max-width:560px;margin:0 auto;padding:10px 12px;border-radius:16px;background:rgba(15,12,24,.95);backdrop-filter:blur(12px);border:1.5px solid rgba(245,195,106,.65);box-shadow:0 12px 32px rgba(0,0,0,.65);display:flex;align-items:center;justify-content:space-between;gap:10px}" +
      ".djsc-sticky-tx{font-size:12px;color:#e4e4e7;line-height:1.35}.djsc-sticky-tx b{color:#fcd34d;display:block;font-size:13px}" +
      ".djsc-sticky-btn{padding:10px 14px;border-radius:11px;border:none;background:linear-gradient(135deg,#f8d479,#e5a62d);color:#191104;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}";
    document.head.appendChild(st);
  }

  function mountStickyBar() {
    if (unlockedDeep || unlockedSamhap) return;
    if (document.getElementById("djSajuStickyCta")) return;
    var bar = document.createElement("div");
    bar.id = "djSajuStickyCta";
    bar.className = "djsc-sticky";
    bar.innerHTML =
      "<div class='djsc-sticky-tx'><b>재물 · 연애 · 대운 타이밍 봉인 해제</b>회원가입 시 5,000원 즉시 할인 · 평생 보관</div>" +
      "<button type='button' class='djsc-sticky-btn' id='djStickyGo'>결과 전체 열기 →</button>";
    document.body.appendChild(bar);
    var btn = document.getElementById("djStickyGo");
    if (btn) {
      btn.addEventListener("click", function () {
        var el = document.getElementById("djSajuCommerceHost");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
        else openParentPay("saju_samhap");
      });
    }
  }

  function renderCommerceBox() {
    injectStyles();
    saveSajuRecordIfMember();

    var host = document.getElementById("djSajuCommerceHost");
    if (!host) {
      host = document.createElement("section");
      host.id = "djSajuCommerceHost";
      // 무료 맛보기(원국·CH01) → 회원가입 구간(감정실·대운) → 단일 유료 결제 박스 순서로 배치
      var anchor =
        document.querySelector(".action-bar") ||
        document.querySelector(".atelier") ||
        document.querySelector(".page");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor);
      else document.body.appendChild(host);
    }

    var an = typeof currentAnalysis !== "undefined" ? currentAnalysis : null;
    var yongsin = an && an.yongsin ? String(typeof an.yongsin === "object" ? (an.yongsin.el || an.yongsin.name || "수") : an.yongsin) : "수";

    var samhapSection =
      "<div class='djsc-samhap'>" +
      "<div style='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap'>" +
      "<strong style='font-size:15.5px;color:#fcd34d'>✨ 삼합 올인원 — 사주 × 관상 × 손금 3중 교차 종합 감정</strong>" +
      "<span style='font-size:11.5px;font-weight:800;color:" + (unlockedSamhap ? "#34d399" : "#f59e0b") + "'>" +
      (unlockedSamhap ? "✓ 열람 가능 · 즉시 종합 분석" : "🔒 삼합 올인원 전용") +
      "</span></div>" +
      "<p style='margin:6px 0 0;font-size:13px;color:#cbd5e1;line-height:1.6'>타고난 설계도(<b>사주</b>)에 현재 얼굴의 기운(<b>관상</b>)과 살아온 흔적(<b>손금</b>)을 더해, 세 가지가 동시에 가리키는 가장 확실한 재물·인연 타이밍을 짚어드립니다.</p>" +
      "<div class='djsc-form-grid'>" +
      "<label class='djsc-field'><span>📸 얼굴 관상 사진 (선택)</span><input type='file' accept='image/*' id='djFaceFile' /></label>" +
      "<label class='djsc-field'><span>✋ 손바닥 손금 사진 (선택)</span><input type='file' accept='image/*' id='djPalmFile' /></label>" +
      "<label class='djsc-field'><span>관상 · 재물궁(코) 특징</span><select id='djNoseSel'>" +
      ["콧대·콧방울 탄탄 (재물궁 강함)", "코끝 둥글고 부드러움 (인덕·협업 재물)", "날렵하고 직선형 (전문직·기술 재물)"].map(function (o) {
        return "<option" + (samhapState.nose === o ? " selected" : "") + ">" + o + "</option>";
      }).join("") + "</select></label>" +
      "<label class='djsc-field'><span>관상 · 눈빛·이마 특징</span><select id='djEyesSel'>" +
      ["또렷하고 맑음 (통찰·인연운)", "부드럽고 긴 눈매 (매력·귀인운)", "이마가 넓고 환함 (초년·학업·승진운)"].map(function (o) {
        return "<option" + (samhapState.eyes === o ? " selected" : "") + ">" + o + "</option>";
      }).join("") + "</select></label>" +
      "<label class='djsc-field'><span>손금 · 운명선·재물선</span><select id='djMoneySel'>" +
      ["선명하게 상승 (재물 축적형)", "중반 이후 갈라지며 상승 (후반 대박형)", "얇고 여러 갈래 (다수 수입원·N잡형)"].map(function (o) {
        return "<option" + (samhapState.moneyLine === o ? " selected" : "") + ">" + o + "</option>";
      }).join("") + "</select></label>" +
      "<label class='djsc-field'><span>손금 · 감정선·두뇌선</span><select id='djHeartSel'>" +
      ["깊고 뻗어있음 (진심·헌신형)", "직선적이고 깔끔함 (이성·현실 연애형)", "두뇌선 길고 완만 (전략·브레인형)"].map(function (o) {
        return "<option" + (samhapState.heartLine === o ? " selected" : "") + ">" + o + "</option>";
      }).join("") + "</select></label>" +
      "</div>" +
      (unlockedSamhap
        ? "<div class='djsc-syn'>" +
          "<strong style='color:#fcd34d;font-size:15px'>📜 나만의 삼합(사주·관상·손금) 최종 종합 판정</strong>" +
          "<p style='margin:8px 0 0'><b>1) 세 가지가 일치하는 확실한 무기:</b> 사주의 살리는 기운(<b>" + yongsin + "</b>)과 관상의 <b>" + samhapState.eyes + "</b>, 손금의 <b>" + samhapState.moneyLine + "</b> 흐름이 하나로 맞물려 있습니다. 중요한 선택에서 본인의 첫 판단을 밀어붙일 때 가장 큰 성과가 터집니다.</p>" +
          "<p style='margin:8px 0 0'><b>2) 지금 당장 막아야 할 누수 포인트:</b> 관상 재물궁(<b>" + samhapState.nose + "</b>)과 손금 감정선(<b>" + samhapState.heartLine + "</b>)을 교차해 보면, 가까운 사람에 대한 정 때문에 금전·감정 에너지가 새기 쉬운 구간입니다. 큰 지출·계약은 하루 숙성 후 확정하세요.</p>" +
          "<p style='margin:8px 0 0'><b>3) 즉각적인 개운 처방:</b> 지금 사주에서 가장 필요한 <b>" + yongsin + "</b> 기운을 일상 공간에 채워주면 사주·관상·손금 3축의 흐름이 한 번에 열립니다.</p>" +
          (isTiktokMode ? "" : "<button type='button' id='djGoObjetBtn' class='djsc-btn gold' style='margin-top:12px'>✨ 내 부족 기운(" + yongsin + ") 채우는 개운 오브제 보러가기 →</button>") +
          "</div>"
        : "<button type='button' id='djUnlockSamhapBtn' class='djsc-btn gold'>🔓 삼합 올인원 바로 열기 (회원가 34,800원 · 5,000원 할인)</button>") +
      "</div>";

    host.className = "djsc-wrap" + (unlockedDeep || unlockedSamhap ? " is-premium" : "");
    host.innerHTML =
      (unlockedDeep || unlockedSamhap
        ? "<div class='djsc-prem-bar'><span>👑 PREMIUM · 여기서부터 결제 전용 심층 감정서입니다</span><span>" +
          (unlockedSamhap ? "✓ 삼합 올인원(사주+관상+손금) 열람 중" : "✓ 심층 사주풀이(CH 03~08) 열람 중") +
          "</span></div>"
        : "") +
      "<div class='djsc-kicker'>" +
      (unlockedDeep || unlockedSamhap ? "✨ 무료 기본 분석(CH 01~02)과 구분되는 프리미엄 전용 감정서" : "🔮 무료 맛보기 완료 · 이제 가장 중요한 6개 챕터가 남았습니다") +
      "</div>" +
      "<h3 class='djsc-h'>" + (unlockedDeep ? "나만의 심층 감정서가 모두 열렸습니다" : "돈 · 연애 · 귀인 · 대운 타이밍, 지금 바로 확인하세요") + "</h3>" +
      "<p class='djsc-sub'>원국 8글자와 CH 01~02는 무료로 보여드렸어요. <b>CH 03~08 정밀 사주</b>만 보거나, <b>관상+손금까지 3중 교차 분석</b>하는 삼합 올인원 중 선택해 3초 만에 열람하세요.</p>" +
      (!unlockedDeep
        ? "<div class='djsc-anchor'><span>오프라인 철학관 1회 평균 <s>100,000원</s></span><b>덕지 회원가 최대 65% 절약 · 평생 다시 보기</b></div>"
        : "") +
      "<div class='djsc-tiers'>" +
      "<div class='djsc-tier'>" +
      "<div>" +
      "<span class='djsc-badge' style='background:#38bdf8;color:#082f49'>심층 사주풀이</span>" +
      "<h4>정밀 사주 CH 03~08 전체 열람</h4>" +
      "<ul class='djsc-ul'>" +
      "<li><b>CH 03~06</b> 재물·직업 · 연애·배우자 · 귀인 · 건강</li>" +
      "<li><b>CH 07</b> 향후 10년 대운 &amp; 2026~2027 세운 타이밍</li>" +
      "<li><b>CH 08</b> 내가 남긴 고민에 대한 1:1 맞춤 처방</li>" +
      "</ul></div>" +
      "<div class='djsc-price'><div class='mem'><span>" + (isTiktokMode ? "틱톡 특별가 9,900원" : "회원가 19,800원") + "</span><s>" + (isTiktokMode ? "19,800원" : "24,800원") + "</s></div><div class='gst'>" + (isTiktokMode ? "틱톡 크리에이터 특별가 · 결제 시 틱톡 MBTI SAJU×MBTI 본체 비교도 자동 해제" : "비회원 24,800원 · 회원가입 시 5,000원 즉시 할인") + "</div></div>" +
      "<button type='button' class='djsc-btn sub' id='djBuyDeep'>" + (unlockedDeep ? "✓ 심층 사주풀이 열람 중" : (isTiktokMode ? "틱톡 특별가 9,900원 바로 열기 →" : "심층 사주풀이 바로 열기 →")) + "</button>" +
      (isTiktokMode && unlockedDeep
        ? "<button type='button' class='djsc-btn gold' id='djBackTiktokMbti' style='margin-top:8px'>🧬 틱톡 MBTI로 돌아가서 SAJU×MBTI 본체 보기 →</button>"
        : "") +
      "</div>" +
      "<div class='djsc-tier best'>" +
      "<div>" +
      "<span class='djsc-badge'>👑 가장 많이 선택 · BEST 올인원</span>" +
      "<h4>삼합 올인원 (사주 + 관상 + 손금 종합)</h4>" +
      "<ul class='djsc-ul'>" +
      "<li><b>심층 사주 CH 01~08</b> 전체 포함</li>" +
      "<li><b>얼굴 관상 5관</b> + <b>손바닥 손금 5대선</b> 정밀 분석</li>" +
      "<li><b>사주 × 관상 × 손금 3중 교차 종합 감정서</b></li>" +
      (isTiktokMode ? "" : "<li>내 부족 오행(<b>" + yongsin + "</b>) 맞춤 개운 오브제 처방</li>") +
      "</ul></div>" +
      "<div class='djsc-price'><div class='mem'><span>" + (unlockedDeep && !unlockedSamhap ? "차액 업그레이드 15,000원" : "회원가 34,800원") + "</span><s>" + (unlockedDeep && !unlockedSamhap ? "34,800원" : "39,800원") + "</s></div><div class='gst'>" + (unlockedDeep && !unlockedSamhap ? "심층 사주 보유 회원 전용 · 차액만 내고 관상+손금 추가" : "비회원 39,800원 · 3종 개별 대비 45% 절약") + "</div></div>" +
      "<button type='button' class='djsc-btn gold' id='djBuySamhap'>" + (unlockedSamhap ? "✓ 삼합 올인원 열람 중" : (unlockedDeep ? "차액 15,000원으로 삼합 업그레이드 →" : "삼합 올인원 패키지 바로 열기 →")) + "</button>" +
      "</div>" +
      "</div>" +
      "<div class='djsc-trust'><span>✓ 서버 만세력 정밀 검증</span><span>⚡ 결제 후 3초 즉시 열람</span><span>🔒 한국결제네트웍스 공식 안전결제</span></div>" +
      (unlockedDeep || unlockedSamhap
        ? "<div style='margin-top:14px;padding:14px 16px;border-radius:14px;background:linear-gradient(90deg,rgba(244,114,182,.14),rgba(245,195,106,.12));border:1px solid rgba(244,114,182,.42);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap'>" +
          "<div style='font-size:12.5px;color:#fce7f3;line-height:1.5'><b style='color:#fbcfe8'>💞 결제 회원 전용 50% 혜택</b><br>연인·가족·소중한 사람 1명의 심층 사주도 <b>9,900원(50%↓)</b>에 추가 감정하세요.</div>" +
          "<button type='button' id='djBuyExtraPerson' style='padding:9px 14px;border-radius:10px;border:none;background:#f472b6;color:#190410;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap'>1인 추가권 9,900원 →</button>" +
          "</div>"
        : "") +
      samhapSection;

    var buyDeep = document.getElementById("djBuyDeep");
    if (buyDeep && !unlockedDeep) buyDeep.addEventListener("click", function () { openParentPay(isTiktokMode ? "tiktok_saju" : "saju_deep"); });
    var backTiktokMbti = document.getElementById("djBackTiktokMbti");
    if (backTiktokMbti) backTiktokMbti.addEventListener("click", function () { navigateParent("/play/tiktok-mbti/"); });
    var buySam = document.getElementById("djBuySamhap");
    if (buySam && !unlockedSamhap) buySam.addEventListener("click", function () { openParentPay("saju_samhap"); });
    var buyExtra = document.getElementById("djBuyExtraPerson");
    if (buyExtra) buyExtra.addEventListener("click", function () { openParentPay("saju_extra_person"); });
    var unlockSam = document.getElementById("djUnlockSamhapBtn");
    if (unlockSam) unlockSam.addEventListener("click", function () { openParentPay("saju_samhap"); });
    var loginBtn = document.getElementById("djSajuLoginBtn");
    if (loginBtn) loginBtn.addEventListener("click", openParentLogin);
    var goObj = document.getElementById("djGoObjetBtn");
    if (goObj) goObj.addEventListener("click", function () { navigateParent("/play/objet/"); });

    var bindSel = function (id, key) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("change", function () { samhapState[key] = el.value; renderCommerceBox(); });
    };
    bindSel("djNoseSel", "nose");
    bindSel("djEyesSel", "eyes");
    bindSel("djMoneySel", "moneyLine");
    bindSel("djHeartSel", "heartLine");

    mountStickyBar();
  }

  injectStyles();
  try {
    document.body.classList.add(isLocalLoggedIn() ? "djsc-free-member" : "djsc-guest");
  } catch (_) {}

  checkUnlocks(function () {
    renderCommerceBox();
    if ((unlockedDeep || unlockedSamhap) && new URLSearchParams(window.location.search).get("unlock")) {
      setTimeout(function () {
        var el = document.getElementById("djSajuCommerceHost");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 450);
    }
  });
  window.addEventListener("focus", function () {
    checkUnlocks(function () { renderCommerceBox(); });
  });
  window.addEventListener("storage", function (e) {
    if (!e || !e.key || e.key === "duckji_fortune_unlocks" || e.key === "dukji_user") {
      checkUnlocks(function () { renderCommerceBox(); });
    }
  });
  window.addEventListener("load", function () {
    setTimeout(function () {
      try {
        var last = JSON.parse(localStorage.getItem("duckji_saju_last_input") || "null");
        if (last && last.birth) {
          var bEl = document.getElementById("birthInput");
          var tEl = document.getElementById("timeInput");
          if (bEl && bEl.value !== last.birth) {
            bEl.value = last.birth;
            if (tEl && last.time != null) tEl.value = last.time;
            if (typeof applyFromDate === "function") applyFromDate();
          }
        }
      } catch (_) {}
      applyUnlockToPage();
      renderCommerceBox();
      var chHost = document.getElementById("masterChapters");
      if (chHost && typeof MutationObserver !== "undefined") {
        var tmr = null;
        var mo = new MutationObserver(function () {
          if (tmr) clearTimeout(tmr);
          tmr = setTimeout(function () { applyUnlockToPage(); }, 120);
        });
        mo.observe(chHost, { childList: true });
      }
      // 1차 경량 데이터 모션: 사주 오행 분포 막대 스크롤 진입 시 1회 1.2초 차오름
      var elemChart = document.getElementById("elemChart");
      if (elemChart) {
        if (typeof IntersectionObserver !== "undefined") {
          var eio = new IntersectionObserver(function (entries) {
            entries.forEach(function (ent) {
              if (ent.isIntersecting) {
                elemChart.classList.add("dj-bar-in");
                eio.unobserve(elemChart);
              }
            });
          }, { threshold: 0.2 });
          eio.observe(elemChart);
        } else {
          elemChart.classList.add("dj-bar-in");
        }
      }
    }, 500);
  });
})();
