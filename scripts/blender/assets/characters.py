"""İşçi karakteri: eklemli parça rig'i (kaynaksız, deri yok).

Her vücut parçası ayrı düğümdür; pivot = eklem. Motor her parça türünü tek bir
InstancedMesh ile çizer (bütün işçiler için ~17 çizim çağrısı) ve eklem açılarını
animasyon kliplerinden (yürüme, bekleme, makine kullanma, pano, taşıma, bakım, depo)
hesaplar. Beyaz iş kıyafeti, kask ve pantolon kopya rengiyle göreve göre boyanır.

Üç oran varyantı tek kod yolundan üretilir: ortam değişkeni WORKER_VARIANT=A|B|C
(varsayılan B). Boy ~1,8 m (makineler ve bantlar bu boya göre kurulu).
Ayakta, kollar yanda (dinlenme pozu); yüz -y yönüne bakar (motorda +z).
"""
import os

import kit

SEG = 10

# Birimler metre. Eklem yükseklikleri (z) ve gövde ölçüleri.
#  hip/knee/ank: kalça, diz, bilek;  sh/el/wr: omuz, dirsek, bilek;  hc: baş merkezi
#  cw/ww/hw: göğüs/bel/kalça yarı genişliği;  d/pd: gövde/kalça derinlik çarpanı (yassılaştırma)
#  sx: omuz pivot x;  dr: deltoid yarıçapı;  ar: kol kalınlığı;  hs: baş çarpanı
#  hf: el çarpanı;  tr/tx: uyluk kalınlığı ve kalça x;  bs: bot çarpanı
VARIANTS = {
    # A: mevcut oranlar; yalnız eklem başlıkları, yassı gövde, açık kol aralığı.
    "A": dict(hip=0.92, knee=0.50, ank=0.09, sh=1.44, el=1.15, wr=0.89, hc=1.66, hs=1.0,
              cw=0.185, ww=0.155, hw=0.172, d=0.7, pd=0.8, sx=0.222, dr=0.068, ar=1.0, hf=1.0,
              tr=1.0, tx=0.1, bs=1.0),
    # B: dengeli stilize (~6,5 kafa).
    "B": dict(hip=0.92, knee=0.49, ank=0.10, sh=1.40, el=1.12, wr=0.86, hc=1.63, hs=1.11,
              cw=0.165, ww=0.128, hw=0.165, d=0.7, pd=0.8, sx=0.205, dr=0.068, ar=1.1, hf=1.15,
              tr=1.18, tx=0.105, bs=1.12),
    # C: oyunsu tıknaz (~5,8 kafa, kısa bacak, iri el/bot).
    "C": dict(hip=0.87, knee=0.46, ank=0.105, sh=1.35, el=1.07, wr=0.81, hc=1.60, hs=1.25,
              cw=0.18, ww=0.15, hw=0.18, d=0.75, pd=0.85, sx=0.222, dr=0.075, ar=1.25, hf=1.3,
              tr=1.35, tx=0.112, bs=1.2),
}


def _lerp_r(profile, z):
    """Torna profilinde z yüksekliğindeki yarıçap (alttan üste sıralı)."""
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return profile[-1][0]


def _flat(obj, k):
    """Parçayı y (derinlik) yönünde k kadar yassılaştırır."""
    for v in obj.data.vertices:
        v.co.y *= k
    return obj


def build():
    v = VARIANTS[os.environ.get("WORKER_VARIANT", "B").upper()]
    hip, knee, ank, sh, el, wr, hc = (v[k] for k in ("hip", "knee", "ank", "sh", "el", "wr", "hc"))
    hs, hf, bs, ar, tr, d, pd = (v[k] for k in ("hs", "hf", "bs", "ar", "tr", "d", "pd"))
    cw, ww, hw, sx, dr, tx = (v[k] for k in ("cw", "ww", "hw", "sx", "dr", "tx"))
    top = sh + 0.07  # gövde üstü / boyun tabanı
    wz = hip + 0.08  # bel

    a = kit.Asset("worker", ground=False)
    P = a.part
    # Gövde zinciri.
    P("pelvis", (0, 0, hip + 0.03))
    P("torso", (0, 0, wz + 0.02), parent="pelvis")
    P("vest", (0, 0, wz + 0.02), parent="torso")
    P("head", (0, 0, top), parent="torso")
    P("helmet", (0, 0, hc), parent="head")
    for s, n in ((1, "L"), (-1, "R")):
        P(f"upperarm{n}", (s * sx, 0, sh), parent="torso")
        P(f"forearm{n}", (s * sx, 0, el), parent=f"upperarm{n}")
        P(f"hand{n}", (s * sx, 0.01, wr), parent=f"forearm{n}")
        P(f"thigh{n}", (s * tx, 0, hip), parent="pelvis")
        P(f"shin{n}", (s * tx, 0.01, knee), parent=f"thigh{n}")
        P(f"boot{n}", (s * tx, 0.01, ank), parent=f"shin{n}")

    # Kalça ve kemer (yassı).
    pel = [(0.0, hip - 0.06), (hw - 0.02, hip - 0.06), (hw, hip), (hw - 0.005, hip + 0.1), (0.0, hip + 0.1)]
    _flat(a.lathe(pel, (0, 0, 0), "workwear", seg=SEG, part="pelvis"), pd)
    a.box((hw * 1.9, 0.3 * pd * hw / 0.172 * 0.7, 0.045), (0, 0, hip + 0.075), "rubber", bevel=0.01, part="pelvis")
    # Gövde: bel dar, göğüs geniş, omuz yuvarlak; derinlik d ile yassı.
    tor = [(0.0, wz), (ww, wz), (ww + 0.012, wz + 0.1), (cw * 0.97, (wz + sh) / 2 + 0.03), (cw, sh - 0.14),
           (cw * 0.97, sh - 0.05), (cw * 0.7, sh + 0.02), (0.058, top), (0.0, top)]
    _flat(a.lathe(tor, (0, 0, 0), "workwear", seg=SEG, part="torso"), d)
    front = lambda z: _lerp_r(tor, z) * d  # noqa: E731
    # Yaka, fermuar, cepler, reflektif şeritler.
    a.box((0.17, 0.05, 0.05), (0, -0.07 * hs, top - 0.01), "workwear", bevel=0.015, part="torso")
    zf = sh - 0.19
    a.box((0.012, 0.012, 0.4), (0, -front(zf) + 0.002, zf), "rubber", bevel=0, part="torso")
    zp = sh - 0.1
    for s in (1, -1):
        a.box((0.08, 0.015, 0.07), (s * 0.08, -front(zp) + 0.002, zp), "workwear", bevel=0.005, part="torso")
    zr = wz + 0.16
    rr = _lerp_r(tor, zr)
    sd = lambda r: [(r + 0.002, zr), (r + 0.008, zr), (r + 0.01, zr + 0.035), (r + 0.004, zr + 0.035)]  # noqa: E731
    _flat(a.lathe(sd(rr), (0, 0, 0), "reflect", seg=SEG, part="torso", close=False), d)
    # Yelek (yalnız lojistik görevinde görünür): fosforlu sarı + reflektif bant.
    vz0, vz1 = wz - 0.04, sh - 0.02
    vest = [(0.0, vz0), (_lerp_r(tor, vz0) + 0.012, vz0), (_lerp_r(tor, wz + 0.1) + 0.012, wz + 0.1),
            (cw * 1.03 + 0.008, sh - 0.14), (cw * 1.0 + 0.008, vz1), (0.0, vz1)]
    _flat(a.lathe(vest, (0, 0, 0), "hivis", seg=SEG, part="vest"), d)
    for z in (wz + 0.05, sh - 0.2):
        r = _lerp_r(vest, z) + 0.002
        _flat(a.lathe([(r - 0.004, z), (r, z), (r, z + 0.03), (r - 0.004, z + 0.03)], (0, 0, 0), "reflect",
                      seg=SEG, part="vest", close=False), d)
    # Baş: boyun, kafa, burun, kulak, saç (hs ile ölçekli; merkez hc).
    H = lambda dz: hc + dz * hs  # noqa: E731
    a.cyl(0.055, 0.1, (0, 0, top + 0.01), "skin", seg=10, part="head")
    a.sphere(0.105 * hs, (0, 0.005 * hs, hc), "skin", seg=12, rings=8, scale=(0.92, 1.0, 1.12), part="head")
    a.sphere(0.022 * hs, (0, -0.105 * hs, H(-0.015)), "skin", seg=8, rings=5, scale=(0.8, 1.0, 1.1), part="head")
    for s in (1, -1):
        a.sphere(0.022 * hs, (s * 0.098 * hs, 0.01 * hs, H(-0.005)), "skin", seg=8, rings=5,
                 scale=(0.5, 1.0, 1.3), part="head")
        a.sphere(0.011 * hs, (s * 0.035 * hs, -0.092 * hs, H(0.02)), "rubber", seg=6, rings=4, part="head", lod=1)
    a.sphere(0.1 * hs, (0, 0.03 * hs, H(0.03)), "leather", seg=10, rings=6, scale=(0.95, 1.0, 0.85), part="head")
    # Kask: kubbe, sırt, siper, kayış.
    a.lathe([(0.0, H(0.15)), (0.05 * hs, H(0.145)), (0.1 * hs, H(0.12)), (0.125 * hs, H(0.07)),
             (0.132 * hs, H(0.03)), (0.0, H(0.03))], (0, 0, 0), "workwear", seg=14, part="helmet")
    a.box((0.03 * hs, 0.17 * hs, 0.03 * hs), (0, 0.01 * hs, H(0.13)), "workwear", bevel=0.012, part="helmet")
    a.lathe([(0.0, H(0.026)), (0.152 * hs, H(0.026)), (0.152 * hs, H(0.038)), (0.0, H(0.038))],
            (0, -0.02 * hs, 0), "workwear", seg=14, part="helmet")
    # Kollar (ar: kalınlık), bacaklar (tr: kalınlık).
    ua = [(0.0, el - 0.01), (0.05 * ar, el), (0.06 * ar, (sh + el) / 2), (0.066 * ar, sh - 0.03), (0.0, sh + 0.02)]
    fa = [(0.0, wr), (0.04 * ar, wr), (0.048 * ar, (wr + el) / 2), (0.054 * ar, el - 0.02), (0.0, el + 0.01)]
    hl = 0.12 * hf  # eldiven boyu
    th = [(0.0, knee), (0.066 * tr, knee + 0.01), (0.078 * tr, (hip + knee) / 2), (0.086 * tr, hip - 0.04),
          (0.0, hip + 0.01)]
    sn = [(0.0, ank + 0.03), (0.05 * tr, ank + 0.04), (0.058 * tr, (ank + knee) / 2), (0.064 * tr, knee - 0.03),
          (0.0, knee + 0.01)]
    for s, n in ((1, "L"), (-1, "R")):
        x = s * sx
        a.lathe(ua, (x, 0, 0), "workwear", seg=8, part=f"upperarm{n}")
        # Deltoid başlığı kolla birlikte döner (omuz boşluğu açılmaz).
        a.sphere(dr, (s * (sx - 0.012), 0, sh - 0.015), "workwear", seg=10, rings=6, scale=(1.0, 0.95, 1.05),
                 part=f"upperarm{n}")
        a.lathe(fa, (x, 0, 0), "workwear", seg=8, part=f"forearm{n}")
        # Dirsek başlığı (bükülünce boşluk kalmaz).
        a.sphere(0.056 * ar, (x, 0, el), "workwear", seg=7, rings=4, part=f"forearm{n}")
        rc = 0.04 * ar
        a.lathe([(rc, wr), (rc + 0.005, wr), (rc + 0.006, wr + 0.035), (rc + 0.001, wr + 0.035)], (x, 0, 0),
                "reflect", seg=10, part=f"forearm{n}", close=False)
        a.box((0.06 * hf, 0.09 * hf, hl), (x, 0.01, wr - 0.07 * hf), "leather", bevel=0.025, seg=2, part=f"hand{n}")
        a.box((0.03 * hf, 0.03 * hf, 0.06 * hf), (x, -0.045 * hf, wr - 0.04 * hf), "leather", bevel=0.01,
              part=f"hand{n}", rot=(0.3, 0, 0))
        a.cyl(0.05 * ar, 0.05, (x, 0.01, wr - 0.005), "leather", seg=10, part=f"hand{n}")
        # Bacaklar: uyluk (+ kalça başlığı), baldır (+ diz başlığı) + dizlik, iş botu.
        bx = s * tx
        a.lathe(th, (bx, 0, 0), "workwear", seg=10, part=f"thigh{n}")
        a.sphere(0.084 * tr, (bx, 0, hip - 0.01), "workwear", seg=7, rings=4, part=f"thigh{n}")
        a.lathe(sn, (bx, 0.01, 0), "workwear", seg=8, part=f"shin{n}")
        a.sphere(0.066 * tr, (bx, 0.01, knee), "workwear", seg=7, rings=4, part=f"shin{n}")
        a.box((0.1 * tr ** 0.5, 0.04, 0.11), (bx, -0.052 * tr ** 0.5, knee - 0.03), "rubber", bevel=0.015,
              part=f"shin{n}", lod=1)
        zs = ank + (knee - ank) * 0.38
        rs = _lerp_r(sn, zs)
        a.lathe([(rs - 0.001, zs), (rs + 0.004, zs), (rs + 0.005, zs + 0.03), (rs, zs + 0.03)], (bx, 0.01, 0),
                "reflect", seg=10, part=f"shin{n}", close=False)
        # Bot: pivot bilekte; ölçek bs (zemin z=0'da kalır).
        a.box((0.1 * bs, 0.25 * bs, 0.1 * bs), (bx, -0.04 * bs, 0.06 * bs), "leather", bevel=0.03, seg=2,
              part=f"boot{n}")
        a.box((0.11 * bs, 0.27 * bs, 0.03 * bs), (bx, -0.04 * bs, 0.015 * bs), "rubber", bevel=0.008,
              part=f"boot{n}")
        a.box((0.1 * bs, 0.06 * bs, 0.06 * bs), (bx, -0.14 * bs, 0.05 * bs), "rubber", bevel=0.02,
              part=f"boot{n}", lod=1)
        a.cyl(0.055 * tr ** 0.5, 0.08, (bx, 0.01, ank + 0.03), "leather", seg=10, part=f"boot{n}")
    a.marker("carry", (0, -0.34, hip + 0.1))
    return [kit.finish(a, ao=True)]
