// Saf SVG grafikler. Veri yoksa sahte çizim yok: açık boş durum.
import { h, s, num, num1 } from "./util.js";

export const PALETTE = ["#52c6ff", "#b695ff", "#f6a1f9", "#ffc879", "#58f0b8", "#ff8f9d", "#8fb4ff", "#d3f36b"];
let uid = 0;
const gid = () => "g" + ++uid;

export function empty(text = "Henüz veri yok", hint) {
  return h("div", { class: "empty", role: "status" }, h("b", null, text), hint ? h("small", null, hint) : null);
}
const svgRoot = (w, ht, label) => s("svg", { viewBox: "0 0 " + w + " " + ht, class: "chart", role: "img", "aria-label": label, focusable: "false" });
function grad(defs, id, color, a0 = 0.55, a1 = 0.02) {
  defs.append(s("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1 }, s("stop", { offset: "0%", "stop-color": color, "stop-opacity": a0 }), s("stop", { offset: "100%", "stop-color": color, "stop-opacity": a1 })));
}
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
const hasAny = (values) => values.some((v) => Number(v) > 0);

function yAxis(svg, w, top, bottom, left, right, max, fmt = num) {
  for (let i = 0; i <= 4; i++) {
    const y = bottom - ((bottom - top) * i) / 4;
    svg.append(s("line", { x1: left, x2: w - right, y1: y, y2: y, class: "grid" }));
    svg.append(s("text", { x: left - 6, y: y + 3, class: "axis", "text-anchor": "end" }, fmt((max * i) / 4)));
  }
}
const thin = (labels, n) => {
  const keep = new Set(Array.from({ length: n }, (_, i) => Math.round((labels.length - 1) * i / (n - 1))));
  return (i) => keep.has(i);
};

// Tek odak noktası: dokunma, imleç ve klavyeyle aynı noktayı incele.
function inspect(svg, label, labels, series, fmt, x, top, base, details) {
  const cursor = s("line", { y1: top, y2: base, class: "cursor" });
  svg.append(cursor);
  const out = h("div", { class: "readout" });
  const last = labels.length - 1;
  const plot = h("div", { class: "plot", role: "slider", "aria-label": label, tabindex: 0,
    "aria-valuemin": 1, "aria-valuemax": last + 1 }, svg, out);
  let pos;
  function show(i) {
    if (pos === i) return;
    pos = i;
    cursor.setAttribute("x1", x(i));
    cursor.setAttribute("x2", x(i));
    out.replaceChildren(h("b", null, details?.[i] || labels[i]), ...series.map((v) =>
      h("span", { vars: { "--ink": v.color } }, v.name + " ", h("strong", null, fmt(v.values[i])))));
    plot.setAttribute("aria-valuenow", i + 1);
    plot.setAttribute("aria-valuetext", Array.from(out.children, (el) => el.textContent).join(", "));
  }
  function pick(e) {
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * svg.viewBox.baseVal.width;
    show(last ? Math.min(last, Math.max(0, Math.round((px - x(0)) / (x(1) - x(0))))) : 0);
  }
  svg.addEventListener("pointerdown", pick);
  svg.addEventListener("pointermove", pick);
  plot.addEventListener("keydown", (e) => {
    const to = { ArrowLeft: pos-1, ArrowDown: pos-1, ArrowRight: pos+1, ArrowUp: pos+1, Home: 0, End: last }[e.key];
    if (!Number.isInteger(to)) return;
    e.preventDefault();
    show(Math.min(last, Math.max(0, to)));
  });
  show(last);
  return plot;
}

/** Çizgi: points [{label,value}] */
export function line(points, { label, color = PALETTE[0], fmt = num } = {}) {
  if (!points.length || !hasAny(points.map((p) => p.value))) return empty();
  const W = 360, H = 163, L = 43, R = 17, T = 10, B = 26;
  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const svg = svgRoot(W, H, label + ": " + points.map((p) => p.label + " " + fmt(p.value)).join(", "));
  const id = gid();
  const defs = s("defs");
  grad(defs, id, color);
  svg.append(defs);
  yAxis(svg, W, T, H - B, L, R, max, fmt);
  const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + ((W - L - R) * i) / (points.length - 1));
  const y = (v) => H - B - ((H - B - T) * v) / max;
  const d = points.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.value).toFixed(1)).join(" ");
  svg.append(s("path", { d: d + " L" + x(points.length - 1).toFixed(1) + " " + (H - B) + " L" + x(0).toFixed(1) + " " + (H - B) + " Z", fill: "url(#" + id + ")" }));
  svg.append(s("path", { d, class: "stroke-line", stroke: color, fill: "none", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const show = thin(points, 6);
  points.forEach((p, i) => {
    svg.append(s("circle", { cx: x(i), cy: y(p.value), r: 3.4, fill: "#0a1022", stroke: color, "stroke-width": 2 }, s("title", null, p.label + ": " + fmt(p.value))));
    if (show(i)) svg.append(s("text", { x: x(i), y: H - 8, class: "axis", "text-anchor": "middle" }, p.label));
  });
  return inspect(svg, label, points.map((p) => p.label), [{ name: label, color, values: points.map((p) => p.value) }], fmt, x, T, H - B);
}

/** Sütun: labels[], series[{name,color,values[]}] */
export function columns(labels, series, { label, fmt = num, details } = {}) {
  if (!labels.length || !hasAny(series.flatMap((x) => x.values))) return empty();
  const W = 360, H = 163, L = 43, R = 17, T = 10, B = 26;
  const max = niceMax(Math.max(...series.flatMap((x) => x.values)));
  const svg = svgRoot(W, H, label + ": " + labels.map((l, i) => l + " " + series.map((x) => x.name + " " + fmt(x.values[i] || 0)).join("/")).join(", "));
  const defs = s("defs");
  svg.append(defs);
  yAxis(svg, W, T, H - B, L, R, max, fmt);
  const slot = (W - L - R) / labels.length;
  const bw = Math.min(26, (slot * 0.74) / series.length);
  const show = thin(labels, details ? 13 : 6);
  series.forEach((ser, si) => {
    const id = gid();
    grad(defs, id, ser.color, 1, 0.45);
    ser.values.forEach((v, i) => {
      const hh = ((H - B - T) * (v || 0)) / max;
      const bx = L + slot * i + (slot - bw * series.length) / 2 + bw * si;
      svg.append(s("rect", { x: bx, y: H - B - hh, width: Math.max(1, bw - 1.5), height: hh, rx: 3, fill: "url(#" + id + ")", class: "bar" }, s("title", null, labels[i] + " · " + ser.name + ": " + fmt(v || 0))));
    });
  });
  labels.forEach((l, i) => show(i) && svg.append(s("text", { x: L + slot * i + slot / 2, y: H - 8, class: "axis", "text-anchor": "middle" }, l)));
  return inspect(svg, label, labels, series, fmt, (i) => L + slot * (i + 0.5), T, H - B, details);
}

/** Halka: items [{label,value}] */
export function donut(items, { label, centerLabel = "Toplam", fmt = num } = {}) {
  const list = items.filter((i) => Number(i.value) > 0);
  const total = list.reduce((a, i) => a + Number(i.value), 0);
  if (!total) return empty();
  const S = 160, c = S / 2, r = 58, sw = 22, circ = 2 * Math.PI * r;
  const svg = svgRoot(S, S, label + ": " + list.map((i) => i.label + " " + fmt(i.value)).join(", "));
  svg.classList.add("donut");
  svg.append(s("circle", { cx: c, cy: c, r, fill: "none", stroke: "#ffffff12", "stroke-width": sw }));
  let off = 0;
  list.forEach((it, i) => {
    const len = (Number(it.value) / total) * circ;
    svg.append(s("circle", { cx: c, cy: c, r, fill: "none", stroke: PALETTE[i % PALETTE.length], "stroke-width": sw, "stroke-dasharray": Math.max(0, len - 2) + " " + circ, "stroke-dashoffset": -off, transform: "rotate(-90 " + c + " " + c + ")" }, s("title", null, it.label + ": " + fmt(it.value))));
    off += len;
  });
  svg.append(s("text", { x: c, y: c + 2, class: "donut-n", "text-anchor": "middle" }, fmt(total)), s("text", { x: c, y: c + 17, class: "axis", "text-anchor": "middle" }, centerLabel));
  const legend = h("ul", { class: "legend" }, list.map((it, i) => h("li", null, h("i", { vars: { "--c": PALETTE[i % PALETTE.length] } }), h("span", null, it.label), h("b", null, fmt(it.value), " ", h("small", null, "(" + num1((Number(it.value) / total) * 100) + "%)")))));
  return h("div", { class: "donut-wrap" }, svg, legend);
}

/** Yatay çubuk: items [{label,value}] */
export function hbars(items, { label, fmt = num, color = PALETTE[1], max: limit = 8 } = {}) {
  const list = items.filter((i) => Number(i.value) > 0).sort((a, b) => b.value - a.value).slice(0, limit);
  if (!list.length) return empty();
  const peak = Math.max(...list.map((i) => i.value));
  return h("ol", { class: "hbars", "aria-label": label }, list.map((it) => {
    const bar = h("span", { class: "fill" });
    bar.style.width = Math.max(2, (it.value / peak) * 100) + "%";
    bar.style.background = "linear-gradient(90deg," + color + "," + color + "99)";
    return h("li", null, h("div", { class: "hb-head" }, h("span", null, it.label), h("b", null, fmt(it.value))), h("div", { class: "track" }, bar));
  }));
}

/** Isı haritası: rows[{label, cells[24]}] saat × gün */
export function heatmap(rows, { label } = {}) {
  const peak = Math.max(0, ...rows.flatMap((r) => r.cells));
  if (!rows.length || peak <= 0) return empty();
  const cw = 13, ch = 15, L = 40, T = 14, W = L + 24 * cw + 4, H = T + rows.length * ch + 4;
  const svg = svgRoot(W, H, label + ": en yoğun hücre " + num(peak) + " oyuncu");
  for (let hr = 0; hr < 24; hr += 3) svg.append(s("text", { x: L + hr * cw + cw / 2, y: 10, class: "axis", "text-anchor": "middle" }, String(hr).padStart(2, "0")));
  rows.forEach((r, ri) => {
    svg.append(s("text", { x: L - 5, y: T + ri * ch + 11, class: "axis", "text-anchor": "end" }, r.label));
    r.cells.forEach((v, hr) => {
      const a = v > 0 ? 0.16 + 0.84 * (v / peak) : 0.05;
      svg.append(s("rect", { x: L + hr * cw, y: T + ri * ch, width: cw - 1.5, height: ch - 1.5, rx: 3, fill: v > 0 ? "#59e9f5" : "#ffffff", "fill-opacity": a }, s("title", null, r.label + " " + String(hr).padStart(2, "0") + ":00 · " + num(v) + " oyuncu")));
    });
  });
  const info = h("small", null, "Hücre seçerek saatlik yoğunluğu görün.");
  function show(e) {
    if (e.target.tagName === "rect") info.textContent = e.target.textContent;
  }
  svg.addEventListener("pointerdown", show);
  svg.addEventListener("pointerover", show);
  return h("div", { class: "heat" }, svg, info);
}

/** Dağılım: items [{label,value}] sıralı kademe/kova */
export function distribution(items, { label, color = PALETTE[4], fmt = num } = {}) {
  return columns(items.map((i) => i.label), [{ name: label, color, values: items.map((i) => Number(i.value) || 0) }], { label, fmt });
}
