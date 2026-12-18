from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess as sp,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def run(*args):sp.run(args,check=True)
with TemporaryDirectory() as tmp,sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--allow-file-access-from-files','--enable-unsafe-swiftshader'])
 for name,cli in [('graphite','graphite'),('lightbox','lb')]:
    target=Path(tmp)/name
    cmd=root.parent/'library'/name/'scripts'/(cli+'.mjs')
    run('node',cmd,'new',target)
    comp=target/'comp'
    work=target/'work'
    for _ in range(2):run('python3',root/'tools/attach.py',name,target)
    raw=comp/'assets/talk_v.mp4' if name=='graphite' else work/'aroll.mp4'
    run('ffmpeg','-v','error','-f','lavfi','-i','color=c=white:s=1080x1920:r=30:d=6','-preset','ultrafast',raw)
    if name=='graphite':
        shutil.copy(root/'examples/graphite.js',comp/'assets/plan.js')
        p=comp/'index.html'
        p.write_text(p.read_text().replace('29.2','6.0').replace('27.367','6.0'))
    else:
        (work/'frame.json').write_text('{"dur":6}')
        (work/'words.json').write_text('{"words":[]}')
        shutil.copy(root/'examples/lightbox.js',comp/'scenes.js')
        run('node',cmd,'build',target)
    page=b.new_page(viewport={'width':1080,'height':1920},device_scale_factor=.5)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((comp/'index.html').as_uri())
    page.wait_for_function('!!window.__timelines?.main',timeout=12000)
    ff=sp.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart',root/'examples'/(name+'.mp4')],stdin=sp.PIPE)
    for i in range(144):
        page.evaluate('t=>{window.__timelines.main.time(t,false)}',i/24)
        assert not errors,errors
        frame=page.screenshot(type='jpeg',quality=95)
        if i in [55,130]:(root/'examples'/f'{name}-{i}.jpg').write_bytes(frame)
        ff.stdin.write(frame)
    ff.stdin.close()
    assert ff.wait()==0
    page.close()
 b.close()
