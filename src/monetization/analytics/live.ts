// Consent-only, daily rotating pseudonym and cumulative daily snapshots (sözleşme: docs/liveops/API.md, v2).
// The server never receives gameplay saves, identifiers, variant strings or pre-consent history.
// Onay yokken hiçbir şey birikmez ve gönderilmez; onay geri çekilince yerel durum silinir, bugünkü belirteç sunucudan unutturulur.
import { utcDay, type AnalyticsDB, type Row } from "./model.ts";
import { enroll, insightsPayload, newInsights, readInsights, validSource, type Source, type Enrollment, type DailyInsights } from "./insights.ts";
export const LIVE_URL="https://fabrikator-live-analytics.deneme5dy.workers.dev";
export const LIVE_METRICS=["production_started","sale_completed","session_start","first_production","first_sale","tutorial_complete","store_visit","purchase_start","purchase_complete","purchase_fail","ad_offer_view","ad_offer_start","ad_offer_complete","ad_offer_fail","played_seconds"] as const;
export const LIVE_METRICS_V2=["ad_load","ad_load_fail","ad_show","ad_reward","error_count","config_applied","config_rejected","ota_downloaded","ota_error"] as const;
export const DIM_KINDS=["produce","sell","machine","earn","spend","err"] as const;
export const EVENT_TYPES=["session_start","purchase_complete","purchase_fail","ad_reward","ad_fail","error","config_applied","config_rejected","ota_downloaded","ota_error","milestone",
 "purchase_start","purchase_cancel","purchase_technical","first_production","first_sale","production_started","sale_completed","tutorial_complete"] as const;
type Metric=(typeof LIVE_METRICS)[number];
type Extra=(typeof LIVE_METRICS_V2)[number];
export type DimKind=(typeof DIM_KINDS)[number];
export type LiveEventType=(typeof EVENT_TYPES)[number];
type Counts=Record<Metric,number>;
type Dims=Record<DimKind,Record<string,number>>;
type Ev={seq:number;at:number;type:LiveEventType;detail?:string;app?:string;build?:string;platform?:"ios"|"android";source?:Source};
function eventMeta(ctx: Partial<Ev> | null) {
 const meta: Partial<Pick<Ev,"app"|"build"|"platform"|"source">> = {};
 if (ctx?.app && ctx.app !== "-" && /^[0-9A-Za-z.+-]{1,20}$/.test(ctx.app)) meta.app = ctx.app;
 if (ctx?.build && ctx.build !== "-" && /^[0-9A-Za-z._-]{1,20}$/.test(ctx.build)) meta.build = ctx.build;
 if (ctx?.platform === "ios" || ctx?.platform === "android") meta.platform = ctx.platform;
 if (validSource(ctx?.source)) meta.source = ctx.source;
 return meta;
}
// ASCII dışı UTF-16 birimi başına en fazla 3 bayt. Hermes sürümünden bağımsız üst sınır.
const fits = (body:string) => body.length <= BODY_MAX && body.replace(/[^\u0000-\u007f]/g, "xxx").length <= BODY_MAX;
type State={lastSent:number;insights:DailyInsights;enrollment:Enrollment|null;consent:boolean|null;day:number;token:string;baseline:Counts;played:number;extra:Record<Extra,number>;dims:Dims;sent:Dims;queue:Ev[];seq:number;forget:string;forgetLeft:number};
export type Ctx={app:string;build:string;platform:"ios"|"android";channel:string;runtime:string;update:string|null;embedded:boolean;config:number;level:number;cash:number};
export type CtxInput={app:unknown;build:unknown;platform:unknown;channel:unknown;runtime:unknown;update:unknown;embedded:unknown;config:unknown;level:unknown;cash:unknown};
/** Sunucu aynı kimlikten 60 sn'den sık yazımı yok sayar; istemci de daha sık göndermez. */
export const MIN_GAP_MS=61000;
const DIM_MAX_KEYS=40,QUEUE_MAX=100,SEND_EVENTS=20,BODY_MAX=7800,COUNT_MAX=1000000,MONEY_MAX=10000000000000,SEQ_MAX=1000;
const empty=():Counts=>Object.fromEntries(LIVE_METRICS.map(k=>[k,0])) as Counts;
const emptyExtra=():Record<Extra,number>=>Object.fromEntries(LIVE_METRICS_V2.map(k=>[k,0])) as Record<Extra,number>;
const emptyDims=():Dims=>Object.fromEntries(DIM_KINDS.map(k=>[k,{}])) as Dims;
const initial=():State=>({lastSent:0,insights:newInsights("unknown"),enrollment:null,consent:null,day:0,token:"",baseline:empty(),played:0,extra:emptyExtra(),dims:emptyDims(),sent:emptyDims(),queue:[],seq:0,forget:"",forgetLeft:0});
const num=(v:unknown,max:number)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
const dimsOf=(raw:unknown):Dims=>{
 const out=emptyDims();
 if(raw&&typeof raw==="object")for(const k of DIM_KINDS){
  const m=(raw as Record<string,unknown>)[k];
  if(m&&typeof m==="object")for(const [key,v] of Object.entries(m as Record<string,unknown>).slice(0,DIM_MAX_KEYS))if(DIM_KEY.test(key))out[k][key]=num(v,k==="earn"||k==="spend"?MONEY_MAX:COUNT_MAX);
 }
 return out;
};
const hydrate=(raw:Partial<State>):State=>{
 const s=initial();
 s.consent=raw.consent===true;s.day=num(raw.day,1e6);s.token=typeof raw.token==="string"?raw.token:"";s.played=num(raw.played,86400);
 for(const k of LIVE_METRICS)s.baseline[k]=num(raw.baseline?.[k],COUNT_MAX);
 for(const k of LIVE_METRICS_V2)s.extra[k]=num(raw.extra?.[k],COUNT_MAX);
 s.dims=dimsOf(raw.dims);s.sent=dimsOf(raw.sent);s.seq=num(raw.seq,SEQ_MAX);
 s.lastSent=num(raw.lastSent,Number.MAX_SAFE_INTEGER);
 s.insights=readInsights(raw.insights);
 const e=raw.enrollment;
 if(s.consent && e && Number.isSafeInteger(e.at) && e.at>0)
  s.enrollment={at:e.at,confirmed:e.confirmed===true,production:e.production===true,sale:e.sale===true};
 if(Array.isArray(raw.queue))s.queue=raw.queue.filter(e=>e&&typeof e.seq==="number"&&(EVENT_TYPES as readonly string[]).includes(e.type)).slice(-QUEUE_MAX).map(e=>({...eventMeta(e),seq:e.seq,at:e.at,type:e.type,...(typeof e.detail==="string"?{detail:e.detail.slice(0,80)}:{})}));
 s.forget=typeof raw.forget==="string"?raw.forget:"";s.forgetLeft=s.forget?num(raw.forgetLeft,2):0;
 return s;
};
const DIM_KEY=/^[a-z0-9][a-z0-9_.-]{0,39}$/;
/** Serbest metni sunucu anahtar biçimine indirger (küçük harf, geçersiz karakter "_"); olmazsa null. */
export function dimKey(v:unknown):string|null{
 if(typeof v!=="string")return null;
 const k=v.toLowerCase().replace(/[^a-z0-9_.-]/g,"_").replace(/^[^a-z0-9]+/,"").slice(0,40);
 return DIM_KEY.test(k)?k:null;
}
const detailOf=(v:unknown)=>typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g," ").slice(0,80):undefined;
/** ⌊log10(TL)⌋, 0–15. `kurus` = oyun nakdi (kuruş). */
export const cashBucket=(kurus:number)=>Number.isFinite(kurus)?(kurus>=1e17?15:Math.min(15,String(Math.max(1,Math.floor(kurus/100))).length-1)):0;
const text=(v:unknown,re:RegExp)=>typeof v==="string"&&re.test(v)?v:null;
/** Sunucunun `ctx` doğrulamasına uyan, kişisel veri içermeyen bağlam; uymazsa null. */
export function makeCtx(i:CtxInput):Ctx|null{
 const app=text(i.app,/^[0-9A-Za-z.+-]{1,20}$/),build=text(i.build,/^[0-9A-Za-z._-]{1,20}$/);
 const channel=text(typeof i.channel==="string"?i.channel.toLowerCase():"",/^[a-z0-9_-]{1,32}$/);
 const runtime=i.runtime==null||i.runtime===""?"":text(i.runtime,/^[0-9A-Za-z._+-]{0,64}$/);
 const update=i.update==null?null:text(i.update,/^[0-9a-f]{8}$/);
 if(!app||!build||!channel||runtime===null||(i.update!=null&&!update)||(i.platform!=="ios"&&i.platform!=="android"))return null;
 return {app,build,platform:i.platform,channel,runtime,update,embedded:i.embedded!==false,config:num(i.config,COUNT_MAX),level:num(i.level,100),cash:num(i.cash,15)};
}
const countRows=(rows:Row[],day:number):Counts=>{
 const out=empty();
 for(const r of rows)if(r.day===day&&r.event!=="played_seconds"&&(LIVE_METRICS as readonly string[]).includes(r.event)){
  const k=r.event as Metric;out[k]=Math.min(1000000,out[k]+Math.max(0,r.count));
 }
 return out;
};
type Options={rows:()=>Row[];now?:()=>number;fetcher?:typeof fetch;url?:string|(()=>string);ctx?:()=>Ctx|null};
export class LiveAnalytics {
 private db:AnalyticsDB|null=null;
 private state:State=initial();
 private active=false;
 private lastTick=0;
 private busy=false;
 private bg=false;
 private dirtyTimer:ReturnType<typeof setTimeout>|null=null;
 private generation=0;
 private controller:AbortController|null=null;
 private listeners=new Set<()=>void>();
 private source:Source="unknown";
 private ctxFn:(()=>Ctx|null)|null;
 private readonly now:()=>number;
 private readonly fetcher:typeof fetch;
 private readonly url:string|(()=>string);
 private readonly opts:Options;
 constructor(opts:Options){this.opts=opts;this.now=opts.now??Date.now;this.fetcher=opts.fetcher??((...a)=>fetch(...a));this.url=opts.url??LIVE_URL;this.ctxFn=opts.ctx??null;}
 subscribe=(f:()=>void)=>{this.listeners.add(f);return()=>{this.listeners.delete(f);};};
 getConsent=()=>this.state.consent;
 getAvailable=()=>this.db!==null;
 getNeedsChoice=()=>this.db!==null&&this.state.consent===null;
 /** Bağlam (sürüm/OTA/yapılandırma/seviye/nakit) kaynağı; null dönerse v1 gövdesi gönderilir. */
 setContext(fn:(()=>Ctx|null)|null){this.ctxFn=fn;}
 setSource(source:Source){this.source=source;}
 private context(){try{return this.ctxFn?.()??null;}catch{return null;}}
 private base(){try{return typeof this.url==="function"?this.url():this.url;}catch{return LIVE_URL;}}
 private notify(){for(const f of this.listeners)f();}
 attach(db:AnalyticsDB):boolean{
  try{
   db.execSync("CREATE TABLE IF NOT EXISTS analytics_live_state(id INTEGER PRIMARY KEY,body TEXT NOT NULL)");
   this.db=db;
   const raw=db.getFirstSync<{body:string}>("SELECT body FROM analytics_live_state WHERE id=1");
   const parsed=raw?JSON.parse(raw.body) as Partial<State>:null;
   this.state=parsed&&(parsed.consent===true||parsed.consent===false)?hydrate(parsed):initial();
   this.notify();void this.sendForget();return true;
  }catch{this.db=null;this.state=initial();this.notify();return false;}
 }
 private persist(){if(!this.db)throw Error("not attached");this.db.runSync("INSERT INTO analytics_live_state(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body",JSON.stringify(this.state));}
 /** Bekleyen birikimi yazar; hata oyunu etkilemez. */
 flush(){
  if(this.dirtyTimer){clearTimeout(this.dirtyTimer);this.dirtyTimer=null;}
  try{if(this.db&&this.state.consent===true)this.persist();}catch{/* Storage failure never affects play. */}
 }
 private dirty(){
  if(this.dirtyTimer)return;
  this.dirtyTimer=setTimeout(()=>{this.dirtyTimer=null;this.flush();},3000);
  (this.dirtyTimer as {unref?:()=>void}).unref?.();
 }
 detach(){this.flush();this.setActive(false);this.db=null;this.generation++;this.state=initial();this.notify();}
 setConsent(enabled:boolean):boolean{
  if(!this.db)return false;
  try{
   if(this.state.consent===enabled)return true;
   this.generation++;this.controller?.abort();
   if(this.dirtyTimer){clearTimeout(this.dirtyTimer);this.dirtyTimer=null;}
   const now=this.now(),day=utcDay(now),prev=this.state;
   let forget=prev.forget,left=prev.forgetLeft;
   if(!enabled&&prev.consent===true&&prev.token&&prev.day===day){forget=prev.token;left=2;}
   const rows=enabled?this.opts.rows():[];
   this.state={...initial(),consent:enabled,day,baseline:countRows(rows,day),forget,forgetLeft:left,
    enrollment:enabled?enroll(now,rows):null,insights:newInsights(enabled?this.source:"unknown")};
   this.lastTick=this.active?this.now():0;this.persist();this.notify();
   if(!enabled)void this.sendForget();
   return true;
  }catch{this.state=initial();this.notify();return false;}
 }
 /** Onay geri çekilince bugünkü belirteçle POST /api/forget: bir kez hemen, başarısızsa bir sonraki açılışta bir kez daha, sonra bırakılır. */
 async sendForget():Promise<boolean>{
  const s=this.state,token=s.forget;
  if(!this.db||!token)return false;
  const clear=()=>{if(this.state.forget===token){this.state.forget="";this.state.forgetLeft=0;}try{this.persist();}catch{/* yoksay */}};
  if(s.forgetLeft<=0||Number(token.slice(0,5))!==utcDay(this.now())){clear();return false;}
  s.forgetLeft-=1;try{this.persist();}catch{/* yoksay */}
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  try{
   const r=await this.fetcher(this.base()+"/api/forget",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token}),signal:ctrl.signal});
   if(r.ok||r.status===409){clear();return r.ok;}
  }catch{/* ağ hatası: bir sonraki açılışta bir kez daha */}finally{clearTimeout(timer);}
  if(this.state.forget===token&&this.state.forgetLeft<=0)clear();
  return false;
 }
 /** Son gerçek arka plan geçişindeki seviye. iOS inactive (geçici kesinti) dahil değil. */
 background(){
  if(!this.live())return;
  const level=this.context()?.level;
  if(!level)return;
  this.roll(this.now());
  this.state.insights.background_level=level;
  this.flush();
 }
 setActive(active:boolean){
  if(this.active===active)return;
  this.active=active;
  if(!active){try{this.accrue();}catch{/* Storage failure never affects play. */}if(!this.bg)this.controller?.abort();this.lastTick=0;}
  else this.lastTick=this.now();
 }
 private roll(now:number){
  const day=utcDay(now);
  if(day!==this.state.day){
   if(this.state.enrollment && day-utcDay(this.state.enrollment.at)>30)this.state.enrollment=null;
   this.state={...this.state,day,lastSent:0,insights:newInsights(this.source),token:"",baseline:empty(),played:0,extra:emptyExtra(),dims:emptyDims(),sent:emptyDims(),queue:[],seq:0};this.lastTick=now;
  }else if(this.state.insights.source!==this.source)this.state.insights.source="unknown";
 }
 private accrue(){
  if(!this.db||this.state.consent!==true)return;
  const now=this.now(),day=utcDay(now);
  const sameDay=day===this.state.day;
  this.roll(now);
  if(sameDay&&this.lastTick)this.state.played=Math.min(86400,this.state.played+Math.max(0,Math.min(180,Math.floor((now-this.lastTick)/1000))));
  this.lastTick=now;this.persist();
 }
 private live=()=>this.db!==null&&this.state.consent===true;
 /** v2 sayacı (reklam/hata/yapılandırma/OTA). Onaysızken yok sayılır. */
 count(metric:Extra,n=1){
  if(!this.live())return;
  try{this.roll(this.now());this.state.extra[metric]=Math.min(COUNT_MAX,this.state.extra[metric]+Math.max(0,Math.floor(n)));this.dirty();}catch{/* yoksay */}
 }
 /** Boyut sayacı (ürün/makine/kategori/hata kodu → miktar), günlük kümülatif; her harita en büyük 40 anahtarı tutar. */
 dim(kind:DimKind,key:unknown,n=1){
  const k=dimKey(key);
  if(!k||!this.live()||!Number.isFinite(n)||n<=0)return;
  try{
   this.roll(this.now());
   const map=this.state.dims[kind],max=kind==="earn"||kind==="spend"?MONEY_MAX:COUNT_MAX;
   map[k]=Math.min(max,(map[k]??0)+Math.floor(n));
   const keys=Object.keys(map);
   if(keys.length>DIM_MAX_KEYS){let low=keys[0];for(const x of keys)if(map[x]<map[low])low=x;delete map[low];}
   this.dirty();
  }catch{/* yoksay */}
 }
 /** Gerçek rehberdeki adım. 13 = tamamlandı. Atlamak bitirmek değildir. */
 tutorial(step:number,skip=false){
  if(!this.live()||!Number.isInteger(step)||step<1||step>(skip?12:13))return;
  this.roll(this.now());
  const insight=this.state.insights;
  insight.tutorial_first_step??=step;
  if(skip && !insight.tutorial_skip){
   insight.tutorial_skip=step;
   this.event("milestone","tutorial_skip:"+step);
  }
  if(step>(insight.tutorial_step??0)){
   insight.tutorial_step=step;
   if(step===13)this.event("tutorial_complete");
   else this.event("milestone","tutorial_step:"+step);
  }
 }
 /** Olay kuyruğuna ekler (seq kalıcı, gün değişince sıfırlanır; ≤1000). */
 event(type:LiveEventType,detail?:unknown){
  if(!this.live()||!(EVENT_TYPES as readonly string[]).includes(type))return;
  try{
   const now=this.now();this.roll(now);
   const {insights,enrollment}=this.state;
   if(type==="purchase_cancel"||type==="purchase_technical")insights[type]=Math.min(COUNT_MAX,insights[type]+1);
   // "first_*" izleri eski kayıtların geri doldurulmasında da oluşur. Süreyi yalnız gerçek aksiyonda başlat.
   if(enrollment&&(type==="production_started"||type==="sale_completed")){
    const action=type==="production_started"?"production":"sale";
    if(!enrollment[action]){
     enrollment[action]=true;
     const elapsed=Math.floor((now-enrollment.at)/1000);
     if(elapsed>=0&&elapsed<=31536000)insights[`first_${action}_seconds`]=elapsed;
     this.event(`first_${action}`);
    }
   }
   this.dirty();
   if(this.state.seq>=SEQ_MAX)return;
   const d=detailOf(detail),ev:Ev={...eventMeta(this.context()),source:this.source,seq:++this.state.seq,at:now,type,...(d?{detail:d}:{})};
   this.state.queue.push(ev);
   if(this.state.queue.length>QUEUE_MAX)this.state.queue.shift();
   if(type==="error")this.flush();
  }catch{/* yoksay */}
 }
 private changed(limit:number):Dims{
  const out=emptyDims();
  for(const kind of DIM_KINDS){
   const sent=this.state.sent[kind];
   Object.entries(this.state.dims[kind]).filter(([k,v])=>sent[k]!==v).sort((a,b)=>b[1]-a[1]).slice(0,limit).forEach(([k,v])=>{out[kind][k]=v;});
  }
  return out;
 }
 /** `background`: arka plana geçişteki tek gönderim; uygulama etkin olmasa da (kısa süre) tamamlanır. */
 async sync(opts:{background?:boolean}={}):Promise<boolean>{
  const background=opts.background===true;
  if(this.busy||(!this.active&&!background)||!this.db||this.state.consent!==true)return false;
  const now=this.now(),gap=now-this.state.lastSent;
  if(this.state.token&&this.state.day===utcDay(now)&&gap>=0&&gap<MIN_GAP_MS)return false;
  this.busy=true;this.bg=background;const generation=this.generation;const ctrl=new AbortController();this.controller=ctrl;
  const timer=setTimeout(()=>ctrl.abort(),10000);
  const valid=()=>(this.active||background)&&this.db!==null&&this.generation===generation&&this.state.consent===true&&!ctrl.signal.aborted;
  try{
   this.accrue();const day=this.state.day;
   const base=this.base();
   if(!this.state.token){
    const r=await this.fetcher(base+"/api/register",{method:"POST",signal:ctrl.signal});
    if(!r.ok)return false;
    const info=await r.json() as {day:number;token:string};
    if(!valid()||this.state.day!==day||info.day!==day||typeof info.token!=="string"||!/^\d{5}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(info.token))return false;
    this.state.token=info.token;this.state.sent=emptyDims();this.persist();
   }
   if(!valid())return false;
   const counts:Record<string,number>=countRows(this.opts.rows(),day);
   for(const k of LIVE_METRICS)counts[k]=Math.max(0,counts[k]-(this.state.baseline[k]??0));
   counts.played_seconds=this.state.played;
   const ctx=this.context();
   const token=this.state.token;let body:string,sentDims:Dims|null=null,sentSeq=0;
   if(!ctx)body=JSON.stringify({token,counts});
   else{
    for(const k of LIVE_METRICS_V2)counts[k]=this.state.extra[k];
    const events=this.state.queue.slice(0,SEND_EVENTS);
    const insights=insightsPayload(this.state.insights,this.state.enrollment,day,counts.purchase_fail);
    let dims={};
    const encode=()=>JSON.stringify({v:2,token,counts,ctx,insights,dims,events});
    body="";
    for(const limit of [DIM_MAX_KEYS,20,10,5,1]){
     sentDims=this.changed(limit);
     dims=Object.fromEntries(DIM_KINDS.filter(k=>Object.keys(sentDims![k]).length).map(k=>[k,sentDims![k]]));
     body=encode();
     if(fits(body))break;
    }
    // Büyük, çok baytlı olayları kaybetmeden sonraki sinyale bırak.
    while(!fits(body)&&events.length){
     events.pop();
     body=encode();
    }
    sentSeq=events.at(-1)?.seq??0;
   }
   const response=await this.fetcher(base+"/api/heartbeat",{method:"POST",headers:{"Content-Type":"application/json"},body,signal:ctrl.signal});
   if(!valid()||this.state.day!==day)return false;
   if(response.status===409){this.state.token="";this.state.sent=emptyDims();this.persist();return false;}
   if(response.status===400&&ctx){this.state.queue=this.state.queue.filter(e=>e.seq>sentSeq);this.persist();return false;}
   if(!response.ok)return false;
   if(ctx&&this.state.enrollment&&utcDay(this.state.enrollment.at)===day)this.state.enrollment.confirmed=true;
   if(sentDims)for(const k of DIM_KINDS)Object.assign(this.state.sent[k],sentDims[k]);
   this.state.queue=this.state.queue.filter(e=>e.seq>sentSeq);
   this.state.lastSent=this.now();this.persist();
   return true;
  }catch{return false;}finally{clearTimeout(timer);this.busy=false;this.bg=false;this.controller=null;}
 }
}
