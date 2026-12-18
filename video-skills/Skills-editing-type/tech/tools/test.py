from pathlib import Path
import json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
profiles=json.loads((root/'profiles.json').read_text())
for n in profiles:
 for host in ['.agents','.claude']:
    assert (Path.home()/host/'skills'/n).samefile(root/'skills'/n)
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    p=b.new_page(viewport={'width':1300,'height':960})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((root/'index.html').as_uri())
    p.locator('#pause').click()
    p.locator('#list').screenshot(path=root/'examples/catalog.jpg')
    for i,k in enumerate(profiles):
        p.locator('#styles button').nth(i+1).click()
        assert p.locator('#list button').count()==len(profiles[k]['components'].split())
    p.locator('#styles button').first.click()
    for theme in ['lightbox','graphite']:
        p.select_option('#theme',theme)
        p.evaluate('Promise.all([...document.images].map(img=>img.decode()))')
        assert p.locator('img').count()==40
        for i in range(40):
            p.locator('#list button').nth(i).evaluate('b=>b.click()')
            assert p.locator('#name').inner_text() in p.locator('#code').inner_text()
    p.fill('#search','laptop')
    p.locator('#list button').click()
    p.set_input_files('#upload',root/'examples/graphite-55.jpg')
    p.wait_for_function("document.querySelector('#code').textContent.includes('graphite-55.jpg')")
    p.set_viewport_size({'width':375,'height':820})
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    b.close()
print('Passed 12 links, 6 profiles, 80 image choices, local screen import and mobile width')
