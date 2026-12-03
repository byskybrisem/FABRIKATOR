// 3B sahne kapısı: açılış menüsü veya tam ekran bir katman sahnenin üstündeyken GL sahnesi
// kurulmaz ve çizilmez (JS iş parçacığı ve pil boşa harcanmaz). Saf modül deposu.
type Listener = () => void;
// Uygulama açılış menüsüyle başlar: kapı başta kapalıdır. Aksi hâlde menünün etkisi ilk çizimden
// sonra çalıştığı için sahne bir kez kurulup hemen kapatılıyordu (açılışta takılma).
let covered = true;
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
