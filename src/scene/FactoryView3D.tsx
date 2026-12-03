// React Native köprüsü: expo-gl GLView + SceneManager + FactoryScene.
// Ekonomi oturumundan yalnızca okur. Sahne kapalıyken veya GL açılamazsa oyun aynen sürer.
import React, { Component, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  PixelRatio,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import { GLView, type ExpoWebGLRenderingContext } from "expo-gl";
import { useIsFocused } from "expo-router";
import { FactoryScene } from "../engine/factoryScene";
import { InteractionController, type PickHit, type Touch } from "../engine/interaction";
import { PROFILES, type QualityTier } from "../engine/quality";
import { canvasShim, SceneManager } from "../engine/sceneManager";
import { snapshot } from "../game/factoryState";
import { useAtolye } from "../session";
import { MAX_STAFF, products } from "../workshop";

type Props = {
  tier: QualityTier;
  height: number;
  onSelect?: (hit: PickHit | null) => void;
  /** Ölçüme dayalı otomatik kalite düşüşü. */
  onDowngrade?: (tier: QualityTier) => void;
  /** Dışarıdan odak isteği (ör. "Makineye git"). */
  focus?: PickHit | null;
  /** GL açılamazsa gösterilecek yedek görünüm (ör. 2B atölye çizimi). */
  fallback?: ReactNode;
};

/** expo-gl'in desteklemediği pixelStorei parametreleri three.js uyarısı üretmesin. */
function patchContext(gl: ExpoWebGLRenderingContext) {
  const original = gl.pixelStorei.bind(gl);
  gl.pixelStorei = (pname: number, param: number | boolean) => {
    // expo-three ile aynı kural: yalnızca FLIP_Y iletilir, diğerleri varsayılanda kalır.
    if (pname === gl.UNPACK_FLIP_Y_WEBGL) original(pname, param as number);
  };
}

const touchesOf = (e: GestureResponderEvent): Touch[] =>
  e.nativeEvent.touches.map((t) => ({ id: t.identifier, x: t.locationX, y: t.locationY }));

export function FactoryView3D({ tier, height, onSelect, onDowngrade, focus, fallback }: Props) {
  const [failed, setFailed] = useState(false);
  const { g, events } = useAtolye();
  const focused = useIsFocused();
  const mgr = useRef<SceneManager | null>(null);
  const world = useRef<FactoryScene | null>(null);
  const input = useRef<InteractionController | null>(null);
  const size = useRef({ w: 1, h: height });
  const [layout, setLayout] = useState<{ w: number; h: number } | null>(null);
  const latest = useRef(g);
  const select = useRef(onSelect);
  const downgrade = useRef(onDowngrade);
  useEffect(() => {
    latest.current = g;
    select.current = onSelect;
    downgrade.current = onDowngrade;
  });

  // Yeni kayıtlı durum: sahneye uygula ve bir kare iste.
  useEffect(() => {
    world.current?.apply(snapshot(g));
    mgr.current?.requestRender();
  }, [g]);

  // Olaylar yalnızca görsel geri bildirim (kıvılcım, toz).
  useEffect(
    () =>
      events.on("*", (e) => {
        world.current?.onEvent(e);
        mgr.current?.requestRender();
      }),
    [events],
  );

  // Gün/gece: uyuyan sahne dakikada bir uyandırılır (yalnız ön planda ve odaktayken).
  useEffect(() => {
    if (!focused) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (AppState.currentState === "active") mgr.current?.requestRender();
      timer = setTimeout(tick, world.current?.lightRefreshIn ?? 60_000);
    };
    timer = setTimeout(tick, world.current?.lightRefreshIn ?? 60_000);
    return () => clearTimeout(timer);
  }, [focused]);

  // Arka plan ve sekme değişimi: çizim tamamen durur, dönüşte güvenle sürer.
  useEffect(() => {
    const sync = (state = AppState.currentState) => {
      const m = mgr.current;
      if (!m) return;
      if (state === "active" && focused) {
        world.current?.animation.resume();
        world.current?.apply(snapshot(latest.current));
        m.start();
      } else m.stop();
    };
    sync();
    const sub = AppState.addEventListener("change", sync);
    return () => sub.remove();
  }, [focused]);

  useEffect(() => {
    if (!focus || !world.current || !mgr.current) return;
    if (focus.kind === "home") {
      world.current.selected = null;
      world.current.camera.reset(600, performance.now());
    } else world.current.select(focus, performance.now());
    mgr.current.requestRender();
  }, [focus]);

  // Sökülürken tüm GPU kaynakları bırakılır.
  useEffect(
    () => () => {
      mgr.current?.dispose();
      mgr.current = null;
      world.current = null;
      input.current = null;
    },
    [],
  );

  function onContextCreate(gl: ExpoWebGLRenderingContext) {
    try {
      create(gl);
    } catch {
      mgr.current?.dispose();
      mgr.current = null;
      setFailed(true);
    }
  }

  function create(gl: ExpoWebGLRenderingContext) {
    patchContext(gl);
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    const m = new SceneManager(
      { gl, canvas: canvasShim(w, h), width: w, height: h, pixelRatio: 1, present: () => gl.endFrameEXP() },
      tier,
    );
    const scene = new FactoryScene({ tier, products, maxStaff: MAX_STAFF, pixelRatio: PixelRatio.get() });
    scene.apply(snapshot(latest.current));
    scene.camera.intro(performance.now());
    const controller = new InteractionController(
      scene.camera,
      (x, y) => scene.pick(x, y),
      (hit) => {
        scene.select(hit, performance.now());
        select.current?.(hit);
      },
    );
    controller.setViewport(size.current.w, size.current.h);
    controller.onChange = () => m.requestRender();
    m.onDowngrade = (t) => downgrade.current?.(t);
    m.setWorld(scene);
    mgr.current = m;
    world.current = scene;
    input.current = controller;
    if (AppState.currentState === "active" && focused) m.start();
  }

  function onLayout(e: LayoutChangeEvent) {
    const { width: w, height: h } = e.nativeEvent.layout;
    size.current = { w, h };
    input.current?.setViewport(w, h);
    setLayout({ w, h });
  }

  // Düşük kalitede çizim tamponu küçültülür: görünüm küçük çizilip ölçeklenir.
  const scale = Math.max(1, PixelRatio.get() / PROFILES[tier].pixelRatio);
  const box = layout ?? { w: 0, h: height };
  const inner = { w: box.w / scale, h: box.h / scale };
  if (failed) return <View style={[styles.frame, { height }]}>{fallback}</View>;

  return (
    <View
      style={[styles.frame, { height }]}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => input.current?.begin(touchesOf(e), e.nativeEvent.timestamp)}
      onResponderMove={(e) => input.current?.move(touchesOf(e), e.nativeEvent.timestamp)}
      onResponderRelease={(e) => input.current?.end(touchesOf(e), e.nativeEvent.timestamp)}
      onResponderTerminate={() => input.current?.cancel()}
      accessible
      accessibilityLabel="Fabrika sahnesi. Sürükleyerek gezin, iki parmakla yakınlaştırın, makineye dokunarak seçin."
    >
      {layout && (
        <GLView
          pointerEvents="none"
          msaaSamples={PROFILES[tier].antialias ? 4 : 0}
          onContextCreate={onContextCreate}
          style={{
            position: "absolute",
            width: inner.w,
            height: inner.h,
            left: (box.w - inner.w) / 2,
            top: (box.h - inner.h) / 2,
            transform: [{ scale }],
          }}
        />
      )}
    </View>
  );
}

/** GL veya sahne hatası oyunu düşürmez: yedek görünüm gösterilir. */
export class SceneBoundary extends Component<
  { fallback: ReactNode; children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", borderRadius: 18, backgroundColor: "#1b2124" },
});
