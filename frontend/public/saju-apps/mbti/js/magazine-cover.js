(function () {
  if (window.__DUCKJI_MAGAZINE_COVER) return;
  window.__DUCKJI_MAGAZINE_COVER = true;

  var LOGO_URL = "/images/logo-gold.png";
  var SAMPLE_MODELS = ["q_img/mag_model_m.jpg", "q_img/mag_model_f.jpg"];
  var chosenSampleUrl = SAMPLE_MODELS[Math.floor(Math.random() * SAMPLE_MODELS.length)];
  var isTiktokMode = (function () {
    try { return new URLSearchParams(window.location.search).get("mode") === "tiktok"; } catch (_) { return false; }
  })();
  var QR_TARGET_URL = isTiktokMode ? "https://www.duckji.com/play/tiktok-mbti/" : "https://www.duckji.com/play/mbti/";
  var QR_DISPLAY_HOST = isTiktokMode ? "duckji.com/play/tiktok-mbti" : "duckji.com/play/mbti";
  var QR_URL =
    "https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=" +
    encodeURIComponent(QR_TARGET_URL);

  var ENG_SUB = {
    INTJ: "THE ARCHITECT", INTP: "THE LOGICIAN", ENTJ: "THE COMMANDER", ENTP: "THE DEBATER",
    INFJ: "THE ADVOCATE", INFP: "THE MEDIATOR", ENFJ: "THE PROTAGONIST", ENFP: "THE CAMPAIGNER",
    ISTJ: "THE LOGISTICIAN", ISFJ: "THE DEFENDER", ESTJ: "THE EXECUTIVE", ESFJ: "THE CONSUL",
    ISTP: "THE VIRTUOSO", ISFP: "THE ADVENTURER", ESTP: "THE ENTREPRENEUR", ESFP: "THE ENTERTAINER"
  };

  var userPhotoDataUrl = "";
  var userPhotoImg = null;
  var sampleModelImg = null;
  var userModelName = "";
  var qrImgCache = null;
  var logoImgCache = null;

  function preloadAssets() {
    if (!qrImgCache) {
      var q = new Image();
      q.crossOrigin = "anonymous";
      q.src = QR_URL;
      q.onload = function () { qrImgCache = q; };
    }
    if (!logoImgCache) {
      var lg = new Image();
      lg.crossOrigin = "anonymous";
      lg.src = LOGO_URL;
      lg.onload = function () { logoImgCache = lg; };
    }
    if (!sampleModelImg) {
      var sm = new Image();
      sm.crossOrigin = "anonymous";
      sm.src = chosenSampleUrl;
      sm.onload = function () { sampleModelImg = sm; };
    }
  }
  preloadAssets();

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // 스크립트 로드 즉시 구형 .rhero 숨김 스타일을 주입해 이전 결과가 1프레임도 깜빡이지 않도록 차단
  function injectStyles() {
    if (document.getElementById("djMagCoverStyle")) return;
    var st = document.createElement("style");
    st.id = "djMagCoverStyle";
    st.textContent =
      "#resHero > .rhero{display:none !important}" +
      ".djmag-shell{margin:0 0 22px;font-family:Pretendard,-apple-system,BlinkMacSystemFont,sans-serif;color:#fff}" +
      ".djmag-cover{position:relative;width:100%;aspect-ratio:3/4;min-height:580px;border-radius:16px;overflow:hidden;background:#1a1714;box-shadow:0 28px 64px rgba(0,0,0,.72);display:flex;flex-direction:column;justify-content:space-between;padding:22px 22px 18px;box-sizing:border-box}" +
      "@media(max-width:480px){.djmag-cover{min-height:540px;padding:18px 15px 15px}}" +
      ".djmag-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 22%;z-index:0}" +
      ".djmag-vignette{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(6,5,9,.52) 0%,rgba(6,5,9,.04) 28%,rgba(6,5,9,.10) 56%,rgba(6,5,9,.86) 100%),radial-gradient(circle at 50% 42%,transparent 36%,rgba(6,5,9,.46) 100%)}" +
      ".djmag-top,.djmag-mid,.djmag-bot{position:relative;z-index:2}" +
      ".djmag-masthead{font-family:'Bodoni Moda','Hahmlet',Georgia,serif;font-weight:600;font-size:clamp(76px,19.5vw,138px);line-height:.88;letter-spacing:.08em;text-align:center;margin:0;padding-top:2px;background:linear-gradient(180deg,#fff9ea 0%,#f0d9a2 55%,#cfa75b 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 8px 22px rgba(0,0,0,.68))}" +
      ".djmag-subbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.24)}" +
      ".djmag-brand{display:flex;align-items:center;gap:9px}" +
      ".djmag-logo-img{height:30px;width:auto;object-fit:contain;filter:drop-shadow(0 3px 10px rgba(0,0,0,.75));flex-shrink:0}" +
      ".djmag-brand-tx b{display:block;font-size:11.5px;letter-spacing:.16em;color:#ffffff;font-weight:800;line-height:1.25;text-shadow:0 2px 10px rgba(0,0,0,.85)}" +
      ".djmag-brand-tx span{display:block;font-size:9px;letter-spacing:.14em;color:#ebd197;font-weight:700;text-shadow:0 2px 8px rgba(0,0,0,.85)}" +
      ".djmag-ed{text-align:right;font-size:10px;letter-spacing:.12em;color:#ffffff;font-weight:700;line-height:1.38;text-shadow:0 2px 10px rgba(0,0,0,.88)}" +
      ".djmag-ed span{display:block;font-size:8.8px;letter-spacing:.1em;color:rgba(255,255,255,.78);font-weight:500}" +
      ".djmag-photo-hint{margin:10px auto 0;display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;background:rgba(10,9,14,.58);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.32);color:#fff;font-size:11px;font-weight:700;cursor:pointer;text-shadow:0 1px 6px rgba(0,0,0,.75)}" +
      ".djmag-mid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:end;margin:auto 0 14px;padding-top:24px}" +
      "@media(max-width:460px){.djmag-mid{grid-template-columns:1fr;gap:12px}}" +
      ".djmag-story{display:flex;flex-direction:column;gap:6px;text-align:left}" +
      ".djmag-kicker{font-size:9.5px;letter-spacing:.18em;font-weight:800;color:#ebd197;text-shadow:0 2px 10px rgba(0,0,0,.9)}" +
      ".djmag-model-name{font-size:clamp(22px,5.2vw,30px);font-weight:900;color:#ffffff;line-height:1.15;letter-spacing:-.02em;text-shadow:0 4px 16px rgba(0,0,0,.92)}" +
      ".djmag-hash-main{font-size:clamp(16px,4vw,22px);font-weight:900;color:#ffffff;line-height:1.26;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:normal;text-wrap:balance;text-shadow:0 4px 16px rgba(0,0,0,.92)}" +
      ".djmag-hash-sub{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;font-weight:700;color:#ebd197;text-shadow:0 2px 10px rgba(0,0,0,.9)}" +
      ".djmag-quote{font-size:11.5px;line-height:1.5;color:rgba(255,255,255,.92);font-weight:500;word-break:keep-all;text-shadow:0 2px 12px rgba(0,0,0,.95);max-width:250px}" +
      ".djmag-stats{text-align:right;padding:0;background:none;border:none}" +
      ".djmag-stats-h{font-size:9.5px;letter-spacing:.18em;font-weight:800;color:#ebd197;margin-bottom:8px;text-shadow:0 2px 10px rgba(0,0,0,.95)}" +
      ".djmag-stat-list{display:flex;flex-direction:column;gap:6px}" +
      ".djmag-stat{display:flex;align-items:baseline;justify-content:flex-end;gap:8px;font-size:12px;line-height:1.3;text-shadow:0 2px 12px rgba(0,0,0,.96),0 1px 3px rgba(0,0,0,.95)}" +
      ".djmag-stat-l{color:#ffffff;font-weight:600;letter-spacing:-.01em}" +
      ".djmag-stat-r{color:#f3d893;font-weight:900;font-size:13px;font-variant-numeric:tabular-nums}" +
      ".djmag-bot{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.2)}" +
      ".djmag-qr-wrap{display:flex;align-items:center;gap:9px}" +
      ".djmag-qr{width:54px;height:54px;border-radius:6px;background:#fff;padding:3px;box-shadow:0 6px 16px rgba(0,0,0,.65);flex-shrink:0}" +
      ".djmag-qr-tx{font-size:9px;line-height:1.45;color:rgba(255,255,255,.84);text-align:left;text-shadow:0 2px 8px rgba(0,0,0,.9)}" +
      ".djmag-qr-tx b{display:block;color:#ebd197;font-size:10px;letter-spacing:.1em;font-weight:800}" +
      ".djmag-bot-r{text-align:right;font-size:9px;letter-spacing:.14em;color:rgba(255,255,255,.72);font-weight:600;text-shadow:0 2px 8px rgba(0,0,0,.9)}" +
      ".djmag-ctrl{margin-top:10px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(235,209,151,.28);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}" +
      ".djmag-ctrl-note{font-size:12px;color:#f3d893;font-weight:800;word-break:keep-all}" +
      ".djmag-ctrl-row{display:flex;gap:6px;flex-wrap:wrap;width:100%}" +
      ".djmag-name-in{flex:1;min-width:130px;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.38);color:#fff;font-size:12.5px}" +
      ".djmag-up-btn{padding:9px 13px;border-radius:10px;border:none;background:linear-gradient(135deg,#f8d479,#d99b26);color:#191104;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}" +
      ".djmag-dl-btn{padding:9px 13px;border-radius:10px;border:1px solid rgba(235,209,151,.55);background:rgba(235,209,151,.12);color:#f3d893;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}";
    document.head.appendChild(st);
  }
  injectStyles();

  function extractHeroData(heroEl) {
    var codeEl = heroEl.querySelector(".rh-code");
    var nickEl = heroEl.querySelector(".rh-nick");
    var quoteEl = heroEl.querySelector(".rh-quote");
    var code = codeEl ? codeEl.textContent.trim() : "ESTJ";
    var nick = nickEl ? nickEl.textContent.trim() : "심층 유형";
    var quote = quoteEl ? quoteEl.textContent.trim() : "";

    var pctStats = [];
    var tagChips = [];
    heroEl.querySelectorAll(".rh-chips .chip").forEach(function (ch) {
      var b = ch.querySelector("b");
      var mainTxt = b ? b.textContent.trim() : "";
      if (!mainTxt) return;
      var pctMatch = mainTxt.match(/(\d+%+?)/);
      if (pctMatch) {
        var pct = pctMatch[1];
        var label = mainTxt.replace(pct, "").replace(/에\s*가까움|확률/g, "").trim();
        pctStats.push({ label: label || mainTxt, pct: pct });
      } else {
        tagChips.push(mainTxt.replace(/\s+/g, ""));
      }
    });

    return {
      code: code,
      nick: nick,
      nickTag: "#" + nick.trim(),
      miniTags: tagChips.slice(0, 3).map(function (t) { return "#" + t; }),
      quote: quote,
      stats: pctStats.slice(0, 5)
    };
  }

  function handlePhotoFile(file, onDone) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var dataUrl = String(ev.target && ev.target.result ? ev.target.result : "");
      if (!dataUrl) return;
      userPhotoDataUrl = dataUrl;
      var img = new Image();
      img.onload = function () {
        userPhotoImg = img;
        if (onDone) onDone();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  function drawMagazineCanvas(data, cb) {
    var W = 1080, H = 1440;
    var cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    var g = cv.getContext("2d");

    g.fillStyle = "#1a1714";
    g.fillRect(0, 0, W, H);

    var bgImg = (userPhotoImg && userPhotoImg.naturalWidth > 0) ? userPhotoImg : sampleModelImg;
    if (bgImg && bgImg.naturalWidth > 0) {
      var iw = bgImg.naturalWidth, ih = bgImg.naturalHeight;
      var scale = Math.max(W / iw, H / ih);
      var dw = iw * scale, dh = ih * scale;
      var dx = (W - dw) / 2;
      var dy = (H - dh) * 0.22;
      g.drawImage(bgImg, dx, dy, dw, dh);
    }

    var topV = g.createLinearGradient(0, 0, 0, H);
    topV.addColorStop(0, "rgba(6,5,9,0.56)");
    topV.addColorStop(0.28, "rgba(6,5,9,0.04)");
    topV.addColorStop(0.56, "rgba(6,5,9,0.12)");
    topV.addColorStop(1, "rgba(6,5,9,0.88)");
    g.fillStyle = topV;
    g.fillRect(0, 0, W, H);

    // 1. 최상단 초대형 금색 세리프 MBTI 매스트헤드
    g.save();
    g.shadowColor = "rgba(0,0,0,0.68)";
    g.shadowBlur = 24;
    g.shadowOffsetY = 8;
    var mastGrad = g.createLinearGradient(0, 56, 0, 265);
    mastGrad.addColorStop(0, "#fff9ea");
    mastGrad.addColorStop(0.55, "#f0d9a2");
    mastGrad.addColorStop(1, "#cfa75b");
    g.fillStyle = mastGrad;
    g.textAlign = "center";
    g.font = "600 226px 'Bodoni Moda','Hahmlet',Georgia,serif";
    g.fillText(data.code, W / 2, 248);
    g.restore();

    g.strokeStyle = "rgba(255,255,255,0.26)";
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(58, 282); g.lineTo(W - 58, 282); g.stroke();

    // 공식 금색 덕지 로고 + 우측 에디션
    g.save();
    g.shadowColor = "rgba(0,0,0,0.88)";
    g.shadowBlur = 12;
    g.shadowOffsetY = 3;
    var brandX = 58;
    if (logoImgCache && logoImgCache.complete && logoImgCache.naturalWidth) {
      var lh = 52;
      var lw = Math.round((logoImgCache.naturalWidth / logoImgCache.naturalHeight) * lh);
      g.drawImage(logoImgCache, 58, 298, lw, lh);
      brandX = 58 + lw + 16;
    }
    g.textAlign = "left";
    g.fillStyle = "#ffffff";
    g.font = "800 23px Pretendard,sans-serif";
    g.fillText(ENG_SUB[data.code] || "SIGNATURE TYPE", brandX, 322);
    g.fillStyle = "#ebd197";
    g.font = "700 17px Pretendard,sans-serif";
    g.fillText("DUCKJI · DUCKSOON ATELIER", brandX, 348);

    var now = new Date();
    var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
    g.textAlign = "right";
    g.fillStyle = "#ffffff";
    g.font = "700 21px Pretendard,sans-serif";
    g.fillText("DUCKJI SPECIAL EDITION", W - 58, 322);
    g.fillStyle = "rgba(255,255,255,0.78)";
    g.font = "500 17px Pretendard,sans-serif";
    g.fillText(archNo, W - 58, 348);

    // 2. 중단 좌측: EXCLUSIVE COVER STORY + #해시태그 (네모 박스 없음)
    g.textAlign = "left";
    g.fillStyle = "#ebd197";
    g.font = "800 19px Pretendard,sans-serif";
    g.fillText("EXCLUSIVE COVER STORY", 58, 868);

    var curY = 930;
    if (userModelName) {
      g.fillStyle = "#ffffff";
      g.font = "900 54px Pretendard,sans-serif";
      g.fillText("「" + userModelName + "」", 58, curY);
      curY += 54;
    }

    g.fillStyle = "#ffffff";
    g.font = "900 44px Pretendard,sans-serif";
    g.fillText(data.nickTag, 58, curY);
    curY += 38;

    if (data.miniTags && data.miniTags.length) {
      g.fillStyle = "#ebd197";
      g.font = "700 22px Pretendard,sans-serif";
      g.fillText(data.miniTags.join("  "), 58, curY);
      curY += 42;
    }

    g.fillStyle = "rgba(255,255,255,0.92)";
    g.font = "600 23px Pretendard,sans-serif";
    var qWords = (data.quote || "").split(" ");
    var qLine = "";
    for (var qi = 0; qi < qWords.length; qi++) {
      var test = qLine ? (qLine + " " + qWords[qi]) : qWords[qi];
      if (g.measureText(test).width > 430 && qLine) {
        g.fillText(qLine, 58, curY);
        qLine = qWords[qi];
        curY += 34;
      } else {
        qLine = test;
      }
    }
    if (qLine) g.fillText(qLine, 58, curY);

    // 3. 중단 우측: 창/박스 없는 순수 모던 에디토리얼 5 KEY STATS
    g.textAlign = "right";
    g.fillStyle = "#ebd197";
    g.font = "800 19px Pretendard,sans-serif";
    g.fillText("PERSONAL ARCHIVE : 5 KEY STATS", W - 58, 888);

    var sy = 940;
    data.stats.forEach(function (item) {
      g.fillStyle = "#f3d893";
      g.font = "900 28px Pretendard,sans-serif";
      g.fillText(item.pct, W - 58, sy);
      var pctW = g.measureText(item.pct).width;

      g.fillStyle = "#ffffff";
      g.font = "600 24px Pretendard,sans-serif";
      g.fillText("• " + item.label, W - 58 - pctW - 14, sy);
      sy += 48;
    });
    g.restore();

    // 4. 하단: 좌측 QR 코드 + 우측 미니멀 아카이브 크레딧 (교수님 인증·옥새 제거)
    g.strokeStyle = "rgba(255,255,255,0.22)";
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(58, 1212); g.lineTo(W - 58, 1212); g.stroke();

    g.fillStyle = "#ffffff";
    g.fillRect(58, 1236, 144, 144);
    if (qrImgCache && qrImgCache.complete && qrImgCache.naturalWidth) {
      try { g.drawImage(qrImgCache, 64, 1242, 132, 132); } catch (_) {}
    }

    g.save();
    g.shadowColor = "rgba(0,0,0,0.9)";
    g.shadowBlur = 10;
    g.textAlign = "left";
    g.fillStyle = "#ebd197";
    g.font = "800 21px Pretendard,sans-serif";
    g.fillText("DUCKJI · MBTI MAGAZINE", 222, 1280);
    g.fillStyle = "#ffffff";
    g.font = "600 20px Pretendard,sans-serif";
    g.fillText("QR 스캔 · 나도 심층 MBTI 테스트", 222, 1314);
    g.fillStyle = "rgba(255,255,255,0.74)";
    g.font = "500 18px Pretendard,sans-serif";
    g.fillText("www." + QR_DISPLAY_HOST, 222, 1346);

    g.textAlign = "right";
    g.fillStyle = "rgba(255,255,255,0.76)";
    g.font = "600 18px Pretendard,sans-serif";
    g.fillText("DUCKJI · DUCKSOON ATELIER", W - 58, 1346);
    g.restore();

    if (cb) cb(cv);
  }

  function downloadMagazineCover(data) {
    drawMagazineCanvas(data, function (cv) {
      try {
        var url = cv.toDataURL("image/png");
        var a = document.createElement("a");
        a.href = url;
        a.download = "duckji_magazine_" + data.code + ".png";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (_) {
        alert("이미지 저장에 실패했습니다. 화면을 캡처해 저장해 주세요!");
      }
    });
  }

  function enhanceHeroToMagazine() {
    var heroHost = document.getElementById("resHero");
    if (!heroHost || !heroHost.querySelector(".rhero")) return;
    if (heroHost.querySelector("#djMagShell")) return;

    injectStyles();
    var data = extractHeroData(heroHost);
    window.__djLatestMagData = data;

    var mag = document.createElement("div");
    mag.id = "djMagShell";
    mag.className = "djmag-shell";

    var now = new Date();
    var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");

    var statHtml = data.stats.map(function (s) {
      return '<div class="djmag-stat">' +
        '<span class="djmag-stat-l">• ' + escHtml(s.label) + '</span>' +
        '<span class="djmag-stat-r">' + escHtml(s.pct) + '</span>' +
      '</div>';
    }).join("");

    var activeBg = userPhotoDataUrl || chosenSampleUrl;

    mag.innerHTML =
      '<div class="djmag-cover">' +
        '<img class="djmag-bg" id="djMagBgImg" src="' + activeBg + '" alt="잡지 표지 모델" />' +
        '<div class="djmag-vignette"></div>' +
        '<div class="djmag-top">' +
          '<h2 class="djmag-masthead">' + escHtml(data.code) + '</h2>' +
          '<div class="djmag-subbar">' +
            '<div class="djmag-brand">' +
              '<img class="djmag-logo-img" src="' + LOGO_URL + '" alt="DUCKJI 로고" crossorigin="anonymous" />' +
              '<div class="djmag-brand-tx"><b>' + escHtml(ENG_SUB[data.code] || "SIGNATURE TYPE") + '</b><span>DUCKJI · DUCKSOON ATELIER</span></div>' +
            '</div>' +
            '<div class="djmag-ed">DUCKJI SPECIAL EDITION<span>' + archNo + '</span></div>' +
          '</div>' +
          '<div style="text-align:center" id="djMagHintWrap"' + (userPhotoDataUrl ? ' style="display:none"' : '') + '>' +
            '<button type="button" class="djmag-photo-hint" id="djMagQuickPhoto">📌 예시 모델 · 내 사진 첨부 시 바로 교체됩니다</button>' +
          '</div>' +
        '</div>' +
        '<div class="djmag-mid">' +
          '<div class="djmag-story">' +
            '<span class="djmag-kicker">EXCLUSIVE COVER STORY</span>' +
            '<div class="djmag-model-name" id="djMagModelName" style="' + (userModelName ? '' : 'display:none') + '">' + (userModelName ? ('「' + escHtml(userModelName) + '」') : '') + '</div>' +
            '<div class="djmag-hash-main">' + escHtml(data.nickTag) + '</div>' +
            (data.miniTags.length ? '<div class="djmag-hash-sub">' + data.miniTags.map(escHtml).join(" ") + '</div>' : '') +
            (data.quote ? '<div class="djmag-quote">' + escHtml(data.quote) + '</div>' : '') +
          '</div>' +
          '<div class="djmag-stats">' +
            '<div class="djmag-stats-h">PERSONAL ARCHIVE : 5 KEY STATS</div>' +
            '<div class="djmag-stat-list">' + statHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="djmag-bot">' +
          '<div class="djmag-qr-wrap">' +
            '<img class="djmag-qr" src="' + QR_URL + '" alt="덕지 심층 MBTI QR코드" crossorigin="anonymous" />' +
            '<div class="djmag-qr-tx"><b>DUCKJI · MBTI MAGAZINE</b>QR 스캔 · 심층 MBTI<br>' + QR_DISPLAY_HOST + '</div>' +
          '</div>' +
          '<div class="djmag-bot-r">DUCKJI · ATELIER</div>' +
        '</div>' +
      '</div>' +
      '<div class="djmag-ctrl">' +
        '<div class="djmag-ctrl-note">✨ 위 이미지는 예시 모델입니다. 본인 사진을 첨부하면 내가 표지 모델인 잡지가 완성됩니다!</div>' +
        '<div class="djmag-ctrl-row">' +
          '<input type="text" class="djmag-name-in" id="djMagNameIn" placeholder="표지에 넣을 내 이름 (선택)" value="' + escHtml(userModelName) + '" />' +
          '<input type="file" accept="image/*" id="djMagFileIn" style="display:none" />' +
          '<button type="button" class="djmag-up-btn" id="djMagUpBtn">📷 ' + (userPhotoDataUrl ? '사진 변경' : '내 사진 넣기') + '</button>' +
          '<button type="button" class="djmag-dl-btn" id="djMagDlBtn">🖼 잡지 표지 저장</button>' +
        '</div>' +
        (isTiktokMode
          ? '<div style="width:100%;font-size:11px;color:rgba(255,255,255,.68);line-height:1.45;word-break:keep-all">💡 틱톡 앱 안에서 이미지 저장이 안 되면 우측 상단 <b>⋯</b> → <b>외부 브라우저(사파리/크롬)로 열기</b> 후 저장해 주세요.</div>'
          : '') +
      '</div>';

    var applyPhotoToDom = function () {
      var bgEl = mag.querySelector("#djMagBgImg");
      if (bgEl && userPhotoDataUrl) bgEl.src = userPhotoDataUrl;
      var hintW = mag.querySelector("#djMagHintWrap");
      if (hintW && userPhotoDataUrl) hintW.style.display = "none";
      var upB = mag.querySelector("#djMagUpBtn");
      if (upB && userPhotoDataUrl) upB.textContent = "📷 사진 변경";
    };

    var fileIn = mag.querySelector("#djMagFileIn");
    var upBtn = mag.querySelector("#djMagUpBtn");
    var quickBtn = mag.querySelector("#djMagQuickPhoto");
    var dlBtn = mag.querySelector("#djMagDlBtn");
    var nameIn = mag.querySelector("#djMagNameIn");
    var nameDisplay = mag.querySelector("#djMagModelName");

    if (upBtn && fileIn) upBtn.addEventListener("click", function () { fileIn.click(); });
    if (quickBtn && fileIn) quickBtn.addEventListener("click", function () { fileIn.click(); });
    if (fileIn) {
      fileIn.addEventListener("change", function () {
        handlePhotoFile(fileIn.files && fileIn.files[0], applyPhotoToDom);
      });
    }
    // 한글 IME 조합 깨짐(자음·모음 분리) 방지: innerHTML 재렌더링 없이 이름 텍스트 노드만 직접 업데이트
    if (nameIn && nameDisplay) {
      var syncName = function () {
        userModelName = nameIn.value.trim();
        if (userModelName) {
          nameDisplay.textContent = "「" + userModelName + "」";
          nameDisplay.style.display = "";
        } else {
          nameDisplay.textContent = "";
          nameDisplay.style.display = "none";
        }
      };
      nameIn.addEventListener("input", syncName);
      nameIn.addEventListener("compositionend", syncName);
    }
    if (dlBtn) dlBtn.addEventListener("click", function () { downloadMagazineCover(data); });

    heroHost.insertBefore(mag, heroHost.firstChild);

    var saveBtn = document.getElementById("saveImgBtn");
    if (saveBtn && saveBtn.parentNode) {
      if (!document.getElementById("djBottomPhotoBtn")) {
        var bFile = document.createElement("input");
        bFile.type = "file";
        bFile.accept = "image/*";
        bFile.id = "djBottomPhotoFile";
        bFile.style.display = "none";
        bFile.addEventListener("change", function () {
          handlePhotoFile(bFile.files && bFile.files[0], function () {
            applyPhotoToDom();
            mag.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        });

        var bBtn = document.createElement("button");
        bBtn.type = "button";
        bBtn.id = "djBottomPhotoBtn";
        bBtn.className = "btn-ghost";
        bBtn.textContent = "📷 내 사진 첨부해서 잡지 표지 모델 만들기";
        bBtn.addEventListener("click", function () { bFile.click(); });

        saveBtn.parentNode.insertBefore(bFile, saveBtn);
        saveBtn.parentNode.insertBefore(bBtn, saveBtn);
      }

      if (saveBtn.dataset.djMagBound !== "1") {
        saveBtn.dataset.djMagBound = "1";
        saveBtn.textContent = "🖼 내 잡지 표지 이미지 저장 (PNG)";
        saveBtn.addEventListener("click", function (ev) {
          if (window.__djLatestMagData) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            downloadMagazineCover(window.__djLatestMagData);
          }
        }, true);
      }
    }
  }

  var obs = new MutationObserver(function () {
    var rs = document.getElementById("screenResult");
    var hero = document.getElementById("resHero");
    if (rs && !rs.classList.contains("hidden") && hero && hero.querySelector(".rhero") && !hero.querySelector("#djMagShell")) {
      enhanceHeroToMagazine();
    }
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  setTimeout(enhanceHeroToMagazine, 200);
})();
