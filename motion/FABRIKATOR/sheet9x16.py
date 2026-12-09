# 9:16 contact sheet: python3 sheet9x16.py <stills dir> <out.jpg> [cols]
import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 7
fs = sorted(glob.glob(os.path.join(d, '[0-9]*.jpg')), key=lambda f: float(os.path.basename(f)[:-4]))
W, H = 300, 533; rows = (len(fs) + cols - 1) // cols; im = Image.new('RGB', (W * cols, H * rows), 'white')
for i, f in enumerate(fs):
    t = Image.open(f).resize((W, H)); dr = ImageDraw.Draw(t); dr.rectangle((0, 0, 62, 22), fill='black'); dr.text((6, 5), os.path.basename(f)[:-4] + 's', fill='white')
    im.paste(t, ((i % cols) * W, (i // cols) * H))
im.save(out, quality=88); print(out, len(fs))
