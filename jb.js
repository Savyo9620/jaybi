/* جيبي — أدوات مشتركة لكل الصفحات */
(function () {
  const C = window.JB_CONFIG || {};
  const JB = {};
  window.JB = JB;

  JB.base = location.href.split(/[?#]/)[0].replace(/[^/]*$/, "");
  JB.param = (k) => new URLSearchParams(location.search).get(k) || "";

  JB.store = {
    get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  JB.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  JB.safeColor = (c, d) => (/^#[0-9a-fA-F]{3,8}$/.test(c || "") ? c : d);
  JB.safeUrl = (u) => (/^https:\/\//.test(u || "") ? u : "");
  JB.fmt = (n) => Number(n || 0).toLocaleString("en-US");

  JB.ERR = {
    NET: "تعذّر الاتصال — تحقق من الإنترنت",
    NOT_FOUND: "هذه البطاقة غير موجودة",
    INACTIVE: "هذه البطاقة أو البرنامج موقوف",
    EXPIRED: "انتهت مدة هذا العرض",
    BAD_PIN: "الرقم السري غير صحيح",
    LOCKED: "محاولات خاطئة كثيرة — انتظر 15 دقيقة",
    EMPTY: "الرصيد لا يكفي",
    FULL: "البطاقة ممتلئة — استبدل المكافأة أولاً",
    NOT_ENOUGH: "الرصيد لا يكفي لهذه المكافأة",
    BAD_AMOUNT: "قيمة غير صالحة",
    TOO_SMALL: "المبلغ أقل من أن يعطي نقطة",
    BAD_NAME: "اكتب اسمك (حرفان على الأقل)",
    BUSY: "ضغط كبير الآن، حاول بعد قليل",
    NOTHING: "لا توجد عملية للتراجع عنها",
    TOO_OLD: "لا يمكن التراجع عن عملية مضى عليها أكثر من 24 ساعة",
    NOT_ADMIN: "هذا الحساب ليس مديراً",
    BAD_PIN_FORMAT: "الرقم السري من 4 إلى 10 أرقام",
    AUTH: "انتهت الجلسة — سجّل الدخول من جديد",
    BAD_MESSAGE: "الرسالة يجب أن تكون بين حرفين و200 حرف",
    MSG_LIMIT: "وصلت للحد: 3 رسائل كل 24 ساعة",
    BAD_LOCATION: "الموقع غير صحيح",
    BAD_PHONE: "اكتب رقم هاتف صحيح (مثال: 07xx xxx xxxx)",
    ALREADY_JOINED: "هذا الرقم مسجّل مسبقاً في هذا المحل"
  };
  JB.err = (e) => JB.ERR[e] || "حدث خطأ غير متوقع";

  /* ---------- الاتصال بـ Supabase ---------- */
  JB.rpc = async function (fn, body, opts = {}) {
    const headers = { "Content-Type": "application/json", apikey: C.SUPABASE_KEY };
    let token = null;
    if (opts.auth) token = await JB.auth.token();
    if (token) headers.Authorization = "Bearer " + token;
    else if ((C.SUPABASE_KEY || "").startsWith("eyJ")) headers.Authorization = "Bearer " + C.SUPABASE_KEY;
    try {
      const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(body || {}) });
      if (r.status === 401 || r.status === 403) return { ok: false, error: opts.auth ? "AUTH" : "NET" };
      if (!r.ok) return { ok: false, error: "NET" };
      return await r.json();
    } catch (e) { return { ok: false, error: "NET" }; }
  };

  /* ---------- دخول المدير ---------- */
  JB.auth = {
    KEY: "jb_admin_session",
    session() { return JB.store.get(this.KEY); },
    async login(email, password) {
      try {
        const r = await fetch(`${C.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: "POST", headers: { "Content-Type": "application/json", apikey: C.SUPABASE_KEY },
          body: JSON.stringify({ email, password })
        });
        const j = await r.json();
        if (!r.ok || !j.access_token) return { ok: false, error: j.error_description || j.msg || "بيانات الدخول غير صحيحة" };
        this.save(j);
        return { ok: true };
      } catch (e) { return { ok: false, error: JB.ERR.NET }; }
    },
    save(j) {
      JB.store.set(this.KEY, { access_token: j.access_token, refresh_token: j.refresh_token,
        expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), email: j.user && j.user.email });
    },
    async token() {
      const s = this.session();
      if (!s) return null;
      if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
      try {
        const r = await fetch(`${C.SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST", headers: { "Content-Type": "application/json", apikey: C.SUPABASE_KEY },
          body: JSON.stringify({ refresh_token: s.refresh_token })
        });
        const j = await r.json();
        if (!r.ok || !j.access_token) { this.logout(); return null; }
        this.save(j);
        return j.access_token;
      } catch (e) { return s.access_token; }
    },
    logout() { JB.store.del(this.KEY); }
  };

  JB.uploadLogo = async function (file) {
    const token = await JB.auth.token();
    if (!token) return { ok: false, error: JB.ERR.AUTH };
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    try {
      const r = await fetch(`${C.SUPABASE_URL}/storage/v1/object/jb-logos/${path}`, {
        method: "POST", headers: { apikey: C.SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": file.type || "image/png" },
        body: file
      });
      if (!r.ok) {
        let msg = ""; try { const j = await r.json(); msg = j.message || j.error || ""; } catch (e) {}
        if (/bucket not found/i.test(msg)) return { ok: false, error: "مجلد الشعارات غير موجود — شغّل ملف التحديث في SQL Editor" };
        if (/row-level security|unauthorized|403/i.test(msg + r.status)) return { ok: false, error: "لا توجد صلاحية رفع — شغّل ملف التحديث في SQL Editor" };
        return { ok: false, error: "تعذّر رفع الشعار" + (msg ? ": " + msg : "") };
      }
      return { ok: true, url: `${C.SUPABASE_URL}/storage/v1/object/public/jb-logos/${path}` };
    } catch (e) { return { ok: false, error: JB.ERR.NET }; }
  };

  /* صورة اسم المحل لبطاقة Apple Wallet — تُرسم بخط عربي في المتصفح وتُرفع إلى brand/<id>.png */
  JB.renderBrand = async function (b) {
    try { await document.fonts.load('800 80px "Tajawal"'); } catch (e) {}
    const W = 1125, H = 150, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
    let size = 80;
    do { x.font = `800 ${size}px Tajawal, Cairo, sans-serif`; size -= 2; } while (x.measureText(b.name).width > W * 0.86 && size > 30);
    x.fillStyle = JB.safeColor(b.color_fg, "#ffffff");
    x.fillText(b.name, W / 2, H * 0.47);
    x.fillStyle = JB.safeColor(b.color_accent, "#e8c26a");
    const bw = 72; x.beginPath(); x.roundRect ? x.roundRect(W / 2 - bw / 2, H - 16, bw, 7, 4) : x.rect(W / 2 - bw / 2, H - 16, bw, 7); x.fill();
    return new Promise((res) => c.toBlob(res, "image/png"));
  };
  JB.uploadBrand = async function (b) {
    const token = await JB.auth.token();
    if (!token || !b.id) return { ok: false };
    const blob = await JB.renderBrand(b);
    if (!blob) return { ok: false };
    try {
      const r = await fetch(`${C.SUPABASE_URL}/storage/v1/object/jb-logos/brand/${b.id}.png`, {
        method: "POST",
        headers: { apikey: C.SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "image/png", "x-upsert": "true", "cache-control": "max-age=60" },
        body: blob
      });
      return { ok: r.ok };
    } catch (e) { return { ok: false }; }
  };

  /* ---------- واجهة ---------- */
  JB.toast = function (text, kind = "") {
    let t = document.getElementById("jb-toast");
    if (!t) { t = document.createElement("div"); t.id = "jb-toast"; document.body.appendChild(t); }
    t.textContent = text; t.className = "show " + kind;
    clearTimeout(t._h); t._h = setTimeout(() => (t.className = ""), 2800);
  };
  JB.vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  JB.CATEGORY = { restaurant: "مطعم", cafe: "كافيه", beauty: "كوزمتك وتجميل", salon: "صالون", pharmacy: "صيدلية", clinic: "عيادة", store: "متجر", other: "محل آخر" };
  JB.KIND = { stamps: "بطاقة أختام", prepaid: "رصيد مسبق الدفع", points: "بطاقة نقاط", credit: "رصيد نقدي (دينار)" };
  JB.cur = (cfg) => (cfg && cfg.currency) || "د.ع";
  JB.money = (n, cfg) => `${JB.fmt(n)} ${JB.cur(cfg)}`;
  // يقرأ مبلغاً مكتوباً بأرقام عربية أو إنجليزية مع فواصل
  JB.parseAmount = (v) => {
    const s = String(v || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^0-9]/g, "");
    return s ? parseInt(s, 10) : 0;
  };

  const ICON = {
    gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>'
  };
  JB.ICON = ICON;

  JB.stampMax = (cfg) => Math.max(1, ...((cfg && cfg.rewards) || []).map((r) => +r.at || 0), 0) || 10;

  /* ---------- قوالب التصميم (themes.js) ---------- */
  const TH = () => window.JB_THEMES;
  JB.ready = () => (TH() ? TH().ready() : Promise.resolve());
  JB.themeOf = (b) => (TH() ? TH().forCategory(b && b.category) : "classic");
  JB.heroOpts = (b, kind) => ({
    theme: JB.themeOf(b), name: (b.name || "").trim(), kind: kind === "stamps" ? "s" : "b",
    colors: { bg: JB.safeColor(b.color_bg, "#5b1220"), fg: JB.safeColor(b.color_fg, "#ffffff"), accent: JB.safeColor(b.color_accent, "#e8c26a") }
  });

  /* ملخص البطاقة — نفس منطق بطاقة Apple Wallet في الخادم */
  JB.summary = function (p, bal) {
    const cfg = p.config || {}, rewards = cfg.rewards || [];
    if (p.kind === "stamps") {
      const max = JB.stampMax(cfg);
      const next = rewards.map((r) => +r.at).filter((a) => a > bal).sort((a, b) => a - b)[0];
      const ready = rewards.filter((r) => bal >= +r.at).map((r) => String(r.label));
      return { label: "الأختام", short: `${bal}/${max}`, value: `${bal} / ${max}`, max,
        next: ready.length ? `🎁 ${ready[ready.length - 1]}` : next ? `باقي ${next - bal}` : "—", nextLabel: ready.length ? "مكافأة جاهزة" : "المكافأة التالية" };
    }
    if (p.kind === "credit") { const v = JB.money(bal, cfg); return { label: "الرصيد", short: v, value: v, next: "", nextLabel: "" }; }
    if (p.kind === "prepaid") { const u = String(cfg.unit || "رصيد"); return { label: u, short: JB.fmt(bal), value: JB.fmt(bal), unit: u, next: "", nextLabel: "" }; }
    const next = rewards.map((r) => +r.cost).filter((c) => c > bal).sort((a, b) => a - b)[0];
    const ready = rewards.filter((r) => bal >= +r.cost).map((r) => String(r.label));
    return { label: "النقاط", short: JB.fmt(bal), value: JB.fmt(bal), unit: "نقطة",
      next: ready.length ? `🎁 ${ready[ready.length - 1]}` : next ? `باقي ${JB.fmt(next - bal)}` : "", nextLabel: ready.length ? "مكافأة جاهزة" : "المكافأة التالية" };
  };

  /* الأختام فوق الشريط — نفس حسابات الخادم (stampStrip) بوحدة النقاط 375×144 */
  function stampsSvg(total, filled, tiers, c) {
    const W = 375, H = 144, top = 62, bottom = H - 14;
    total = Math.max(1, Math.min(30, total));
    const rows = total <= 6 ? 1 : total <= 14 ? 2 : 3, cols = Math.ceil(total / rows);
    const padX = 22, gap = rows > 1 ? 9 : 12;
    const size = Math.min((W - padX * 2 - gap * (cols - 1)) / cols, (bottom - top - gap * (rows - 1)) / rows, 58), r = size / 2;
    const gridW = cols * size + (cols - 1) * gap, gridH = rows * size + (rows - 1) * gap;
    const x0 = (W - gridW) / 2, y0 = top + (bottom - top - gridH) / 2;
    const T = TH(), dark = T ? T.lum(c.bg) <= .5 : true;
    const empty = T ? T.mix(c.bg, "#ffffff", dark ? .1 : .55) : "rgba(255,255,255,.12)";
    const onAc = T && T.lum(c.accent) > .6 ? "#1e1a17" : "#ffffff";
    let out = "";
    for (let i = 0; i < total; i++) {
      const row = Math.floor(i / cols), col = i % cols, n = i + 1;
      const cx = W - (x0 + col * (size + gap) + r), cy = y0 + row * (size + gap) + r;
      out += `<circle cx="${cx}" cy="${cy + r * .06}" r="${r}" fill="rgba(0,0,0,.08)"/>`;
      const box = (k, svg) => `<svg x="${cx - r * k}" y="${cy - r * k}" width="${2 * r * k}" height="${2 * r * k}" viewBox="0 0 24 24">${svg}</svg>`;
      if (n <= filled) {
        out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.accent}"/>` +
          box(.62, `<path d="M5 12l5 5L20 7" fill="none" stroke="${onAc}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`);
      } else if (tiers.has(n)) {
        out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${empty}" fill-opacity=".9"/><circle cx="${cx}" cy="${cy}" r="${r - Math.max(1, r * .05)}" fill="none" stroke="${c.accent}" stroke-width="${Math.max(1.5, r * .1)}"/>` +
          box(.55, `<g fill="none" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></g>`);
      } else {
        out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${empty}" fill-opacity=".9"/><circle cx="${cx}" cy="${cy}" r="${r - .6}" fill="none" stroke="${c.fg}" stroke-opacity=".22" stroke-width="${Math.max(1.2, r * .05)}"/>`;
      }
    }
    return `<svg class="jp-over" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
  }

  /* بطاقة الزبون بشكل بطاقة المحفظة — تُستخدم في صفحة البطاقة وصفحة الانضمام ومعاينة لوحة الإدارة */
  JB.cardVisual = function (info, card, opts = {}) {
    const b = info.business, p = info.program, cfg = p.config || {};
    const o = JB.heroOpts(b, p.kind), c = o.colors;
    const lb = TH() ? TH().mix(c.fg, c.bg, .38) : c.fg;
    const logo = JB.safeUrl(b.logo_url);
    const bal = card ? card.balance : (opts.balance || 0);
    const s = JB.summary(p, bal);
    let hero = "";
    try { hero = TH() ? TH().heroURL(o) : ""; } catch (e) { hero = ""; }

    let over = "";
    if (p.kind === "stamps") {
      const tiers = new Set((cfg.rewards || []).map((r) => +r.at));
      over = stampsSvg(s.max, bal, tiers, c);
    } else {
      over = `<div class="jp-primary"><small>${JB.esc(p.title || "")}</small><b>${JB.esc(s.value)}</b>${s.unit && p.kind !== "credit" ? `<i>${JB.esc(s.unit)}</i>` : ""}</div>`;
    }

    const fields = card
      ? [["الاسم", card.name], ...(s.next ? [[s.nextLabel, s.next]] : []), ["رقم البطاقة", String(card.number).padStart(4, "0")]]
      : [["البرنامج", p.title || ""], ...(s.next && s.next !== "—" ? [[s.nextLabel, s.next]] : [])];

    const qr = card && !opts.noQr
      ? `<div class="jp-qr"><div class="box">${window.jbQR(JB.base + "card.html?k=" + card.token, { fg: "#111" })}<a class="jp-by" href="https://openend.jitakapp.com/" target="_blank" rel="noopener">By Open End Technology</a></div></div>` : "";

    return `
    <div class="jb-pass" style="--bg:${c.bg};--fg:${c.fg};--ac:${c.accent};--lb:${lb}">
      <div class="jp-head">
        ${logo ? `<img class="jp-logo" src="${JB.esc(logo)}" alt="">` : `<div class="jp-logo jp-logo-txt">${JB.esc((b.name || "؟").trim().charAt(0))}</div>`}
        <div class="jp-hf"><small>${JB.esc(s.label)}</small><b>${JB.esc(s.short)}</b></div>
      </div>
      <div class="jp-strip">${hero ? `<img src="${hero}" alt="">` : `<div class="jp-noimg">${JB.esc(b.name)}</div>`}${over}</div>
      <div class="jp-fields">${fields.map(([k, v]) => `<div><small>${JB.esc(k)}</small><b>${JB.esc(v)}</b></div>`).join("")}</div>
      ${qr}
    </div>`;
  };

  /* رفع رسمتي البطاقة إلى التخزين: hero/<id>-s.png (أختام) و hero/<id>-b.png (رصيد/نقاط)
     يقرأها الخادم لبناء بطاقة Apple Wallet و Google Wallet */
  JB.heroPath = (id, k) => `hero/${id}-${k}.png`;
  JB.heroPublic = (id, k) => `${C.SUPABASE_URL}/storage/v1/object/public/jb-logos/${JB.heroPath(id, k)}`;
  JB.uploadHeroes = async function (b) {
    const token = await JB.auth.token();
    if (!token || !b.id || !TH()) return { ok: false };
    await JB.ready();
    let ok = true;
    for (const k of ["s", "b"]) {
      const o = JB.heroOpts(b, k === "s" ? "stamps" : "points");
      const blob = await TH().heroBlob(o);
      if (!blob) { ok = false; continue; }
      try {
        const r = await fetch(`${C.SUPABASE_URL}/storage/v1/object/jb-logos/${JB.heroPath(b.id, k)}`, {
          method: "POST",
          headers: { apikey: C.SUPABASE_KEY, Authorization: "Bearer " + token, "Content-Type": "image/png", "x-upsert": "true", "cache-control": "max-age=60" },
          body: blob
        });
        if (!r.ok) ok = false;
      } catch (e) { ok = false; }
    }
    return { ok };
  };
  // هل رُفعت الرسمة لهذا المحل؟
  JB.hasHero = async function (id) {
    try { const r = await fetch(JB.heroPublic(id, "s") + "?t=" + Date.now(), { method: "HEAD", cache: "no-store" }); return r.ok; } catch (e) { return true; }
  };

  JB.rewardsList = function (info, balance) {
    const p = info.program, cfg = p.config || {};
    const list = cfg.rewards || [];
    if (p.kind === "credit") {
      const ps = cfg.presets || [];
      if (!ps.length) return "";
      return `<div class="jb-rewards"><h3>الخدمات والأسعار</h3>${ps.map((r) =>
        `<div class="jb-reward"><span class="lb">${JB.esc(r.label)}</span><span class="ct" style="font-weight:700;color:var(--ink)">${JB.money(r.amount, cfg)}</span></div>`).join("")}</div>`;
    }
    if (!list.length || p.kind === "prepaid") return "";
    const key = p.kind === "stamps" ? "at" : "cost";
    const unit = p.kind === "stamps" ? "ختم" : "نقطة";
    return `<div class="jb-rewards"><h3>المكافآت</h3>${list.map((r, i) => {
      const ok = balance >= +r[key];
      return `<div class="jb-reward ${ok ? "ok" : ""}"><span class="ic">${ICON.gift}</span><span class="lb">${JB.esc(r.label)}</span><span class="ct">${JB.fmt(r[key])} ${unit}</span>${ok ? '<span class="tag">متاحة</span>' : ""}</div>`;
    }).join("")}</div>`;
  };

  /* زر إضافة البطاقة للمحفظة — زر واحد بشعاري Apple و Google:
     آيفون ← Apple Wallet، أندرويد ← Google Wallet، الكمبيوتر ← زران */
  const APPLE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"/></svg>';
  const GOOGLE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>';
  JB.walletButtons = function (token) {
    const base = `${C.SUPABASE_URL}/functions/v1/jb-wallet`;
    const ua = navigator.userAgent || "";
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const android = /Android/.test(ua);
    const appleUrl = `${base}/apple?k=${encodeURIComponent(token)}`, googleUrl = `${base}/google?k=${encodeURIComponent(token)}`;
    const A = !!C.WALLET_APPLE, G = !!C.WALLET_GOOGLE;
    if (!A && !G) return "";
    const icons = `<span class="wb-icons">${A ? `<i class="wb-apple">${APPLE_SVG}</i>` : ""}${G ? `<i class="wb-google">${GOOGLE_SVG}</i>` : ""}</span>`;
    const one = (href, name) => `<div class="wallet-row"><a class="wallet-btn" href="${href}">${icons}
        <span><small>إضافة إلى المحفظة</small>${name}</span></a></div>`;
    if (ios && A) return one(appleUrl, "Apple Wallet");
    if (android && G) return one(googleUrl, "Google Wallet");
    // الكمبيوتر وغيره: الزران
    const btn = (href, svg, name) => `<a class="wallet-btn" href="${href}"><span class="wb-icons"><i>${svg}</i></span><span><small>إضافة إلى</small>${name}</span></a>`;
    return `<div class="wallet-row">${A ? btn(appleUrl, APPLE_SVG, "Apple Wallet") : ""}${G ? btn(googleUrl, GOOGLE_SVG, "Google Wallet") : ""}</div>`;
  };

  /* دعوة صديق: نشارك رابط انضمام المحل نفسه (الصديق يسجّل من هاتفه برقمه) */
  JB.joinUrl = (code) => JB.base + "join.html?j=" + encodeURIComponent(code);
  JB.invite = async function (code, bizName) {
    const url = JB.joinUrl(code), text = `احصل على بطاقتك في ${bizName} — مجاناً بدون تطبيق`;
    try { if (navigator.share) { await navigator.share({ title: bizName, text, url }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(url); JB.toast("تم نسخ رابط الدعوة — أرسله لصديقك", "ok"); }
    catch (e) { prompt("انسخ رابط الدعوة:", url); }
  };
  JB.inviteButton = (code, bizName) => code ? `<button class="btn soft block invite-btn" onclick='JB.invite(${JSON.stringify(code)}, ${JSON.stringify(bizName).replace(/'/g, "&#39;")})'>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/></svg>
      ادعُ صديقاً لهذا المحل</button>` : "";

  /* صفحة باركود المحل للطباعة (A5) — صفحة مستقلة، بدون نوافذ منبثقة */
  JB.posterUrl = (p) => JB.base + "poster.html?j=" + encodeURIComponent(p.join_code);
  JB.openPoster = function (b, p) {
    const w = window.open(JB.posterUrl(p), "_blank");
    if (!w) location.href = JB.posterUrl(p);
  };

  /* بطاقاتي على هذا الجهاز */
  JB.myCards = {
    all() { return JB.store.get("jb_my_cards", []); },
    add(token, label) {
      const l = this.all().filter((x) => x.t !== token);
      l.unshift({ t: token, l: label, at: Date.now() });
      JB.store.set("jb_my_cards", l.slice(0, 50));
    }
  };
})();
