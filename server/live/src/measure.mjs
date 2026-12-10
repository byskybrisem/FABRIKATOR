// Yalnız ölçüm modu (`env.MEASURE === "1"`, yerel `wrangler dev --var MEASURE:1`): D1 satır okuma/yazma toplamını
// `X-D1-Rows: read=…;written=…;stmts=…` başlığına yazar. Üretimde env.MEASURE yoktur: bu modül hiç çağrılmaz, ek maliyet sıfırdır.
// Not: D1 meta.rows_read/rows_written Cloudflare faturalama sayaçlarının aynısıdır (yerel workerd'de sqlite'tan hesaplanır).
const RAW = Symbol("raw");
const SQL = Symbol("sql");

export const measuring = (env) => env?.MEASURE === "1";

/** İstek saatini başlıkla verir (sıkıştırılmış gün simülasyonu). Yalnız ölçüm modunda. */
export const measureNow = (req) => {
  const v = Number(req.headers.get("x-measure-now"));
  return Number.isFinite(v) && v > 0 ? v : null;
};

export function instrumentEnv(env, acc) {
  acc.by ??= {};
  const add = (m, sql = "?") => {
    acc.read += m?.rows_read ?? 0;
    acc.written += m?.rows_written ?? 0;
    acc.stmts++;
    const k = sql.replace(/\s+/g, " ").slice(0, 70);
    const b = (acc.by[k] ??= [0, 0, 0]);
    b[0] += m?.rows_read ?? 0;
    b[1] += m?.rows_written ?? 0;
    b[2]++;
  };
  const wrap = (stmt, sql) =>
    new Proxy(stmt, {
      get(t, k) {
        if (k === RAW) return t;
        if (k === SQL) return sql;
        if (k === "bind") return (...a) => wrap(t.bind(...a), sql);
        if (k === "run" || k === "all") return async (...a) => {
          const r = await t[k](...a);
          add(r.meta, sql);
          return r;
        };
        if (k === "first") return async (col) => {
          const r = await t.all();
          add(r.meta, sql);
          const row = r.results[0] ?? null;
          return col === undefined ? row : row?.[col] ?? null;
        };
        const v = t[k];
        return typeof v === "function" ? v.bind(t) : v;
      },
    });
  const db = env.DB;
  const DB = new Proxy(db, {
    get(t, k) {
      if (k === Symbol.for("live.rawDb")) return t;
      if (k === "prepare") return (sql) => wrap(t.prepare(sql), sql);
      if (k === "batch") return async (stmts) => {
        const res = await t.batch(stmts.map((s) => s[RAW] ?? s));
        res.forEach((r, i) => add(r.meta, stmts[i][SQL]));
        return res;
      };
      const v = t[k];
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  return { ...env, DB };
}

export function withRowsHeader(res, acc) {
  const headers = new Headers(res.headers);
  headers.set("x-d1-rows", "read=" + acc.read + ";written=" + acc.written + ";stmts=" + acc.stmts);
  headers.set("x-d1-detail", JSON.stringify(acc.by ?? {}).replace(/[^\x20-\x7e]/g, "?"));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
