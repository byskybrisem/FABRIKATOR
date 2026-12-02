"""İşçi karakteri: eklemli parça rig'i (kaynaksız, deri yok).

Her vücut parçası ayrı düğümdür; pivot = eklem. Motor her parça türünü tek bir
InstancedMesh ile çizer (bütün işçiler için ~15 çizim çağrısı) ve eklem açılarını
animasyon kliplerinden (yürüme, bekleme, makine kullanma, pano, taşıma, bakım, depo)
hesaplar. Beyaz iş kıyafeti, kask ve pantolon kopya rengiyle göreve göre boyanır.

Boy ~1,76 m. Ayakta, kollar yanda (dinlenme pozu).
"""
import kit

SEG = 12


def build():
    a = kit.Asset("worker", ground=False)
    P = a.part
    # Gövde zinciri.
    P("pelvis", (0, 0, 0.95))
    P("torso", (0, 0, 1.02), parent="pelvis")
    P("vest", (0, 0, 1.02), parent="torso")
    P("head", (0, 0, 1.5), parent="torso")
    P("helmet", (0, 0, 1.62), parent="head")
    for s, n in ((1, "L"), (-1, "R")):
        P(f"upperarm{n}", (s * 0.205, 0, 1.44), parent="torso")
        P(f"forearm{n}", (s * 0.215, 0, 1.15), parent=f"upperarm{n}")
        P(f"hand{n}", (s * 0.215, 0.01, 0.89), parent=f"forearm{n}")
        P(f"thigh{n}", (s * 0.1, 0, 0.92), parent="pelvis")
        P(f"shin{n}", (s * 0.1, 0.01, 0.5), parent=f"thigh{n}")
        P(f"boot{n}", (s * 0.1, 0.01, 0.09), parent=f"shin{n}")

    # Kalça ve kemer.
    a.lathe([(0.0, 0.86), (0.15, 0.86), (0.175, 0.92), (0.17, 1.02), (0.0, 1.02)], (0, 0, 0), "workwear",
            seg=SEG, part="pelvis")
    a.box((0.33, 0.21, 0.045), (0, 0, 1.0), "rubber", bevel=0.01, part="pelvis")
    # Gövde: göğüs genişler, omuzlar yuvarlak.
    a.lathe([(0.0, 1.0), (0.155, 1.0), (0.168, 1.14), (0.19, 1.3), (0.185, 1.4), (0.13, 1.47), (0.05, 1.5),
             (0.0, 1.5)], (0, 0, 0), "workwear", seg=SEG, part="torso")
    for s in (1, -1):
        a.sphere(0.075, (s * 0.175, 0, 1.425), "workwear", seg=10, rings=6, part="torso")
    # Yaka, fermuar, cepler, reflektif şeritler.
    a.box((0.17, 0.05, 0.05), (0, -0.075, 1.49), "workwear", bevel=0.015, part="torso")
    a.box((0.012, 0.012, 0.42), (0, -0.183, 1.25), "rubber", bevel=0, part="torso")
    for s in (1, -1):
        a.box((0.08, 0.015, 0.07), (s * 0.08, -0.186, 1.33), "workwear", bevel=0.005, part="torso")
    a.lathe([(0.172, 1.18), (0.178, 1.18), (0.18, 1.215), (0.174, 1.215)], (0, 0, 0), "reflect", seg=SEG,
            part="torso", close=False)
    # Yelek (yalnız lojistik görevinde görünür): fosforlu sarı + reflektif bant.
    a.lathe([(0.0, 1.05), (0.172, 1.05), (0.18, 1.16), (0.198, 1.3), (0.192, 1.38), (0.0, 1.38)], (0, 0, 0),
            "hivis", seg=SEG, part="vest")
    for z, r in ((1.12, 0.181), (1.27, 0.199)):
        a.lathe([(r - 0.004, z), (r, z), (r, z + 0.03), (r - 0.004, z + 0.03)], (0, 0, 0), "reflect", seg=SEG,
                part="vest", close=False)
    # Baş: boyun, kafa, burun, kulak, saç.
    a.cyl(0.05, 0.1, (0, 0, 1.53), "skin", seg=10, part="head")
    a.sphere(0.105, (0, 0.005, 1.66), "skin", seg=14, rings=10, scale=(0.92, 1.0, 1.12), part="head")
    a.sphere(0.022, (0, -0.105, 1.645), "skin", seg=8, rings=5, scale=(0.8, 1.0, 1.1), part="head")
    for s in (1, -1):
        a.sphere(0.022, (s * 0.098, 0.01, 1.655), "skin", seg=8, rings=5, scale=(0.5, 1.0, 1.3), part="head")
        a.sphere(0.011, (s * 0.035, -0.092, 1.68), "rubber", seg=6, rings=4, part="head", lod=1)
    a.sphere(0.1, (0, 0.03, 1.69), "leather", seg=12, rings=8, scale=(0.95, 1.0, 0.85), part="head")
    # Kask: kubbe, sırt, siper, kayış.
    a.lathe([(0.0, 1.81), (0.05, 1.805), (0.1, 1.78), (0.125, 1.73), (0.132, 1.69), (0.0, 1.69)], (0, 0, 0),
            "workwear", seg=16, part="helmet")
    a.box((0.03, 0.17, 0.03), (0, 0.01, 1.79), "workwear", bevel=0.012, part="helmet")
    a.lathe([(0.0, 1.686), (0.152, 1.686), (0.152, 1.698), (0.0, 1.698)], (0, -0.02, 0), "workwear", seg=16,
            part="helmet")
    # Kollar: kol, ön kol + manşet, eldiven + başparmak.
    for s, n in ((1, "L"), (-1, "R")):
        x = s * 0.21
        a.lathe([(0.0, 1.13), (0.052, 1.14), (0.062, 1.3), (0.068, 1.42), (0.0, 1.46)], (x, 0, 0), "workwear",
                seg=10, part=f"upperarm{n}")
        a.lathe([(0.0, 0.9), (0.042, 0.9), (0.05, 1.04), (0.056, 1.16), (0.0, 1.17)], (s * 0.215, 0, 0),
                "workwear", seg=10, part=f"forearm{n}")
        a.lathe([(0.042, 0.9), (0.046, 0.9), (0.047, 0.935), (0.043, 0.935)], (s * 0.215, 0, 0), "reflect",
                seg=10, part=f"forearm{n}", close=False)
        a.box((0.06, 0.09, 0.12), (s * 0.215, 0.01, 0.82), "leather", bevel=0.025, seg=2, part=f"hand{n}")
        a.box((0.03, 0.03, 0.06), (s * 0.215, -0.045, 0.85), "leather", bevel=0.01, part=f"hand{n}",
              rot=(0.3, 0, 0))
        a.cyl(0.05, 0.05, (s * 0.215, 0.01, 0.885), "leather", seg=10, part=f"hand{n}")
        # Bacaklar: uyluk, baldır + dizlik, iş botu (çelik burun, kalın taban).
        a.lathe([(0.0, 0.5), (0.068, 0.51), (0.078, 0.72), (0.085, 0.9), (0.0, 0.93)], (s * 0.1, 0, 0), "workwear",
                seg=10, part=f"thigh{n}")
        a.lathe([(0.0, 0.12), (0.05, 0.13), (0.06, 0.3), (0.066, 0.48), (0.0, 0.52)], (s * 0.1, 0.01, 0),
                "workwear", seg=10, part=f"shin{n}")
        a.box((0.1, 0.04, 0.11), (s * 0.1, -0.05, 0.47), "rubber", bevel=0.015, part=f"shin{n}", lod=1)
        a.lathe([(0.057, 0.25), (0.061, 0.25), (0.062, 0.28), (0.058, 0.28)], (s * 0.1, 0.01, 0), "reflect",
                seg=10, part=f"shin{n}", close=False)
        a.box((0.1, 0.25, 0.1), (s * 0.1, -0.04, 0.06), "leather", bevel=0.03, seg=2, part=f"boot{n}")
        a.box((0.11, 0.27, 0.03), (s * 0.1, -0.04, 0.015), "rubber", bevel=0.008, part=f"boot{n}")
        a.box((0.1, 0.06, 0.06), (s * 0.1, -0.14, 0.05), "rubber", bevel=0.02, part=f"boot{n}", lod=1)
        a.cyl(0.055, 0.08, (s * 0.1, 0.01, 0.12), "leather", seg=10, part=f"boot{n}")
    a.marker("carry", (0, -0.32, 1.05))
    return [kit.finish(a, ao=True)]
