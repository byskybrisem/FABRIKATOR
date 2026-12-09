// LiveOps sekmesi: alan bazlı form, "mevcut → yeni", anlık sınır uyarısı, taslak/doğrulama/onay/geri alma.
// Hiçbir değer otomatik canlıya uygulanmaz: yalnız yönetici onayı + yazılan onay metni ile zamanlanır.
import { h, clear, tl, pct, num, dt, dtFull, toLocalInput, fromLocalInput } from "./util.js";
import { empty } from "./charts.js";

const TL = 100;
const LIM = {
  adCoin: { min: 500 * TL, max: 50_000 * TL }, reward: { min: 0, max: 50_000 * TL }, questGoal: { min: 1, max: 500 },
  bps: { min: 5_000, max: 20_000 }, effectBps: { min: 5_000, max: 30_000 }, orderBonusBps: { min: 10_000, max: 30_000 },
  orderQty: { min: 1, max: 500 }, windowMs: 14 * 86_400_000, items: 200, machines: 100, orders: 10, events: 10, announcements: 5,
  idLen: 40, titleLen: 60, bodyLen: 280,
};
const BRANCHES = { furniture: "Mobilya", textile: "Tekstil", plastics: "Plastik", food: "Gıda", metal: "Metal", building: "İnşaat", electronics: "Elektronik", automotive: "Otomotiv" };
const QUESTS = { sell: "Satış görevi", deliver: "Teslimat görevi", batch: "Parti görevi" };
const EFFECTS = { price: "Satış fiyatı", cost: "Hammadde maliyeti", time: "Üretim süresi", adCoin: "Reklam ödülü", login: "Giriş ödülü" };
const LEVELS = { info: "Bilgi", event: "Etkinlik", warning: "Uyarı" };
const BASE_DEFAULT = {
  schema: 1, version: 0, minApp: "0.0.0", maxApp: null,
  econ: { adCoin: 300000, loginRewards: [100000, 150000, 200000, 250000, 300000, 400000, 800000], freePack: 300000, price: { all: 10000, branch: {}, item: {} }, rawCost: { all: 10000, byKey: {} }, time: { all: 10000, branch: {} }, machine: { all: 10000, byKey: {} }, upkeep: 10000 },
  quests: [{ id: "sell", enabled: true, goal: 20, reward: 200000 }, { id: "deliver", enabled: true, goal: 1, reward: 300000 }, { id: "batch", enabled: true, goal: 2, reward: 200000 }],
  orders: [], events: [], announcements: [],
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const nowMin = () => Math.floor(Date.now() / 60000) * 60000;

const UNITS = {
  tl: { scale: 100, suffix: "TL", fmt: tl },
  pct: { scale: 100, suffix: "%", fmt: pct },
  int: { scale: 1, suffix: "", fmt: (v) => (v === undefined || v === null ? "—" : num(v)) },
};

/** Diff yolunu Türkçe etikete çevir. */
function pathLabel(p) {
  const br = (k) => BRANCHES[k] || k;
  let m;
  if (p === "econ.adCoin") return "Reklam ödülü";
  if (p === "econ.freePack") return "Günlük paket";
  if ((m = /^econ\.loginRewards\[(\d)\]$/.exec(p))) return "Giriş serisi · gün " + (Number(m[1]) + 1);
  if (p === "econ.upkeep") return "Bakım çarpanı";
  if ((m = /^econ\.(price|rawCost|time|machine)\.all$/.exec(p))) return { price: "Fiyat", rawCost: "Hammadde", time: "Süre", machine: "Makine" }[m[1]] + " çarpanı (tümü)";
  if ((m = /^econ\.price\.branch\.(.+)$/.exec(p))) return "Fiyat · kol: " + br(m[1]);
  if ((m = /^econ\.time\.branch\.(.+)$/.exec(p))) return "Süre · kol: " + br(m[1]);
  if ((m = /^econ\.price\.item\.(.+)$/.exec(p))) return "Fiyat · ürün: " + m[1];
  if ((m = /^econ\.rawCost\.byKey\.(.+)$/.exec(p))) return "Hammadde · " + m[1];
  if ((m = /^econ\.machine\.byKey\.(.+)$/.exec(p))) return "Makine · " + m[1];
  if ((m = /^quests\[(\d+)\]\.(goal|reward|enabled|id)$/.exec(p))) return "Görev " + (Number(m[1]) + 1) + " · " + { goal: "hedef", reward: "ödül", enabled: "açık", id: "kimlik" }[m[2]];
  if (p === "minApp") return "En düşük uygulama sürümü";
  if (p === "maxApp") return "En yüksek uygulama sürümü";
  if ((m = /^(orders|events|announcements)(\[\d+\])?(.*)$/.exec(p))) return { orders: "Özel sipariş", events: "Etkinlik", announcements: "Duyuru" }[m[1]] + (m[2] || "") + m[3];
  return p;
}
function fmtValue(path, v) {
  if (v === undefined) return "yok";
  if (v === null) return "sınırsız";
  if (typeof v === "boolean") return v ? "açık" : "kapalı";
  if (typeof v === "number") {
    if (/adCoin|freePack|loginRewards|reward$/i.test(path)) return tl(v);
    if (/^econ\.(price|rawCost|time|machine|upkeep)|[bB]ps$/.test(path)) return pct(v);
    if (/\.(from|to)$/.test(path)) return dtFull(v);
    return num(v);
  }
  if (typeof v === "string") return v;
  const t = JSON.stringify(v);
  return t.length > 70 ? t.slice(0, 67) + "…" : t;
}

export function createLiveops(ctx) {
  let base = null, work = null, baseVer = null, draftId = null, result = null, noteText = "";
  let root = null, data = null, dirtyEl = null;

  const admin = () => ctx.isAdmin();
  const lim = () => ({ ...LIM, ...((data && data.limits) || {}) });
  const isDirty = () => !!work && (draftId !== null || !same(work, base));
  const touch = () => { if (dirtyEl) { dirtyEl.hidden = !isDirty(); } };

  // ---- alan yapı taşları -------------------------------------------------------------
  function numField(label, obj, prop, baseVal, { min, max, unit = "int", hint, step } = {}) {
    const u = UNITS[unit];
    const delta = h("small", { class: "delta" });
    const warn = h("small", { class: "warn", role: "alert" });
    const input = h("input", { type: "number", inputmode: "decimal", step: step || (u.scale === 1 ? 1 : "any"), value: obj[prop] === undefined ? "" : obj[prop] / u.scale, disabled: !admin(), "aria-label": label });
    const refresh = () => {
      const raw = obj[prop];
      const changed = baseVal !== undefined ? raw !== baseVal : false;
      delta.textContent = baseVal === undefined ? "Yeni değer: " + u.fmt(raw) : "Mevcut: " + u.fmt(baseVal) + (changed ? "  →  Yeni: " + u.fmt(raw) : "  (değişmedi)");
      delta.classList.toggle("changed", changed);
      let msg = "";
      if (input.value.trim() === "" || !Number.isFinite(Number(input.value))) msg = "Geçerli bir sayı girin.";
      else if (!Number.isSafeInteger(Math.round(Number(input.value) * u.scale)) || (min !== undefined && raw < min) || (max !== undefined && raw > max))
        msg = "Sınır dışı: " + u.fmt(min) + " – " + u.fmt(max) + " aralığında olmalı.";
      warn.textContent = msg;
      input.dataset.bad = msg ? "1" : "0";
      input.setAttribute("aria-invalid", msg ? "true" : "false");
    };
    input.addEventListener("input", () => {
      const d = Number(input.value);
      if (input.value.trim() !== "" && Number.isFinite(d)) obj[prop] = Math.round(d * u.scale);
      refresh();
      touch();
    });
    refresh();
    return h("label", { class: "field" }, h("span", { class: "fl" }, label), h("span", { class: "inwrap" }, input, u.suffix ? h("em", null, u.suffix) : null), hint ? h("small", { class: "hint" }, hint) : null, delta, warn);
  }
  function textField(label, obj, prop, { max, area, base: baseVal, nullable, pattern, hint } = {}) {
    const delta = h("small", { class: "delta" });
    const warn = h("small", { class: "warn", role: "alert" });
    const input = area ? h("textarea", { rows: 2, maxlength: max, disabled: !admin(), "aria-label": label }) : h("input", { type: "text", maxlength: max, disabled: !admin(), "aria-label": label });
    input.value = obj[prop] === null || obj[prop] === undefined ? "" : obj[prop];
    const refresh = () => {
      let msg = "";
      const v = input.value.trim();
      if (!(nullable && v === "") && v === "") msg = "Boş bırakılamaz.";
      else if (pattern && v !== "" && !pattern.test(v)) msg = "Geçersiz biçim.";
      else if (max && v.length > max) msg = "En fazla " + max + " karakter.";
      warn.textContent = msg;
      input.dataset.bad = msg ? "1" : "0";
      if (baseVal !== undefined) {
        const changed = (obj[prop] ?? null) !== (baseVal ?? null);
        delta.textContent = "Mevcut: " + (baseVal === null ? "sınırsız" : baseVal) + (changed ? "  →  Yeni: " + (obj[prop] === null ? "sınırsız" : obj[prop]) : "  (değişmedi)");
        delta.classList.toggle("changed", changed);
      }
    };
    input.addEventListener("input", () => { const v = input.value.trim(); obj[prop] = nullable && v === "" ? null : input.value; refresh(); touch(); });
    refresh();
    return h("label", { class: "field" + (area ? " wide" : "") }, h("span", { class: "fl" }, label), input, hint ? h("small", { class: "hint" }, hint) : null, baseVal !== undefined ? delta : null, warn);
  }
  function selectField(label, obj, prop, options, onChange) {
    const sel = h("select", { disabled: !admin(), "aria-label": label }, Object.entries(options).map(([k, v]) => h("option", { value: k, selected: obj[prop] === k }, v)));
    sel.addEventListener("change", () => { obj[prop] = sel.value; onChange && onChange(); touch(); });
    return h("label", { class: "field" }, h("span", { class: "fl" }, label), sel);
  }
  function dateField(label, obj, prop, onChange) {
    const input = h("input", { type: "datetime-local", value: toLocalInput(obj[prop]), disabled: !admin(), "aria-label": label });
    input.addEventListener("input", () => { const v = fromLocalInput(input.value); if (Number.isFinite(v)) { obj[prop] = v; onChange && onChange(); touch(); } });
    return h("label", { class: "field" }, h("span", { class: "fl" }, label + " (İstanbul)"), input);
  }
  function windowWarn(item, el) {
    const L = lim();
    let msg = "";
    if (item.to <= item.from) msg = "Bitiş başlangıçtan sonra olmalı.";
    else if (item.to - item.from > L.windowMs) msg = "Pencere en fazla 14 gün olabilir.";
    el.textContent = msg;
    el.dataset.bad = msg ? "1" : "0";
  }

  // ---- geçersiz kılma satırları (kol / kimlik) ---------------------------------------
  function mapEditor(title, obj, baseObj, kind, maxN, hint) {
    const rows = Object.entries(obj).map(([key, val]) => ({ key, val }));
    const list = h("div", { class: "rows" });
    const sync = () => {
      for (const k of Object.keys(obj)) delete obj[k];
      for (const r of rows) if (r.key !== "") obj[r.key] = r.val;
      touch();
    };
    const draw = () => {
      clear(list);
      if (!rows.length) list.append(h("p", { class: "muted small" }, "Geçersiz kılma yok (genel çarpan geçerli)."));
      rows.forEach((r, i) => {
        const delta = h("small", { class: "delta" });
        const warn = h("small", { class: "warn", role: "alert" });
        let keyEl;
        if (kind === "branch") {
          keyEl = h("select", { disabled: !admin(), "aria-label": "Kol" }, Object.entries(BRANCHES).map(([k, v]) => h("option", { value: k, selected: r.key === k }, v)));
          keyEl.addEventListener("change", () => { r.key = keyEl.value; sync(); check(); });
        } else {
          keyEl = h("input", { type: "text", placeholder: "kimlik (örn. wood_chair)", maxlength: LIM.idLen, value: r.key, disabled: !admin(), "aria-label": "Kimlik" });
          keyEl.addEventListener("input", () => { r.key = keyEl.value.trim(); sync(); check(); });
        }
        const valEl = h("input", { type: "number", step: "any", value: r.val / 100, disabled: !admin(), "aria-label": "Çarpan (%)" });
        const check = () => {
          const L = lim().bps;
          let msg = "";
          if (!Number.isFinite(r.val) || valEl.value.trim() === "") msg = "Geçerli bir yüzde girin.";
          else if (r.val < L.min || r.val > L.max) msg = "Sınır dışı: " + pct(L.min) + " – " + pct(L.max);
          else if (r.key === "") msg = "Kimlik gerekli.";
          else if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(r.key)) msg = "Geçersiz kimlik biçimi.";
          else if (rows.filter((x) => x.key === r.key).length > 1) msg = "Yinelenen anahtar.";
          warn.textContent = msg;
          valEl.dataset.bad = msg ? "1" : "0";
          const b = baseObj[r.key];
          delta.textContent = "Mevcut: " + (b === undefined ? "yok" : pct(b)) + "  →  Yeni: " + pct(r.val);
          delta.classList.toggle("changed", b !== r.val);
        };
        valEl.addEventListener("input", () => { const d = Number(valEl.value); r.val = valEl.value.trim() === "" ? NaN : Math.round(d * 100); if (Number.isFinite(r.val)) sync(); check(); touch(); });
        check();
        const del = h("button", { type: "button", class: "ghost icon-btn", "aria-label": "Satırı kaldır", hidden: !admin(), onclick: () => { rows.splice(i, 1); sync(); draw(); } }, "✕");
        list.append(h("div", { class: "row" }, keyEl, h("span", { class: "inwrap" }, valEl, h("em", null, "%")), del, delta, warn));
      });
    };
    draw();
    const add = h("button", { type: "button", class: "ghost small-btn", hidden: !admin(), onclick: () => {
      if (rows.length >= maxN) return ctx.toast("En fazla " + maxN + " kayıt.", "warn");
      if (kind === "branch") {
        const free = Object.keys(BRANCHES).find((k) => !rows.some((r) => r.key === k));
        if (!free) return ctx.toast("Bütün kollar eklendi.", "warn");
        rows.push({ key: free, val: 10000 });
      } else rows.push({ key: "", val: 10000 });
      sync(); draw();
    } }, "+ Satır ekle");
    return h("div", { class: "subcard" }, h("div", { class: "sub-head" }, h("b", null, title), add), hint ? h("small", { class: "hint" }, hint) : null, list);
  }

  // ---- kayıt listeleri -----------------------------------------------------------------
  function listEditor(title, arr, max, make, fill, hint) {
    const box = h("div", { class: "list" });
    const draw = () => {
      clear(box);
      if (!arr.length) box.append(h("p", { class: "muted small" }, "Kayıt yok."));
      arr.forEach((item, i) => {
        const wwarn = h("small", { class: "warn", role: "alert" });
        const del = h("button", { type: "button", class: "ghost icon-btn", "aria-label": "Kaydı kaldır", hidden: !admin(), onclick: () => { arr.splice(i, 1); draw(); touch(); } }, "Kaldır");
        const card = h("div", { class: "subcard item" }, h("div", { class: "sub-head" }, h("b", null, title + " #" + (i + 1)), del), h("div", { class: "grid2" }, fill(item, () => windowWarn(item, wwarn))), wwarn);
        if ("from" in item) windowWarn(item, wwarn);
        box.append(card);
      });
    };
    draw();
    const add = h("button", { type: "button", class: "ghost small-btn", hidden: !admin(), onclick: () => {
      if (arr.length >= max) return ctx.toast("En fazla " + max + " kayıt.", "warn");
      arr.push(make(arr.length + 1)); draw(); touch();
    } }, "+ Ekle (" + arr.length + "/" + max + ")");
    add.addEventListener("click", () => (add.textContent = "+ Ekle (" + arr.length + "/" + max + ")"));
    return h("div", null, h("div", { class: "sub-head" }, h("small", { class: "hint" }, hint || ""), add), box);
  }

  function effectsEditor(ev) {
    const box = h("div", { class: "effects" });
    const draw = () => {
      clear(box);
      ev.effects.forEach((f, j) => {
        const tgt = textField("Hedef", f, "target", { max: LIM.idLen, hint: "all, kol kimliği ya da ürün/hammadde kimliği" });
        const row = h("div", { class: "row effect" },
          selectField("Etki", f, "kind", EFFECTS, () => { if (f.kind === "adCoin" || f.kind === "login") { f.target = "all"; draw(); } }),
          tgt,
          numField("Çarpan", f, "bps", undefined, { min: lim().effectBps.min, max: lim().effectBps.max, unit: "pct" }),
          h("button", { type: "button", class: "ghost icon-btn", hidden: !admin(), "aria-label": "Etkiyi kaldır", onclick: () => { ev.effects.splice(j, 1); draw(); touch(); } }, "✕"));
        box.append(row);
      });
      if (ev.effects.length < 4) box.append(h("button", { type: "button", class: "ghost small-btn", hidden: !admin(), onclick: () => { ev.effects.push({ kind: "price", target: "all", bps: 11000 }); draw(); touch(); } }, "+ Etki ekle"));
    };
    draw();
    return h("div", { class: "wide" }, h("span", { class: "fl" }, "Etkiler (1–4)"), box);
  }

  // ---- bölümler --------------------------------------------------------------------------
  function section(title, subtitle, ...body) {
    return h("details", { class: "glass sec", open: true }, h("summary", null, h("span", null, title), subtitle ? h("small", null, subtitle) : null), h("div", { class: "sec-body" }, body));
  }

  function buildForm() {
    const L = lim(), e = work.econ, b = base.econ;
    const rewards = h("div", { class: "grid2" }, e.loginRewards.map((_, i) => numField("Gün " + (i + 1), e.loginRewards, i, b.loginRewards[i], { ...L.reward, unit: "tl" })));
    const quests = work.quests.map((q, i) => {
      const bq = base.quests.find((x) => x.id === q.id) || q;
      const chk = h("input", { type: "checkbox", checked: q.enabled, disabled: !admin() });
      chk.addEventListener("change", () => { q.enabled = chk.checked; touch(); });
      return h("div", { class: "subcard" }, h("div", { class: "sub-head" }, h("b", null, QUESTS[q.id] || q.id), h("label", { class: "switch" }, chk, h("span", null, "Etkin" + (bq.enabled !== q.enabled ? " (mevcut: " + (bq.enabled ? "açık" : "kapalı") + ")" : "")))),
        h("div", { class: "grid2" }, numField("Hedef", q, "goal", bq.goal, { ...L.questGoal }), numField("Ödül", q, "reward", bq.reward, { ...L.reward, unit: "tl" })));
    });
    const mult = (label, obj, prop, bv) => numField(label, obj, prop, bv, { ...L.bps, unit: "pct", hint: "100% = değişiklik yok" });
    return [
      section("Ödüller", "Kuruş olarak saklanır, TL olarak girilir", h("div", { class: "grid2" }, numField("Reklam ödülü (Ücretsiz sermaye)", e, "adCoin", b.adCoin, { ...L.adCoin, unit: "tl" }), numField("Günlük ücretsiz paket", e, "freePack", b.freePack, { ...L.reward, unit: "tl" })), h("h4", null, "7 günlük giriş serisi"), rewards),
      section("Günlük görevler", "Hedef, ödül ve etkinlik durumu", h("div", { class: "grid3" }, quests)),
      section("Ekonomi çarpanları", "Yüzde olarak girilir, baz puan olarak gönderilir", h("div", { class: "grid2" },
        mult("Satış fiyatı (tümü)", e.price, "all", b.price.all), mult("Hammadde maliyeti (tümü)", e.rawCost, "all", b.rawCost.all), mult("Üretim süresi (tümü)", e.time, "all", b.time.all), mult("Yeni makine fiyatı (tümü)", e.machine, "all", b.machine.all), mult("Bakım maliyeti", e, "upkeep", b.upkeep)),
        mapEditor("Fiyat · kol bazında", e.price.branch, b.price.branch, "branch", 8), mapEditor("Fiyat · ürün bazında", e.price.item, b.price.item, "id", L.items),
        mapEditor("Süre · kol bazında", e.time.branch, b.time.branch, "branch", 8), mapEditor("Hammadde · kimlik bazında", e.rawCost.byKey, b.rawCost.byKey, "id", L.items),
        mapEditor("Makine · kimlik bazında", e.machine.byKey, b.machine.byKey, "id", L.machines)),
      section("Özel siparişler", "En fazla " + L.orders + " · en çok 14 gün", listEditor("Sipariş", work.orders, L.orders,
        (n) => ({ id: "siparis-" + n, title: "", item: "", qty: 1, bonusBps: 12000, from: nowMin(), to: nowMin() + 3 * 86400000 }),
        (o, win) => [textField("Kimlik", o, "id", { max: L.idLen, pattern: /^[a-z0-9][a-z0-9_.-]*$/i }), textField("Başlık", o, "title", { max: L.titleLen }), textField("Ürün kimliği", o, "item", { max: L.idLen, pattern: /^[a-z0-9][a-z0-9_.-]*$/i }),
          numField("Adet", o, "qty", undefined, { ...L.orderQty }), numField("Bonus çarpanı", o, "bonusBps", undefined, { ...L.orderBonusBps, unit: "pct" }), dateField("Başlangıç", o, "from", win), dateField("Bitiş", o, "to", win)])),
      section("Etkinlik ve kampanyalar", "Etkiler ve pencere (en çok 14 gün)", listEditor("Etkinlik", work.events, L.events,
        (n) => ({ id: "etkinlik-" + n, type: "event", title: "", body: "", from: nowMin(), to: nowMin() + 3 * 86400000, effects: [{ kind: "price", target: "all", bps: 11000 }] }),
        (v, win) => [textField("Kimlik", v, "id", { max: L.idLen, pattern: /^[a-z0-9][a-z0-9_.-]*$/i }), selectField("Tür", v, "type", { event: "Etkinlik", campaign: "Kampanya" }), textField("Başlık", v, "title", { max: L.titleLen }), textField("Metin", v, "body", { max: L.bodyLen, area: true }), dateField("Başlangıç", v, "from", win), dateField("Bitiş", v, "to", win), effectsEditor(v)])),
      section("Duyurular", "En fazla " + L.announcements, listEditor("Duyuru", work.announcements, L.announcements,
        (n) => ({ id: "duyuru-" + n, level: "info", title: "", body: "", from: nowMin(), to: nowMin() + 86400000 }),
        (a, win) => [textField("Kimlik", a, "id", { max: L.idLen, pattern: /^[a-z0-9][a-z0-9_.-]*$/i }), selectField("Düzey", a, "level", LEVELS), textField("Başlık", a, "title", { max: L.titleLen }), textField("Metin", a, "body", { max: L.bodyLen, area: true }), dateField("Başlangıç", a, "from", win), dateField("Bitiş", a, "to", win)])),
      section("Uygulama sürüm aralığı", "Bu yapılandırmayı uygulayabilen sürümler (örn. 1.2.1)", h("div", { class: "grid2" },
        textField("En düşük sürüm (minApp)", work, "minApp", { max: 11, base: base.minApp, pattern: /^\d{1,3}\.\d{1,3}\.\d{1,3}$/ }),
        textField("En yüksek sürüm (maxApp)", work, "maxApp", { max: 11, base: base.maxApp, nullable: true, pattern: /^\d{1,3}\.\d{1,3}\.\d{1,3}$/, hint: "Boş = sınırsız" }))),
    ];
  }

  // ---- sunucu yanıtı -------------------------------------------------------------------
  function diffCards(diff) {
    if (!diff || !diff.length) return h("p", { class: "muted" }, "Etkin yapılandırmaya göre fark yok.");
    return h("div", { class: "chips" }, diff.map((c) => {
      const kind = c.from === undefined ? "add" : c.to === undefined ? "del" : "chg";
      return h("div", { class: "dchip " + kind }, h("span", { class: "dp" }, pathLabel(c.path)), h("span", { class: "dv" }, h("s", null, fmtValue(c.path, c.from)), h("i", { "aria-hidden": "true" }, "→"), h("b", null, fmtValue(c.path, c.to))));
    }));
  }
  function simCards(sim) {
    if (sim === null || sim === undefined) return h("p", { class: "muted" }, "Simülasyon sonucu yok (taslak geçersiz).");
    if (typeof sim !== "object") return h("p", null, String(sim));
    const tile = (k, v, cls) => h("div", { class: "simcard " + (cls || "") }, h("small", null, k), v);
    const tiles = [];
    if (sim.lossMakers) tiles.push(tile("Zararına satılan ürün", h("b", null, num(sim.lossMakers.before) + " → " + num(sim.lossMakers.after)), sim.lossMakers.new && sim.lossMakers.new.length ? "bad" : ""));
    if (sim.supplyInvariant) tiles.push(tile("Tedarik değişmezi", h("b", null, sim.supplyInvariant.ok ? "Korunuyor" : (sim.supplyInvariant.violations || []).length + " ihlal"), sim.supplyInvariant.ok ? "" : "bad"));
    if (sim.adReward) tiles.push(tile("Reklam ödülü / erken saatlik kâr", h("b", null, sim.adReward.ratio === null ? "Ölçülemedi" : "%" + num(Math.round(sim.adReward.ratio * 100)) + (sim.adReward.ratioBefore === null ? "" : "  (önce %" + num(Math.round(sim.adReward.ratioBefore * 100)) + ")"))));
    if (sim.dailyFree) tiles.push(tile("Günlük ücretsiz toplam", h("b", null, tl(sim.dailyFree.before) + " → " + tl(sim.dailyFree.after))));
    for (const b of sim.branches || []) tiles.push(tile("Marj · " + (BRANCHES[b.branch] || b.branch), h("b", null, "%" + num(b.before) + " → %" + num(b.after)), b.after < b.before - 10 ? "bad" : ""));
    if (tiles.length) return h("div", { class: "sim" }, tiles);
    const entries = Array.isArray(sim) ? sim.map((v, i) => ["#" + (i + 1), v]) : Object.entries(sim);
    return h("div", { class: "sim" }, entries.map(([k, v]) => tile(k, h("b", null, typeof v === "number" ? num(v) : typeof v === "object" ? JSON.stringify(v).slice(0, 80) : String(v)))));
  }

  function resultPanel(res) {
    const v = res.validation || { ok: false, errors: [], warnings: [] };
    const errors = v.errors || [], warnings = v.warnings || [];
    const ok = v.ok && errors.length === 0 && res.status !== "invalid";
    const head = h("div", { class: "res-head" }, h("span", { class: "status-chip " + (ok ? "ok" : "bad") }, ok ? "Doğrulandı" : "Geçersiz"), h("small", null, "Taslak " + (res.id ?? "") + " · durum: " + (res.status || "—")));
    const parts = [head];
    if (errors.length) parts.push(h("div", { class: "alertbox bad", role: "alert" }, h("b", null, errors.length + " hata"), h("ul", null, errors.map((x) => h("li", null, x)))));
    if (warnings.length) parts.push(h("div", { class: "alertbox warnbox", role: "alert" }, h("b", null, warnings.length + " uyarı"), h("ul", null, warnings.map((x) => h("li", null, x)))));
    parts.push(h("h4", null, "Değişiklikler"), diffCards(res.diff), h("h4", null, "Simülasyon özeti"), simCards(res.sim));
    if (ok && admin()) {
      let useCustom = false;
      const slot = h("label", { class: "radio" }, h("input", { type: "radio", name: "when", checked: true }), h("span", null, "Sıradaki yayın saati: ", h("b", null, data && data.nextSlot ? dtFull(data.nextSlot) : "(sunucu belirler)")));
      const custom = h("input", { type: "datetime-local", value: toLocalInput(Date.now() + 2 * 3600000), disabled: true, "aria-label": "Yayın zamanı (İstanbul)" });
      const customRadio = h("label", { class: "radio" }, h("input", { type: "radio", name: "when" }), h("span", null, "Tarih-saat seç (İstanbul): "), custom);
      slot.firstChild.addEventListener("change", () => { useCustom = false; custom.disabled = true; });
      customRadio.firstChild.addEventListener("change", () => { useCustom = true; custom.disabled = false; });
      const ack = h("input", { type: "checkbox" });
      const ackRow = warnings.length ? h("label", { class: "ack danger" }, ack, h("span", null, "Yukarıdaki " + warnings.length + " uyarıyı okudum; bu riski bilerek kabul ediyorum.")) : null;
      const conf = h("input", { type: "text", autocomplete: "off", autocapitalize: "characters", placeholder: "ONAY", "aria-label": "Onay metni" });
      const go = h("button", { type: "button", class: "primary", disabled: true }, "Onayla ve zamanla");
      const upd = () => (go.disabled = !(conf.value.trim() === "ONAY" && (!warnings.length || ack.checked)));
      conf.addEventListener("input", upd); ack.addEventListener("change", upd);
      go.addEventListener("click", async () => {
        const when = useCustom ? fromLocalInput(custom.value) : null;
        if (useCustom && !(when > Date.now())) return ctx.toast("Yayın zamanı gelecekte olmalı.", "warn");
        go.disabled = true;
        try {
          const r = await ctx.api("POST", "/api/admin/liveops/drafts/" + encodeURIComponent(res.id) + "/approve", { scheduledFor: when, confirm: "ONAY" });
          ctx.toast("Zamanlandı (" + (r.status || "scheduled") + "). Henüz yayımlanmadı.", "ok");
          draftId = null; result = null; work = null; await ctx.reload();
        } catch (err) { ctx.toast("Onay başarısız: " + err.message, "bad"); upd(); }
      });
      const cancel = h("button", { type: "button", class: "ghost danger-btn" }, "Taslağı iptal");
      cancel.addEventListener("click", async () => {
        try { await ctx.api("POST", "/api/admin/liveops/drafts/" + encodeURIComponent(res.id) + "/cancel"); ctx.toast("Taslak iptal edildi.", "ok"); draftId = null; result = null; work = null; await ctx.reload(); }
        catch (err) { ctx.toast("İptal başarısız: " + err.message, "bad"); }
      });
      parts.push(h("div", { class: "approve" }, h("h4", null, "Yayın zamanı"), slot, customRadio, ackRow, h("p", { class: "confirm-text" }, "Onaylamak için ", h("b", null, "ONAY"), " yazın. Yayın seçilen zamanda yapılır; şimdi hiçbir değer canlıya uygulanmaz."), conf, h("div", { class: "btn-row" }, go, cancel)));
    } else if (ok) parts.push(h("p", { class: "muted" }, "İzleyici rolü: onay yetkisi yok."));
    return h("div", { class: "glass pad result" }, parts);
  }

  function rollbackCard() {
    const prev = data.previous;
    const box = h("div", { class: "glass pad" }, h("h3", null, "Önceki sürüme geri al"));
    if (!prev) { box.append(h("p", { class: "muted" }, "Geri alınacak önceki yayımlanmış sürüm yok.")); return box; }
    box.append(h("p", null, "Önceki yayımlanmış içerik (sürüm ", h("b", null, "v" + prev.version), ", " + dtFull(prev.publishedAt) + ") yeni bir sürüm numarasıyla ", h("b", null, "hemen"), " etkinleştirilir."));
    if (!admin()) { box.append(h("p", { class: "muted" }, "İzleyici rolü: geri alma yetkisi yok.")); return box; }
    const conf = h("input", { type: "text", autocomplete: "off", placeholder: "GERİ AL", "aria-label": "Geri alma onay metni" });
    const go = h("button", { type: "button", class: "primary danger-fill", disabled: true }, "Geri al");
    conf.addEventListener("input", () => (go.disabled = conf.value.trim() !== "GERİ AL"));
    go.addEventListener("click", async () => {
      go.disabled = true;
      try { await ctx.api("POST", "/api/admin/liveops/rollback", { confirm: "GERİ AL" }); ctx.toast("Geri alındı.", "ok"); await ctx.reload(); }
      catch (err) { ctx.toast("Geri alma başarısız: " + err.message, "bad"); }
    });
    box.append(h("p", { class: "confirm-text" }, "Onay için ", h("b", null, "GERİ AL"), " yazın."), conf, h("div", { class: "btn-row" }, go));
    return box;
  }

  function activeSummary() {
    const a = data.active;
    if (!a) return h("div", { class: "glass pad" }, h("h3", null, "Etkin yapılandırma"), h("p", { class: "muted" }, "Yayımlanmış yapılandırma yok — oyun gömülü varsayılanları kullanıyor."));
    const c = a.config, e = c.econ;
    const tile = (k, v, cls) => h("div", { class: "simcard " + (cls || "") }, h("small", null, k), h("b", null, v));
    const range = c.minApp + " – " + (c.maxApp || "sınırsız");
    return h("div", { class: "glass pad" }, h("div", { class: "sub-head" }, h("h3", null, "Etkin yapılandırma"), h("span", { class: "status-chip ok" }, "v" + a.version)),
      h("small", { class: "muted" }, "Yayın: " + dtFull(a.publishedAt) + " · uygulama sürümü " + range),
      h("div", { class: "sim" }, tile("Reklam ödülü", tl(e.adCoin)), tile("Günlük paket", tl(e.freePack)), tile("Giriş serisi", e.loginRewards.map((x) => num(x / 100)).join(" · ") + " TL"),
        tile("Fiyat", pct(e.price.all)), tile("Hammadde", pct(e.rawCost.all)), tile("Süre", pct(e.time.all)), tile("Makine", pct(e.machine.all)), tile("Bakım", pct(e.upkeep)),
        tile("Görevler", c.quests.map((q) => (QUESTS[q.id] || q.id).replace(" görevi", "") + " " + q.goal + "→" + tl(q.reward) + (q.enabled ? "" : " (kapalı)")).join(" · ")),
        tile("Sipariş / Etkinlik / Duyuru", c.orders.length + " / " + c.events.length + " / " + c.announcements.length)));
  }

  function draftsRow() {
    const drafts = data.drafts || [], sched = data.scheduled || [];
    if (!drafts.length && !sched.length) return null;
    const open = (d) => h("button", { type: "button", class: "ghost small-btn", onclick: () => {
      if (!d.config) return ctx.toast("Bu taslak içerik taşımıyor.", "warn");
      work = clone(d.config); normalize(work); draftId = d.id; noteText = d.note || ""; result = null; draw();
    } }, "Aç");
    return h("div", { class: "glass pad" }, h("h3", null, "Bekleyen kayıtlar"),
      h("div", { class: "chips" }, drafts.map((d) => h("div", { class: "dchip chg" }, h("span", { class: "dp" }, "Taslak #" + d.id + " · " + (d.status || "")), h("span", { class: "dv" }, d.note ? h("small", null, d.note) : null, admin() ? open(d) : null))),
        sched.map((d) => h("div", { class: "dchip add" }, h("span", { class: "dp" }, "Zamanlı #" + (d.id ?? "") + (d.version ? " · v" + d.version : "")), h("span", { class: "dv" }, dtFull(d.scheduledFor))))));
  }

  function normalize(c) {
    for (const id of Object.keys(QUESTS)) if (!c.quests.some((q) => q.id === id)) c.quests.push(clone(BASE_DEFAULT.quests.find((q) => q.id === id)));
    c.quests.sort((a, b) => Object.keys(QUESTS).indexOf(a.id) - Object.keys(QUESTS).indexOf(b.id));
    c.econ.price.branch ||= {}; c.econ.price.item ||= {}; c.econ.time.branch ||= {}; c.econ.rawCost.byKey ||= {}; c.econ.machine.byKey ||= {};
  }

  async function save() {
    const bad = root.querySelectorAll('[data-bad="1"]');
    if (bad.length) { ctx.toast(bad.length + " alanda sınır/biçim hatası var; önce düzeltin.", "bad"); bad[0].scrollIntoView({ block: "center" }); bad[0].focus && bad[0].focus(); return; }
    const cfg = clone(work);
    cfg.version = data.active ? data.active.version : 0;
    const body = { config: cfg, note: noteText };
    try {
      const res = draftId !== null ? await ctx.api("PUT", "/api/admin/liveops/drafts/" + encodeURIComponent(draftId), body) : await ctx.api("POST", "/api/admin/liveops/drafts", body);
      draftId = res.id ?? draftId; result = res;
      ctx.toast(res.validation && res.validation.ok ? "Taslak kaydedildi ve doğrulandı." : "Taslak kaydedildi; hatalar var.", res.validation && res.validation.ok ? "ok" : "warn");
      draw(true);
    } catch (err) { ctx.toast("Kaydedilemedi: " + err.message, "bad"); }
  }

  function draw(keepScroll) {
    if (!root || !data) return;
    const y = window.scrollY;
    clear(root);
    if (!work) { base = clone(data.active ? data.active.config : data.defaults || BASE_DEFAULT); normalize(base); work = clone(base); baseVer = data.active ? data.active.version : 0; }
    dirtyEl = h("span", { class: "status-chip warn", hidden: !isDirty() }, "Kaydedilmemiş değişiklik");
    const note = h("input", { type: "text", maxlength: 200, placeholder: "Taslak notu (isteğe bağlı)", value: noteText, disabled: !admin(), "aria-label": "Taslak notu" });
    note.addEventListener("input", () => (noteText = note.value));
    const reset = h("button", { type: "button", class: "ghost", hidden: !admin(), onclick: () => { work = null; draftId = null; result = null; draw(); } }, "Sıfırla (etkin değerler)");
    const saveBtn = h("button", { type: "button", class: "primary", hidden: !admin(), onclick: save }, "Taslak kaydet / Doğrula");
    root.append(...[
      h("div", { class: "notice" }, h("b", null, "Güvenlik: "), "Hiçbir değer otomatik canlıya uygulanmaz. Taslak → doğrulama + simülasyon → yönetici onayı → zamanlanmış yayın. Sınırlar oyun istemcisiyle aynıdır; sunucu sınır dışını reddeder."),
      !admin() ? h("div", { class: "notice view" }, "İzleyici rolü: yapılandırma salt okunurdur.") : null,
      activeSummary(), draftsRow(),
      h("div", { class: "form" }, buildForm()),
      h("div", { class: "glass pad savebar" }, h("div", { class: "btn-row" }, note, saveBtn, reset), dirtyEl),
      result ? resultPanel(result) : null,
      rollbackCard()].filter(Boolean));
    if (keepScroll) window.scrollTo(0, y);
  }

  return {
    isDirty,
    render(container, liveopsData) {
      root = container; data = liveopsData;
      if (!data) { clear(root); root.append(empty("LiveOps verisi alınamadı")); return; }
      const ver = data.active ? data.active.version : 0;
      if (work && !isDirty() && ver !== baseVer) work = null;
      draw(true);
    },
  };
}
