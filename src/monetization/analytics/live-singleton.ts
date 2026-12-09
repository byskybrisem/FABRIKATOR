import { LiveAnalytics } from "./live.ts";
import { analyticsRows, track } from "../analytics.ts";
export const liveAnalytics=new LiveAnalytics({rows:analyticsRows});
export function setLiveConsent(enabled:boolean){
 const was=liveAnalytics.getConsent();
 if(liveAnalytics.setConsent(enabled)&&enabled&&was!==true){track("session_start");void liveAnalytics.sync();}
}
