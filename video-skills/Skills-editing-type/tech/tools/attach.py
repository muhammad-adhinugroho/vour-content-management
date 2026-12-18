"""Install a standalone snapshot in an existing Graphite or Lightbox project."""
from pathlib import Path
import argparse,shutil,hashlib,json
root=Path(__file__).resolve().parents[1]
a=argparse.ArgumentParser()
a.add_argument('engine',choices=['graphite','lightbox'])
a.add_argument('project',type=Path)
a.add_argument('--refresh',action='store_true')
args=a.parse_args()
comp=args.project.resolve()/'comp'
if not comp.is_dir():a.error('Create a project with the base CLI first')
if root.parent/'library' in comp.parents:a.error('Choose a production project')
dst=comp/'tech'
manifest=dst/'snapshot.json'
digest=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
files=['tech.js']
if args.engine=='graphite':
    p=comp/'assets/graphite.js'
    s=p.read_text()
    if 'TechKit.mount' not in s:
        needle="  return { ...c, el, cin:"
        if needle not in s or 'function renderCard(c, t) {' not in s:a.error('Unsupported Graphite version')
        s="import '../tech/tech.js';\n"+s.replace(needle,"""  const techSeek = c.tech ? TechKit.mount(el.querySelector('.cin'),{width:L.G*1.13,x:W/2,y:L.cy,...c.tech,theme:'graphite'}) : null;
  return { ...c, techSeek, el, cin:""").replace('function renderCard(c, t) {','function renderCard(c, t) {\n  if(c.techSeek)c.techSeek((t-c.on)/(c.off-c.on));')
else:
    if not (comp/'scenes.js').is_file():a.error('Expected Lightbox scenes.js')
    files.append('lightbox.js')
if dst.exists():
    if not manifest.is_file():a.error('Unmanaged comp/tech folder')
    existing=json.loads(manifest.read_text())
    if existing['engine']!=args.engine:a.error('Wrong engine')
    for name,h in existing['files'].items():
        if digest(dst/name)!=h:a.error('Local changes in '+name)
        if digest(root/'kit'/name)!=h and not args.refresh:a.error('New library version. Use --refresh to update.')
dst.mkdir(exist_ok=True)
for f in files:shutil.copy2(root/'kit'/f,dst/f)
manifest.write_text(json.dumps(dict(engine=args.engine,files={n:digest(dst/n) for n in files}),indent=2))
if args.engine=='graphite' and s!=p.read_text():
    backup=args.project/'work/graphite.before-tech.js'
    backup.parent.mkdir(exist_ok=True)
    if not backup.exists():shutil.copy2(p,backup)
    p.write_text(s)
print(dst)
