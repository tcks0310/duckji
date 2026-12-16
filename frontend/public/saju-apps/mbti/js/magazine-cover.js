(function () {
  if (window.__DUCKJI_MAGAZINE_COVER) return;
  window.__DUCKJI_MAGAZINE_COVER = true;

  var LOGO_URL = "/images/logo-gold.png";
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
  }
  preloadAssets();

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
      ".djmag-shell{margin:0 0 22px;font-family:Pretendard,-apple-system,BlinkMacSystemFont,sans-serif;color:#fff}" +
      ".djmag-cover{position:relative;width:100%;aspect-ratio:3/4;min-height:580px;border-radius:16px;overflow:hidden;background:radial-gradient(circle at 50% 34%,#2c241b 0%,#141218 56%,#09080c 100%);box-shadow:0 28px 64px rgba(0,0,0,.72);display:flex;flex-direction:column;justify-content:space-between;padding:22px 22px 18px;box-sizing:border-box}" +
      "@media(max-width:480px){.djmag-cover{min-height:540px;padding:18px 15px 15px}}" +
      ".djmag-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 20%;z-index:0}" +
      ".djmag-vignette{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(180deg,rgba(6,5,9,.64) 0%,rgba(6,5,9,.08) 26%,rgba(6,5,9,.12) 52%,rgba(6,5,9,.86) 100%),radial-gradient(circle at 50% 38%,transparent 34%,rgba(6,5,9,.52) 100%)}" +
      ".djmag-top,.djmag-mid,.djmag-bot{position:relative;z-index:2}" +
      ".djmag-masthead{font-family:'Bodoni Moda','Hahmlet',Georgia,serif;font-weight:600;font-size:clamp(76px,19.5vw,138px);line-height:.88;letter-spacing:.08em;text-align:center;margin:0;padding-top:2px;background:linear-gradient(180deg,#fff9ea 0%,#f0d9a2 55%,#cfa75b 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 8px 22px rgba(0,0,0,.72))}" +
      ".djmag-subbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.24)}" +
      ".djmag-brand{display:flex;align-items:center;gap:9px}" +
      ".djmag-logo-img{height:30px;width:auto;object-fit:contain;filter:drop-shadow(0 3px 10px rgba(0,0,0,.75));flex-shrink:0}" +
      ".djmag-brand-tx b{display:block;font-size:11.5px;letter-spacing:.16em;color:#ffffff;font-weight:800;line-height:1.25;text-shadow:0 2px 10px rgba(0,0,0,.85)}" +
      ".djmag-brand-tx span{display:block;font-size:9px;letter-spacing:.14em;color:#ebd197;font-weight:700;text-shadow:0 2px 8px rgba(0,0,0,.85)}" +
      ".djmag-ed{text-align:right;font-size:10px;letter-spacing:.12em;color:#ffffff;font-weight:700;line-height:1.38;text-shadow:0 2px 10px rgba(0,0,0,.88)}" +
      ".djmag-ed span{display:block;font-size:8.8px;letter-spacing:.1em;color:rgba(255,255,255,.78);font-weight:500}" +
      ".djmag-photo-hint{margin:12px auto 0;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;background:rgba(10,9,14,.55);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.32);color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;text-shadow:0 1px 6px rgba(0,0,0,.7)}" +
      ".djmag-mid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:end;margin:auto 0 14px;padding-top:24px}" +
      "@media(max-width:460px){.djmag-mid{grid-template-columns:1fr;gap:12px}}" +
      ".djmag-story{display:flex;flex-direction:column;gap:6px;text-align:left}" +
      ".djmag-kicker{font-size:9.5px;letter-spacing:.18em;font-weight:800;color:#ebd197;text-shadow:0 2px 10px rgba(0,0,0,.9)}" +
      ".djmag-model-name{font-size:clamp(22px,5.2vw,30px);font-weight:900;color:#ffffff;line-height:1.15;letter-spacing:-.02em;text-shadow:0 4px 16px rgba(0,0,0,.92)}" +
      ".djmag-hash-main{font-size:clamp(19px,4.5vw,25px);font-weight:900;color:#ffffff;line-height:1.2;letter-spacing:-.02em;text-shadow:0 4px 16px rgba(0,0,0,.92)}" +
      ".djmag-hash-sub{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;font-weight:700;color:#ebd197;text-shadow:0 2px 10px rgba(0,0,0,.9)}" +
      ".djmag-quote{font-size:11.5px;line-height:1.5;color:rgba(255,255,255,.92);font-weight:500;word-break:keep-all;text-shadow:0 2px 12px rgba(0,0,0,.95);max-width:250px}" +
      ".djmag-vert{display:inline-flex;align-items:center;gap:6px;margin-top:3px;padding:4px 9px;border-radius:6px;background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.32);width:fit-content;font-size:10px;font-weight:700;color:#ffffff;letter-spacing:.08em;text-shadow:0 1px 6px rgba(0,0,0,.85)}" +
      /* 우측 하단: 창/박스 없이 화보 위에 바로 떠 있는 모던 타이포그래피 */
      ".djmag-stats{text-align:right;padding:0;background:none;border:none}" +
      ".djmag-stats-h{font-size:9.5px;letter-spacing:.18em;font-weight:800;color:#ebd197;margin-bottom:8px;text-shadow:0 2px 10px rgba(0,0,0,.95)}" +
      ".djmag-stat-list{display:flex;flex-direction:column;gap:6px}" +
      ".djmag-stat{display:flex;align-items:baseline;justify-content:flex-end;gap:8px;font-size:12px;line-height:1.3;text-shadow:0 2px 12px rgba(0,0,0,.96),0 1px 3px rgba(0,0,0,.95)}" +
      ".djmag-stat-l{color:#ffffff;font-weight:600;letter-spacing:-.01em}" +
      ".djmag-stat-r{color:#f3d893;font-weight:900;font-size:13px;font-variant-numeric:tabular-nums}" +
      ".djmag-bot{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.2)}" +
      ".djmag-qr-wrap{display:flex;align-items:center;gap:9px}" +
      ".djmag-qr{width:56px;height:56px;border-radius:6px;background:#fff;padding:3px;box-shadow:0 6px 16px rgba(0,0,0,.65);flex-shrink:0}" +
      ".djmag-qr-tx{font-size:9px;line-height:1.45;color:rgba(255,255,255,.84);text-align:left;text-shadow:0 2px 8px rgba(0,0,0,.9)}" +
      ".djmag-qr-tx b{display:block;color:#ebd197;font-size:10px;letter-spacing:.1em;font-weight:800}" +
      ".djmag-cert{text-align:right;display:flex;align-items:center;gap:8px}" +
      ".djmag-cert-tx{font-size:9px;line-height:1.4;color:rgba(255,255,255,.84);text-shadow:0 2px 8px rgba(0,0,0,.9)}" +
      ".djmag-cert-tx b{display:block;font-size:11.5px;color:#ffffff;font-weight:800}" +
      ".djmag-seal{width:38px;height:38px;border-radius:6px;background:linear-gradient(135deg,#8f1d1d,#c81e1e);border:1.5px solid #ebd197;color:#fef0c7;font-family:'Hahmlet',serif;font-weight:900;font-size:11.5px;line-height:1.05;display:flex;flex-direction:column;align-items:center;justify-content:center;letter-spacing:.06em;box-shadow:0 6px 16px rgba(0,0,0,.65);flex-shrink:0}" +
      ".djmag-ctrl{margin-top:10px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(235,209,151,.28);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}" +
      ".djmag-ctrl-note{font-size:12px;color:#f3d893;font-weight:800;word-break:keep-all}" +
      ".djmag-ctrl-row{display:flex;gap:6px;flex-wrap:wrap;width:100%}" +
      ".djmag-name-in{flex:1;min-width:130px;padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.38);color:#fff;font-size:12.5px}" +
      ".djmag-up-btn{padding:9px 13px;border-radius:10px;border:none;background:linear-gradient(135deg,#f8d479,#d99b26);color:#191104;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}" +
      ".djmag-dl-btn{padding:9px 13px;border-radius:10px;border:1px solid rgba(235,209,151,.55);background:rgba(235,209,151,.12);color:#f3d893;font-size:12.5px;font-weight:900;cursor:pointer;white-space:nowrap}";
    document.head.appendChild(st);
  }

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

    // 우측은 가장 임팩트 있는 핵심 5개 수치만 모던하게 선별
    return {
      code: code,
      nick: nick,
      nickTag: "#" + nick.replace(/\s+/g, "_"),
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

    // 1. 배경 (사진 or 다크 에디토리얼 스튜디오)
    var bgGrad = g.createRadialGradient(W * 0.5, H * 0.34, 60, W * 0.5, H * 0.5, H * 0.72);
    bgGrad.addColorStop(0, "#2c241b");
    bgGrad.addColorStop(0.55, "#141218");
    bgGrad.addColorStop(1, "#08070c");
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    if (userPhotoImg && userPhotoImg.naturalWidth > 0) {
      var iw = userPhotoImg.naturalWidth, ih = userPhotoImg.naturalHeight;
      var scale = Math.max(W / iw, H / ih);
      var dw = iw * scale, dh = ih * scale;
      var dx = (W - dw) / 2;
      var dy = (H - dh) * 0.2;
      g.drawImage(userPhotoImg, dx, dy, dw, dh);
    }

    // 세련된 보그 스타일 상/하단 그라데이션 비네팅
    var topV = g.createLinearGradient(0, 0, 0, H);
    topV.addColorStop(0, "rgba(6,5,9,0.68)");
    topV.addColorStop(0.26, "rgba(6,5,9,0.08)");
    topV.addColorStop(0.52, "rgba(6,5,9,0.14)");
    topV.addColorStop(1, "rgba(6,5,9,0.90)");
    g.fillStyle = topV;
    g.fillRect(0, 0, W, H);

    // 2. 최상단 초대형 샴페인 골드 세리프 MBTI 매스트헤드 (절대 안 잘리게 여유 배치)
    g.save();
    g.shadowColor = "rgba(0,0,0,0.72)";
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

    // 얇은 화이트 헤어라인
    g.strokeStyle = "rgba(255,255,255,0.26)";
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(58, 282); g.lineTo(W - 58, 282); g.stroke();

    // 좌측 공식 금색 덕지 로고 이미지 + 영문 타이틀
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

    // 우측 스페셜 에디션
    var now = new Date();
    var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
    g.textAlign = "right";
    g.fillStyle = "#ffffff";
    g.font = "700 21px Pretendard,sans-serif";
    g.fillText("DUCKJI SPECIAL EDITION", W - 58, 322);
    g.fillStyle = "rgba(255,255,255,0.78)";
    g.font = "500 17px Pretendard,sans-serif";
    g.fillText(archNo, W - 58, 348);

    // 3. 중단 좌측: EXCLUSIVE COVER STORY + 트렌디 #해시태그
    g.textAlign = "left";
    g.fillStyle = "#ebd197";
    g.font = "800 19px Pretendard,sans-serif";
    g.fillText("EXCLUSIVE COVER STORY", 58, 836);

    var curY = 898;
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

    // 인용구 (흰색 + 깊은 그림자)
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

    // 4축 미니 배지
    var axisTxt = data.code.split("").map(function (c) { return c + " " + (AXIS_KO[c] || ""); }).join(" · ");
    g.fillStyle = "rgba(0,0,0,0.42)";
    g.fillRect(58, 1114, 396, 44);
    g.strokeStyle = "rgba(255,255,255,0.34)";
    g.lineWidth = 1.5;
    g.strokeRect(58, 1114, 396, 44);
    g.fillStyle = "#ffffff";
    g.font = "700 20px Pretendard,sans-serif";
    g.fillText(axisTxt, 76, 1143);

    // 4. 중단 우측: 박스/창 없는 순수 모던 에디토리얼 5 KEY STATS
    g.textAlign = "right";
    g.fillStyle = "#ebd197";
    g.font = "800 19px Pretendard,sans-serif";
    g.fillText("PERSONAL ARCHIVE : 5 KEY STATS", W - 58, 862);

    var sy = 914;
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

    // 5. 하단: 좌측 QR 코드 + 우측 공식 인증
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
    g.fillText("CERTIFIED BY DUCKJI", 222, 1280);
    g.fillStyle = "#ffffff";
    g.font = "600 20px Pretendard,sans-serif";
    g.fillText("QR 스캔 · 나도 심층 MBTI 테스트", 222, 1314);
    g.fillStyle = "rgba(255,255,255,0.74)";
    g.font = "500 18px Pretendard,sans-serif";
    g.fillText("www.duckji.com/saju-mbti", 222, 1346);

    g.textAlign = "right";
    g.fillStyle = "#ebd197";
    g.font = "800 18px Pretendard,sans-serif";
    g.fillText("SPECIAL CERTIFIED RESULT", W - 154, 1280);
    g.fillStyle = "#ffffff";
    g.font = "800 27px Pretendard,sans-serif";
    g.fillText("덕냥이 교수님 검증", W - 154, 1316);
    g.fillStyle = "rgba(255,255,255,0.74)";
    g.font = "500 17px Pretendard,sans-serif";
    g.fillText("DUCKJI · DUCKSOON ATELIER", W - 154, 1348);
    g.restore();

    // 옥새
    g.fillStyle = "#b91c1c";
    g.fillRect(W - 136, 1258, 78, 78);
    g.strokeStyle = "#ebd197";
    g.lineWidth = 2.5;
    g.strokeRect(W - 136, 1258, 78, 78);
    g.fillStyle = "#fef0c7";
    g.textAlign = "center";
    g.font = "900 23px 'Hahmlet',serif";
    g.fillText("大吉", W - 97, 1292);
    g.fillText("大利", W - 97, 1321);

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

    var orig = heroHost.querySelector(".rhero");
    if (orig) orig.style.display = "none";

    var mag = document.createElement("div");
    mag.id = "djMagShell";
    mag.className = "djmag-shell";

    var renderCover = function () {
      var now = new Date();
      var archNo = "ARCHIVE No. " + now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
      var axisTxt = data.code.split("").map(function (c) { return c + " " + (AXIS_KO[c] || ""); }).join(" · ");

      var statHtml = data.stats.map(function (s) {
        return '<div class="djmag-stat">' +
          '<span class="djmag-stat-l">• ' + escHtml(s.label) + '</span>' +
          '<span class="djmag-stat-r">' + escHtml(s.pct) + '</span>' +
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
                '<img class="djmag-logo-img" src="' + LOGO_URL + '" alt="DUCKJI 로고" crossorigin="anonymous" />' +
                '<div class="djmag-brand-tx"><b>' + escHtml(ENG_SUB[data.code] || "SIGNATURE TYPE") + '</b><span>DUCKJI · DUCKSOON ATELIER</span></div>' +
              '</div>' +
              '<div class="djmag-ed">DUCKJI SPECIAL EDITION<span>' + archNo + '</span></div>' +
            '</div>' +
            (!userPhotoDataUrl
              ? '<div style="text-align:center"><button type="button" class="djmag-photo-hint" id="djMagQuickPhoto">📸 내 사진을 넣으면 내가 표지 모델인 잡지가 완성됩니다</button></div>'
              : '') +
          '</div>' +
          '<div class="djmag-mid">' +
            '<div class="djmag-story">' +
              '<span class="djmag-kicker">EXCLUSIVE COVER STORY</span>' +
              (userModelName ? '<div class="djmag-model-name">「' + escHtml(userModelName) + '」</div>' : '') +
              '<div class="djmag-hash-main">' + escHtml(data.nickTag) + '</div>' +
              (data.miniTags.length ? '<div class="djmag-hash-sub">' + data.miniTags.map(escHtml).join(" ") + '</div>' : '') +
              (data.quote ? '<div class="djmag-quote">' + escHtml(data.quote) + '</div>' : '') +
              '<div class="djmag-vert">' + escHtml(axisTxt) + '</div>' +
            '</div>' +
            '<div class="djmag-stats">' +
              '<div class="djmag-stats-h">PERSONAL ARCHIVE : 5 KEY STATS</div>' +
              '<div class="djmag-stat-list">' + statHtml + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="djmag-bot">' +
            '<div class="djmag-qr-wrap">' +
              '<img class="djmag-qr" src="' + QR_URL + '" alt="덕지 심층 MBTI QR코드" crossorigin="anonymous" />' +
              '<div class="djmag-qr-tx"><b>CERTIFIED BY DUCKJI</b>QR 스캔 · 심층 MBTI<br>duckji.com/saju-mbti</div>' +
            '</div>' +
            '<div class="djmag-cert">' +
              '<div class="djmag-cert-tx">SPECIAL CERTIFIED RESULT<b>덕냥이 교수님 검증</b>DUCKJI · ATELIER</div>' +
              '<div class="djmag-seal"><span>大吉</span><span>大利</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="djmag-ctrl">' +
          '<div class="djmag-ctrl-note">✨ 본인 사진을 첨부하면 프로필로 쓰기 좋은 잡지 표지가 완성됩니다!</div>' +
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
          renderCover();
          var again = mag.querySelector("#djMagNameIn");
          if (again) { again.focus(); again.selectionStart = again.selectionEnd = again.value.length; }
        });
      }
      if (dlBtn) dlBtn.addEventListener("click", function () { downloadMagazineCover(data); });
    };

    renderCover();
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
