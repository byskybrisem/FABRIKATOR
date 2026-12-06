import test from "node:test";
import assert from "node:assert/strict";
import worker,{validateSnapshot} from "../analytics-worker/worker.mjs";
const today=21000;
const valid={schema:1,screen:"uretim",version:"1.2.1",rows:[{event:"daily_login",day:today,variant:"",count:1}]};
test("live snapshot schema rejects malformed, future and identifying variants",()=>{
  assert.equal(validateSnapshot(valid,today),true);
  for(const r of [
    {...valid.rows[0],day:today+1},{...valid.rows[0],day:today-90},
    {...valid.rows[0],count:2},{...valid.rows[0],event:"unknown"},
    {...valid.rows[0],variant:"email:foo"},{...valid.rows[0],count:NaN}
  ]) assert.equal(validateSnapshot({...valid,rows:[r]},today),false);
  assert.equal(validateSnapshot({...valid,screen:"private-name"},today),false);
  assert.equal(validateSnapshot({...valid,rows:Array(41).fill(valid.rows[0])},today),false);
});
test("live service is disabled by default, admin read fails closed",async()=>{
  assert.equal((await worker.fetch(new Request("https://example.invalid/v1/register",{method:"POST"}),{})).status,503);
  assert.equal((await worker.fetch(new Request("https://example.invalid/v1/summary"),{LIVE_ENABLED:"1",LIVE_DB:{}})).status,401);
});
