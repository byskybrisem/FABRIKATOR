// Tipli metin erişimi: `t.menu.start` gibi çağrılar etkin dilde çevirir. Yapı ve parametre sırası
// kaynak dildeki (tr) JSON'dan gelir; değerler her erişimde etkin dilden okunur. Böylece ekranlar
// `t` nesnesini değiştirmeden kullanır ve modül düzeyindeki takma adlar (`const S = t.settings`)
// dil değişince de güncel kalır. Parametreli iletiler fonksiyondur: `t.common.level(3)`.
import { translate } from "./core.ts";
import { LANGUAGES, PARAMS, SOURCE_LANGUAGE } from "./languages.ts";
import { overrides } from "./overrides.ts";

type Json = string | readonly Json[] | { readonly [k: string]: Json };
const source = LANGUAGES[SOURCE_LANGUAGE].resources as Record<string, Record<string, Json>>;

const isObj = (v: unknown): v is { [k: string]: Json } => !!v && typeof v === "object" && !Array.isArray(v);
const at = (ns: string, path: string): Json | undefined => {
  let cur: Json | undefined = source[ns];
  if (path === "") return cur;
  for (const k of path.split(".")) {
    if (!isObj(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
};

/** Yoldaki parametreli (fonksiyon) iletiler: JSON'da düz metin ya da `overrides` içinde. */
function leafFn(ns: string, path: string): ((...a: unknown[]) => string) | undefined {
  const full = ns + "." + path;
  const special = overrides[full];
  if (special) return special as unknown as (...a: unknown[]) => string;
  const spec = PARAMS[full];
  if (!spec) return undefined;
  const names = spec.map((p) => p.split(":")[0]);
  const key = ns + ":" + path;
  return (...args: unknown[]) => {
    const named: Record<string, unknown> = {};
    names.forEach((n, i) => (named[n] = args[i]));
    // Çoğul biçimi olan diller (_one/_other) ilk sayısal argümanı sayı olarak kullanır.
    const num = args.find((a) => typeof a === "number");
    return translate(key, num === undefined ? named : { ...named, count: num });
  };
}

const cache = new Map<string, unknown>();

function node(ns: string, path: string): unknown {
  const id = ns + ":" + path;
  let n = cache.get(id);
  if (!n) {
    n = new Proxy(Object.create(null) as object, {
      get(_t, prop) {
        if (typeof prop !== "string") return undefined;
        return member(ns, path, prop);
      },
      has: (_t, prop) => typeof prop === "string" && keysOf(ns, path).includes(prop),
      ownKeys: () => keysOf(ns, path),
      getOwnPropertyDescriptor: (_t, prop) =>
        typeof prop === "string" && keysOf(ns, path).includes(prop)
          ? { enumerable: true, configurable: true, writable: false, value: member(ns, path, prop) }
          : undefined,
    });
    cache.set(id, n);
  }
  return n;
}

/** Bir düğümün alt anahtarları: JSON anahtarları + yalnız `overrides`'ta tanımlı yapraklar. */
function keysOf(ns: string, path: string): string[] {
  const base = at(ns, path);
  const keys = isObj(base) ? Object.keys(base) : [];
  const prefix = ns + "." + (path ? path + "." : "");
  for (const k of [...Object.keys(overrides), ...Object.keys(PARAMS)])
    if (k.startsWith(prefix) && !k.slice(prefix.length).includes(".")) {
      const name = k.slice(prefix.length);
      if (!keys.includes(name)) keys.push(name);
    }
  return keys;
}

function member(ns: string, path: string, prop: string): unknown {
  const sub = path ? path + "." + prop : prop;
  const fn = leafFn(ns, sub);
  if (fn) return fn;
  const shape = at(ns, sub);
  if (isObj(shape)) return node(ns, sub);
  if (Array.isArray(shape)) {
    const v = translate(ns + ":" + sub, { returnObjects: true });
    return Array.isArray(v) ? v : shape;
  }
  if (typeof shape === "string") return translate(ns + ":" + sub);
  return undefined;
}

/** Bir ad alanının tipli metin nesnesi. Tip `strings.generated.ts`'den gelir. */
export function strings<T>(ns: string): T {
  return node(ns, "") as T;
}
