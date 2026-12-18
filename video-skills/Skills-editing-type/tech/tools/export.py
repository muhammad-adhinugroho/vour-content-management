"""Export stills and seekable transparent motion overlays with no web dependencies."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,base64,subprocess,json
root=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser()
ap.add_argument('kind',nargs='?')
ap.add_argument('--all',action='store_true')
ap.add_argument('--theme',choices=['graphite','lightbox'],default='lightbox')
ap.add_argument('--duration',type=float,default=3)
ap.add_argument('--props',type=json.loads,default={})
ap.add_argument('--out',type=Path)
a=ap.parse_args()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 page=b.new_page()
 page.goto('about:blank')
 page.add_script_tag(path=root/'kit/tech.js')
 page.evaluate("window.cv=document.createElement('canvas');cv.width=1250;cv.height=1000;cv.getContext('2d',{willReadFrequently:true})")
 kinds=page.evaluate('TechKit.kinds')
 def frame(k,t,theme):
    png=page.evaluate("""([k,t,o])=>{TechKit.draw(cv,k,t,o);return cv.toDataURL().split(',')[1]}""",[k,t,dict(a.props,theme=theme)])
    return base64.b64decode(png)
 if a.all:
    for theme in ['lightbox','graphite']:
        folder=root/'exports'/theme
        folder.mkdir(exist_ok=True,parents=True)
        for k in kinds:
            f=frame(k,.93,theme)
            assert f!=frame(k,.07,theme),k
            assert f==frame(k,.93,theme),k
            (folder/(k+'.png')).write_bytes(f)
        print(theme,len(kinds))
 else:
    if a.kind not in kinds or not a.out or a.out.suffix!='.mov' or a.duration<=0:ap.error('Select kind, positive duration and --out file.mov')
    if a.out.exists():ap.error('Output exists')
    ff=subprocess.Popen(['ffmpeg','-v','error','-n','-f','image2pipe','-framerate','30','-i','-','-c:v','prores_ks','-profile:v','4','-pix_fmt','yuva444p10le',a.out],stdin=subprocess.PIPE)
    n=max(1,round(a.duration*30))
    for i in range(n):ff.stdin.write(frame(a.kind,i/max(1,n-1),a.theme))
    ff.stdin.close()
    assert ff.wait()==0
 b.close()
