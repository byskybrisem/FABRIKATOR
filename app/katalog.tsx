// Ürün kataloğu: 128 ağ ürünü ve ham maddeler; arama, kol, kategori ve sıralama ile yönetilir.
import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Empty, GameButton, Txt } from "../src/design/components";
import { count, moneyShort } from "../src/design/format";
import { color, font, radius, space } from "../src/design/tokens";
import { day } from "../src/workshop";
import { branchNames } from "../src/production/catalog";
import { applyFilter, buildRows, CATEGORIES, DEFAULT_FILTER, paginate, SORTS, STATUS_TONE, branchList, type CatalogFilter } from "../src/screens/network";
import { Thumb } from "../src/screens/networkUi";
import { ROUTES } from "../src/game/advisor";
import { t } from "../src/i18n";
import { intlLocale } from "../src/i18n/core.ts";

export default function Catalog() {
  const { g, now } = useAtolye();
  const today = day(g, now);
  const [filter, setFilter] = useState<CatalogFilter>(DEFAULT_FILTER);
  const [page, setPage] = useState(0);
  // Satır hesabı pahalıdır: yalnız kayıt değişince (g.rev) ve gün dönünce yeniden kurulur.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => buildRows(g, now, today), [g.rev, today]);
  const list = useMemo(() => applyFilter(rows, filter), [rows, filter]);
  const { shown, more } = paginate(list, page);
  const change = (patch: Partial<CatalogFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(0);
  };
  return (
    <Screen title={t.net.catalog.title} overline={t.net.catalog.overline} back={ROUTES.production} testID="screen-catalog">
      <TextInput
        testID="catalog-search"
        value={filter.query}
        onChangeText={(query) => change({ query })}
        placeholder={t.net.catalog.search}
        placeholderTextColor={color.faint}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        accessibilityLabel={t.net.catalog.search}
        style={styles.input}
      />
      <ChipRow>
        <Chip label={t.net.catalog.allBranches} active={filter.branch === "all"} onPress={() => change({ branch: "all" })} />
        {branchList.map((b) => (
          <Chip key={b} label={branchNames[b]} active={filter.branch === b} onPress={() => change({ branch: b })} />
        ))}
      </ChipRow>
      <ChipRow>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={t.net.catalog.categories[c]} active={filter.category === c} onPress={() => change({ category: c })} />
        ))}
      </ChipRow>
      <ChipRow>
        <Txt variant="micro" color={color.muted} style={{ alignSelf: "center" }}>{t.net.catalog.sortBy.toLocaleUpperCase(intlLocale())}</Txt>
        {SORTS.map((s) => (
          <Chip key={s} label={t.net.catalog.sorts[s]} active={filter.sort === s} onPress={() => change({ sort: s })} />
        ))}
      </ChipRow>
      <Txt variant="small" color={color.muted} testID="catalog-count">{t.net.catalog.count(list.length, rows.length)}</Txt>
      {list.length ? (
        shown.map((r) => {
          const rate = r.kind === "raw" ? "" : moneyShort(r.perMinute, { sign: true }) + t.net.catalog.perMin;
          const status = t.net.status[r.status];
          return (
            <Thumb
              key={r.id}
              id={r.id}
              testID={"catalog-item-" + r.id}
              title={r.name}
              sub={branchNames[r.branch] + " · " + r.unit}
              pill={{ text: status, tone: STATUS_TONE[r.status] }}
              label={r.name + ", " + branchNames[r.branch] + ", " + status + (rate ? ", " + rate : "") + ", " + t.net.catalog.stock(count(r.stock), r.unit)}
              right={
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  {rate ? (
                    <Txt variant="bodyStrong" color={r.perMinute >= 0 ? color.good : color.bad} style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1}>
                      {rate}
                    </Txt>
                  ) : null}
                  <Txt variant="small" color={color.muted} style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1}>
                    {t.net.catalog.stock(count(r.stock), r.unit)}
                  </Txt>
                </View>
              }
            />
          );
        })
      ) : (
        <Empty icon="crate" title={t.net.catalog.emptyTitle} text={t.net.catalog.emptyText} />
      )}
      {more > 0 ? (
        <GameButton testID="catalog-more" variant="secondary" size="md" label={t.net.catalog.more(more)} onPress={() => setPage((p) => p + 1)} />
      ) : null}
    </Screen>
  );
}

function ChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    fontFamily: font.semibold,
    fontSize: 16,
    color: color.text,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.lineHi,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  chips: { flexDirection: "row", gap: space.sm, paddingRight: space.md },
});
