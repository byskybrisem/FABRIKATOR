// Küçük DOM ve biçimlendirme yardımcıları. Sunucu/kullanıcı verisi HİÇBİR ZAMAN innerHTML ile basılmaz.
const SVGNS = "http://www.w3.org/2000/svg";

function apply(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") el.setAttribute("class", v);
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "hidden") el[k] = v;
    else if (k === "vars") for (const [n, val] of Object.entries(v)) el.style.setProperty(n, val);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  apply(el, attrs);
  append(el, kids);
  return el;
}
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  apply(el, attrs);
  append(el, kids);
  return el;
}
export const clear = (el) => el.replaceChildren();

const nf = new Intl.NumberFormat("tr-TR");
const nf1 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const tz = "Europe/Istanbul";
const dtf = new Intl.DateTimeFormat("tr-TR", { timeZone: tz, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const dtfFullF = new Intl.DateTimeFormat("tr-TR", { timeZone: tz, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const tf = new Intl.DateTimeFormat("tr-TR", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const df = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "2-digit", month: "short" });

export const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? nf.format(Number(v)) : "—");
export const num1 = (v) => (Number.isFinite(Number(v)) ? nf1.format(Number(v)) : "—");
export const tl = (kurus) => (Number.isFinite(Number(kurus)) ? nf.format(Number(kurus) / 100) + " TL" : "—");
export const pct = (bps) => (Number.isFinite(Number(bps)) ? nf1.format(Number(bps) / 100) + "%" : "—");
export const dt = (ms) => (Number.isFinite(Number(ms)) && ms ? dtf.format(new Date(Number(ms))) : "—");
export const dtFull = (ms) => (Number.isFinite(Number(ms)) && ms ? dtfFullF.format(new Date(Number(ms))) : "—");
export const clock = (ms) => tf.format(new Date(ms));
export const dayLabel = (day) => df.format(new Date(Number(day) * 86400000));
export function duration(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  const hh = Math.floor(sec / 3600);
  const mm = Math.floor((sec % 3600) / 60);
  return hh > 0 ? hh + " sa " + mm + " dk" : mm > 0 ? mm + " dk" : sec + " sn";
}
/** İstanbul (UTC+3, DST yok) datetime-local yardımcıları. */
export const toLocalInput = (ms) => new Date(Number(ms) + 3 * 3600000).toISOString().slice(0, 16);
export const fromLocalInput = (v) => (v ? Date.parse(v + ":00+03:00") : NaN);
export function sum(arr, f) {
  let n = 0;
  for (const x of arr || []) n += Number(f(x)) || 0;
  return n;
}
export const isList = (a) => Array.isArray(a) && a.length > 0;
