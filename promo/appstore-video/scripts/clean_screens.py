# Ham ekran görüntülerinden durum çubuğu, kamera baloncuğu, bildirim rozeti, oyuncu adı ve ev çubuğunu temizler.
# Kullanım: python3 clean_screens.py <ham klasör> <çıkış klasörü>   (boyut değişmez: 1320x2868)
import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
src, dst = sys.argv[1], sys.argv[2]
FONT = 'assets/fonts/BarlowCondensed-Bold.ttf'
for n in ['uretim', 'fabrika', 'sirket', 'gorevler']:
    im = Image.open(f'{src}/{n}.png').convert('RGB'); a = np.array(im)
    # 1) durum çubuğu + kamera baloncuğu (y 0..185): altındaki başlık zemin rengiyle doldur
    a[:186, :, :] = a[186, 5, :]
    # 2) bildirim rozeti: düz renkli zil düğmesinin sağ üst köşesini yeniden kur (ayna + düz dolgu)
    T, B, R, INT, BRD, BG = ((222, 341, 1139, (18, 28, 45), (39, 54, 76), (7, 11, 18)) if n == 'fabrika'
                             else (226, 345, 1271, (20, 28, 44), (42, 53, 74), (8, 11, 17)))
    x0, x1 = R - 33, R + 16                      # zil ikonunun sağında kalan köşe bandı
    for y in range(T - 16, T + 56):              # köşe: alt köşenin dikey aynası
        sy = (T + B) - y
        a[y, x0:x1] = a[sy, x0:x1]
    for y in range(T - 16, T + 28):              # ikonun üstündeki sol kısım: düz renk kuralı
        c = BG if y < T else (BRD if y < T + 3 else INT)
        a[y, R - 70:x0] = c
    reg = a[T + 26:T + 62, R - 70:x0].astype(int)  # kalan küçük turuncu nokta ve koyu halka
    bad = ((reg[..., 0] > 190) & (reg[..., 2] < 120)) | (reg.sum(-1) < 82)
    bad = cv2.dilate(bad.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    sub = a[T + 26:T + 62, R - 70:x0]; sub[bad] = INT
    cx2 = 2 * (R - 58.5)                         # zil ikonunun simetrisi: sol yarıyı sağa yansıt (nokta kenarı yemişti)
    for y in range(T + 28, T + 60):
        for x in range(int(R - 58.5) + 2, int(R - 58.5) + 32):
            a[y, x] = a[y, int(round(cx2 - x))]
    ys = [1]
    im = Image.fromarray(a)
    # 3) oyuncu adı (yalnız fabrika ekranı)
    if n == 'fabrika':
        d = ImageDraw.Draw(im); d.rectangle((176, 214, 340, 280), fill=tuple(a[250, 400]))
        d.text((181, 222), 'Oyuncu', font=ImageFont.truetype(FONT, 52), fill=(232, 237, 244))
    # 4) ev çubuğu (alt beyaz hap)
    a = np.array(im); a[2800:2868, 330:1000] = a[2835, 120]
    Image.fromarray(a).save(f'{dst}/{n}.png'); print(n, 'ok', int(len(ys)), 'turuncu piksel')
