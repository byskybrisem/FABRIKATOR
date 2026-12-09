# Dikey kareler için kare sayfası: python3 sheet_v.py <klasör> <çıkış.jpg> [--cols 6] [--w 270]
import sys, glob, os
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; a = sys.argv
cols = int(a[a.index('--cols') + 1]) if '--cols' in a else 6; w = int(a[a.index('--w') + 1]) if '--w' in a else 270; h = w * 16 // 9
fs = sorted(glob.glob(os.path.join(d, '[0-9]*.jpg')), key=lambda f: float(os.path.basename(f)[:-4]))
im = Image.new('RGB', (w * cols, h * ((len(fs) + cols - 1) // cols)))
for i, f in enumerate(fs):
    t = Image.open(f).resize((w, h)); ImageDraw.Draw(t).text((8, 8), os.path.basename(f)[:-4] + 's', fill='white'); im.paste(t, ((i % cols) * w, (i // cols) * h))
im.save(out, quality=85); print(out, len(fs))
