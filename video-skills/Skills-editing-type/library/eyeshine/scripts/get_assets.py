"""Download every free asset Eyeshine scenes use, into ~/.cache/eyeshine/assets (or ESHINE_ASSETS). Pure stdlib.

  python get_assets.py            everything (skips files already there)
  python get_assets.py --check    only report what is missing

- Poly Haven (CC0): the pine forest, ground, bark, rocks, ferns, logs, the covered car, the night sky.
- BlenderKit free models (royalty-free licence, downloaded by you from BlenderKit, no account needed): the old angry bear
  sculpture (the creature) and an SUV. They are NOT shipped in the skill: BlenderKit's licence lets you use them in your
  renders, not pass the files on.
- MakeHuman system assets (CC0) for MPFB: skins, hair, clothes, eyes. Installed into Blender by blender/setup_mpfb.py.
"""
import json, os, sys, urllib.parse, urllib.request, uuid

HOME = os.environ.get("ESHINE_HOME") or os.path.join(os.path.expanduser("~"), ".cache", "eyeshine")
ASSETS = os.environ.get("ESHINE_ASSETS") or os.path.join(HOME, "assets")
UA = {"User-Agent": "eyeshine-skill/1.0"}

POLYHAVEN = {  # asset id: resolution
    "pine_tree_01": "1k", "fir_tree_01": "1k", "fir_sapling": "1k", "pine_roots": "1k", "pine_bark": "2k",
    "brown_mud_leaves_01": "2k", "forest_leaves_02": "2k", "moss_01": "1k", "fern_02": "1k",
    "boulder_01": "1k", "rock_moss_set_01": "1k", "dead_tree_trunk_02": "1k", "tree_stump_01": "1k",
    "dry_branches_medium_01": "1k", "covered_car": "1k", "satara_night_no_lamps": "4k",
}
BLENDERKIT = [  # (exact BlenderKit name, search words, folder)
    ("Sculpture of an old angry bear", "old angry bear sculpture", "angry_bear"),
    ("Toyota Land Cruiser 200", "toyota land cruiser 200", "land_cruiser"),
]
MAKEHUMAN = ["https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip",
             "https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip"]
MH_ZIP = os.path.join(HOME, "downloads", "makehuman_system_assets_cc0.zip")


def get(url, timeout=180):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def save(url, path, timeout=600):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".part"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r, open(tmp, "wb") as f:
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            f.write(b)
    os.replace(tmp, path)
    return True


def polyhaven(aid, res, check):
    out = os.path.join(ASSETS, "polyhaven", aid)
    if check:
        return os.path.isdir(out) and any(n.endswith((".blend", ".hdr")) for n in os.listdir(out))
    files = json.loads(get(f"https://api.polyhaven.com/files/{aid}"))
    if "hdri" in files:
        r = files["hdri"].get(res) or files["hdri"]["1k"]
        save(r["hdr"]["url"], os.path.join(out, f"{aid}_{res}.hdr"))
        return True
    b = files["blend"].get(res) or files["blend"]["1k"]
    blend = b["blend"]
    save(blend["url"], os.path.join(out, os.path.basename(blend["url"])))
    for rel, inc in blend.get("include", {}).items():
        save(inc["url"], os.path.join(out, rel))
    return True


def blenderkit(name, words, folder, check):
    out = os.path.join(ASSETS, "blenderkit", folder, "".join(c if c.isalnum() else "_" for c in name) + ".blend")
    if check or (os.path.exists(out) and os.path.getsize(out) > 0):
        return os.path.exists(out) and os.path.getsize(out) > 0
    q = urllib.parse.quote_plus(words) + "+asset_type:model+is_free:true"
    res = json.loads(get(f"https://www.blenderkit.com/api/v1/search/?query={q}&page_size=40"))["results"]
    hit = next((r for r in res if r["name"] == name), None)
    if not hit:
        raise RuntimeError(f"'{name}' not found on BlenderKit")
    f = next(x for x in hit["files"] if x["fileType"] == "blend")
    signed = json.loads(get(f["downloadUrl"] + "?scene_uuid=" + str(uuid.uuid4())))["filePath"]
    save(signed, out)
    meta = {"name": name, "license": hit.get("license"), "author": (hit.get("author") or {}).get("fullName"),
            "url": "https://www.blenderkit.com/get-blenderkit/" + hit.get("assetBaseId", "")}
    with open(os.path.join(os.path.dirname(out), "SOURCE.json"), "w", encoding="utf-8") as fh:
        json.dump(meta, fh, indent=1)
    return True


def makehuman(check):
    if check or (os.path.exists(MH_ZIP) and os.path.getsize(MH_ZIP) > 10_000_000):
        return os.path.exists(MH_ZIP) and os.path.getsize(MH_ZIP) > 10_000_000
    last = None
    for u in MAKEHUMAN:
        try:
            save(u, MH_ZIP, timeout=1800)
            return True
        except Exception as e:  # try the mirror
            last = e
    raise RuntimeError(f"MakeHuman assets download failed: {last}")


def main():
    check = "--check" in sys.argv
    ok = True
    jobs = [(f"polyhaven {a}", lambda a=a, r=r: polyhaven(a, r, check)) for a, r in POLYHAVEN.items()]
    jobs += [(f"blenderkit {n}", lambda n=n, w=w, f=f: blenderkit(n, w, f, check)) for n, w, f in BLENDERKIT]
    jobs += [("makehuman system assets (zip)", lambda: makehuman(check))]
    for label, fn in jobs:
        try:
            r = fn()
        except Exception as e:
            r = False
            print(f"  FAILED  {label}: {e}", flush=True)
        else:
            print(f"  {'ok    ' if r else 'MISSING'}  {label}", flush=True)
        ok = ok and bool(r)
    print("ASSETS_OK" if ok else "ASSETS_INCOMPLETE", flush=True)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
