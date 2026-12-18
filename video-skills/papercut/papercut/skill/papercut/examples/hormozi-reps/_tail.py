# ---------------------------------------------------------------- page
env = json.load(open(f'{P}/work/env.json'))
page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1920, height=1080" />
<title>Papercut band</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue Medium'), local('HelveticaNeue-Medium'); font-weight: 500; }}
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue'), local('HelveticaNeue'); font-weight: 400; }}
@font-face {{ font-family: '{HELV}'; src: local('Helvetica Neue Bold'), local('HelveticaNeue-Bold'); font-weight: 600 900; }}
@font-face {{ font-family: '{HAND}'; src: url('assets/fonts/PatrickHand.woff2') format('woff2'); font-weight: 400; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 1920px; height: 1080px; overflow: hidden; background: #000; }}
#root {{ position: relative; width: 1920px; height: 1080px; overflow: hidden; background: #000; }}
#stage {{ position: absolute; inset: 0; transform-origin: 50% 50%; }}
.talk {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; z-index: 1; }}
.slice {{ position: absolute; inset: 0; z-index: 3; }}
.card {{ position: absolute; inset: 0; z-index: 5; overflow: hidden; }}
.full {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }}
.w {{ position: absolute; white-space: nowrap; line-height: 1; }}
.w.g {{ color: transparent; -webkit-background-clip: text; background-clip: text; background-image: linear-gradient(90deg,#fff,#fff);
       padding: 0.06em 0.04em 0.14em 0.02em; margin: -0.06em -0.04em -0.14em -0.02em; }}
.bar {{ position: absolute; left: 0.02em; right: 0.02em; top: 0.22em; bottom: 0.2em; background: #fff; box-shadow: 0 0 14px rgba(255,255,255,0.7); }}
.bar.dark {{ background: #0b0b0b; box-shadow: none; }}
#stage > .w {{ filter: drop-shadow(0 1px 2px rgba(0,0,0,0.45)) drop-shadow(0 4px 20px rgba(0,0,0,0.5)); }}
.ph {{ position: absolute; object-fit: cover; }}
.stk {{ position: absolute; background: #f1f1ef; box-shadow: 0 14px 34px rgba(0,0,0,0.42); }}
.stk img {{ display: block; object-fit: cover; }}
.photo {{ position: absolute; overflow: hidden; background: #111; }}
.photo.round {{ border-radius: 20px; }}
.sub {{ position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); background: rgba(0,0,0,0.78); color: #fff;
        font: 500 30px '{HELV}'; padding: 6px 14px; white-space: nowrap; min-height: 44px; }}
.hfr {{ position: absolute; background: #0d0d0d; box-shadow: 0 16px 40px rgba(0,0,0,0.28); }}
.seqwrap {{ position: absolute; left: 0; right: 0; top: 34px; bottom: 34px; overflow: hidden; }}
.seqwrap .sq {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.sprk {{ position: absolute; left: 0; right: 0; height: 34px; background: repeating-linear-gradient(90deg, #0d0d0d 0 12px, #e9e9e6 12px 28px, #0d0d0d 28px 40px);
        background-size: 40px 14px; background-repeat: repeat-x; background-position: center; }}
.sprk.l {{ top: 0; }} .sprk.r {{ bottom: 0; }}
.tcw {{ position: absolute; left: 14px; bottom: 44px; font: 400 22px 'Space Mono', monospace; color: #fff; letter-spacing: 0.02em; }}
#portal {{ position: absolute; inset: 0; background: #000; z-index: 40; }}
#portal .pimg {{ position: absolute; left: 790px; top: 300px; width: 340px; height: 462px; object-fit: cover; }}
.hud {{ position: absolute; font: 400 19px 'Space Mono', monospace; color: #d9d9d9; line-height: 1.35; letter-spacing: 0.04em; z-index: 3; }}
.slab {{ position: absolute; background: #050505; border-radius: 40px; z-index: 10; box-shadow: 0 18px 40px rgba(0,0,0,0.18); }}
#scope {{ position: absolute; inset: 0; z-index: 4; pointer-events: none; }}
#scope .lbT, #scope .lbB {{ position: absolute; left: 0; right: 0; background: #000; }}
#scope .lbT {{ top: 0; }} #scope .lbB {{ bottom: 0; }}
.zt {{ position: absolute; inset: 0; overflow: hidden; z-index: 6; }}
.zt .zi {{ position: absolute; left: 50%; top: 50%; width: 1920px; height: 1080px; object-fit: cover; transform-origin: 50% 50%; box-shadow: 0 0 0 3px #000; }}
.zshade {{ position: absolute; inset: 0; background: rgba(0,0,0,0.38); z-index: 7; }}
.ln {{ position: absolute; }}
.lab {{ position: absolute; font-family: 'Space Mono', monospace; letter-spacing: 0.06em; white-space: nowrap; }}
.svgo {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; pointer-events: none; }}
.fxh {{ position: absolute; width: 0; height: 0; }}
.vinylw {{ position: absolute; }}
.vinyl {{ width: 100%; height: 100%; border-radius: 50%; object-fit: cover; box-shadow: 0 14px 34px rgba(0,0,0,0.5); }}
.band2 {{ position: absolute; background: #efefef; }}
#fx {{ position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; z-index: 60; pointer-events: none; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="1920" data-height="1080">
<div id="stage">
{chr(10).join(els)}
</div>
<canvas id="fx" width="1920" height="1080"></canvas>
</div>
<script>window.PC_ENV = {json.dumps(env)}; window.PC_TALK0 = {TALK0}; window.PC_IMPACTS = {json.dumps(IMPACTS)};</script>
<script src="assets/papercut.js"></script>
</body>
</html>
'''
open(f'{P}/band/index.html', 'w').write(page)
json.dump(IMPACTS, open(f'{P}/work/impacts.json', 'w'))
print('wrote', f'{P}/band/index.html', len(els), 'elements,', len(IMPACTS), 'impacts')
