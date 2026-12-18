from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import subprocess
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temp, sync_playwright() as pw:
    folder=Path(temp)/'demo'
    subprocess.run(['node',root/'library/graphite/scripts/graphite.mjs','new',folder],check=True)
    plan=folder/'comp/assets/plan.js'
    plan.write_text(plan.read_text().replace("off: 5.00, obj: 'tag'","off: 6.24, obj: 'folders'").replace("on: 5.00, off: 6.99","on: 6.24, off: 6.99"))
    text=plan.read_text()
    for a,c in [('Hiring','4'),('a','folder'),('3D','jadi'),('artist','1'),("didn't","isi"),("come","lebih"),("cheap.","rapi")]:
        text=text.replace("'"+a+"'", "'"+c+"'").replace('"'+a+'"','"'+c+'"')
    plan.write_text(text)
    b=pw.chromium.launch(channel='chrome',args=['--allow-file-access-from-files','--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':1080,'height':1920})
    page.on('pageerror',lambda e:print(e))
    page.goto((folder/'comp/index.html').as_uri())
    page.wait_for_function('!!window.__timelines?.main',timeout=15000)
    for t in [4.45,5.95,4.45]:
        page.evaluate('t=>window.__graphite.renderAt(t)',t)
        assert page.locator('#glwrap').is_visible()
        assert page.locator('#root').bounding_box()['height']==1920
        page.screenshot(path=str(root/'analysis'/f'folders-{t}.jpg'),quality=88)
    b.close()
