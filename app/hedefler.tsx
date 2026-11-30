import { Text } from "react-native";
import { milestoneIds,milestones } from "../src/milestones";
import { useAtolye } from "../src/session";
import { Action, Card, cash, Line, Page, s } from "../src/ui";
export default function Goals() {
  const { g, execute } = useAtolye();
  return <Page title="Hedefler">{milestoneIds.map(id=>{
    const rule = milestones[id], completed=g.claimed.includes(id);
    return <Card key={id} title={rule.name}><Text style={s.label}>{rule.detail}</Text>
      <Line label="İlerleme" value={Math.min(rule.progress(g),rule.goal)+" / "+rule.goal}/>
      <Action label={completed ? "Ödül alındı" : cash(rule.reward)+" ödülü al"} disabled={completed || rule.progress(g)<rule.goal}
        onPress={()=>execute("reward",{id})}/></Card>;
  })}</Page>;
}
