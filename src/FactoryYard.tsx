import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Image, StyleSheet, Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { color, radius } from "./design/tokens";
import { shell as s } from "./i18n/shell.ts";

export function FactoryYard({ running, workers, level }: {running: boolean; workers: number; level: number}) {
  const [position] = useState(() => new Animated.Value(0));
  const focused = useIsFocused();
  useEffect(() => {
    let reduced = true, mounted = true, active = AppState.currentState === "active";
    let loop: Animated.CompositeAnimation | undefined;
    function refresh() {
      loop?.stop();
      position.setValue(0);
      if (!mounted || !active || !running || reduced || !focused) return;
      loop = Animated.loop(Animated.timing(position, {toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true}));
      loop.start();
    }
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", value => {reduced = value; refresh();});
    const app = AppState.addEventListener("change", state => {active = state === "active"; refresh();});
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {if (mounted) {reduced = value; refresh();}});
    return () => { mounted = false; loop?.stop(); motion.remove(); app.remove(); };
  }, [focused, running, position]);
  const offset = (a: number,b: number) => position.interpolate({inputRange:[0,1],outputRange:[a,b]});
  return <View style={styles.yard} accessible accessibilityLabel={s.yard.a11y(level, workers, running ? s.yard.runningLong : s.yard.idleLong)}>
    <View style={styles.top}><Text style={styles.label}>{s.yard.title}</Text><Text style={styles.status}>{running ? s.yard.running : s.yard.idle}</Text></View>
    <View style={styles.scene}>
      <Image resizeMode="contain" source={require("../web/workshop.png")} style={styles.building}/>
      <View style={styles.belt}/>
      {running && <Animated.View style={[styles.crate,{transform:[{translateX:offset(0,40)},{translateY:offset(0,-18)}]}]}/>}
      {Array.from({length:Math.min(workers,4)},(_,i)=><Animated.View key={i} style={[styles.worker,{left:86+i*13, bottom:27+i*5, transform:[{translateY: position.interpolate({inputRange:[0,0.5,1],outputRange:[0,-2,0]})}]}]}><View style={styles.helmet}/></Animated.View>)}
    </View>
    <Text style={styles.caption}>{s.yard.caption(level, workers)}</Text>
  </View>;
}
const styles = StyleSheet.create({
  yard:{backgroundColor:color.bgDeep,borderRadius:radius.md,padding:16,overflow:"hidden",flex:1,justifyContent:"center"},
  top:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:4},
  label:{fontSize:13,fontWeight:"800",letterSpacing:1.3,color:color.text},
  status:{color:color.good,fontWeight:"700",fontSize:13},
  scene:{alignSelf:"center",width:240,height:146,maxWidth:"100%"},
  building:{width:"100%",height:"100%"},belt:{position:"absolute",width:58,height:5,backgroundColor:"#677572",bottom:29,left:128,transform:[{rotate:"-24deg"}]},
  crate:{position:"absolute",left:129,bottom:21,width:9,height:7,backgroundColor:"#eab972",borderColor:"#815b2c",borderWidth:1},
  worker:{position:"absolute",height:8,width:5,backgroundColor:"#548eac",borderBottomColor:"#243737",borderBottomWidth:2},
  helmet:{position:"absolute",top:-3,left:0,height:4,width:5,borderRadius:2,backgroundColor:"#ffcc72"},
  caption:{color:color.muted,fontSize:13,fontWeight:"600"}
});
