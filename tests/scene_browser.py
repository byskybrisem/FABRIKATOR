"""3B sahne kabul testi: motor kodu gerçek WebGL bağlamında (Chromium) çizilir.

Önce: npm run build:scene. Ekran görüntüleri ve ölçümler qa/scene/ altına yazılır.
Not: CI ve konteyner Chromium'u yazılım GL (SwiftShader) kullanır. Buradaki kare hızları
telefon GPU performansı değildir; yalnızca döngünün çalıştığını ve uyuduğunu gösterir.
"""
import json
import os
import threading
import time
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "qa" / "scene"
# CI koşucusunun yazılım GL'i bölge sahnesini 2x çözünürlükte çok yavaş çizer: CI'da 1x.
SCALE = 1 if os.environ.get("CI") else 2
SHOT_TIMEOUT = 180000
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class SceneTest(unittest.TestCase):
    report = {}

    @classmethod
    def setUpClass(cls):
        if not (ROOT / "dist/scene-harness/scene-harness/harness.js").exists():
            raise RuntimeError("Önce npm run build:scene")
        OUT.mkdir(parents=True, exist_ok=True)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}/scene-harness/"
        cls.pw = sync_playwright().start()
        options = {"args": ARGS}
        if os.environ.get("CHROME_PATH"):
            options["executable_path"] = os.environ["CHROME_PATH"]
        cls.browser = cls.pw.chromium.launch(**options)

    @classmethod
    def tearDownClass(cls):
        (OUT / "report.json").write_text(json.dumps(cls.report, indent=2, ensure_ascii=False))
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def open(self, state="running", tier="MEDIUM", intro="0", scale=1, size=(430, 460), hour=11):
        page = self.browser.new_page(
            viewport={"width": size[0], "height": size[1]}, device_scale_factor=scale, has_touch=True
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{self.base}?tier={tier}&state={state}&intro={intro}&hour={hour}", timeout=120000)
        page.wait_for_function("window.__scene && window.__scene.ready", timeout=60000)
        self.addCleanup(page.close)
        self.addCleanup(lambda: self.assertEqual(errors, []))
        return page

    def stats(self, page):
        return page.evaluate("window.__scene.stats()")

    def test_quality_profiles_render_and_measure(self):
        for tier in ("LOW", "MEDIUM", "HIGH"):
            page = self.open(tier=tier, scale=SCALE)
            page.wait_for_timeout(800)
            a = self.stats(page)
            page.wait_for_timeout(3000)
            b = self.stats(page)
            self.assertEqual(b["tier"], tier)
            self.assertEqual(b["status"], "running")
            self.assertGreater(b["frames"], a["frames"], "üretim sürerken kare çizilmeli")
            self.assertGreater(b["drawCalls"], 10)
            page.screenshot(path=str(OUT / f"running-{tier.lower()}.png"), timeout=SHOT_TIMEOUT)
            page.close()
            fps = (b["frames"] - a["frames"]) / 3
            self.report[tier] = {
                "software_gl_fps": round(fps, 1),
                "draw_calls": b["drawCalls"],
                "triangles": b["triangles"],
                "gpu_geometries": b["geometries"],
                "gpu_textures": b["textures"],
            }
        self.assertLess(self.report["LOW"]["triangles"], self.report["HIGH"]["triangles"])
        self.assertLess(self.report["LOW"]["draw_calls"], self.report["HIGH"]["draw_calls"])

    def test_idle_scene_sleeps_and_pause_stops_loop(self):
        page = self.open(state="idle")
        page.wait_for_timeout(600)
        a = self.stats(page)
        page.wait_for_timeout(1500)
        b = self.stats(page)
        self.assertEqual(b["status"], "idle")
        self.assertTrue(b["sleeping"])
        self.assertEqual(a["frames"], b["frames"], "boştaki sahne çizim yapmamalı")
        run = self.open(state="running")
        run.wait_for_timeout(500)
        run.evaluate("window.__scene.pause()")
        c = self.stats(run)
        run.wait_for_timeout(1000)
        d = self.stats(run)
        self.assertEqual(c["frames"], d["frames"], "arka planda kare çizilmemeli")
        run.evaluate("window.__scene.resume()")
        run.wait_for_timeout(1000)
        self.assertGreater(self.stats(run)["frames"], d["frames"], "devam edince çizim sürmeli")

    def test_tap_selects_machine_and_camera_focuses(self):
        page = self.open()
        p = page.evaluate("window.__scene.screenOf(-2.2, 1.0, -4.6)")
        page.touchscreen.tap(p["x"], p["y"])
        page.wait_for_timeout(1200)
        s = self.stats(page)
        self.assertEqual(s["selected"], "machine:workshop")
        self.assertAlmostEqual(s["target"]["x"], -2.2, places=3)
        self.assertGreater(s["zoom"], 1.9)
        page.screenshot(path=str(OUT / "focus-machine.png"), timeout=SHOT_TIMEOUT)

    def test_drag_and_pinch_move_camera(self):
        page = self.open()
        start = self.stats(page)["target"]
        page.mouse.move(215, 230)
        page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(215 + i * 8, 230 + i * 5)
        page.mouse.up()
        moved = self.stats(page)["target"]
        self.assertNotEqual(start, moved)
        self.assertIsNone(self.stats(page)["selected"], "sürükleme seçim yapmamalı")
        cdp = page.context.new_cdp_session(page)

        def touch(kind, points):
            cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

        touch("touchStart", [{"x": 180, "y": 230, "id": 1}, {"x": 250, "y": 230, "id": 2}])
        for i in range(1, 9):
            touch("touchMove", [{"x": 180 - i * 8, "y": 230, "id": 1}, {"x": 250 + i * 8, "y": 230, "id": 2}])
        touch("touchEnd", [])
        self.assertGreater(self.stats(page)["zoom"], 1.5)

    def test_real_production_completion_moves_goods_to_storage(self):
        page = self.open()
        page.wait_for_timeout(300)
        self.assertGreater(self.stats(page)["progress"], 0)
        before = page.evaluate("window.__scene.stats().events.length")
        chairs = page.evaluate("window.__scene.finish()")
        page.wait_for_timeout(600)
        s = self.stats(page)
        self.assertEqual(s["status"], "idle")
        self.assertIn("PRODUCTION_COMPLETED", s["events"][before:])
        self.assertEqual(chairs, 30)
        page.wait_for_timeout(1500)
        self.assertTrue(self.stats(page)["sleeping"], "bitişten sonra animasyon durur")
        page.screenshot(path=str(OUT / "completed.png"), timeout=SHOT_TIMEOUT)

    def test_breakdown_state_and_blocked_state(self):
        page = self.open(state="broken", tier="HIGH", scale=SCALE)
        page.wait_for_timeout(1500)
        self.assertFalse(self.stats(page)["sleeping"], "arıza ikazı ve duman canlı")
        page.screenshot(path=str(OUT / "breakdown.png"), timeout=SHOT_TIMEOUT)
        blocked = self.open(state="blocked")
        blocked.wait_for_timeout(800)
        self.assertEqual(self.stats(blocked)["status"], "blocked")

    def test_dispose_releases_gpu_resources(self):
        # PBR profillerinde three r187 tüm çizicilerin paylaştığı tek bir DFG LUT dokusu
        # (modül düzeyi) kalır; GL bağlamı kapanınca silinir. Sahneye ait doku kalmamalı.
        for tier, shared in (("LOW", 0), ("MEDIUM", 1), ("HIGH", 1)):
            page = self.open(tier=tier)
            page.wait_for_timeout(500)
            self.assertGreater(self.stats(page)["geometries"], 0)
            r = page.evaluate("window.__scene.dispose()")
            self.assertEqual(r["leftover"]["geometries"], 0, tier)
            self.assertEqual(r["leftover"]["textures"], shared, tier)
            self.assertEqual(r["assets"], {"geometries": 0, "materials": 0, "textures": 0, "extra": 0})
            self.assertFalse(page.evaluate("window.__scene.stats().active"))

    def test_portrait_intro_screenshot(self):
        page = self.open(tier="HIGH", intro="1", scale=SCALE, size=(402, 420))
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "intro-start.png"), timeout=SHOT_TIMEOUT)
        page.wait_for_timeout(2200)
        s = self.stats(page)
        self.assertAlmostEqual(s["zoom"], 1.0, places=3)
        page.screenshot(path=str(OUT / "portrait-high.png"), timeout=SHOT_TIMEOUT)

    def look(self, page, x, z, zoom, wait=1500):
        page.evaluate(f"window.__scene.look({x}, {z}, {zoom})")
        page.wait_for_timeout(wait)

    def test_real_plant_production_workers_and_delivery(self):
        # Gerçek komutlar: 10 satış, tekstil fabrikası satın alma, parti başlatma.
        page = self.open(state="plant", tier="HIGH", scale=SCALE, size=(430, 520))
        plots = {p["id"]: p for p in page.evaluate("window.__scene.plots()")}
        self.assertEqual(plots["textile"]["plot"], "owned")
        self.assertTrue(plots["textile"]["ready"], "sektör modeli tembel yüklendi")
        self.assertEqual(plots["textile"]["phase"], "running")
        self.assertEqual(plots["food"]["plot"], "locked")
        self.assertGreater(page.evaluate("window.__scene.crowd()"), 2, "vardiya ekibi ve atölye işçileri")
        self.look(page, 21.2, -1, 1.15)
        page.screenshot(path=str(OUT / "plant-running.png"), timeout=SHOT_TIMEOUT)
        self.look(page, 21.2, 0.5, 2.4)
        page.screenshot(path=str(OUT / "plant-closeup.png"), timeout=SHOT_TIMEOUT)
        # Gerçek ham madde alımı: kamyon gelir, forklift paletleri taşır.
        page.evaluate("window.__scene.buy()")
        page.wait_for_timeout(300)
        self.assertGreaterEqual(page.evaluate("window.__scene.trips()"), 1, "teslimat seferi")
        self.look(page, -4.0, 6.5, 1.1, wait=8500)
        page.screenshot(path=str(OUT / "logistics.png"), timeout=SHOT_TIMEOUT)

    def test_district_overview_profiles_and_night(self):
        report = {}
        for tier in ("LOW", "HIGH"):
            page = self.open(state="district", tier=tier, scale=SCALE, size=(430, 760))
            ready = [p for p in page.evaluate("window.__scene.plots()") if p["ready"]]
            self.assertEqual(len(ready), 7, "yedi sektör modeli")
            self.look(page, 2, 2, 0.42, wait=2500)
            s = self.stats(page)
            report[tier] = {"draw_calls": s["drawCalls"], "triangles": s["triangles"], "textures": s["textures"]}
            page.screenshot(path=str(OUT / f"district-{tier.lower()}.png"), timeout=SHOT_TIMEOUT)
            page.close()
        self.assertLess(report["LOW"]["triangles"], report["HIGH"]["triangles"])
        self.report["district"] = report
        night = self.open(state="district", tier="HIGH", scale=SCALE, size=(430, 760), hour=22)
        self.look(night, 10, 6, 0.75, wait=2500)
        night.screenshot(path=str(OUT / "district-night.png"), timeout=SHOT_TIMEOUT)
        night.close()
        # Her sektörün yakın görüntüsü (gündüz).
        page = self.open(state="district", tier="HIGH", scale=SCALE, size=(430, 520))
        for sector in ("textile", "plastics", "food", "metal", "building", "electronics", "automotive"):
            x, z = page.evaluate(f"(() => {{ const s = window.__scene.world.district.site('{sector}'); return [s.x, s.z]; }})()")
            self.look(page, x + 1.2, z - 0.5, 1.15, wait=1800)
            page.screenshot(path=str(OUT / f"sector-{sector}.png"), timeout=SHOT_TIMEOUT)
        phases = {p["id"]: p["phase"] for p in page.evaluate("window.__scene.plots()")}
        self.assertEqual(phases["food"], "broken")
        self.assertEqual(phases["metal"], "worn")
        self.assertEqual(phases["building"], "idle")


if __name__ == "__main__":
    unittest.main(verbosity=2)
