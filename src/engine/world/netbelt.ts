// Mobilya atölyesi bandında üretim ağı ürünü: atölye işi yokken mobilya kolundaki ağ hattının
// gerçek ürünü bantta akar. Yalnız kayıttan okur (LineView); geometri prefab önbelleğinden paylaşılır.
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import type { AssetManager } from "../assets.ts";
import { prefabGeometry } from "../prefabs.ts";
import { woodMaterial, LAYOUT } from "../renderers.ts";
import { lineActive, lineProgress, type LineView } from "../../game/factoryState.ts";

const CAP = 6;
const m4 = new Matrix4(),
  q4 = new Quaternion(),
  v4 = new Vector3(),
  one = new Vector3(1, 1, 1),
  yAxis = new Vector3(0, 1, 0);

export class NetBelt {
  readonly group = new Group();
  readonly mesh: InstancedMesh;
  private item = "";
  private lines: LineView[] = [];
  private shopBusy = false;
  private assets: AssetManager;

  constructor(assets: AssetManager, shadows: boolean) {
    this.assets = assets;
    this.mesh = new InstancedMesh(prefabGeometry(assets, "board"), woodMaterial(assets), CAP);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = shadows;
    this.mesh.frustumCulled = false;
    assets.track({ dispose: () => this.mesh.dispose() });
    this.group.add(this.mesh);
  }

  /** `shopBusy`: atölye işi sürüyor (bant onundur, ağ ürünü gizlenir). */
  set(lines: LineView[], shopBusy: boolean, now: number) {
    this.lines = lines.filter((l) => l.branch === "furniture");
    this.shopBusy = shopBusy;
    this.layout(now);
  }

  private active(now: number) {
    return this.shopBusy ? null : (this.lines.find((l) => lineActive(l, now) && l.item) ?? null);
  }

  private layout(now: number) {
    const line = this.active(now);
    if (!line) {
      this.mesh.count = 0;
      this.mesh.instanceMatrix.needsUpdate = true;
      return false;
    }
    if (line.item !== this.item) {
      // Paylaşılan önbellek geometrisi atanır; eskisi dispose edilmez.
      this.mesh.geometry = prefabGeometry(this.assets, line.item);
      this.item = line.item;
    }
    const { x0, x1, z, y } = LAYOUT.belt;
    const r = lineProgress(line, now);
    const count = Math.min(CAP, 3 + line.queue);
    q4.setFromAxisAngle(yAxis, Math.PI / 4);
    for (let i = 0; i < count; i++) {
      const t = (r * 4.37 + i / count) % 1;
      this.mesh.setMatrixAt(i, m4.compose(v4.set(x0 + 0.3 + t * (x1 - x0 - 0.3), y, z), q4, one));
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }

  /** Bant hareket ediyorsa true (sahne uyanık kalır). */
  update(now: number) {
    return this.layout(now);
  }
}
