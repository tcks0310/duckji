(function () {
  if (window.__DUCKJI_MAGAZINE_COVER) return;
  window.__DUCKJI_MAGAZINE_COVER = true;

  var QR_URL =
    "https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=" +
    encodeURIComponent("https://www.duckji.com/saju-mbti/");

  var ENG_SUB = {
    INTJ: "THE ARCHITECT", INTP: "THE LOGICIAN", ENTJ: "THE COMMANDER", ENTP: "THE DEBATER",
    INFJ: "THE ADVOCATE", INFP: "THE MEDIATOR", ENFJ: "THE PROTAGONIST", ENFP: "THE CAMPAIGNER",
    ISTJ: "THE LOGISTICIAN", ISFJ: "THE DEFENDER", ESTJ: "THE EXECUTIVE", ESFJ: "THE CONSUL",
    ISTP: "THE VIRTUOSO", ISFP: "THE ADVENTURER", ESTP: "THE ENTREPRENEUR", ESFP: "THE ENTERTAINER"
  };

  var AXIS_KO = { E: "외향", I: "내향", N: "직관", S: "현실", T: "사고", F: "감정", J: "계획", P: "유연" };

  var userPhotoDataUrl = "";
  var userPhotoImg = null;
  var userModelName = "";
  var qrImgCache = null;

  function preloadQr() {
    if (qrImgCache) return;
    var im = new Image();
    im.crossOrigin = "anonymous";
    im.src = QR_URL;
    im.onload = function () { qrImgCache = im; };
  }
  preloadQr();

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function injectStyles() {
    if (document.getElementById("djMagCoverStyle")) return;
    var st = document.createElement("style");
    st.id = "djMagCoverStyle";
    st.textContent =
      ".djmag-shell{margin:0 0 22px;font-family:Pretendard,-apple-system,BlinkMacSystemFont,sans-serif;color:#f6f1e7}" +
      ".djmag-cover{position:relative;width:100%;aspect-ratio:3/4;min-height:580px;border-radius:18px;overflow:hidden;background:radial-gradient(circle at 50% 34%,#2d2419 0%,#141118 58%,#09080d 100%);border:1.5px solid rgba(226,192,107,.55);box-shadow:0 26px 60px rgba(0,0,0,.68);display:flex;flex-direction:column;justify-content:space-between;padding:18px 18px 16px;box-sizing:border-box}" +
      "@media(max-width:480px){.djmag-cover{min-height:540px;padding:14px 13px 13px}}" +
      ".djmag-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 22%;z-index:0}" +
      ".djmag-vignette{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(8,7,11,.78) 0%,rgba(8,7,11,.18) 28%,rgba(8,7,11,.24) 56%,rgba(8,7,11,.92) 100%),radial-gradient(circle at 50% 42%,transparent 30%,rgba(8,7,11,.62) 100%)}" +
      ".djmag-top,.djmag-mid,.djmag-bot{position:relative;z-index:2}" +
      ".djmag-masthead{font-family:'Bodoni Moda','Hahmlet',Georgia,serif;font-weight:900;font-size:clamp(74px,19vw,136px);line-height:.84;letter-spacing:.05em;text-align:center;margin:0;background:linear-gradient(180deg,#fff3cf 0%,#e9c77b 52%,#b98d3a 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 6px 18px rgba(0,0,0,.65))}" +
      ".djmag-subbar{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(233,199,123,.35)}" +
      ".djmag-brand{display:flex;align-items:center;gap:7px}" +
      ".djmag-logo{width:28px;height:28px;border-radius:7px;background:linear-gradient(135deg,#fce39c,#c79438);color:#140e06;display:flex;align-items:center;justify-content:center;font-family:'Bodoni Moda',serif;font-weight:900;font-size:17px;box-shadow:0 3px 10px rgba(226,192,107,.45);flex-shrink:0}" +
      ".djmag-brand-tx b{display:block;font-size:12px;letter-spacing:.12em;color:#f3d893;font-weight:900;line-height:1.2}" +
      ".djmag-brand-tx span{display:block;font-size:9.5px;letter-spacing:.1em;color:rgba(246,241,231,.82);font-weight:700}" +
      ".djmag-ed{text-align:right;font-size:10px;letter-spacing:.08em;color:#f3d893;font-weight:800;line-height:1.35}" +
      ".djmag-ed span{display:block;font-size:9px;color:rgba(246,241,231,.72);font-weight:600}" +
      ".djmag-photo-hint{margin:8px auto 0;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(15,12,22,.72);backdrop-filter:blur(8px);border:1px dashed rgba(243,216,147,.65);color:#fde68a;font-size:11.5px;font-weight:800;cursor:pointer}" +
      ".djmag-mid{display:grid;grid-template-columns:minmax(0,.95fr) minmax(0,1.18fr);gap:12px;align-items:end;margin:auto 0 12px;padding-top:18px}" +
      "@media(max-width:520px){.djmag-mid{grid-template-columns:1fr;gap:10px}}" +
      ".djmag-story{display:flex;flex-direction:column;gap:7px;text-align:left}" +
      ".djmag-kicker{font-size:10px;letter-spacing:.14em;font-weight:900;color:#f3d893}" +
      ".djmag-name{font-size:clamp(22px,5vw,30px);font-weight:900;color:#fff;line-height:1.18;letter-spacing:-.02em;text-shadow:0 3px 12px rgba(0,0,0,.8)}" +
      ".djmag-quote{font-size:12px;line-height:1.5;color:rgba(246,241,231,.92);font-weight:600;word-break:keep-all;text-shadow:0 2px 8px rgba(0,0,0,.85)}" +
      ".djmag-vert{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:8px;background:rgba(10,9,14,.72);border:1px solid rgba(233,199,123,.48);width:fit-content;font-size:10.5px;font-weight:800;color:#f3d893;letter-spacing:.06em}" +
      ".djmag-stats{background:rgba(10,9,15,.72);backdrop-filter:blur(8px);border:1px solid rgba(233,199,123,.38);border-radius:13px;padding:11px 12px;text-align:left}" +
      ".djmag-stats-h{font-size:10px;letter-spacing:.12em;font-weight:900;color:#f3d893;margin-bottom:7px;padding-bottom:5px;border-bottom:1px solid rgba(233,199,123,.25);display:flex;justify-content:space-between;align-items:center}" +
      ".djmag-stat-list{display:flex;flex-direction:column;gap:5px}" +
      ".djmag-stat{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11.5px;line-height:1.35}" +
      ".djmag-stat-l{color:#f8fafc;font-weight:800;word-break:keep-all}" +
      ".djmag-stat-r{color:#fcd34d;font-weight:900;white-space:nowrap;font-variant-numeric:tabular-nums}" +
      ".djmag-stat-sub{display:block;font-size:9.8px;color:rgba(226,232,240,.72);font-weight:500}" +
      ".djmag-bot{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid rgba(233,199,123,.3)}" +
      ".djmag-qr-wrap{display:flex;align-items:center;gap:9px}" +
      ".djmag-qr{width:62px;height:62px;border-radius:8px;background:#fff;padding:3px;box-shadow:0 4px 12px rgba(0,0,0,.5);flex-shrink:0}" +
      ".djmag-qr-tx{font-size:9.5px;line-height:1.4;color:rgba(246,241,231,.82);text-align:left}" +
      ".djmag-qr-tx b{display:block;color:#f3d893;font-size:10.5px;letter-spacing:.06em}" +
      ".djmag-cert{text-align:right;display:flex;align-items:center;gap:8px}" +
      ".djmag-cert-tx{font-size:9.5px;line-height:1.35;color:rgba(246,241,231,.82)}" +
      ".djmag-cert-tx b{display:block;font-size:11.5px;color:#fff;font-weight:900}" +
      ".djmag-seal{width:40px;height:40px;border-radius:7px;background:linear-gradient(135deg,#991b1b,#dc2626);border:1.5px solid #f3d893;color:#fde68a;font-family:'Hahmlet',serif;font-weight:900;font-size:12px;line-height:1.05;display:flex;flex-direction:column;align-items:center;justify-content:center;letter-spacing:.06em;box-shadow:0 4px 12px rgba(0,0,0,.5);flex-shrink:0}" +
      ".djmag-ctrl{margin-top:10px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(233,199,123,.3);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}" +
      ".djmag-ctrl-note{font-size:12px;color:#fde68a;font-weight:800;word-break:keep-all}" +
      ".djmag-ctrl-row{display:flex;gap:6px;flex-wrap:wrap;width:100%}" +
      ".djmag-name-in{flex:1;min-width:130px;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.38);color:#fff;font-size:12.5px}" +
      ".djmag-up-btn{padding:9px 13px;border-radius:10px;border:none;background:linear-gradient(135deg,#f8d479,#d99b26);color:#191104;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}" +
      ".djmag-dl-btn{padding:9px 13px;border-radius:10px;border:1px solid rgba(243,216,147,.55);background:rgba(243,216,147,.12);color:#fde68a;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}";
    document.head.appendChild(st);
  }

  function extractHeroData(heroEl) {
    var codeEl = heroEl.querySelector(".rh-code");
    var nickEl = heroEl.querySelector(".rh-nick");
    var quoteEl = heroEl.querySelector(".rh-quote");
    var code = codeEl ? codeEl.textContent.trim() : "ESTJ";
    var nick = nickEl ? nickEl.textContent.trim() : "심층 유형";
    var quote = quoteEl ? quoteEl.textContent.trim() : "";

    var stats = [];
    heroEl.querySelectorAll(".rh-chips .chip").forEach(function (ch) {
      var b = ch.querySelector("b");
      var i = ch.querySelector("i");
      var mainTxt = b ? b.textContent.trim() : "";
      var subTxt = i ? i.textContent.trim() : "";
      if (!mainTxt) return;
      var pctMatch = mainTxt.match(/(\d+%+?)/);
      var pct = pctMatch ? pctMatch[1] : "";
      var label = pct ? mainTxt.replace(pct, "").replace(/에\s*가까움|확률/g, "").trim() : mainTxt;
      stats.push({ label: label || mainTxt, pct: pct, raw: mainTxt, sub: subTxt });
    });

    return { code: code, nick: nick, quote: quote, stats: stats };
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

    // 1. 배경 (사용자 사진 or 럭셔리 스튜디오 그라데이션)
    var bgGrad = g.createRadialGradient(W * 0.5, H * 0.34, 60, W * 0.5, H * 0.5, H * 0.72);
    bgGrad.addColorStop(0, "#2f251a");
    bgGrad.addColorStop(0.55, "#15121a");
    bgGrad.addColorStop(1, "#08070c");
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    if (userPhotoImg && userPhotoImg.naturalWidth > 0) {
      var iw = userPhotoImg.naturalWidth, ih = userPhotoImg.naturalHeight;
      var scale = Math.max(W / iw, H / ih);
      var dw = iw * scale, dh = ih * scale;
      var dx = (W - dw) / 2;
      var dy = (H - dh) * 0.22;
      g.drawImage(userPhotoImg, dx, dy, dw, dh);
    }

    // 에디토리얼 비네팅 오버레이
    var topV = g.createLinearGradient(0, 0, 0, H);
    topV.addColorStop(0, "rgba(8,7,11,0.82)");
    topV.addColorStop(0.28, "rgba(8,7,11,0.16)");
    topV.addColorStop(0.54, "rgba(8,7,11,0.22)");
    topV.addColorStop(1, "rgba(8,7,11,0.94)");
    g.fillStyle = topV;
    g.fillRect(0, 0, W, H);

    // 금색 프레임 테두리
    g.strokeStyle = "rgba(233,199,123,0.55)";
    g.lineWidth = 4;
    g.strokeRect(20, 20, W - 40, H - 40);

    // 2. 최상단 초대형 금색 세리프 MBTI 매스트헤드
    var mastGrad = g.createLinearGradient(0, 48, 0, 270);
    mastGrad.addColorStop(0, "#fff4d2");
    mastGrad.addColorStop(0.5, "#e9c77b");
    mastGrad.addColorStop(1, "#b88a35");
    g.fillStyle = mastGrad;
    g.textAlign = "center";
    g.font = "900 228px 'Bodoni Moda','Hahmlet',Georgia,serif";
    g.fillText(data.code, W / 2, 245);

    // 구분선 + 좌측 금색 덕지 로고 / 우측 SPECIAL EDITION
    g.strokeStyle = "rgba(233,199,123,0.42)";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(56, 278); g.lineTo(W - 56, 278); g.stroke();

    // 금색 덕지 로고 배지
    var lgGrad = g.createLinearGradient(56, 294, 118, 356);
    lgGrad.addColorStop(0, "#fce39c"); lgGrad.addColorStop(1, "#c79438");
    g.fillStyle = lgGrad;
    g.fillRect(56, 294, 58, 58);
    g.fillStyle = "#140e06";
    g.textAlign = "center";
    g.font = "900 38px 'Bodoni Moda',Georgia,serif";
    g.fillText("D", 85, 336);

    g.textAlign = "left";
    g.fillStyle = "#f3d893";
    g.font = "900 24px Pretendard,sans-serif";
    g.fillText(ENG_SUB[data.code] || "SIGNATURE TYPE", 128, 320);
    g.fillStyle = "rgba(246,241,231,0.85)";
    g.font = "700 18px Pretendard,sans-serif";
    g.fillText("DUCKJI · DUCKSOON ATELIER", 128, 346);

    var now = new Date();
    var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
    g.textAlign = "right";
    g.fillStyle = "#f3d893";
    g.font = "900 22px Pretendard,sans-serif";
    g.fillText("DUCKJI SPECIAL EDITION", W - 56, 320);
    g.fillStyle = "rgba(246,241,231,0.75)";
    g.font = "600 17px Pretendard,sans-serif";
    g.fillText(archNo, W - 56, 346);

    // 3. 중단 좌측: EXCLUSIVE COVER STORY
    g.textAlign = "left";
    g.fillStyle = "#f3d893";
    g.font = "900 20px Pretendard,sans-serif";
    g.fillText("EXCLUSIVE COVER STORY", 56, 770);

    var displayTitle = userModelName ? ("「" + userModelName + "」") : ("「" + data.nick + "」");
    g.fillStyle = "#ffffff";
    g.font = "900 54px Pretendard,sans-serif";
    g.fillText(displayTitle, 56, 836);

    if (userModelName) {
      g.fillStyle = "#fde68a";
      g.font = "800 28px Pretendard,sans-serif";
      g.fillText(data.nick, 56, 882);
    }

    // 인용구 줄바꿈
    g.fillStyle = "rgba(246,241,231,0.92)";
    g.font = "700 24px Pretendard,sans-serif";
    var qWords = (data.quote || "").split(" ");
    var qLine = "", qY = userModelName ? 932 : 896;
    for (var qi = 0; qi < qWords.length; qi++) {
      var test = qLine ? (qLine + " " + qWords[qi]) : qWords[qi];
      if (g.measureText(test).width > 420 && qLine) {
        g.fillText(qLine, 56, qY);
        qLine = qWords[qi];
        qY += 34;
      } else {
        qLine = test;
      }
    }
    if (qLine) g.fillText(qLine, 56, qY);

    // 4축 배지
    var axisTxt = data.code.split("").map(function (c) { return c + " " + (AXIS_KO[c] || ""); }).join(" · ");
    g.fillStyle = "rgba(10,9,15,0.78)";
    g.fillRect(56, 1082, 410, 48);
    g.strokeStyle = "rgba(233,199,123,0.55)";
    g.lineWidth = 1.5;
    g.strokeRect(56, 1082, 410, 48);
    g.fillStyle = "#f3d893";
    g.font = "800 21px Pretendard,sans-serif";
    g.fillText(axisTxt, 74, 1114);

    // 4. 중단 우측: PERSONAL ARCHIVE · DEEP STATS (기존 심층 속성 그대로!)
    var sx = 508, sy = 735, sw = W - 56 - sx, sh = 420;
    g.fillStyle = "rgba(10,9,15,0.76)";
    g.fillRect(sx, sy, sw, sh);
    g.strokeStyle = "rgba(233,199,123,0.42)";
    g.lineWidth = 1.5;
    g.strokeRect(sx, sy, sw, sh);

    g.fillStyle = "#f3d893";
    g.font = "900 19px Pretendard,sans-serif";
    g.fillText("PERSONAL ARCHIVE : DEEP STATS", sx + 22, sy + 36);
    g.strokeStyle = "rgba(233,199,123,0.28)";
    g.beginPath(); g.moveTo(sx + 22, sy + 50); g.lineTo(sx + sw - 22, sy + 50); g.stroke();

    var shownStats = data.stats.slice(0, 8);
    var rowY = sy + 84;
    shownStats.forEach(function (item) {
      g.textAlign = "left";
      g.fillStyle = "#f8fafc";
      g.font = "800 21px Pretendard,sans-serif";
      var lbl = item.label.length > 18 ? item.label.slice(0, 18) + "…" : item.label;
      g.fillText("• " + lbl, sx + 22, rowY);
      if (item.pct) {
        g.textAlign = "right";
        g.fillStyle = "#fcd34d";
        g.font = "900 23px Pretendard,sans-serif";
        g.fillText(item.pct, sx + sw - 22, rowY);
      }
      rowY += 42;
    });

    // 5. 하단: 좌측 QR 코드 + 우측 덕냥이 교수님 검증 & 금색 옥새
    g.strokeStyle = "rgba(233,199,123,0.35)";
    g.beginPath(); g.moveTo(56, 1208); g.lineTo(W - 56, 1208); g.stroke();

    // QR 박스
    g.fillStyle = "#ffffff";
    g.fillRect(56, 1232, 148, 148);
    if (qrImgCache && qrImgCache.complete && qrImgCache.naturalWidth) {
      try { g.drawImage(qrImgCache, 62, 1238, 136, 136); } catch (_) {}
    }

    g.textAlign = "left";
    g.fillStyle = "#f3d893";
    g.font = "900 22px Pretendard,sans-serif";
    g.fillText("CERTIFIED BY DUCKJI", 224, 1278);
    g.fillStyle = "#ffffff";
    g.font = "700 20px Pretendard,sans-serif";
    g.fillText("QR 스캔 · 나도 심층 MBTI 테스트", 224, 1312);
    g.fillStyle = "rgba(246,241,231,0.72)";
    g.font = "600 18px Pretendard,sans-serif";
    g.fillText("www.duckji.com/saju-mbti", 224, 1344);

    // 우측 공식 검증 + 옥새
    g.textAlign = "right";
    g.fillStyle = "#f3d893";
    g.font = "900 18px Pretendard,sans-serif";
    g.fillText("SPECIAL CERTIFIED RESULT", W - 156, 1278);
    g.fillStyle = "#ffffff";
    g.font = "900 28px Pretendard,sans-serif";
    g.fillText("덕냥이 교수님 검증", W - 156, 1316);
    g.fillStyle = "rgba(246,241,231,0.72)";
    g.font = "600 17px Pretendard,sans-serif";
    g.fillText("DUCKJI · DUCKSOON ATELIER", W - 156, 1348);

    // 옥새
    g.fillStyle = "#b91c1c";
    g.fillRect(W - 138, 1254, 82, 82);
    g.strokeStyle = "#f3d893";
    g.lineWidth = 3;
    g.strokeRect(W - 138, 1254, 82, 82);
    g.fillStyle = "#fde68a";
    g.textAlign = "center";
    g.font = "900 24px 'Hahmlet',serif";
    g.fillText("大吉", W - 97, 1290);
    g.fillText("大利", W - 97, 1320);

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

    // 기존 .rhero를 숨기고(데이터 참조 유지), 잡지 표지 UI를 위에 렌더링
    var orig = heroHost.querySelector(".rhero");
    if (orig) orig.style.display = "none";

    var mag = document.getElementById("djMagShell");
    if (mag) mag.remove();
    mag = document.createElement("div");
    mag.id = "djMagShell";
    mag.className = "djmag-shell";

    var renderCover = function () {
      var now = new Date();
      var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
      var axisTxt = data.code.split("").map(function (c) { return c + " " + (AXIS_KO[c] || ""); }).join(" · ");
      var displayName = userModelName ? ("「" + escHtml(userModelName) + "」") : ("「" + escHtml(data.nick) + "」");

      var statHtml = data.stats.slice(0, 8).map(function (s) {
        return '<div class="djmag-stat">' +
          '<div class="djmag-stat-l">• ' + escHtml(s.label) + (s.sub ? '<span class="djmag-stat-sub">' + escHtml(s.sub) + '</span>' : '') + '</div>' +
          (s.pct ? '<div class="djmag-stat-r">' + escHtml(s.pct) + '</div>' : '') +
        '</div>';
      }).join("");

      mag.innerHTML =
        '<div class="djmag-cover">' +
          (userPhotoDataUrl ? '<img class="djmag-bg" src="' + userPhotoDataUrl + '" alt="표지 모델 사진" />' : '') +
          '<div class="djmag-vignette"></div>' +
          '<div class="djmag-top">' +
            '<h2 class="djmag-masthead">' + escHtml(data.code) + '</h2>' +
            '<div class="djmag-subbar">' +
              '<div class="djmag-brand">' +
                '<div class="djmag-logo">D</div>' +
                '<div class="djmag-brand-tx"><b>' + escHtml(ENG_SUB[data.code] || "SIGNATURE TYPE") + '</b><span>DUCKJI · DUCKSOON ATELIER</span></div>' +
              '</div>' +
              '<div class="djmag-ed">DUCKJI SPECIAL EDITION<span>' + archNo + '</span></div>' +
            '</div>' +
            (!userPhotoDataUrl
              ? '<div style="text-align:center"><button type="button" class="djmag-photo-hint" id="djMagQuickPhoto">📸 내 사진을 넣으면 내가 표지 모델인 잡지가 완성됩니다!</button></div>'
              : '') +
          '</div>' +
          '<div class="djmag-mid">' +
            '<div class="djmag-story">' +
              '<span class="djmag-kicker">EXCLUSIVE COVER STORY</span>' +
              '<div class="djmag-name">' + displayName + '</div>' +
              (userModelName ? '<div style="font-size:13.5px;font-weight:800;color:#fde68a">' + escHtml(data.nick) + '</div>' : '') +
              (data.quote ? '<div class="djmag-quote">' + escHtml(data.quote) + '</div>' : '') +
              '<div class="djmag-vert">' + escHtml(axisTxt) + '</div>' +
            '</div>' +
            '<div class="djmag-stats">' +
              '<div class="djmag-stats-h"><span>PERSONAL ARCHIVE · 심층 속성</span><span>DEEP STATS</span></div>' +
              '<div class="djmag-stat-list">' + statHtml + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="djmag-bot">' +
            '<div class="djmag-qr-wrap">' +
              '<img class="djmag-qr" src="' + QR_URL + '" alt="덕지 심층 MBTI QR코드" crossorigin="anonymous" />' +
              '<div class="djmag-qr-tx"><b>CERTIFIED BY DUCKJI</b>QR 스캔 · 심층 MBTI 바로가기<br>duckji.com/saju-mbti</div>' +
            '</div>' +
            '<div class="djmag-cert">' +
              '<div class="djmag-cert-tx">SPECIAL CERTIFIED RESULT<b>덕냥이 교수님 검증</b>DUCKJI · ATELIER</div>' +
              '<div class="djmag-seal"><span>大吉</span><span>大利</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="djmag-ctrl">' +
          '<div class="djmag-ctrl-note">✨ 본인 사진을 첨부하면 내가 표지 모델인 잡지 화보가 완성됩니다!</div>' +
          '<div class="djmag-ctrl-row">' +
            '<input type="text" class="djmag-name-in" id="djMagNameIn" placeholder="표지에 넣을 내 이름 (선택)" value="' + escHtml(userModelName) + '" />' +
            '<input type="file" accept="image/*" id="djMagFileIn" style="display:none" />' +
            '<button type="button" class="djmag-up-btn" id="djMagUpBtn">📷 ' + (userPhotoDataUrl ? '사진 변경' : '내 사진 넣기') + '</button>' +
            '<button type="button" class="djmag-dl-btn" id="djMagDlBtn">🖼 잡지 표지 저장</button>' +
          '</div>' +
        '</div>';

      var fileIn = mag.querySelector("#djMagFileIn");
      var upBtn = mag.querySelector("#djMagUpBtn");
      var quickBtn = mag.querySelector("#djMagQuickPhoto");
      var dlBtn = mag.querySelector("#djMagDlBtn");
      var nameIn = mag.querySelector("#djMagNameIn");

      if (upBtn && fileIn) upBtn.addEventListener("click", function () { fileIn.click(); });
      if (quickBtn && fileIn) quickBtn.addEventListener("click", function () { fileIn.click(); });
      if (fileIn) {
        fileIn.addEventListener("change", function () {
          handlePhotoFile(fileIn.files && fileIn.files[0], renderCover);
        });
      }
      if (nameIn) {
        nameIn.addEventListener("input", function () {
          userModelName = nameIn.value.trim();
          var nmEl = mag.querySelector(".djmag-name");
          if (nmEl) nmEl.textContent = userModelName ? ("「" + userModelName + "」") : ("「" + data.nick + "」");
        });
      }
      if (dlBtn) dlBtn.addEventListener("click", function () { downloadMagazineCover(data); });
    };

    renderCover();
    heroHost.insertBefore(mag, heroHost.firstChild);

    // 하단 기존 이미지 저장 버튼(#saveImgBtn) 영역에도 사진 첨부 버튼 추가 + 잡지 표지 PNG 저장 연동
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
            renderCover();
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
  setTimeout(enhanceHeroToMagazine, 400);
})();
