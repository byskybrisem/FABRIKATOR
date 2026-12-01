// AnimationController: sahnedeki canlandırıcıları tek saatle sürer ve sahnenin
// sürekli kare isteyip istemediğini bildirir (boştayken çizim durur, pil korunur).

export type Animator = {
  /** `t`: sahne saati (ms), `dt`: son kareden beri (ms). Hâlâ hareket varsa true. */
  update(t: number, dt: number): boolean;
};

export class AnimationController {
  private items = new Set<Animator>();
  /** Duraklatmada hareket donar; devamda sıçrama olmaz. */
  private clock = 0;
  private last = -1;

  add(a: Animator) {
    this.items.add(a);
    return () => this.items.delete(a);
  }

  /** Arka plandan dönüşte büyük dt'yi engeller. */
  resume() {
    this.last = -1;
  }

  update(now: number) {
    const dt = this.last < 0 ? 0 : Math.min(100, Math.max(0, now - this.last));
    this.last = now;
    this.clock += dt;
    let active = false;
    for (const a of this.items) if (a.update(this.clock, dt)) active = true;
    return active;
  }

  get time() {
    return this.clock;
  }

  clear() {
    this.items.clear();
  }
}
