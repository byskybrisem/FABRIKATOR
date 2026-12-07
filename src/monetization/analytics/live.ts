// Consent-only, daily rotating pseudonym and cumulative daily snapshots.
// The server never receives gameplay saves, identifiers, variant strings or pre-consent history.
import { utcDay, type AnalyticsDB, type Row } from "./model.ts";
export const LIVE_URL="https://fabrikator-live-analytics.deneme5dy.workers.dev";
export const LIVE_METRICS=["production_started","sale_completed","session_start","first_production","first_sale","tutorial_complete","store_visit","purchase_start","purchase_complete","purchase_fail","ad_offer_view","ad_offer_start","ad_offer_complete","ad_offer_fail","played_seconds"] as const;
type Metric=(typeof LIVE_METRICS)[number];
type Counts=Record<Metric,number>;
type State={consent:boolean|null;day:number;token:string;baseline:Counts;played:number};
const empty=():Counts=>Object.fromEntries(LIVE_METRICS.map(k=>[k,0])) as Counts;
const initial=():State=>({consent:null,day:0,token:"",baseline:empty(),played:0});
const countRows=(rows:Row[],day:number):Counts=>{
 const out=empty();
 for(const r of rows)if(r.day===day&&r.event!=="played_seconds"&&(LIVE_METRICS as readonly string[]).includes(r.event)){
  const k=r.event as Metric;out[k]=Math.min(1000000,out[k]+Math.max(0,r.count));
 }
 return out;
};
type Options={rows:()=>Row[];now?:()=>number;fetcher?:typeof fetch;url?:string};
export class LiveAnalytics {
 private db:AnalyticsDB|null=null;
 private state:State=initial();
 private active=false;
 private lastTick=0;
 private busy=false;
 private generation=0;
 private controller:AbortController|null=null;
 private listeners=new Set<()=>void>();
 private readonly now:()=>number;
 private readonly fetcher:typeof fetch;
 private readonly url:string;
 private readonly opts:Options;
 constructor(opts:Options){this.opts=opts;this.now=opts.now??Date.now;this.fetcher=opts.fetcher??fetch;this.url=opts.url??LIVE_URL;}
 subscribe=(f:()=>void)=>{this.listeners.add(f);return()=>{this.listeners.delete(f);};};
 getConsent=()=>this.state.consent;
 getAvailable=()=>this.db!==null;
 getNeedsChoice=()=>this.db!==null&&this.state.consent===null;
 private notify(){for(const f of this.listeners)f();}
 attach(db:AnalyticsDB):boolean{
  try{
   db.execSync("CREATE TABLE IF NOT EXISTS analytics_live_state(id INTEGER PRIMARY KEY,body TEXT NOT NULL)");
   this.db=db;
   const raw=db.getFirstSync<{body:string}>("SELECT body FROM analytics_live_state WHERE id=1");
   this.state=raw?JSON.parse(raw.body) as State:initial();
   if(this.state.consent!==true&&this.state.consent!==false)this.state=initial();
   this.notify();return true;
  }catch{this.db=null;this.state=initial();this.notify();return false;}
 }
 private persist(){if(!this.db)throw Error("not attached");this.db.runSync("INSERT INTO analytics_live_state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body",JSON.stringify(this.state));}
 detach(){this.setActive(false);this.db=null;this.generation++;this.state=initial();this.notify();}
 setConsent(enabled:boolean):boolean{
  if(!this.db)return false;
  try{
   if(this.state.consent===enabled)return true;
   this.generation++;this.controller?.abort();
   const day=utcDay(this.now());
   this.state={consent:enabled,day,token:"",baseline:enabled?countRows(this.opts.rows(),day):empty(),played:0};
   this.lastTick=this.active?this.now():0;this.persist();this.notify();
   return true;
  }catch{this.state=initial();this.notify();return false;}
 }
 setActive(active:boolean){
  if(this.active===active)return;
  this.active=active;
  if(!active){try{this.accrue();}catch{/* Storage failure never affects play. */}this.controller?.abort();this.lastTick=0;}
  else this.lastTick=this.now();
 }
 private accrue(){
  if(!this.db||this.state.consent!==true)return;
  const now=this.now(),day=utcDay(now);
  if(day!==this.state.day){this.state={...this.state,day,token:"",baseline:empty(),played:0};this.lastTick=now;}
  else if(this.lastTick)this.state.played=Math.min(86400,this.state.played+Math.max(0,Math.min(180,Math.floor((now-this.lastTick)/1000))));
  this.lastTick=now;this.persist();
 }
 async sync():Promise<boolean>{
  if(this.busy||!this.active||!this.db||this.state.consent!==true)return false;
  this.busy=true;const generation=this.generation;const ctrl=new AbortController();this.controller=ctrl;
  const timer=setTimeout(()=>ctrl.abort(),10000);
  const valid=()=>this.active&&this.db!==null&&this.generation===generation&&this.state.consent===true&&!ctrl.signal.aborted;
  try{
   this.accrue();const day=this.state.day;
   if(!this.state.token){
    const r=await this.fetcher(this.url+"/api/register",{method:"POST",signal:ctrl.signal});
    if(!r.ok)return false;
    const info=await r.json() as {day:number;token:string};
    if(!valid()||info.day!==day||typeof info.token!=="string"||!/^\d{5}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(info.token))return false;
    this.state.token=info.token;this.persist();
   }
   if(!valid())return false;
   const counts=countRows(this.opts.rows(),day);
   for(const k of LIVE_METRICS)counts[k]=Math.max(0,counts[k]-(this.state.baseline[k]??0));
   counts.played_seconds=this.state.played;
   const response=await this.fetcher(this.url+"/api/heartbeat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:this.state.token,counts}),signal:ctrl.signal});
   if(response.status===409&&valid()){this.state.token="";this.persist();}
   return response.ok&&valid();
  }catch{return false;}finally{clearTimeout(timer);this.busy=false;this.controller=null;}
 }
}
