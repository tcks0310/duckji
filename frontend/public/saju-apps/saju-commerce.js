(function () {
  if (window.__DUCKJI_SAJU_COMMERCE) return;
  window.__DUCKJI_SAJU_COMMERCE = true;

  var API_BASE = "https://api.duckji.com/api/users/me/points/payments";
  var unlockedDeep = false;
  var unlockedSamhap = false;
  var savedKey = "";

  var samhapState = {
    facePhoto: "",
    palmPhoto: "",
    forehead: "넓고 환함 (초년·지혜운)",
    eyes: "또렷하고 맑음 (통찰·인연운)",
    nose: "콧대·콧방울 탄탄 (재물궁)",
    mouth: "입꼬리 올라감 (말년·복덕)",
    lifeLine: "길고 선명함 (체력·회복력)",
    headLine: "길고 완만함 (전략·분석형)",
    heartLine: "깊고 뻗어있음 (진심·헌신형)",
    fateLine: "중앙 뚜렷 (자수성가·커리어)",
    moneyLine: "선명하게 상승 (재물 축적형)"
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
    var msg = { type: "DUCKJI_OPEN_PAY", product: product, next: "/saju/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/pay/?tab=saju&product=" + encodeURIComponent(product) + "&next=" + encodeURIComponent("/saju/");
    }
  }

  function openParentLogin() {
    var msg = { type: "DUCKJI_OPEN_LOGIN", next: "/saju/" };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    } else {
      window.location.href = "/login/?next=" + encodeURIComponent("/saju/");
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
    if (unlockedDeep || unlockedSamhap) {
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
        // 해금된 CH 03~08 챕터 카드에 유료 전용 프리미엄 테두리·뱃지 부여
        var chWrap = document.getElementById("masterChapters");
        if (chWrap) {
          chWrap.querySelectorAll("section, article, .chap, .ch-card").forEach(function (card, idx) {
            if (idx >= 2 && !card.classList.contains("djsc-unlocked-ch")) {
              card.classList.add("djsc-unlocked-ch");
            }
          });
        }
      } catch (_) {}
    }
  }

  function checkUnlocks(cb) {
    var params = new URLSearchParams(window.location.search);
    var urlToken = params.get("unlock") || "";
    try {
      var saved = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
      if (saved.saju_deep && saved.saju_deep.token) unlockedDeep = true;
      if (saved.saju_samhap && saved.saju_samhap.token) {
        unlockedSamhap = true;
        unlockedDeep = true;
      }
      if (!urlToken) {
        urlToken = (saved.saju_samhap && saved.saju_samhap.token) || (saved.saju_deep && saved.saju_deep.token) || "";
      }
    } catch (_) {}

    var endpoint = API_BASE + "/fortune/unlocks" + (urlToken ? "?token=" + encodeURIComponent(urlToken) : "");
    fetch(endpoint, { credentials: "include" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.unlocks)) {
          for (var i = 0; i < d.unlocks.length; i++) {
            var code = d.unlocks[i].product_code;
            var tok = d.unlocks[i].unlock_token;
            if (code === "saju_deep") unlockedDeep = true;
            if (code === "saju_samhap") {
              unlockedSamhap = true;
              unlockedDeep = true;
            }
            if (code === "saju_deep" || code === "saju_samhap") {
              try {
                var cur = JSON.parse(localStorage.getItem("duckji_fortune_unlocks") || "{}");
                cur[code] = { token: tok, unlockedAt: Date.now() };
                localStorage.setItem("duckji_fortune_unlocks", JSON.stringify(cur));
              } catch (_) {}
            }
          }
          if (urlToken) {
            fetch(API_BASE + "/fortune/claim", {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ unlockToken: urlToken })
            }).catch(function () {});
          }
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
      ".djsc-wrap{margin:22px 0;padding:22px 18px;border-radius:20px;background:linear-gradient(160deg,#18121f 0%,#0f0b15 100%);border:1.5px solid rgba(245,195,106,.5);box-shadow:0 16px 36px rgba(0,0,0,.45);color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Pretendard,sans-serif;word-break:keep-all}" +
      ".djsc-wrap.is-premium{background:linear-gradient(160deg,#20170a 0%,#140f1d 55%,#0c0a14 100%);border:2px solid #f5c36a;box-shadow:0 0 0 3px rgba(245,195,106,.16),0 20px 44px rgba(0,0,0,.55)}" +
      ".djsc-prem-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:-22px -18px 16px;padding:11px 18px;border-radius:18px 18px 0 0;background:linear-gradient(90deg,#f5c36a 0%,#d99b26 100%);color:#191104;font-size:12px;font-weight:900}" +
      ".djsc-unlocked-ch{border-left:4px solid #f5c36a !important;box-shadow:inset 0 0 0 1px rgba(245,195,106,.28) !important}" +
      ".djsc-kicker{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:rgba(245,195,106,.16);border:1px solid rgba(245,195,106,.4);color:#fcd34d;font-size:11px;font-weight:900;margin-bottom:8px}" +
      ".djsc-h{margin:0 0 6px;font-size:20px;font-weight:900;color:#fff;line-height:1.35}" +
      ".djsc-sub{margin:0 0 16px;font-size:13px;color:#d4d4d8;line-height:1.6}" +
      ".djsc-tiers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}" +
      "@media(max-width:640px){.djsc-tiers{grid-template-columns:1fr}}" +
      ".djsc-tier{border-radius:16px;padding:16px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);display:flex;flex-direction:column;justify-content:space-between;gap:12px}" +
      ".djsc-tier.best{border-color:rgba(245,195,106,.75);background:linear-gradient(160deg,rgba(245,195,106,.14),rgba(168,85,247,.08))}" +
      ".djsc-badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:900;background:#f5c36a;color:#171005;margin-bottom:6px}" +
      ".djsc-tier h4{margin:0 0 6px;font-size:16px;font-weight:900;color:#fff}" +
      ".djsc-ul{margin:0;padding-left:16px;font-size:12.5px;line-height:1.65;color:#e4e4e7}" +
      ".djsc-price{padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08)}" +
      ".djsc-price .mem{font-size:18px;font-weight:900;color:#fcd34d}" +
      ".djsc-price .gst{font-size:11.5px;color:#a1a1aa;margin-top:2px}" +
      ".djsc-btn{width:100%;padding:12px 14px;border-radius:12px;border:none;font-size:13.5px;font-weight:900;cursor:pointer;text-align:center}" +
      ".djsc-btn.gold{background:linear-gradient(135deg,#f7cf73,#eab346);color:#181005;box-shadow:0 8px 20px rgba(234,179,70,.3)}" +
      ".djsc-btn.sub{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.22)}" +
      ".djsc-samhap{margin-top:16px;padding:16px;border-radius:16px;background:rgba(12,10,20,.85);border:1px solid rgba(245,195,106,.35)}" +
      ".djsc-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}" +
      "@media(max-width:640px){.djsc-form-grid{grid-template-columns:1fr}}" +
      ".djsc-field{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#d4d4d8}" +
      ".djsc-field select,.djsc-field input[type=file]{padding:8px 10px;border-radius:10px;background:#18181b;border:1px solid #3f3f46;color:#fff;font-size:12.5px}" +
      ".djsc-syn{margin-top:14px;padding:14px;border-radius:14px;background:rgba(245,195,106,.08);border:1px solid rgba(245,195,106,.35);font-size:13px;line-height:1.7;color:#f4f4f5}";
    document.head.appendChild(st);
  }

  function renderCommerceBox() {
    injectStyles();
    saveSajuRecordIfMember();

    var host = document.getElementById("djSajuCommerceHost");
    if (!host) {
      host = document.createElement("section");
      host.id = "djSajuCommerceHost";
      host.className = "djsc-wrap";
      var anchor =
        document.getElementById("masterChapters") ||
        document.querySelector(".seal-card") ||
        document.getElementById("sajuPillars") ||
        document.querySelector(".page");
      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(host, anchor);
      } else {
        document.body.appendChild(host);
      }
    }

    var an = typeof currentAnalysis !== "undefined" ? currentAnalysis : null;
    var yongsin = an && an.yongsin ? String(typeof an.yongsin === "object" ? (an.yongsin.el || an.yongsin.name || "수") : an.yongsin) : "수";

    var samhapSection =
      "<div class='djsc-samhap'>" +
      "<div style='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap'>" +
      "<strong style='font-size:15px;color:#fcd34d'>✨ 삼합 올인원 — 사주 × 관상 × 손금 3중 교차 종합 감정</strong>" +
      "<span style='font-size:11px;font-weight:800;color:" + (unlockedSamhap ? "#34d399" : "#f59e0b") + "'>" +
      (unlockedSamhap ? "✓ 해금 완료 · 즉시 종합 분석 가능" : "🔒 삼합 올인원 결제 시 전체 열람") +
      "</span></div>" +
      "<p style='margin:6px 0 0;font-size:12.5px;color:#a1a1aa'>얼굴 관상(5관)과 손바닥 손금(5대선)을 함께 입력하면 타고난 사주 원국과 3중 교차 검증해 가장 정확한 운명 종합 풀이를 제공합니다.</p>" +
      "<div class='djsc-form-grid'>" +
      "<label class='djsc-field'><span>📸 얼굴 관상 사진 업로드 (선택)</span><input type='file' accept='image/*' id='djFaceFile' /></label>" +
      "<label class='djsc-field'><span>✋ 손바닥 손금 사진 업로드 (선택)</span><input type='file' accept='image/*' id='djPalmFile' /></label>" +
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
          "<strong style='color:#fcd34d;font-size:14.5px'>📜 삼합 3중 교차 종합 판정 결과</strong>" +
          "<p style='margin:8px 0 0'><b>1) 일치 영역 (확정 무기):</b> 사주의 살리는 기운(<b>" + yongsin + "</b>)과 관상의 <b>" + samhapState.eyes + "</b>, 손금의 <b>" + samhapState.moneyLine + "</b> 흐름이 정면으로 맞물려 있습니다. 본인의 판단력을 믿고 주도권을 쥘 때 가장 큰 성과가 터집니다.</p>" +
          "<p style='margin:6px 0 0'><b>2) 불일치 보완 (누수 차단):</b> 관상 재물궁(<b>" + samhapState.nose + "</b>)과 손금 감정선(<b>" + samhapState.heartLine + "</b>)을 교차해 보면, 가까운 인연 때문에 지출·감정 에너지가 새기 쉬운 구조입니다. 중요한 금전·계약 결정은 하루 숙성 후 확정하세요.</p>" +
          "<p style='margin:6px 0 0'><b>3) 개운 처방:</b> 지금 사주에서 가장 필요한 <b>" + yongsin + "</b> 기운을 일상 공간에 채워주면 사주·관상·손금 3축의 시너지가 극대화됩니다.</p>" +
          "<button type='button' id='djGoObjetBtn' class='djsc-btn gold' style='margin-top:10px'>✨ 내 부족 기운(" + yongsin + ") 보완 개운 오브제 추천 보러가기 →</button>" +
          "</div>"
        : "<button type='button' id='djUnlockSamhapBtn' class='djsc-btn gold'>🔓 삼합 올인원 결제하고 사주+관상+손금 3중 종합풀이 열기 (회원 34,800원 / 비회원 39,800원)</button>") +
      "</div>";

    host.className = "djsc-wrap" + (unlockedDeep || unlockedSamhap ? " is-premium" : "");
    host.innerHTML =
      (unlockedDeep || unlockedSamhap
        ? "<div class='djsc-prem-bar'><span>👑 PREMIUM UNLOCKED · 여기서부터 유료 결제 전용 심층 감정서입니다</span><span>" +
          (unlockedSamhap ? "✓ 삼합 올인원(사주+관상+손금) 해금 완료" : "✓ 심층 사주풀이(CH 03~08) 해금 완료") +
          "</span></div>"
        : "") +
      "<div class='djsc-kicker'>" +
      (unlockedDeep || unlockedSamhap ? "✨ 무료 기본 분석(CH 01~02)과 구분되는 유료 전용 프리미엄 영역" : "🔮 무료 맛보기(CH 01~02) 완료 · 심층 봉인 해제") +
      "</div>" +
      "<h3 class='djsc-h'>" + (unlockedDeep ? "🎉 심층 사주풀이 봉인이 해제되었습니다!" : "CH 03 ~ CH 08 심층 풀이 & 삼합 올인원") + "</h3>" +
      "<p class='djsc-sub'>원국 8글자와 CH 01~02는 무료로 제공됩니다. 재물·연애·귀인·대운 타이밍(CH 03~08)과 관상+손금 3중 종합 풀이는 아래 2가지 상품 중 선택해 즉시 열람하세요.</p>" +
      "<div class='djsc-tiers'>" +
      "<div class='djsc-tier'>" +
      "<div>" +
      "<span class='djsc-badge' style='background:#38bdf8;color:#082f49'>상품 1 · 심층 사주풀이</span>" +
      "<h4>정밀 실전사주 (CH 03~08 전체)</h4>" +
      "<ul class='djsc-ul'>" +
      "<li>CH 03~08 여섯 장 봉인 즉시 해제</li>" +
      "<li>재물·직업 · 배우자·연애 · 귀인 · 건강·개운</li>" +
      "<li>10년 대운 & 2026~2027 세운 타이밍</li>" +
      "<li>내 1:1 고민 맞춤 처방 답변지</li>" +
      "</ul></div>" +
      "<div class='djsc-price'><div class='mem'>회원가 19,800원</div><div class='gst'>비회원가 24,800원 · 회원가입 시 5,000원 즉시 할인</div></div>" +
      "<button type='button' class='djsc-btn sub' id='djBuyDeep'>" + (unlockedDeep ? "✓ 심층 사주풀이 해금 완료" : "심층 사주풀이 결제하기 →") + "</button>" +
      "</div>" +
      "<div class='djsc-tier best'>" +
      "<div>" +
      "<span class='djsc-badge'>BEST · 상품 2 · 삼합 올인원 패키지</span>" +
      "<h4>사주 + 관상 + 손금 3중 종합풀이</h4>" +
      "<ul class='djsc-ul'>" +
      "<li><b>심층 사주풀이 (CH 01~08)</b> 전체 포함</li>" +
      "<li><b>얼굴 관상 5관</b> 정밀 분석 포함</li>" +
      "<li><b>손바닥 손금 5대선</b> 정밀 분석 포함</li>" +
      "<li><b>사주 × 관상 × 손금 3중 교차 종합 감정서</b></li>" +
      "</ul></div>" +
      "<div class='djsc-price'><div class='mem'>회원가 34,800원</div><div class='gst'>비회원가 39,800원 · 회원가입 시 5,000원 할인 + 평생 보관</div></div>" +
      "<button type='button' class='djsc-btn gold' id='djBuySamhap'>" + (unlockedSamhap ? "✓ 삼합 올인원 해금 완료" : "삼합 올인원 패키지 결제하기 →") + "</button>" +
      "</div>" +
      "</div>" +
      "<div style='margin-top:10px;text-align:center'>" +
      "<button type='button' id='djSajuLoginBtn' style='background:none;border:none;color:#fcd34d;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline'>아직 회원이 아니신가요? 10초 회원가입하고 5,000원 할인 + 결과 평생 보관 + 게임·북마크·덕룸 혜택 받기</button>" +
      "</div>" +
      samhapSection;

    var buyDeep = document.getElementById("djBuyDeep");
    if (buyDeep && !unlockedDeep) buyDeep.addEventListener("click", function () { openParentPay("saju_deep"); });
    var buySam = document.getElementById("djBuySamhap");
    if (buySam && !unlockedSamhap) buySam.addEventListener("click", function () { openParentPay("saju_samhap"); });
    var unlockSam = document.getElementById("djUnlockSamhapBtn");
    if (unlockSam) unlockSam.addEventListener("click", function () { openParentPay("saju_samhap"); });
    var loginBtn = document.getElementById("djSajuLoginBtn");
    if (loginBtn) loginBtn.addEventListener("click", openParentLogin);
    var goObj = document.getElementById("djGoObjetBtn");
    if (goObj) goObj.addEventListener("click", function () { navigateParent("/fortune/objet/"); });

    var bindSel = function (id, key) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("change", function () { samhapState[key] = el.value; renderCommerceBox(); });
    };
    bindSel("djNoseSel", "nose");
    bindSel("djEyesSel", "eyes");
    bindSel("djMoneySel", "moneyLine");
    bindSel("djHeartSel", "heartLine");
  }

  checkUnlocks(function () {
    renderCommerceBox();
    if ((unlockedDeep || unlockedSamhap) && new URLSearchParams(window.location.search).get("unlock")) {
      setTimeout(function () {
        var el = document.getElementById("djSajuCommerceHost");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 450);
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
    }, 500);
  });
})();
