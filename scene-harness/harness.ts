// Tarayıcı düzeneği: uygulamadaki motor kodunun aynısını (FactoryScene, SceneManager,
// InteractionController) gerçek WebGL bağlamında çalıştırır. Oyun durumu gerçek ekonomi
// motoruyla (advance) üretilir; sahte veri yoktur. Yalnızca test ve ekran görüntüsü içindir.
import { FactoryScene } from "../src/engine/factoryScene.ts";
import { InteractionController, type Touch } from "../src/engine/interaction.ts";
import { TIERS, type QualityTier } from "../src/engine/quality.ts";
import { SceneManager } from "../src/engine/sceneManager.ts";
import { GameEventBus } from "../src/game/events.ts";
import { snapshot } from "../src/game/factoryState.ts";
import { advance, initial, MAX_STAFF, products, type Game } from "../src/workshop.ts";

const params = new URLSearchParams(location.search);
const tier = (TIERS as string[]).includes(params.get("tier") ?? "")
  ? (params.get("tier") as QualityTier)
  : "MEDIUM";
const state = params.get("state") ?? "running";
const intro = params.get("intro") !== "0";
const hourParam = params.get("hour");
const luxuryParam = params.get("luxury") === "1";

/** Gerçek komut dizisiyle durum: atölye kurulur, ekip atanır, üretim başlar. */
function build(now: number): Game {
  let t = now - 3_600_000;
  let g = initial(t);
  const run = (cmd: Parameters<typeof advance>[1], arg?: Parameters<typeof advance>[3]) =>
    (g = advance(g, cmd, (t += 10), arg));
  if (state === "empty") return g;
  run("buy", 6);
  for (let i = 0; i < 3; i++) run("hire");
  run("assign");
  run("assign");
  // Önceki partiler bitti ve depoya girdi.
  run("start", 1);
  t = g.ready;
  run("finish");
  run("start", 1);
  t = g.ready;
  run("finish");
  if (state === "idle") return g;
  if (state === "plant") {
    // Gerçek komutlarla: 10 satış -> tekstil fabrikası -> parti başlatılır.
    run("sell", 10);
    g = advance(g, "plantBuy", (t += 10), { sector: "textile" } as never);
    g = advance(g, "plantStart", now - 20_000, { sector: "textile", qty: 1 } as never);
    return g;
  }

  if (state === "blocked") {
    run("unassign");
    run("unassign");
    return g;
  }
  // Süren parti: birkaç saniye önce başladı (gerçek süre: 1 parti, 2 kişilik ekip).
  g = advance(g, "start", now - 3000, 1);
  if (state === "district" || state === "growth") {
    // Vitrin kaydı: birden çok sektörün görünümü için hazırlanmış (geçerli alanlarla) kayıt.
    const P = (o: Partial<Record<string, number>>) => ({ technology: 1, cycles: 4, wear: 2, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0, ...o });
    const run = (sec: number) => ({ queue: 1, ready: now + sec * 1000 });
    const plants = state === "growth"
      ? { textile: P({ ...run(80), qty: 12, cost: 1 }) }
      : {
          textile: P({ ...run(600), qty: 16, cost: 1, technology: 2 }),
          plastics: P({ ...run(600), technology: 3, qty: 30, cost: 1 }),
          food: P({ wear: 10, qty: 24, cost: 1 }),
          metal: P({ ...run(600), wear: 8, qty: 10, cost: 1 }),
          building: P({ qty: 60, cost: 1, technology: 2 }),
          electronics: P({ ...run(600), technology: 3, qty: 8, cost: 1 }),
          automotive: P({ ...run(600), technology: 2, qty: 12, cost: 1 }),
        };
    return { ...g, sold: state === "growth" ? 60 : 400, plants } as unknown as Game;
  }
  if (state === "broken")
    return { ...g, plants: { textile: { wear: 10, technology: 1, queue: 0 }, food: { wear: 3, technology: 2, queue: 1 } } } as Game;
  return g;
}

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const dpr = Math.min(window.devicePixelRatio || 1, 3);
const gl = canvas.getContext("webgl2", { antialias: tier === "HIGH", powerPreference: "low-power" });
if (!gl) throw new Error("WebGL2 yok");
const width = canvas.clientWidth,
  height = canvas.clientHeight;
canvas.width = Math.round(width * dpr);
canvas.height = Math.round(height * dpr);

/** Satın alınan görünüm: kayıttaki `owned` listesi (yalnız görsel doğrulama; ekonomiyi etkilemez). */
const withLuxury = (g: Game, on: boolean): Game => ({ ...g, owned: on ? ["luxury"] : [] }) as unknown as Game;
let game = withLuxury(build(Date.now()), luxuryParam);
const bus = new GameEventBus();
bus.sync(game, Date.now());
const mgr = new SceneManager({ gl, canvas, width, height, pixelRatio: dpr }, tier);
// Profil çözünürlük sınırı (uygulamada GLView ölçeklemesiyle aynı).
mgr.resize(width, height, Math.min(dpr, [1, 1.5, 2][TIERS.indexOf(tier)]));
const world = new FactoryScene({
  tier,
  products,
  maxStaff: MAX_STAFF,
  pixelRatio: dpr,
  hour: hourParam ? () => Number(hourParam) : () => 11,
});
world.apply(snapshot(game));
if (intro) world.camera.intro(performance.now());
const events: string[] = [];
bus.on("*", (e) => {
  events.push(e.type);
  world.onEvent(e);
  mgr.requestRender();
});
let selected: string | null = null;
const input = new InteractionController(
  world.camera,
  (x, y) => world.pick(x, y),
  (hit) => {
    selected = hit ? hit.kind + ":" + hit.id : null;
    world.select(hit, performance.now());
  },
);
input.setViewport(width, height);
input.onChange = () => mgr.requestRender();
mgr.setWorld(world);
mgr.start();

// Pointer olayları -> Touch listesi (uygulamadaki responder köprüsünün tarayıcı karşılığı).
const pointers = new Map<number, Touch>();
const list = () => [...pointers.values()];
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { id: e.pointerId, x: e.offsetX, y: e.offsetY });
  input.begin(list(), e.timeStamp);
});
canvas.addEventListener("pointermove", (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { id: e.pointerId, x: e.offsetX, y: e.offsetY });
  input.move(list(), e.timeStamp);
});
const up = (e: PointerEvent) => {
  if (!pointers.delete(e.pointerId)) return;
  input.end(list(), e.timeStamp);
};
canvas.addEventListener("pointerup", up);
canvas.addEventListener("pointercancel", up);
document.addEventListener("visibilitychange", () => (document.hidden ? mgr.stop() : mgr.start()));

// Test kancası: çekirdek model paketleri yüklenince hazır.
const hook: Record<string, unknown> = {
  ready: false,
  mgr,
  world,
  tier,
  stats: () => ({ ...mgr.stats(), selected, events, status: world.snapshot?.status, progress: world.progress, target: world.camera.target, zoom: world.camera.zoom, active: mgr.active }),
  /** Dünya noktasının ekran (CSS piksel) konumu. */
  screenOf: (x: number, y: number, z: number) => {
    const v = world.camera.camera.position.clone().set(x, y, z).project(world.camera.camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  },
  /** Gerçek motor komutu: üretimi bitirir (süre dolmuş gibi). */
  finish: () => {
    const now = Math.max(Date.now(), game.ready);
    game = advance(game, "finish", now);
    bus.sync(game, now);
    world.apply(snapshot(game));
    mgr.requestRender();
    return game.goods.chair.qty;
  },
  /** Lüks görünümü yerinde aç/kapat (sahne yeniden kurulmaz). */
  setLuxury: (on: boolean) => {
    game = withLuxury(game, on);
    world.apply(snapshot(game));
    mgr.requestRender();
  },
  pause: () => mgr.stop(),
  resume: () => {
    world.animation.resume();
    mgr.start();
  },
  dispose: () => {
    mgr.dispose();
    return { leftover: mgr.leftover, assets: world.assets.stats() };
  },
  /** Kamerayı parsele/konuma götürür (ekran görüntüsü). */
  look: (x: number, z: number, zoom: number) => {
    world.camera.focus(x, z, zoom, 1, performance.now());
    mgr.requestRender();
  },
  plots: () => world.district.sites.map((s) => ({ id: s.id, plot: s.plot, ready: s.ready, phase: s.phase })),
  crowd: () => world.crowd.agents.length,
  trips: () => world.logistics.active,
  /** Gerçek sanayi satışı (plantSell): stok düşer, sevkiyat kamyonu gelir. */
  plantSell: (sector: string, qty: number) => {
    game = advance(game, "plantSell", Math.max(Date.now(), game.last), { sector, qty } as never);
    bus.sync(game, Date.now());
    world.apply(snapshot(game));
    mgr.requestRender();
    return game.plants[sector as "textile"]?.qty;
  },
  buy: () => {
    game = advance(game, "buy", Math.max(Date.now(), game.last), 2);
    bus.sync(game, Date.now());
    world.apply(snapshot(game));
    mgr.requestRender();
  },
};
(window as unknown as Record<string, unknown>).__scene = hook;
world.loaded().then(() => {
  world.apply(snapshot(game));
  mgr.requestRender();
  hook.ready = true;
});
