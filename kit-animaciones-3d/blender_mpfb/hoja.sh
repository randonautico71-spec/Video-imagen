#!/bin/bash
# Hoja de contactos: un fotograma por plano, 360 px y 32 muestras, montados en una sola imagen.
# Uso: bash hoja.sh <escenas.py> <dir_salida> 1:50 2:110 3:60 …   (plano:fotograma)
K=$(cd "$(dirname "$0")" && pwd); ESC=$1; OUT=$2; shift 2; mkdir -p "$OUT"; PY=${BPY_PYTHON:-$HOME/.venv-bpy/bin/python}
for pf in "$@"; do
  p=${pf%%:*}; f=${pf##*:}
  "$PY" "$K/still.py" -- "$ESC" $p $f 360 32 "$OUT/p$(printf %02d $p).png" 2>&1 | grep -E "TIEMPOS|^Error|Traceback" | sed "s/^/P$p /"
done
python3 - "$OUT" <<'PY'
import sys, glob, os
from PIL import Image, ImageDraw
d = sys.argv[1]; fs = sorted(glob.glob(os.path.join(d, 'p[0-9][0-9].png')))
W, H = 360, 640; c = Image.new('RGB', (W * 5, H * ((len(fs) + 4) // 5)), (20, 20, 20)); dr = ImageDraw.Draw(c)
for i, f in enumerate(fs):
    x, y = (i % 5) * W, (i // 5) * H; c.paste(Image.open(f).convert('RGB').resize((W, H)), (x, y))
    dr.rectangle([x, y, x + 56, y + 26], fill=(0, 0, 0)); dr.text((x + 8, y + 6), os.path.basename(f)[:3].upper(), fill='white')
c.save(os.path.join(d, 'hoja_contactos.jpg'), quality=88); print('hoja:', os.path.join(d, 'hoja_contactos.jpg'))
PY
