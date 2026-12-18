from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-background-networking'])
    p=b.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri())
    assert p.locator('article').count()==77
    for tab in p.locator('#tabs button').all():
        tab.click()
        p.locator('#beats button',has_text='◆').first.click()
        assert p.locator('#cue a').count()>0
        p.locator('#beats button').last.click()
        p.locator('#next').click()
        assert p.evaluate("i===v.beats.at(-1)[0]+1")
        p.locator('#back').click()
        assert p.evaluate("i===v.beats.at(-1)[0]")
        p.locator('#play').click()
        p.wait_for_function('player.readyState>=2',timeout=6000)
        p.locator('#play').click()
        print(tab.inner_text(),p.evaluate('player.videoWidth'),p.evaluate('player.videoHeight'))
    p.select_option('#filter','lightbox')
    p.fill('#search','iphone')
    assert p.locator('article').count()==1
    p.set_viewport_size({'width':375,'height':800})
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    b.close()
