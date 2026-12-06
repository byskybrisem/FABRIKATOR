// FABRIKATOR LIVE, independent from AI agent ingest. Keep disabled until privacy and abuse review.
const EVENTS = new Set("first_open tutorial_complete first_production first_sale store_visit purchase_start purchase_complete purchase_fail restore_start restore_complete ad_offer_view ad_offer_start ad_offer_complete ad_offer_fail daily_login offer_view".split(" "));
const ONCE = new Set("first_open tutorial_complete first_production first_sale daily_login".split(" "));
const SCREENS = new Set("index uretim sirket gorevler magaza fabrikam depo piyasa siparisler finans banka ayarlar urun sanayi borsa hedefler gizlilik gelir katalog kalem hatlar tedarik kurumsal tesisler arazi lojistik enerji ekonomi yatirim ticaret rakipler holding megaprojeler raporlar gelisim other".split(" "));
const DAY = 86400000;
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,"0")).join("");
const digest = async s => hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))));
const json = (value,status=200) => new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function equal(a,b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
export function validateSnapshot(body,today) {
  if (!body || body.schema!==1 || !Array.isArray(body.rows) || body.rows.length>40 ||
      !SCREENS.has(body.screen) || typeof body.version!=="string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(body.version)) return false;
  return body.rows.every(r=>r && EVENTS.has(r.event) && Number.isSafeInteger(r.day) && r.day>=today-89 && r.day<=today &&
    typeof r.variant==="string" && (r.variant==="" || r.variant==="other" || /^(product|placement|offer):[a-z0-9][a-z0-9_.-]{0,47}$/.test(r.variant)) &&
    Number.isSafeInteger(r.count) && r.count>=1 && r.count<=1000000 &&
    (!ONCE.has(r.event) || (r.count===1 && r.variant==="")));
}
async function readBounded(req) {
  if (Number(req.headers.get("Content-Length")||0)>16384 || !req.body) return null;
  const reader=req.body.getReader(); const decoder=new TextDecoder(); let total=0, str="";
  try { for (;;) { const {done,value}=await reader.read(); if(done)break; total+=value.byteLength; if(total>16384){await reader.cancel();return null;} str+=decoder.decode(value,{stream:true}); } return JSON.parse(str+decoder.decode()); } catch { return null; }
}
const bearer=req=>req.headers.get("Authorization")||"";
export default {
  async fetch(req,env) {
    const path=new URL(req.url).pathname, now=Date.now(), day=Math.floor(now/DAY), db=env.LIVE_DB;
    if(path==="/health" && req.method==="GET") return json({service:"fabrikator-live",enabled:env.LIVE_ENABLED==="1"});
    if(env.LIVE_ENABLED!=="1" || !db) return json({error:"disabled"},503);
    try {
      if(path==="/v1/register" && req.method==="POST"){
        // Public endpoint: require deployment-level rate limiting and separate test/prod DB.
        const token=hex(crypto.getRandomValues(new Uint8Array(32))), id=await digest(token);
        await db.prepare("INSERT INTO live_install(id,created_at,last_seen) VALUES(?,?,0)").bind(id,now).run();
        return json({token},201);
      }
      if(path==="/v1/summary" && req.method==="GET"){
        if(typeof env.LIVE_VIEW_KEY!=="string" || env.LIVE_VIEW_KEY.length<32 || !equal(bearer(req),"Bearer "+env.LIVE_VIEW_KEY)) return json({error:"unauthorized"},401);
        const [live,days,events,screens,versions]=await db.batch([
          db.prepare("SELECT COUNT(*) AS active FROM live_install WHERE last_seen>=?").bind(now-120000),
          db.prepare("SELECT COUNT(DISTINCT CASE WHEN day=? THEN install_id END) AS dau, COUNT(DISTINCT CASE WHEN day>=? THEN install_id END) AS wau, COUNT(DISTINCT install_id) AS mau FROM live_counter WHERE event='daily_login' AND day BETWEEN ? AND ?").bind(day,day-6,day-29,day),
          db.prepare("SELECT event,SUM(count) AS count FROM live_counter WHERE day BETWEEN ? AND ? GROUP BY event").bind(day-29,day),
          db.prepare("SELECT screen,COUNT(*) AS count FROM live_install WHERE last_seen>=? GROUP BY screen").bind(now-120000),
          db.prepare("SELECT version,COUNT(*) AS count FROM live_install WHERE last_seen>=? GROUP BY version").bind(now-120000)
        ]);
        return json({asOf:now,active:live.results[0]?.active??0,...days.results[0],events:events.results,screens:screens.results,versions:versions.results,scope:"opted_in_installations",activeWindowSeconds:120});
      }
      if((path==="/v1/snapshot" && req.method==="POST") || (path==="/v1/install" && req.method==="DELETE")){
        const token=bearer(req).match(/^Bearer ([a-f0-9]{64})$/)?.[1];
        if(!token)return json({error:"unauthorized"},401);
        const id=await digest(token);
        if(path==="/v1/install"){await db.prepare("DELETE FROM live_install WHERE id=?").bind(id).run();return json({ok:true});}
        const install=await db.prepare("SELECT id,last_seen FROM live_install WHERE id=?").bind(id).first();
        if(!install)return json({error:"unauthorized"},401);
        if(install.last_seen>now-15000)return json({error:"rate_limited"},429);
        const body=await readBounded(req);
        if(!validateSnapshot(body,day))return json({error:"invalid"},400);
        const statements=body.rows.map(r=>db.prepare("INSERT INTO live_counter(install_id,event,day,variant,count) SELECT id,?,?,?,? FROM live_install WHERE id=? ON CONFLICT(install_id,event,day,variant) DO UPDATE SET count=MAX(count,excluded.count)").bind(r.event,r.day,r.variant,r.count,id));
        statements.push(db.prepare("UPDATE live_install SET last_seen=?,screen=?,version=? WHERE id=?").bind(now,body.screen,body.version,id));
        await db.batch(statements); return json({ok:true});
      }
      return json({error:"not_found"},404);
    }catch{return json({error:"service_unavailable"},503);}
  },
  async scheduled(_event,env){
    if(!env.LIVE_DB)return;
    const now=Date.now(), day=Math.floor(now/DAY);
    await env.LIVE_DB.batch([
      env.LIVE_DB.prepare("DELETE FROM live_counter WHERE day<?").bind(day-89),
      env.LIVE_DB.prepare("DELETE FROM live_install WHERE MAX(last_seen,created_at)<?").bind(now-90*DAY)
    ]);
  }
};
