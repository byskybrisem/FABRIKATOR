// Olay kaydı: senkron-güvenli kuyruk + toplu yazma. Hata analitiği oyunu asla bozmaz:
// her yol try/catch ile sessizdir, kuyruk sınırlıdır, DB yoksa olaylar bekler.
import {
  EVENT_KIND,
  MAX_COUNT,
  MAX_VARIANTS_PER_DAY,
  MIN_DAY,
  ONCE_EVENTS,
  RETENTION_DAYS,
  SCHEMA,
  isEvent,
  utcDay,
  variantOf,
  type AnalyticsDB,
  type AnalyticsEvent,
  type AnalyticsParams,
  type Row,
} from "./model.ts";

type Pending = { event: AnalyticsEvent; day: number; variant: string };

export type RecorderOptions = {
  now?: () => number;
  /** Otomatik toplu yazma zamanlayıcısı; testlerde elle `flush` kullanılır. */
  schedule?: (run: () => void) => void;
  /** Kuyruk üst sınırı (DB hazır olmadan sınırsız büyümez). */
  maxQueue?: number;
};

export class Recorder {
  private db: AnalyticsDB | null = null;
  private queue: Pending[] = [];
  private scheduled = false;
  private lastPrune = NaN;
  /** Hata ya da taşma nedeniyle atılan olay sayısı (tanılama; kullanıcıya gösterilmez). */
  dropped = 0;
  private readonly now: () => number;
  private readonly schedule: (run: () => void) => void;
  private readonly maxQueue: number;

  constructor(opts: RecorderOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.schedule = opts.schedule ?? ((run) => void setTimeout(run, 1500));
    this.maxQueue = opts.maxQueue ?? 200;
  }

  /** Veritabanını bağlar, şemayı kurar, eski günleri budar ve bekleyenleri yazar. */
  attach(db: AnalyticsDB): boolean {
    try {
      db.execSync(SCHEMA);
      this.db = db;
      this.prune();
      this.flush();
      return true;
    } catch {
      this.db = null;
      return false;
    }
  }

  detach() {
    this.flush();
    this.db = null;
  }

  get attached() {
    return this.db !== null;
  }
  get pending() {
    return this.queue.length;
  }

  /** Senkron, asla fırlatmaz. Gün olay anında sabitlenir (kuyrukta gün atlasa da). */
  track(event: AnalyticsEvent, params?: AnalyticsParams) {
    try {
      if (!isEvent(event)) return;
      const day = utcDay(this.now());
      if (!(day >= MIN_DAY)) return;
      if (this.queue.length >= this.maxQueue) {
        this.dropped++;
        return;
      }
      this.queue.push({ event, day, variant: variantOf(params) });
      if (this.db && !this.scheduled) {
        this.scheduled = true;
        try {
          this.schedule(() => {
            this.scheduled = false;
            this.flush();
          });
        } catch {
          this.scheduled = false;
        }
      }
    } catch {
      this.dropped++;
    }
  }

  /** Kuyruğu tek işlemde yazar. Başarısızsa bu parti atılır (sonsuz yeniden deneme yok). */
  flush(): boolean {
    const db = this.db;
    if (!db || !this.queue.length) return true;
    const batch = this.queue;
    this.queue = [];
    try {
      db.execSync("BEGIN IMMEDIATE");
    } catch {
      this.dropped += batch.length;
      return false;
    }
    try {
      for (const item of batch) this.write(db, item);
      this.derive(db, batch[batch.length - 1].day);
      db.execSync("COMMIT");
      this.prune(batch[batch.length - 1].day);
      return true;
    } catch {
      try {
        db.execSync("ROLLBACK");
      } catch {
        // Geri alma da başarısızsa yapılacak bir şey yok.
      }
      this.dropped += batch.length;
      return false;
    }
  }

  private write(db: AnalyticsDB, { event, day, variant }: Pending) {
    const kind = EVENT_KIND[event];
    if (kind === "once") {
      const seen = db.getFirstSync<{ n: number }>("SELECT 1 AS n FROM analytics_event WHERE event=? LIMIT 1", event);
      if (!seen) db.runSync("INSERT INTO analytics_event(event,day,variant,count) VALUES(?,?,'',1)", event, day);
      return;
    }
    if (kind === "daily") {
      db.runSync("INSERT OR IGNORE INTO analytics_event(event,day,variant,count) VALUES(?,?,'',1)", event, day);
      return;
    }
    let v = variant;
    if (v) {
      const known = db.getFirstSync<{ n: number }>(
        "SELECT 1 AS n FROM analytics_event WHERE event=? AND day=? AND variant=?",
        event,
        day,
        v,
      );
      if (!known) {
        const c = db.getFirstSync<{ n: number }>(
          "SELECT COUNT(*) AS n FROM analytics_event WHERE event=? AND day=? AND variant<>''",
          event,
          day,
        );
        if ((c?.n ?? 0) >= MAX_VARIANTS_PER_DAY) v = "other";
      }
    }
    db.runSync(
      "INSERT INTO analytics_event(event,day,variant,count) VALUES(?,?,?,1) " +
        "ON CONFLICT(event,day,variant) DO UPDATE SET count=MIN(count+1," + MAX_COUNT + ")",
      event,
      day,
      v,
    );
  }

  /**
   * Türetilmiş tek-seferlik olay: `first_loop_complete` (ilk üretim VE ilk satış/teslim). Rehberin bitişi
   * ayrı ölçülür: `tutorial_complete` yalnız 12 adımlık rehber bitince, `tutorial_skip` atlanınca yazılır.
   */
  private derive(db: AnalyticsDB, day: number) {
    const has = (e: string) => !!db.getFirstSync("SELECT 1 AS n FROM analytics_event WHERE event=? LIMIT 1", e);
    if (!has("first_loop_complete") && has("first_production") && has("first_sale"))
      db.runSync("INSERT INTO analytics_event(event,day,variant,count) VALUES('first_loop_complete',?,'',1)", day);
  }

  /** En fazla 400 gün: eski günlük satırlar silinir; tek-seferlik satırlar (sınırlı) korunur. */
  prune(today = utcDay(this.now())) {
    const db = this.db;
    if (!db || !(today >= MIN_DAY) || this.lastPrune === today) return;
    try {
      const once = ONCE_EVENTS.map((e) => "'" + e + "'").join(",");
      db.runSync(
        "DELETE FROM analytics_event WHERE day < ? AND event NOT IN (" + once + ")",
        today - RETENTION_DAYS,
      );
      this.lastPrune = today;
    } catch {
      // Budama başarısızsa bir sonraki gün yeniden denenir.
    }
  }

  /** Bekleyenleri yazıp tüm satırları okur; hata olursa boş liste. */
  rows(): Row[] {
    try {
      this.flush();
      return this.db?.getAllSync<Row>("SELECT event,day,variant,count FROM analytics_event ORDER BY day,event,variant") ?? [];
    } catch {
      return [];
    }
  }
}
