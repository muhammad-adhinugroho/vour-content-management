"""Run inside Blender (headless) to check MPFB and install the MakeHuman system assets pack into it.

  blender -b --python setup_mpfb.py -- <makehuman_system_assets_cc0.zip> [--check]

Prints MPFB_OK / MPFB_MISSING and PACK_OK / PACK_MISSING. MPFB itself is installed by es.mjs with
  blender -b --online-mode -c extension install mpfb --enable
"""
import os, sys, zipfile
import addon_utils

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
zip_path = next((a for a in argv if a.endswith(".zip")), None)
check = "--check" in argv

try:
    addon_utils.enable("bl_ext.blender_org.mpfb", default_set=True, persistent=True)
    from bl_ext.blender_org.mpfb.services.assetservice import AssetService
    from bl_ext.blender_org.mpfb.services.locationservice import LocationService
except Exception as e:  # not installed
    print("MPFB_MISSING", e, flush=True)
    sys.exit(0)
print("MPFB_OK", flush=True)


def pack_ok():
    try:
        AssetService.rescan_pack_metadata()
    except Exception:
        pass
    return AssetService.system_assets_pack_is_installed()


if pack_ok():
    print("PACK_OK", flush=True)
    sys.exit(0)
if check or not zip_path or not os.path.exists(zip_path):
    print("PACK_MISSING", flush=True)
    sys.exit(0)

target = LocationService.get_user_data()
os.makedirs(target, exist_ok=True)
err = AssetService.check_asset_pack_zip(zip_path)
if err is None:
    with zipfile.ZipFile(zip_path) as zf:
        zf.extractall(target)
else:
    # one root folder above packs/ (and maybe __MACOSX): let MPFB strip it
    AssetService.fix_and_extract_asset_pack_zip(zip_path, target)
print("PACK_OK" if pack_ok() else f"PACK_MISSING (zip check said {err})", flush=True)
