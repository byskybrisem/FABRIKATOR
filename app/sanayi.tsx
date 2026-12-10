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
import { capacity, industryMarket, plantPrice, researchCost, sectorIds, sectors, serviceCost, shiftCost, shiftTime, type Sector } from "../src/industry";
import { day } from "../src/workshop";
import { intlLocale } from "../src/i18n/core.ts";
import { screensB as sb } from "../src/i18n/screensB";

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
    <Screen title={sb.sanayi.title} overline={sb.sanayi.overline(owned, sectorIds.length)} back={ROUTES.company} testID="screen-industry">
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
              accessibilityLabel={sectors[key].name + (mine ? sb.sanayi.a11y.hasPlant : open ? sb.sanayi.a11y.canBuild : sb.sanayi.a11y.locked)}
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
              {(plant ? sb.sanayi.stage.running : g.sold >= spec.unlockSales ? sb.sanayi.stage.canBuild : sb.sanayi.stage.locked).toLocaleUpperCase(intlLocale())}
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
          <Stat label={sb.sanayi.listPrice} value={money(spec.price)} hint={sb.sanayi.perUnit} />
          <Stat label={sb.sanayi.shiftCost} value={money(shiftCost(id))} hint={sb.sanayi.crewIncluded(spec.crew)} />
        </StatGrid>
      </Panel>

      {!plant ? (
        <Panel overline={sb.sanayi.invest.overline} title={money(plantPrice(id))} icon="factory" kind="accent">
          <Row label={sb.sanayi.invest.threshold} value={Math.min(g.sold, spec.unlockSales) + " / " + spec.unlockSales} tone={g.sold >= spec.unlockSales ? "good" : "neutral"} />
          <Meter value={g.sold / spec.unlockSales} tone={g.sold >= spec.unlockSales ? "good" : "accent"} ticks={0} label={sb.sanayi.invest.thresholdShort} />
          <GameButton
            testID="plant-buy"
            label={sb.sanayi.invest.buy}
            sub={money(plantPrice(id))}
            icon="factory"
            successLabel={sb.sanayi.invest.built}
            locked={
              g.sold < spec.unlockSales
                ? sb.sanayi.invest.unlockAt(spec.unlockSales, g.sold)
                : g.cash < plantPrice(id)
                  ? sb.sanayi.cashNeeded(money(plantPrice(id)))
                  : undefined
            }
            lockIcon={g.sold < spec.unlockSales ? "lock" : "money"}
            onPress={() => execute("plantBuy", { sector: id })}
          />
        </Panel>
      ) : (
        <>
          <Panel
            overline={sb.sanayi.line.overline}
            title={plant.queue ? sb.sanayi.line.inProduction(plant.queue) : sb.sanayi.line.ready}
            icon="production"
            kind={plant.queue ? "accent" : "plate"}
            right={plant.queue ? <Txt variant="h3" color={color.accent}>{clock(plant.ready - now)}</Txt> : <Pill text={sb.sanayi.line.technology(plant.technology)} tone="tech" />}
          >
            <StatGrid>
              <Stat label={sb.sanayi.line.storage} value={plant.qty + " / " + capacity(id, plant)} hint={spec.product} />
              <Stat label={sb.sanayi.line.batchTime} value={duration(shiftTime(id, plant))} />
            </StatGrid>
            {!plant.queue
              ? Array.from({ length: plant.technology }, (_, i) => i + 1).map((qty) => {
                  const cost = qty * shiftCost(id);
                  const needService = plant.wear + qty > WEAR_MAX;
                  const storageFull = !needService && plant.qty + qty * spec.batch > capacity(id, plant);
                  const reason = needService
                    ? sb.sanayi.line.needService(WEAR_MAX)
                    : storageFull
                      ? sb.sanayi.line.storageFull
                      : g.cash < cost
                        ? sb.sanayi.cashNeeded(money(cost))
                        : undefined;
                  return (
                    <GameButton
                      key={qty}
                      label={sb.sanayi.line.produce(qty)}
                      sub={money(cost) + " · " + qty * spec.batch + " " + spec.product.toLocaleLowerCase(intlLocale())}
                      icon="production"
                      size="md"
                      successLabel={sb.sanayi.line.started}
                      locked={reason}
                      lockIcon={needService ? "maintenance" : storageFull ? "warehouse" : "money"}
                      onPress={() => execute("plantStart", { sector: id, qty })}
                    />
                  );
                })
              : null}
          </Panel>

          <Panel overline={sb.sanayi.wholesale.overline} title={quote ? sb.sanayi.wholesale.perUnit(money(quote.price)) : ""} icon="market">
            <Row label={sb.sanayi.wholesale.demand} value={String(quote?.demand ?? 0)} />
            <GameButton
              testID="plant-sell"
              label={sale ? sb.sanayi.wholesale.sell(sale) : sb.sanayi.wholesale.nothing}
              sub={sale && quote ? "+" + moneyShort(sale * quote.price) : undefined}
              icon="money"
              successLabel={sb.sanayi.wholesale.done}
              locked={sale ? undefined : plant.qty ? sb.sanayi.wholesale.demandFilled : sb.sanayi.wholesale.noStock}
              lockIcon={plant.qty ? "time" : "crate"}
              onPress={() => execute("plantSell", { sector: id, qty: sale })}
            />
          </Panel>

          <Panel overline={sb.sanayi.tech.overline} title={sb.sanayi.tech.wearTitle(plant.wear, WEAR_MAX)} icon="maintenance" kind={plant.wear >= 8 ? "danger" : "tech"}>
            <Meter value={plant.wear / WEAR_MAX} tone={plant.wear >= 8 ? "bad" : "tech"} ticks={WEAR_MAX} label={sb.sanayi.tech.wear} />
            <Note icon="alert" tone={plant.wear >= 8 ? "bad" : "neutral"}>
              {sb.sanayi.tech.note}
            </Note>
            <GameButton
              label={sb.sanayi.tech.service}
              sub={money(serviceCost(id, plant))}
              icon="maintenance"
              variant="secondary"
              size="md"
              successLabel={sb.sanayi.tech.serviceDone}
              locked={plant.queue ? sb.sanayi.tech.noServiceWhileRunning : !plant.wear ? sb.sanayi.tech.freshlyServiced : g.cash < serviceCost(id, plant) ? sb.sanayi.cashNeeded(money(serviceCost(id, plant))) : undefined}
              lockIcon={plant.queue ? "time" : !plant.wear ? "check" : "money"}
              onPress={() => execute("plantService", { sector: id })}
            />
            {plant.technology < 3 ? (
              <GameButton
                label={sb.sanayi.tech.upgrade}
                sub={sb.sanayi.tech.upgradeSub(money(researchCost(id, plant)))}
                icon="research"
                variant="secondary"
                size="md"
                successLabel={sb.sanayi.tech.upgradeDone}
                locked={plant.queue ? sb.sanayi.tech.noUpgradeWhileRunning : g.cash < researchCost(id, plant) ? sb.sanayi.cashNeeded(money(researchCost(id, plant))) : undefined}
                lockIcon={plant.queue ? "time" : "money"}
                onPress={() => execute("plantResearch", { sector: id })}
              />
            ) : (
              <Pill text={sb.sanayi.tech.max} tone="tech" icon="star" />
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
