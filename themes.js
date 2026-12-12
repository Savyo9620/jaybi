/* جيبي — قوالب تصميم البطاقات حسب نوع المحل
   القالب يُختار تلقائياً من نوع المحل، والألوان والشعار بيد الإدارة.
   الرسمة (hero) تُرسم في المتصفح بمقاس 1125×432 (= شريط Apple Wallet بمقاس 375×144 نقطة × 3)
   وتُستخدم في: Apple Wallet + Google Wallet + صفحة البطاقة على الويب.
   شكلان لكل قالب:
     s = بطاقة أختام: الاسم في الشريط العلوي (0..62 نقطة) والأختام يرسمها الخادم تحته
     b = رصيد/نقاط: الاسم في الأعلى، والرصيد يظهر فوق الرسمة */
(function () {
  const T = {};
  window.JB_THEMES = T;

  // الألوان الافتراضية لكل قالب (تُطبَّق عند اختيار النوع، ويمكن تغييرها)
  T.list = {
    cafe:       { name: "كافيه",           bg: "#2b1b11", fg: "#f6ebdf", accent: "#c8894f" },
    restaurant: { name: "مطعم",            bg: "#161616", fg: "#ffffff", accent: "#e0a94a" },
    beauty:     { name: "كوزمتك وتجميل",   bg: "#2a1242", fg: "#ffffff", accent: "#e7a6ff" },
    pharmacy:   { name: "صيدلية",          bg: "#0b3a2c", fg: "#ffffff", accent: "#42d392" },
    clinic:     { name: "عيادة",           bg: "#0d3440", fg: "#ffffff", accent: "#5fd6c6" },
    store:      { name: "متجر",            bg: "#0a1f3d", fg: "#ffffff", accent: "#2fb6ff" },
    classic:    { name: "كلاسيك",          bg: "#5b1220", fg: "#ffffff", accent: "#e8c26a" }
  };
  T.CATEGORY_THEME = { cafe: "cafe", restaurant: "restaurant", salon: "beauty", beauty: "beauty", pharmacy: "pharmacy", clinic: "clinic", store: "store", other: "classic" };
  T.forCategory = (cat) => T.CATEGORY_THEME[cat] || "classic";
  T.W = 1125; T.H = 432; T.BAND = 186; // 62 نقطة × 3

  /* ---------------- أدوات الألوان ---------------- */
  const rgb = (hex) => {
    let h = String(hex || "#000").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v * (1 - t) + y[i] * t)).join(",")})`; };
  const lum = (hex) => { const c = rgb(hex); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; };
  T.rgba = rgba; T.mix = mix; T.lum = lum;

  /* ---------------- أشكال مساعدة ---------------- */
  function rr(x, a, b, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); }
  function glow(x, cx, cy, r, col) {
    const g = x.createRadialGradient(cx, cy, 2, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
  }
  function grad(x, W, H, c, a, b) {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, mix(c.bg, a[0], a[1])); g.addColorStop(1, mix(c.bg, b[0], b[1]));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function leaf(x, px, py, len, ang, col, lw = 4) {
    x.save(); x.translate(px, py); x.rotate(ang); x.strokeStyle = col; x.lineWidth = lw;
    x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * .5, -len * .36, len, 0); x.quadraticCurveTo(len * .5, len * .36, 0, 0); x.stroke();
    x.beginPath(); x.moveTo(0, 0); x.lineTo(len * .9, 0); x.stroke(); x.restore();
  }
  function bean(x, cx, cy, s, ang, col) {
    x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = col;
    x.beginPath(); x.ellipse(0, 0, s, s * .68, 0, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = "destination-out"; x.lineWidth = s * .16; x.strokeStyle = "#000";
    x.beginPath(); x.moveTo(-s * .8, 0); x.bezierCurveTo(-s * .3, -s * .3, s * .3, s * .3, s * .8, 0); x.stroke();
    x.restore();
  }
  function star(x, cx, cy, R, r, col) {
    x.fillStyle = col; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
    x.closePath(); x.fill();
  }
  function sparkle(x, cx, cy, r, col) {
    x.fillStyle = col; x.beginPath();
    x.moveTo(cx, cy - r * 3); x.quadraticCurveTo(cx, cy, cx + r * 3, cy); x.quadraticCurveTo(cx, cy, cx, cy + r * 3);
    x.quadraticCurveTo(cx, cy, cx - r * 3, cy); x.quadraticCurveTo(cx, cy, cx, cy - r * 3); x.fill();
  }
  function plus(x, cx, cy, k, col) {
    x.fillStyle = col; rr(x, cx - k / 2.6, cy - k, k / 1.3, k * 2, k * .22); x.fill(); rr(x, cx - k, cy - k / 2.6, k * 2, k / 1.3, k * .22); x.fill();
  }

  /* ---------------- رسومات القوالب ----------------
     bg(x, W, H, c, L)   خلفية كاملة (L.stamps = شكل الأختام)
     icon(x, cx, cy, s, c) الأيقونة (حجمها الأساسي ≈ نصف قطر 130) */
  const ART = {
    cafe: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, [c.accent, .14], ["#000", .35]);
        x.lineCap = "round";
        for (const [r, a, lw] of [[540, .22, 26], [630, .12, 10], [450, .08, 6]]) {
          x.strokeStyle = rgba(c.accent, a); x.lineWidth = lw; x.beginPath(); x.arc(W + 60, H + 280, r, Math.PI + .2, Math.PI + 1.3); x.stroke();
        }
        const beans = L.stamps ? [[W * .3, 40, 16, .6], [W * .72, 150, 13, -.4]] : [[W * .2, H - 50, 20, .5], [W * .34, H - 90, 15, -.6], [W * .44, H - 30, 17, 1.1]];
        for (const [bx, by, s, a] of beans) bean(x, bx, by, s, a, rgba(c.accent, .22));
        if (!L.stamps) { leaf(x, 60, H - 6, 120, -0.75, rgba(c.accent, .32)); leaf(x, 150, H + 24, 90, -1.1, rgba(c.accent, .22)); }
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s); x.lineCap = "round"; x.lineJoin = "round";
        glow(x, 0, 10, 200, rgba(c.accent, .25));
        x.strokeStyle = rgba(c.accent, .95); x.lineWidth = 8;
        x.beginPath(); x.ellipse(0, 78, 125, 22, 0, 0, Math.PI * 2); x.stroke();
        x.beginPath(); x.moveTo(-85, -38); x.quadraticCurveTo(-80, 66, 0, 66); x.quadraticCurveTo(80, 66, 85, -38); x.closePath(); x.stroke();
        x.beginPath(); x.arc(102, -2, 27, -1.2, 1.3); x.stroke();
        x.fillStyle = rgba(c.accent, .3); x.beginPath(); x.ellipse(0, -38, 85, 16, 0, 0, Math.PI * 2); x.fill();
        x.lineWidth = 6; x.strokeStyle = rgba(c.fg, .4);
        for (const dx of [-30, 0, 30]) { x.beginPath(); x.moveTo(dx, -72); x.bezierCurveTo(dx - 18, -108, dx + 18, -128, dx, -165); x.stroke(); }
        x.restore();
      }
    },
    restaurant: {
      bg(x, W, H, c, L) {
        x.fillStyle = c.bg; x.fillRect(0, 0, W, H);
        const g = x.createRadialGradient(W * .8, H * .55, 10, W * .8, H * .55, 600);
        g.addColorStop(0, rgba(c.accent, .34)); g.addColorStop(.5, rgba(c.accent, .1)); g.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.strokeStyle = rgba(c.accent, .07); x.lineWidth = 3;
        for (let i = -H; i < W; i += 36) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke(); }
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s); x.lineCap = "round";
        glow(x, 0, 0, 190, rgba(c.accent, .2));
        x.strokeStyle = rgba(c.accent, .95); x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 108, 0, Math.PI * 2); x.stroke();
        x.lineWidth = 3; x.strokeStyle = rgba(c.accent, .5); x.beginPath(); x.arc(0, 0, 80, 0, Math.PI * 2); x.stroke();
        x.lineWidth = 8; x.strokeStyle = rgba(c.accent, .95);
        x.beginPath(); x.moveTo(-158, -40); x.lineTo(-158, 100); x.stroke();
        for (const d of [-15, 0, 15]) { x.beginPath(); x.moveTo(-158 + d, -100); x.lineTo(-158 + d, -48); x.stroke(); }
        x.beginPath(); x.moveTo(-173, -48); x.quadraticCurveTo(-158, -30, -143, -48); x.stroke();
        x.beginPath(); x.moveTo(158, 100); x.lineTo(158, -100); x.quadraticCurveTo(192, -40, 158, 4); x.stroke();
        x.restore();
      }
    },
    beauty: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, [c.accent, .2], ["#000", .32]);
        for (let k = 0; k < 7; k++) {
          x.strokeStyle = rgba(c.accent, .04 + k * .025); x.lineWidth = 3 + k;
          x.beginPath(); x.moveTo(-40, H * .25 - k * 16); x.bezierCurveTo(W * .3, H * .92 - k * 18, W * .55, H * .45 - k * 14, W * .82, H + 20); x.stroke();
        }
        const pts = L.stamps ? [[W * .92, 52, 6], [W * .96, 150, 4]] : [[W * .5, 230, 8], [W * .42, H * .86, 6], [W * .3, 250, 5]];
        for (const [sx, sy, r] of pts) sparkle(x, sx, sy, r, rgba(c.fg, .8));
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        glow(x, -20, -20, 170, rgba(c.accent, .45));
        x.strokeStyle = rgba(c.accent, .95); x.lineWidth = 8; x.lineCap = "round"; x.beginPath(); x.arc(0, 0, 102, -2.6, 1.9); x.stroke();
        star(x, 0, 0, 58, 25, rgba(c.fg, .96));
        sparkle(x, 124, -98, 8, rgba(c.fg, .9));
        sparkle(x, -118, 88, 5, rgba(c.accent, .9));
        x.restore();
      }
    },
    pharmacy: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, [c.accent, .1], ["#000", .3]);
        // شبكة صلبان طبية خفيفة
        for (let yy = 30; yy < H; yy += 72)
          for (let xx = (yy / 72) % 2 ? 40 : 76; xx < W; xx += 72) plus(x, xx, yy, 7, rgba(c.fg, .05));
        const g = x.createRadialGradient(W * .82, H * .62, 10, W * .82, H * .62, 420);
        g.addColorStop(0, rgba(c.accent, .22)); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        glow(x, 0, 0, 190, rgba(c.accent, .25));
        // صليب الصيدلية
        x.save(); x.translate(-48, -10); plus(x, 0, 0, 62, rgba(c.accent, .95)); plus(x, 0, 0, 30, rgba(c.fg, .2)); x.restore();
        // كبسولة مائلة
        x.save(); x.translate(70, 38); x.rotate(-0.75);
        rr(x, -95, -36, 190, 72, 36); x.fillStyle = rgba(c.fg, .95); x.fill();
        x.save(); rr(x, -95, -36, 190, 72, 36); x.clip(); x.fillStyle = rgba(c.accent, .95); x.fillRect(0, -40, 100, 80); x.restore();
        x.lineWidth = 5; x.strokeStyle = rgba(c.bg, .35); x.beginPath(); x.moveTo(0, -36); x.lineTo(0, 36); x.stroke();
        x.fillStyle = "rgba(255,255,255,.35)"; rr(x, -78, -24, 60, 12, 6); x.fill();
        x.restore();
        x.restore();
      }
    },
    clinic: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, [c.accent, .14], ["#000", .3]);
        x.strokeStyle = rgba(c.accent, .3); x.lineWidth = 5; x.lineJoin = "round"; x.lineCap = "round"; x.beginPath();
        const y = L.stamps ? H - 26 : H * .84; x.moveTo(0, y);
        for (const [px, py] of [[W * .22, y], [W * .26, y - 60], [W * .3, y + 28], [W * .34, y - 100], [W * .38, y], [W * .62, y], [W * .64, y - 26], [W * .66, y], [W, y]]) x.lineTo(px, py);
        x.stroke();
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        x.strokeStyle = rgba(c.fg, .08); x.lineWidth = 3;
        for (const r of [150, 200]) { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); }
        x.fillStyle = rgba(c.accent, .2); x.beginPath(); x.arc(0, 0, 114, 0, Math.PI * 2); x.fill();
        x.strokeStyle = rgba(c.accent, .6); x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 114, 0, Math.PI * 2); x.stroke();
        plus(x, 0, 0, 62, rgba(c.accent, .97));
        x.restore();
      }
    },
    store: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, [c.accent, .14], ["#000", .4]);
        for (let row = 0; row < 12; row++)
          for (let i = 0; i < 60; i++) {
            const px = i * (W / 56), py = H * .7 + Math.sin(i * .18 + row * .45) * 34 + row * 9;
            x.fillStyle = rgba(c.accent, .05 + (row / 12) * .34); x.beginPath(); x.arc(px, py, 2.4, 0, Math.PI * 2); x.fill();
          }
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s); x.lineJoin = "round"; x.lineCap = "round";
        glow(x, 0, 0, 220, rgba(c.accent, .35));
        // حقيبة تسوق
        x.strokeStyle = rgba(c.accent, .95); x.lineWidth = 8;
        rr(x, -100, -50, 200, 170, 22); x.stroke();
        x.beginPath(); x.moveTo(-45, -50); x.lineTo(-45, -82); x.arc(0, -82, 45, Math.PI, 0); x.lineTo(45, -50); x.stroke();
        x.fillStyle = rgba(c.accent, .18); rr(x, -100, -50, 200, 170, 22); x.fill();
        star(x, 0, 38, 34, 15, rgba(c.fg, .95));
        x.restore();
      }
    },
    classic: {
      bg(x, W, H, c, L) {
        grad(x, W, H, c, ["#fff", lum(c.bg) > .5 ? 0 : .06], ["#000", .28]);
        x.strokeStyle = rgba(c.fg, .05); x.lineWidth = 12;
        for (let i = -H; i < W; i += 42) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + H, 0); x.stroke(); }
      },
      icon(x, cx, cy, s, c) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        glow(x, 0, 0, 180, rgba(c.accent, .25));
        x.strokeStyle = rgba(c.accent, .95); x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 105, 0, Math.PI * 2); x.stroke();
        x.lineWidth = 3; x.strokeStyle = rgba(c.accent, .5); x.beginPath(); x.arc(0, 0, 82, 0, Math.PI * 2); x.stroke();
        star(x, 0, 0, 52, 22, rgba(c.accent, .95));
        x.restore();
      }
    }
  };

  /* ---------------- رسم الشريط الكامل (متزامن — حمّل الخط قبله بـ T.ready) ---------------- */
  T.ready = function () {
    if (!T._ready) {
      T._ready = Promise.race([
        Promise.all(['800 80px "Tajawal"', '700 40px "Tajawal"'].map((f) => document.fonts.load(f))).catch(() => {}),
        new Promise((r) => setTimeout(r, 2500))
      ]);
    }
    return T._ready;
  };

  function fitFont(x, txt, weight, start, maxW, min) {
    let s = start;
    do { x.font = `${weight} ${s}px Tajawal, Cairo, sans-serif`; s -= 2; } while (x.measureText(txt).width > maxW && s > min);
  }

  // opts: { theme, name, kind: "s" | "b", colors: {bg, fg, accent} }
  T.drawHero = function (canvas, opts) {
    const W = T.W, H = T.H, B = T.BAND; canvas.width = W; canvas.height = H;
    const x = canvas.getContext("2d");
    const c = { bg: opts.colors.bg || "#5b1220", fg: opts.colors.fg || "#ffffff", accent: opts.colors.accent || "#e8c26a" };
    const art = ART[opts.theme] || ART.classic, stamps = opts.kind === "s";
    art.bg(x, W, H, c, { stamps });
    if (stamps) {
      art.icon(x, 118, 94, .4, c);
      // تعتيم خفيف تحت الأختام لتبرز
      const g = x.createLinearGradient(0, B - 20, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.22)");
      x.fillStyle = g; x.fillRect(0, B - 20, W, H - B + 20);
    } else {
      art.icon(x, W - 190, 292, .74, c);
    }
    // اسم المحل في وسط الشريط العلوي
    x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
    const name = String(opts.name || "").trim();
    fitFont(x, name, 800, 78, W * (stamps ? .6 : .7), 30);
    x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 14; x.shadowOffsetY = 2;
    x.fillStyle = c.fg; x.fillText(name, W / 2, 92);
    x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = c.accent; rr(x, W / 2 - 45, 142, 90, 8, 4); x.fill();
    return canvas;
  };

  // نسخة مخزنة مؤقتاً كصورة (للمعاينة وصفحة البطاقة)
  const cache = new Map();
  T.heroURL = function (opts) {
    const key = JSON.stringify(opts);
    if (cache.has(key)) return cache.get(key);
    const url = T.drawHero(document.createElement("canvas"), opts).toDataURL("image/png");
    if (cache.size > 30) cache.clear();
    cache.set(key, url);
    return url;
  };
  T.heroBlob = (opts) => new Promise((res) => T.drawHero(document.createElement("canvas"), opts).toBlob(res, "image/png"));
})();
