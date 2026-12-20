#!/bin/bash
# Instala Blender como módulo de Python (bpy 5.3.1), la extensión MPFB 2.0.18 y los recursos CC0 de MakeHuman.
# Red necesaria: pypi.org, extensions.blender.org, files2.makehumancommunity.org. ~1,5 GB en disco.
# Variables: VENV (~/.venv-bpy), MH (~/mh). Reanudable: se salta lo que ya está.
set -e
VENV=${VENV:-$HOME/.venv-bpy}; MH=${MH:-$HOME/mh}; EXT=$HOME/.config/blender/5.3/extensions/user_default
PY=$(command -v python3.13 || command -v python3)
[ -x "$VENV/bin/python" ] || "$PY" -m venv "$VENV"
"$VENV/bin/pip" install -q bpy==5.3.1 numpy
mkdir -p "$MH" "$EXT"
if [ ! -d "$EXT/mpfb" ]; then
  curl -sL -m 300 -o "$MH/mpfb.zip" "https://extensions.blender.org/download/sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/add-on-mpfb-v2.0.18.zip?repository=%2Fapi%2Fv1%2Fextensions%2F&blender_version_min=4.2.0"
  unzip -q -o "$MH/mpfb.zip" -d "$EXT/mpfb"
fi
mkdir -p "$MH/assets"
for p in makehuman_system_assets/makehuman_system_assets_cc0 skins01/skins01_cc0 skins02/skins02_cc0 skins03/skins03_cc0 system_clothes_materials01/system_clothes_materials01_cc0; do
  z="$MH/$(basename $p).zip"
  [ -s "$z" ] || curl -sL -m 900 -o "$z" "https://files2.makehumancommunity.org/asset_packs/$p.zip"
  unzip -q -n "$z" -d "$MH/assets"
done
"$VENV/bin/python" - <<'PY'
import addon_utils; addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
print('MPFB OK')
PY
echo "Listo: VENV=$VENV · MH_ASSETS=$MH/assets"
