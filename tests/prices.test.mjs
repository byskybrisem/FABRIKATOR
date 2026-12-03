// Mağaza fiyatları StoreKit'in yerelleştirilmiş metniyle, değiştirilmeden gösterilir (sabit USD yok).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pricesFromProducts } from "../src/monetization/iap/prices.ts";
import { iapBySku, iapIds, iapProducts } from "../src/monetization/catalog.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const sku = (id) => iapProducts[id].sku;

test("8 ürün: her mağaza bölgesinin fiyat metni olduğu gibi gelir (TR, ABD, Japonya, AB, Brezilya)", () => {
  assert.equal(iapIds.length, 8);
  const storefronts = {
    TR: (i) => "₺" + (49.99 + i).toFixed(2).replace(".", ","),
    US: (i) => "$" + (4.99 + i).toFixed(2),
    JP: (i) => "¥" + (800 + i * 100).toLocaleString("en-US"),
    DE: (i) => (4.99 + i).toFixed(2).replace(".", ",") + " €",
    BR: (i) => "R$ " + (24.9 + i).toFixed(2).replace(".", ","),
  };
  for (const [region, fmt] of Object.entries(storefronts)) {
    const items = iapIds.map((id, i) => ({ id: sku(id), displayPrice: "  " + fmt(i) + "  " }));
    const prices = pricesFromProducts(items, iapBySku);
    assert.equal(Object.keys(prices).length, 8, region);
    iapIds.forEach((id, i) => assert.equal(prices[id], fmt(i), region + " " + id));
  }
});

test("bilinmeyen ürün, boş veya metin olmayan fiyat atlanır; fiyat uydurulmaz", () => {
  const prices = pricesFromProducts(
    [
      { id: sku("cash_250k"), displayPrice: "" },
      { id: sku("cash_750k"), displayPrice: "   " },
      { id: sku("cash_2500k"), displayPrice: 99.99 },
      { id: sku("cash_5000k") },
      { id: "com.baska.urun", displayPrice: "$1.99" },
      { id: 7, displayPrice: "$1.99" },
      null,
      { id: sku("premium_empire"), displayPrice: "₺299,99" },
    ],
    iapBySku,
  );
  assert.deepEqual(prices, { premium_empire: "₺299,99" });
  assert.deepEqual(pricesFromProducts([], iapBySku), {});
});

test("arayüz fiyatı yalnız mağaza metninden gösterir: sabit para birimi/USD ve targetTRY arayüze girmez", () => {
  const provider = read("../src/monetization/IapProvider.tsx");
  assert.match(provider, /pricesFromProducts\(items, iapBySku\)/);
  assert.doesNotMatch(provider, /\.price\b|toFixed|NumberFormat|toLocaleString|currency/i);
  const store = read("../app/magaza.tsx");
  assert.match(store, /store\.prices\[id\]/);
  assert.doesNotMatch(store, /targetTRY|toFixed|style:\s*["']currency|\bUSD\b|US\$/i);
  for (const f of ["../src/monetization/PremiumOffer.tsx", "../src/monetization/retention/strings.ts", "../src/monetization/iap/strings.ts"]) {
    assert.doesNotMatch(read(f), /targetTRY|\bUSD\b|US\$/i, f);
  }
});

test("fiyat yoksa ürün satılmaz (mağaza fiyatı görünmeden satın alma açılmaz)", () => {
  const provider = read("../src/monetization/IapProvider.tsx");
  assert.match(provider, /if \(!pricesRef\.current\[id\]\) return setMessage\(iapText\.priceMissing\)/);
  assert.match(read("../app/magaza.tsx"), /if \(!store\.prices\[id\]\) return iapText\.priceLoading/);
});
