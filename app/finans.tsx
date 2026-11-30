import { Alert } from "react-native";
import * as Linking from "expo-linking";
import { privacyUrl, supportUrl } from "../src/links";
import { useAtolye } from "../src/session";
import { Action, Card, Line, Page, cash } from "../src/ui";
import { debt, operatingProfit, profit, salesProfit } from "../src/workshop";
const names: Record<string, string> = {
  plantBuy: "Fabrika yatırımı",
  plantFinish: "Sanayi üretimi tamamlandı",
  plantStart: "Vardiya ve malzeme",
  plantResearch: "Üretim teknolojisi",
  plantService: "Makine bakımı",
  plantSell: "Sanayi satışı",
  shareBuy: "Pay alımı",
  shareSell: "Pay satışı",
  reward: "Görev ödülü",
  opening: "Açılış",
  buy: "Ham madde",
  assign: "Hatta atama",
  unassign: "Hattan çekme",
  hire: "Çalışan alındı · ilk gün maaşı",
  fire: "Çalışan ayrıldı",
  payroll: "Günlük maaş ödemesi",
  expire: "Sözleşme cezası",
  salvage: "Malzeme elden çıkarma",
  accept: "Sipariş kabulü",
  counter: "Karşı teklif",
  decline: "Teklif reddi",
  reserve: "Siparişe stok ayırma",
  deliver: "Sipariş tahsilatı",
  deposit: "Bankaya yatırıldı",
  withdraw: "Bankadan çekildi",
  borrow: "Kredi kullanıldı",
  repay: "Kredi erken ödemesi",
  bank: "Banka günü: taksit ve faiz",
  start: "Enerji ve paketleme",
  finish: "Mamul girişi",
  sell: "Net satış tahsilatı",
  upgrade: "Makine yatırımı",
};
const open = (url: string) =>
  Linking.openURL(url).catch(() =>
    Alert.alert("Bağlantı açılamadı", "Adres: " + url),
  );
export default function Finance() {
  const { g, log } = useAtolye();
  return (
    <Page title="Finans">
      <Card title="Kâr ve zarar">
        <Line label="Satış geliri" value={cash(g.income)} />
        <Line label="Satılan ürün maliyeti" value={cash(g.cogs)} />
        <Line label="Nakliye" value={cash(g.freight)} />
        <Line label="Oyun vergisi" value={cash(g.tax)} />
        <Line label="Sabit gider öncesi kazanç" value={cash(salesProfit(g))} />
        <Line label="Makine bakımı" value={cash(g.maintenance)} />
        <Line label="İşçilik gideri" value={cash(g.wages)} />
        <Line label="Sözleşme cezaları" value={cash(g.penalties)} />
        <Line label="Stok değer kaybı" value={cash(g.writeoffs)} />
        <Line label="Faaliyet kârı" value={cash(operatingProfit(g))} />
        <Line label="Kredi faizi" value={cash(g.interest)} />
        <Line label="Gecikme bedeli" value={cash(g.lateFees)} />
        <Line label="Mevduat faizi" value={cash(g.interestIncome)} />
        <Line label="Pay satış kârı" value={cash(g.tradingIncome - g.tradingCost)} />
        <Line label="Temettü" value={cash(g.dividends)} />
        <Line label="Net kâr" value={cash(profit(g))} />
      </Card>
      <Card title="Nakit ve yatırım">
        <Line label="Kasa" value={cash(g.cash)} />
        <Line label="Makine yatırımları" value={cash(g.investment)} />
        <Line label="Banka hesabı" value={cash(g.bank)} />
        <Line label="Kredi borcu" value={cash(debt(g))} />
      </Card>
      <Card title="Son hareketler">
        {log.map((e) => (
          <Line
            key={e.revision}
            label={names[e.kind]}
            value={cash(e.movement)}
          />
        ))}
      </Card>
      <Card title="Gizlilik ve destek">
        <Action label="Gizlilik politikası" onPress={() => open(privacyUrl)} />
        <Action label="Destek" onPress={() => open(supportUrl)} />
      </Card>
    </Page>
  );
}
