"""Create one project with its engine, palette, selected cutouts and production brief."""
from pathlib import Path
import subprocess,sys,argparse,json,shutil
root=Path(__file__).resolve().parents[1]
profiles=json.loads((root/'profiles.json').read_text())
a=argparse.ArgumentParser()
a.add_argument('skill',choices=profiles)
a.add_argument('project',type=Path)
args=a.parse_args()
d=args.project.expanduser().resolve()
if d.exists():a.error('Use a new project directory')
profile=profiles[args.skill]
engine=profile['base'][0]
cli={'lightbox':'lb','skylight':'pc'}.get(engine,engine)
tool=root.parent/'library'/engine/'scripts'/(cli+'.mjs')
if not tool.is_file():a.error(str(tool))
palette='graphite' if engine in ('graphite','skylight','eclipse') else 'lightbox'
images=[root/'exports'/palette/(k+'.png') for k in profile['components'].split()]
for f in images:
    if not f.is_file():a.error(str(f))
d.mkdir(parents=True)
subprocess.run(['node',tool,'new',d],check=True)
if engine in ('graphite','lightbox'):
    subprocess.run([sys.executable,root/'tools/attach.py',engine,d],check=True)
dest=d/'tech-assets'
dest.mkdir()
for f in images:shutil.copy2(f,dest/f.name)
shutil.copy2(root/'skills'/args.skill/'SKILL.md',dest/'BRIEF.md')
(dest/'profile.json').write_text(json.dumps(dict(name=args.skill,palette=palette,**profile),indent=2,ensure_ascii=False))
print('Ready',engine,len(images),dest)
