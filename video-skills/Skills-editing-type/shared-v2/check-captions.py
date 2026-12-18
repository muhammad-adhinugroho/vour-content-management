"""Check rendered captions against time-coded subject tracks and social UI, at 30 fps."""
from pathlib import Path
import sys, json
from playwright.sync_api import sync_playwright
for folder in sys.argv[1:]:
    path=Path(folder).resolve()
    with sync_playwright() as p:
        b=p.chromium.launch(channel="chrome",args=['--allow-file-access-from-files','--disable-background-networking'])
        page=b.new_page(viewport=dict(width=1920,height=1080) if path.name=='comp_h' else dict(width=1080,height=1920))
        page.goto((path/'index.html').as_uri())
        page.wait_for_function('!!window.__timelines?.main',timeout=15000)
        report=page.evaluate("""()=>{
          const root=document.getElementById('root'), w=+root.dataset.width,h=+root.dataset.height;
          const plan=window.__graphite?.PLAN;
          const zones=(plan?(h>w?plan.avoid:plan.avoidH):window.__captionZones)??[];
          const frames=Math.round(+root.dataset.duration*30),bad={},hit=(k,f)=>{(bad[k]??=[]).push(f)};
          let checked=0;
          for(let f=0;f<frames;f++){
            const t=f/30;
            (window.__at||window.__graphite.renderAt)(t);
            const active=zones.filter(z=>(z.s??0)<=t&&(z.e??Infinity)>t);
            const visible=el=>{
              if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')return false;
              for(let a=el;a;a=a.parentElement)if(+getComputedStyle(a).opacity<=.01)return false;
              return true;
            };
            const list=[...document.querySelectorAll('#caps .cw,#caps .txi,#cards .glass .grow,#cards .glass .point,#behind .bigw .row > div')].filter(visible);
            if(!list.length)continue;
            checked++;
            for(const kind of ['face','hands','mic'])if(!active.some(z=>z.kind===kind&&(z.box||z.absent===true)))hit('unmapped '+kind,f);
            for(const el of list){
              const r=el.getBoundingClientRect(),x=r.left/w,y=r.top/h,X=r.right/w,Y=r.bottom/h;
              if(h>w?(x<.112||X>.722||y<.15||Y>.65):(x<.05||X>.95||y<.05||Y>.95))hit('UI '+el.textContent,f);
              for(const z of active)if(z.box){
                const [l,u,a,b]=z.box;
                if(X>l&&x<a&&Y>u&&y<b)hit(z.kind+' '+el.textContent,f);
              }
            }
          }
          return {frames,checked,bad};
        }""")
        b.close()
        print(path,report['frames'],'frames,',report['checked'],'with captions', {k:(min(v),max(v)) for k,v in report['bad'].items()})
        (path.parent/(path.name+'-caption-check.json')).write_text(json.dumps(report))
        if report['bad']:raise SystemExit(1)
