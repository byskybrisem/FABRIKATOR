import { useState } from "react";
import { Text } from "react-native";
import { useAtolye } from "../src/session";
import {
  Action,
  Card,
  Chip,
  Note,
  Page,
  Progress,
  Stat,
  Stats,
  c,
  cash,
  s,
} from "../src/ui";
import { View } from "react-native";
import {
  catalog,
  cycle,
  lockReason,
  lotsOf,
  products,
  type ProductId,
} from "../src/workshop";
export default function Production() {
  const { g, now, execute } = useAtolye();
  const [product, setProduct] = useState<ProductId>("chair");
  const r = catalog[product],
    locked = lockReason(g, product);
  return (
    <Page title="Üretim">
      <Card title="Ürün">
        <View style={s.chipRow}>
          {products.map((p) => (
            <Chip
              key={p}
              label={catalog[p].name}
              active={p === product}
              disabled={!!lockReason(g, p)}
              onPress={() => setProduct(p)}
            />
          ))}
        </View>
        {products.some((p) => lockReason(g, p)) && (
          <Note>
            {products
              .filter((p) => lockReason(g, p))
              .map((p) => catalog[p].name + ": " + lockReason(g, p))
              .join(" · ")}
          </Note>
        )}
      </Card>
      <Card title={r.name}>
        <Stats>
          <Stat label="PARTİ" value={r.batch + " adet"} />
          <Stat label="HAM MADDE" value={cash(r.materials)} />
          <Stat
            label="ENERJİ + PAKET"
            value={cash(r.energy + r.packaging)}
            hint="parti başına"
          />
          <Stat
            label="BİRİM MALİYET"
            value={cash((r.materials + r.energy + r.packaging) / r.batch)}
            tone="accent"
          />
        </Stats>
      </Card>
      <Card title={g.job ? "Hat çalışıyor" : "Üretim emri"}>
        {g.job ? (
          <>
            <Text style={s.big}>
              {Math.max(0, Math.ceil((g.ready - now) / 1000))} sn
            </Text>
            <Progress
              value={
                1 -
                Math.max(0, g.ready - now) /
                  Math.max(
                    1,
                    cycle(
                      g.level,
                      Math.max(
                        1,
                        g.job / catalog[g.jobProduct || "chair"].batch,
                      ),
                      g.workers || 1,
                      g.jobProduct || "chair",
                    ),
                  )
              }
              color={c.good}
            />
            <Note>
              {g.job} {catalog[g.jobProduct || "chair"].name.toLowerCase()}{" "}
              üretiliyor. Bitince mamuller depoya girer; uygulama kapalıyken de
              sürer.
            </Note>
          </>
        ) : (
          <>
            <Note>
              {locked
                ? locked
                : !lotsOf(g, product)
                  ? "Önce Depo sekmesinden bu ürün için malzeme al."
                  : !g.workers
                    ? "Önce Fabrikam sekmesinden hatta çalışan ata."
                    : "Hattaki çalışan: " +
                      g.workers +
                      " · tek parti " +
                      cycle(g.level, 1, g.workers, product) / 1000 +
                      " sn"}
            </Note>
            {Array.from({ length: g.level }, (_, i) => i + 1).map((n) => (
              <Action
                key={n}
                label={
                  n * r.batch +
                  " " +
                  r.name.toLowerCase() +
                  " üret · " +
                  cash(n * (r.energy + r.packaging))
                }
                disabled={
                  !!locked ||
                  g.workers < n ||
                  lotsOf(g, product) < n ||
                  g.cash < n * (r.energy + r.packaging)
                }
                onPress={() => execute("start", { product, qty: n })}
              />
            ))}
          </>
        )}
      </Card>
    </Page>
  );
}
