"""Rebuild local guides and register the canonical skill folders without replacing user skills."""
from pathlib import Path
import csv,json,sys,struct,subprocess,hashlib
from urllib.parse import quote
from PIL import Image

root=Path(__file__).resolve().parents[1]
vcm_root=root.parents[1]
def lines(name):
    return (root/'profiles'/f'{name}.txt').read_text().splitlines()
def write(path,data):
    if not path.exists() or path.read_text()!=data:
        path.write_text(data)
def dump(x):
    return json.dumps(x,ensure_ascii=False)
styles={}
for line in lines('styles'):
    name,cli,title,desc,guide=line.split('|')
    styles[name]=dict(cli=cli,title=title,description=desc,guide=guide)
videos={v['id']:v for v in json.loads((root/'analysis/index.json').read_text())}
for v in videos.values():
    v.update(title=v['id'],guide='Belum ditinjau',styles=[],beats=[])
    src=vcm_root/'workspace/references/Talking Head'/v['file']
    assert hashlib.sha256(src.read_bytes()).hexdigest()==v['sha256'],src
    v['url']='../../workspace/references/Talking%20Head/'+quote(v['file'])
    with (root/'analysis'/(v['id']+'.csv')).open() as f:
        v['metrics']=[[float(row[k]) for k in ('pts_s','delta_rgb','audio_rms_dbfs')] for row in csv.DictReader(f)]
    assert len(v['metrics'])==v['frames']
    for i in range((v['frames']+99)//100):
        assert (root/'analysis'/v['id']/f'{i}.jpg').exists()
for line in lines('references'):
    if line.startswith('TH'):
        key,title,names,guide=line.split('|')
        v=videos[key]
        assert set(names.split())<=styles.keys()
        v.update(title=title,styles=names.split(),guide=guide,beats=[])
    else:
        i,label=line.split(' ',1)
        i=int(i)
        assert 0<=i<v['frames'] and (not v['beats'] or i>v['beats'][-1][0])
        v['beats'].append([i,label])
mapping={}
for line in lines('assets'):
    names,use,stems=line.split('|')
    assert set(names.split())<=styles.keys()
    for stem in stems.split():
        assert stem not in mapping
        mapping[stem]=(names.split(),use)
assets=[]
for folder in ['Cutouts','Background','Models']:
    for p in sorted((vcm_root/'assets'/folder).iterdir()):
        ext=p.suffix.lower()
        if ext not in (['.png'] if folder=='Cutouts' else ['.mp4','.jpg','.glb']):continue
        names,use=mapping.pop(p.stem)
        if ext=='.glb':
            with p.open('rb') as file:
                magic,version,size=struct.unpack('<4sII',file.read(12))
                assert magic==b'glTF' and version==2 and size==p.stat().st_size,p
                length,kind=struct.unpack('<I4s',file.read(8))
                meta=json.loads(file.read(length))
            info=f"{len(meta['meshes'])} mesh"
        elif ext=='.mp4':
            info=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0:s=x',p],text=True).strip()
        else:
            with Image.open(p) as pic:
                info='%dx%d'%pic.size
                if ext=='.png':
                    assert pic.convert('RGBA').getchannel('A').getextrema()==(0,255),p
                pic.load()
        assets.append(dict(path=str(p.relative_to(vcm_root)),primary=names[0],alternate=names[1],use=use,info=info))
assert not mapping,mapping
lookup={Path(a['path']).stem:a for a in assets}
for v in videos.values():v['cues']={}
for line in lines('cues'):
    key,frame,style,names,tip=line.split('|')
    v=videos[key]
    assert int(frame) in dict(v['beats']) and style in v['styles'],line
    picks=[lookup[n] for n in names.split()]
    assert all(style in (a['primary'],a['alternate']) for a in picks),line
    v['cues'][frame]=dict(style=style,paths=[a['path'] for a in picks],tip=tip)

with (root/'asset-map.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(assets[0]))
    w.writeheader()
    w.writerows(assets)
report=['# Analisis Talking Head','Nomor frame dimulai dari nol. Waktu dalam detik menurut PTS video. Setiap baris menandai contoh visual, bukan batas cut otomatis.']
for key,v in videos.items():
    report+=['',f"## {key} · {v['title']}",'',f"[Video]({v['url']}) · [Cuplikan](analysis/{key}.jpg) · [Data frame](analysis/{key}.csv) · {v['frames']} frame · {v['duration']} dtk",'',', '.join(v['styles']),'',v['guide'],'','| Frame | Detik | Observasi |','|---:|---:|---|']
    for i,label in v['beats']:
        report.append(f"| {i} | {v['metrics'][i][0]:.3f} | {label} |")
    report+=['','### Usulan adaptasi lokal','']
    for frame,c in v['cues'].items():
        links=', '.join(f"[{Path(a).name}](../../{quote(a)})" for a in c['paths'])
        report.append(f"- f{frame} · {c['style']} · {links} · {c['tip']}")
write(root/'REFERENCES.md' ,'\n'.join(report)+'\n')
for name,s in styles.items():
    folder=root/'library'/name
    assert (folder/'scripts'/(s['cli']+'.mjs')).is_file()
    src=(root/'originals'/name/'SKILL.upstream.md').read_text()
    body=src.split('\n---\n',1)[1].lstrip()
    header,body=body.split('\n',1)
    refs=[v for v in videos.values() if name in v['styles']]
    # a style that brings all its own material has no local list to choose from
    local=bool(refs) or any(name in (a['primary'],a['alternate']) for a in assets)
    notes=['## Panduan proyek Vour Content Management','',s['guide'],'',
           ('Baca [LOCAL.md](LOCAL.md) di direktori skill untuk memilih aset dan acuan frame. Gunakan saat sesuai brief. ' if local else '')+
           'Ikuti bahasa rekaman, pilih model multibahasa untuk bahasa Indonesia. Simpan adaptasi di proyek keluaran. Jangan menyertakan watermark atau media referensi sebagai bahan render.','']
    write(folder/'SKILL.md',f"---\nname: {name}\ndescription: {dump(s['description'])}\n---\n\n"+header+'\n\n'+'\n'.join(notes)+body)
    doc=['# '+s['title'],'',s['guide'],'',f'Root proyek `{vcm_root}`. Buka `video-skills/Skills-editing-type/index.html` untuk membandingkan frame.','', '## Acuan opsional']
    for v in refs:
        doc+=['',f"### {v['id']} · {v['title']}",'',v['guide'],'']
        for i,label in v['beats']:
            doc.append(f"- f{i} · {v['metrics'][i][0]:.3f} s · {label}")
            cue=v['cues'].get(str(i))
            if cue and cue['style']==name:
                doc.append("  - Adaptasi · "+cue['tip']+" "+" ".join(f"`{a}`" for a in cue['paths']))
    doc+=['','## Pilihan aset lokal' ,'', 'Pilih maksimal satu fokus per beat. Salin aset pilihan ke folder produksi. Pertahankan rasio dan alfa PNG. Tempatkan tepi potongan tubuh di batas bawah. Periksa latar gelap dan terang. GLB perlu renderer 3D atau prarender. Periksa assets/Models/ATTRIBUTION.md dan sertakan kredit yang berlaku. Gunakan MP4 sesuai fungsi transisi.','']
    for role,label in [('primary','Utama'),('alternate','Alternatif')]:
        doc+=['### '+label,'']
        doc.extend(f"- `{a['path']}` · {a['use']} · {a['info']}" for a in assets if a[role]==name)
    if local:write(folder/'LOCAL.md','\n'.join(doc)+'\n')
    if '--install' in sys.argv:
        for app in ['.claude','.agents']:
            link=Path.home()/app/'skills'/name
            link.parent.mkdir(parents=True,exist_ok=True)
            if link.is_symlink() and 'Edit Video' in str(link.readlink()):link.unlink()
            if not link.exists() and not link.is_symlink():link.symlink_to(folder,target_is_directory=True)
            if link.resolve()!=folder:raise FileExistsError(link)
    print(name,len(refs),'references')
if (root/'tools/page.html').exists():
    payload=dump(dict(videos=videos,styles=styles,assets=assets)).replace('</','<\\/')
    write(root/'index.html',(root/'tools/page.html').read_text().replace('/*DATA*/',payload))
print(len(assets),'assets',sum(len(v['beats']) for v in videos.values()),'bookmarks')
