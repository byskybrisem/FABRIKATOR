// Sanayi bölgesi (PR #11 ekonomisi): sektör fabrikası satın alma, vardiya üretimi, satış,
// bakım ve teknoloji. Komutlar ve kurallar aynen korunur; yalnız arayüz tasarım sistemine taşındı.
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { ArtStage, BUILDINGS } from "../src/design/art";
import { GameButton, Meter, Note, Panel, Pill, ProductArt, Row, Stat, StatGrid, Txt } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { clock, duration, money, moneyShort } from "../src/design/format";
import { color, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { capacity, industryMarket, researchCost, sectorIds, sectors, serviceCost, shiftCost, shiftTime, type Sector } from "../src/industry";
import { day } from "../src/workshop";
import { intlLocale } from "../src/i18n/core.ts";

const WEAR_MAX = 10;

export default function Industry() {
  const { g, now, execute } = useAtolye();
  const [id, select] = useState<Sector>("textile");
  const spec = sectors[id],
    plant = g.plants[id];
  const quote = plant ? industryMarket(id, plant, day(g, now)) : null;
  const sale = plant && quote ? Math.min(plant.qty, quote.demand) : 0;
  const owned = Object.keys(g.plants).length;
  return (
    <Screen title="Sanayi bölgesi" overline={owned + " / " + sectorIds.length + " fabrika"} back={ROUTES.company} testID="screen-industry">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {sectorIds.map((key) => {
          const mine = !!g.plants[key];
          const open = g.sold >= sectors[key].unlockSales;
          return (
            <Pressable
              key={key}
              testID={"sector-" + key}
              accessibilityRole="button"
              accessibilityState={{ selected: id === key }}
              accessibilityLabel={sectors[key].name + (mine ? ", fabrika var" : open ? ", kurulabilir" : ", kilitli")}
              onPress={() => select(key)}
              style={[styles.sector, key === id && styles.sectorOn]}
            >
              <Image source={BUILDINGS[key]} style={{ width: 30, height: 30, opacity: mine || open ? 1 : 0.4 }} resizeMode="contain" accessibilityIgnoresInvertColors />
              {!mine && !open ? <Icon name="lock" size={14} color={key === id ? color.onAccent : color.muted} /> : null}
              <Txt variant="label" color={key === id ? color.onAccent : color.text}>
                {sectors[key].name}
              </Txt>
            </Pressable>
          );
        })}
      </ScrollView>

      <Panel kind="hero" overline={spec.name} title={spec.machine} icon="machine">
        <ArtStage id={"plant-" + id} source={BUILDINGS[id]} glow={plant ? color.good : g.sold >= spec.unlockSales ? color.accent : color.lineHi} height={168} dim={!plant && g.sold < spec.unlockSales}>
          <View style={styles.stageTag}>
            <Icon name={plant ? "factory" : g.sold >= spec.unlockSales ? "sector" : "lock"} size={14} color={plant ? color.good : g.sold >= spec.unlockSales ? color.accentHi : color.muted} />
            <Txt variant="micro" color={plant ? color.good : g.sold >= spec.unlockSales ? color.accentHi : color.muted}>
              {(plant ? "FABRİKA ÇALIŞIYOR" : g.sold >= spec.unlockSales ? "KURULABİLİR" : "KİLİTLİ").toLocaleUpperCase(intlLocale())}
            </Txt>
          </View>
        </ArtStage>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <ProductArt id={id + ":material"} size={56} />
          <Icon name="chevronRight" size={16} color={color.muted} />
          <ProductArt id={id + ":product"} size={56} />
          <Txt variant="small" color={color.textDim} style={{ flex: 1 }}>
            {spec.material} → {spec.batch} × {spec.product}
          </Txt>
        </View>
        <StatGrid>
          <Stat label="Liste fiyatı" value={money(spec.price)} hint="adet başı" />
          <Stat label="Vardiya maliyeti" value={money(shiftCost(id))} hint={spec.crew + " kişilik vardiya dahil"} />
        </StatGrid>
      </Panel>

      {!plant ? (
        <Panel overline="Fabrika yatırımı" title={money(spec.purchase)} icon="factory" kind="accent">
          <Row label="Satış eşiği (atölye satışları)" value={Math.min(g.sold, spec.unlockSales) + " / " + spec.unlockSales} tone={g.sold >= spec.unlockSales ? "good" : "neutral"} />
          <Meter value={g.sold / spec.unlockSales} tone={g.sold >= spec.unlockSales ? "good" : "accent"} ticks={0} label="Satış eşiği" />
          <GameButton
            testID="plant-buy"
            label="Fabrikayı satın al"
            sub={money(spec.purchase)}
            icon="factory"
            successLabel="Fabrika kuruldu"
            locked={
              g.sold < spec.unlockSales
                ? spec.unlockSales + " ürün satınca açılır (şu an " + g.sold + ")."
                : g.cash < spec.purchase
                  ? "Kasada " + money(spec.purchase) + " gerekli."
                  : undefined
            }
            lockIcon={g.sold < spec.unlockSales ? "lock" : "money"}
            onPress={() => execute("plantBuy", { sector: id })}
          />
        </Panel>
      ) : (
        <>
          <Panel
            overline="Üretim hattı"
            title={plant.queue ? plant.queue + " parti üretimde" : "Hat hazır"}
            icon="production"
            kind={plant.queue ? "accent" : "plate"}
            right={plant.queue ? <Txt variant="h3" color={color.accent}>{clock(plant.ready - now)}</Txt> : <Pill text={"Teknoloji " + plant.technology} tone="tech" />}
          >
            <StatGrid>
              <Stat label="Depo" value={plant.qty + " / " + capacity(id, plant)} hint={spec.product} />
              <Stat label="Parti süresi" value={duration(shiftTime(id, plant))} />
            </StatGrid>
            {!plant.queue
              ? Array.from({ length: plant.technology }, (_, i) => i + 1).map((qty) => {
                  const cost = qty * shiftCost(id);
                  const reason =
                    plant.wear + qty > WEAR_MAX
                      ? "Bakım gerekli: bu partiyle aşınma " + WEAR_MAX + " sınırını aşar."
                      : plant.qty + qty * spec.batch > capacity(id, plant)
                        ? "Depo dolu. Önce ürün sat."
                        : g.cash < cost
                          ? "Kasada " + money(cost) + " gerekli."
                          : undefined;
                  return (
                    <GameButton
                      key={qty}
                      label={qty + " parti üret"}
                      sub={money(cost) + " · " + qty * spec.batch + " " + spec.product.toLocaleLowerCase(intlLocale())}
                      icon="production"
                      size="md"
                      successLabel="Vardiya başladı"
                      locked={reason}
                      lockIcon={reason?.startsWith("Bakım") ? "maintenance" : reason?.startsWith("Depo") ? "warehouse" : "money"}
                      onPress={() => execute("plantStart", { sector: id, qty })}
                    />
                  );
                })
              : null}
          </Panel>

          <Panel overline="Toptancı" title={quote ? money(quote.price) + " / adet" : ""} icon="market">
            <Row label="Bugünkü talep" value={String(quote?.demand ?? 0)} />
            <GameButton
              testID="plant-sell"
              label={sale ? sale + " adet sat" : "Satılabilir ürün yok"}
              sub={sale && quote ? "+" + moneyShort(sale * quote.price) : undefined}
              icon="money"
              successLabel="Satış tamamlandı"
              locked={sale ? undefined : plant.qty ? "Bugünkü talep doldu." : "Depoda ürün yok."}
              lockIcon={plant.qty ? "time" : "crate"}
              onPress={() => execute("plantSell", { sector: id, qty: sale })}
            />
          </Panel>

          <Panel overline="Bakım ve teknoloji" title={"Aşınma " + plant.wear + " / " + WEAR_MAX} icon="maintenance" kind={plant.wear >= 8 ? "danger" : "tech"}>
            <Meter value={plant.wear / WEAR_MAX} tone={plant.wear >= 8 ? "bad" : "tech"} ticks={WEAR_MAX} label="Aşınma" />
            <Note icon="alert" tone={plant.wear >= 8 ? "bad" : "neutral"}>
              8. partiden itibaren her partide bir ürün kalite kontrolden elenir. 10. partiden sonra bakım gerekir.
            </Note>
            <GameButton
              label="Bakım yap"
              sub={money(serviceCost(id, plant))}
              icon="maintenance"
              variant="secondary"
              size="md"
              successLabel="Bakım tamamlandı"
              locked={plant.queue ? "Üretim sürerken bakım yapılamaz." : !plant.wear ? "Hat yeni bakımlı." : g.cash < serviceCost(id, plant) ? "Kasada " + money(serviceCost(id, plant)) + " gerekli." : undefined}
              lockIcon={plant.queue ? "time" : !plant.wear ? "check" : "money"}
              onPress={() => execute("plantService", { sector: id })}
            />
            {plant.technology < 3 ? (
              <GameButton
                label="Teknolojiyi geliştir"
                sub={"Hız, depo ve parti sırası · " + money(researchCost(id, plant))}
                icon="research"
                variant="secondary"
                size="md"
                successLabel="Teknoloji geliştirildi"
                locked={plant.queue ? "Üretim sürerken geliştirme yapılamaz." : g.cash < researchCost(id, plant) ? "Kasada " + money(researchCost(id, plant)) + " gerekli." : undefined}
                lockIcon={plant.queue ? "time" : "money"}
                onPress={() => execute("plantResearch", { sector: id })}
              />
            ) : (
              <Pill text="En yüksek teknoloji" tone="tech" icon="star" />
            )}
          </Panel>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  sectorOn: { backgroundColor: color.accent, borderColor: color.accentHi },
  stageTag: {
    position: "absolute",
    left: 8,
    top: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.xs,
    backgroundColor: "rgba(7,11,18,0.78)",
  },
});
