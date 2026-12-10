// OTA yayın kayıtları (EAS Update) ve istemci dağılımı. Kayıt yalnız günlüktür; yayın EAS ile yapılır.
import { HttpError, DAY, int, isObj, json } from "./http.mjs";
import { auditStmt } from "./liveops.mjs";

const CHANNEL = /^[a-z0-9_-]{1,32}$/;
const RUNTIME = /^[0-9A-Za-z._+-]{1,64}$/;
const GROUP = /^[0-9A-Za-z._-]{0,64}$/;
const COMMIT = /^([0-9a-f]{7,40})?$/;

export async function listOta(env, now) {
  const day = Math.floor(now / DAY);
  const [rel, dist] = await Promise.all([
    env.DB.prepare("SELECT at,channel,grp,runtime,platform,message,rollout,commit_sha FROM ota_releases ORDER BY at DESC,id DESC LIMIT 50").all(),
    env.DB.prepare("SELECT channel,runtime,upd,embedded,COUNT(*) AS players FROM daily_activity WHERE day=? AND channel IS NOT NULL GROUP BY channel,runtime,upd,embedded ORDER BY players DESC LIMIT 50").bind(day).all(),
  ]);
  return json({
    releases: rel.results.map((r) => ({ at: r.at, channel: r.channel, group: r.grp, runtime: r.runtime, platform: r.platform, message: r.message, rollout: r.rollout, commit: r.commit_sha })),
    distribution: dist.results.map((r) => ({ channel: r.channel, runtime: r.runtime, update: r.upd, embedded: r.embedded === 1, players: r.players })),
  });
}

export async function recordOta(env, role, now, body) {
  if (!isObj(body)) throw new HttpError(400, "invalid_body");
  const { channel, group = "", runtime, platform, message = "", rollout = 100, commit = "" } = body;
  const ok =
    typeof channel === "string" && CHANNEL.test(channel) && typeof runtime === "string" && RUNTIME.test(runtime) &&
    ["ios", "android", "all"].includes(platform) && typeof group === "string" && GROUP.test(group) &&
    typeof message === "string" && message.length <= 200 && int(rollout, 0, 100) && typeof commit === "string" && COMMIT.test(commit);
  if (!ok) throw new HttpError(400, "invalid_ota");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO ota_releases(at,channel,grp,runtime,platform,message,rollout,commit_sha) VALUES (?,?,?,?,?,?,?,?)").bind(now, channel, group, runtime, platform, message, rollout, commit),
    auditStmt(env.DB, now, role, "ota_record", channel + "/" + platform, runtime + " %" + rollout),
  ]);
  return json({ ok: true }, 201);
}
