// All securities and prices are fictional. One issuer has 1,000 shares.
export const issuers = {
  pine: { name: "Çamlı Mobilya", sector: "Mobilya", initialPrice: 24000, seed: 147 },
  loom: { name: "Mekik Tekstil", sector: "Tekstil", initialPrice: 38000, seed: 718 },
  forge: { name: "Kuzey Döküm", sector: "Metal", initialPrice: 65000, seed: 951 },
} as const;
export type SymbolId = keyof typeof issuers;
export type Holding = { shares: number; cost: number };
export type Portfolio = Partial<Record<SymbolId, Holding>>;
export const symbols = Object.keys(issuers) as SymbolId[];
export const floatShares = 1000;
export function shareQuote(symbol: SymbolId, day: number) {
  const firm = issuers[symbol];
  // Three independent cycles give bounded prices even after long absences.
  const index = 1000 + Math.round(110 * Math.sin((day + firm.seed) / 7)
    + 70 * Math.sin((day + firm.seed) / 23) + 35 * Math.sin(day * firm.seed));
  const mid = Math.round(firm.initialPrice * index / 1000);
  return { ask: Math.ceil(mid * 101 / 100), bid: Math.floor(mid * 99 / 100) };
}
export function bookValue(holdings: Portfolio) {
  return Object.values(holdings).reduce((sum, holding) => sum + holding.cost, 0);
}
export function saleValue(holdings: Portfolio, day: number) {
  return symbols.reduce((sum, id) => sum + (holdings[id]?.shares ?? 0) * shareQuote(id, day).bid, 0);
}
export function validateHoldings(holdings: Portfolio) {
  if (!holdings || typeof holdings !== "object" || Array.isArray(holdings)) throw new Error("Portföy okunamadı.");
  for (const [id, h] of Object.entries(holdings)) {
    if (!Object.hasOwn(issuers,id) || !h || !Number.isSafeInteger(h.shares) || h.shares < 1 ||
        h.shares > floatShares || !Number.isSafeInteger(h.cost) || h.cost < h.shares)
      throw new Error("Pay defteri tutarsız.");
  }
}
