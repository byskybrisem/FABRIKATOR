// 3B sahne kapısı: açılış menüsü veya tam ekran bir katman sahnenin üstündeyken GL sahnesi
// kurulmaz ve çizilmez (JS iş parçacığı ve pil boşa harcanmaz). Saf modül deposu.
type Listener = () => void;
let covered = false;
const listeners = new Set<Listener>();

export const sceneGate = {
  /** Sahne bir katmanla tamamen örtülü mü (ör. açılış menüsü). */
  get: () => covered,
  set(value: boolean) {
    if (value === covered) return;
    covered = value;
    for (const l of listeners) l();
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
