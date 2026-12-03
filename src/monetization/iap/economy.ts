// Paketlerin "oyun içi karşılığı": paranın harcanabileceği tüm yatırım kalemlerinin toplamı.
// Gerçek oyun verisinden hesaplanır (kodda sabit sayı yok), böylece ekonomi değişince kendiliğinden güncellenir.
import { emptyPlant, researchCost, sectorIds, sectors } from "../../industry.ts";
import { floatShares, issuers, symbols } from "../../exchange.ts";

/** Fabrikalar + teknoloji araştırmaları + borsa pay kapasitesi (başlangıç fiyatıyla), kuruş. */
export function investmentTotal() {
  let plants = 0;
  let research = 0;
  for (const id of sectorIds) {
    plants += sectors[id].purchase;
    for (let technology = 1; technology < 3; technology++) research += researchCost(id, { ...emptyPlant(), technology });
  }
  const exchange = symbols.reduce((sum, s) => sum + floatShares * issuers[s].initialPrice, 0);
  return { plants, research, exchange, total: plants + research + exchange };
}

/** Paket tutarının yatırım toplamına oranı (0.092 = %9). */
export const packRatio = (cash: number) => cash / investmentTotal().total;
