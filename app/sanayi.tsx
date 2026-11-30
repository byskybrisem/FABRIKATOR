import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { capacity, industryMarket, researchCost, sectorIds, sectors, serviceCost, shiftCost, shiftTime, type Sector } from "../src/industry";
import { useAtolye } from "../src/session";
import { Action, Card, Line, Page, cash, s } from "../src/ui";
import { day } from "../src/workshop";

export default function Industry() {
  const { g, now, execute } = useAtolye();
  const [id, select] = useState<Sector>("textile");
  const spec = sectors[id], plant = g.plants[id];
  const quote = plant && industryMarket(id, plant, day(g, now));
  const sale = plant && quote ? Math.min(plant.qty, quote.demand) : 0;
  return <Page title="Sanayi bölgesi">
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap: 8}}>
      {sectorIds.map(key => <Pressable key={key} accessibilityRole="button" accessibilityState={{selected: id === key}}
        onPress={() => select(key)} style={{padding: 14, borderRadius: 14, backgroundColor: key === id ? "#17483d" : "#dce5d8"}}>
        <Text style={{fontWeight: "700", color: key === id ? "white" : "#244339"}}>{sectors[key].name}</Text>
      </Pressable>)}
    </ScrollView>
    <View style={{padding: 22, gap: 8, borderRadius: 20, backgroundColor: "#183d36"}}>
      <Text style={{color: "#bef292", fontWeight: "800"}}>{spec.name.toLocaleUpperCase("tr")}</Text>
      <Text accessibilityRole="header" style={{color: "white", fontSize: 28, fontWeight: "800"}}>{spec.machine}</Text>
      <Text style={{color: "#d1e2d8"}}>{spec.material} → {spec.batch} × {spec.product}</Text>
    </View>
    {!plant ? <Card title="Fabrika yatırımı">
      <Line label="Satış eşiği" value={Math.min(g.sold, spec.unlockSales) + " / " + spec.unlockSales}/>
      <Line label="Kasadaki para" value={cash(g.cash)}/>
      <Action label={"Fabrikayı satın al · " + cash(spec.purchase)} disabled={g.sold < spec.unlockSales || g.cash < spec.purchase}
        onPress={() => execute("plantBuy", {sector: id})}/>
    </Card> : <>
      <Card title={plant.queue ? "Üretim sürüyor" : "Üretim hattı"}>
        <Line label="Malzeme / enerji" value={cash(spec.inputs) + " / " + cash(spec.energy)}/>
        <Line label={spec.crew + " kişilik sözleşmeli vardiya"} value={cash(spec.crew * 18000)}/>
        <Line label="Parti süresi" value={Math.ceil(shiftTime(id, plant) / 1000) + " sn"}/>
        <Line label="Depo" value={plant.qty + " / " + capacity(id, plant)}/>
        {plant.queue ? <Line label={plant.queue + " parti sırada"} value={Math.max(0, Math.ceil((plant.ready - now) / 1000)) + " sn"}/> :
          Array.from({length: plant.technology}, (_, index) => index + 1).map(qty =>
            <Action key={qty} label={qty + " parti üret · " + cash(qty * shiftCost(id))}
              disabled={plant.wear + qty > 10 || g.cash < qty * shiftCost(id) || plant.qty + qty * spec.batch > capacity(id, plant)}
              onPress={() => execute("plantStart", {sector: id, qty})}/>)}
      </Card>
      <Card title="Toptancı">
        <Line label="Birim fiyat" value={cash(quote!.price)}/>
        <Line label="Bugünkü talep" value={quote!.demand}/>
        <Action label={sale ? sale + " adet sat · " + cash(sale * quote!.price) : "Satılabilir miktar yok"}
          disabled={!sale} onPress={() => execute("plantSell", {sector: id, qty: sale})}/>
      </Card>
      <Card title="Bakım ve teknoloji">
        <Line label="Son bakımdan beri çalışılan parti" value={plant.wear + " / 10"}/>
        <Text style={s.label}>8. partiden itibaren her partide bir ürün kalite kontrolden elenir. 10. partiden sonra bakım gerekir.</Text>
        <Action label={"Bakım yap · " + cash(serviceCost(id, plant))} disabled={!!plant.queue || !plant.wear || g.cash < serviceCost(id, plant)}
          onPress={() => execute("plantService", {sector: id})}/>
        <Line label="Teknoloji" value={plant.technology + " / 3"}/>
        {plant.technology < 3 && <Action label={"Hızı, depoyu ve parti sırasını geliştir · " + cash(researchCost(id, plant))}
          disabled={!!plant.queue || g.cash < researchCost(id, plant)} onPress={() => execute("plantResearch", {sector: id})}/>}
      </Card>
    </>}
  </Page>;
}
