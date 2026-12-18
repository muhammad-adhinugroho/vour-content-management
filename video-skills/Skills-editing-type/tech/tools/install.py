"""Build six technology skills from one registry, then register without replacing other skills."""
from pathlib import Path
import json,subprocess as sp,csv,sys
root=Path(__file__).resolve().parents[1]
kit=root.parent
assets=kit.parents[1]/'assets'
profiles=json.loads((root/'profiles.json').read_text())
kinds=set(json.loads(sp.check_output(['node','-e',"require('./kit/tech.js');console.log(JSON.stringify(TechKit.kinds))"],cwd=root)))
used=set()
paths={p.stem:p for p in assets.glob('*/*') if p.suffix in ('.png','.jpg','.glb','.mp4')}
links=[]
rows=[]
for name,p in profiles.items():
    d=root/'skills'/name
    (d/'agents').mkdir(parents=True,exist_ok=True)
    for app in ['.agents','.claude']:
        link=Path.home()/app/'skills'/name
        if link.is_symlink() and 'Edit Video' in str(link.readlink()):link.unlink()
        if (link.exists() or link.is_symlink()) and link.resolve()!=d:raise FileExistsError(link)
        links.append((link,d))
    for base in p['base']:assert (kit/'library'/base/'SKILL.md').is_file()
    components=p['components'].split()
    assert set(components)<=kinds
    used.update(components)
    text=[f"---\nname: {name}\ndescription: {json.dumps(p['description'],ensure_ascii=False)}\n---",f"# {p['label']}",'',
    f"Gunakan alur produksi [{p['base'][0]}]({(kit/'library'/p['base'][0]/'SKILL.md').as_uri()}) untuk proyek baru. Baca SKILL.md gaya pendukung hanya ketika memerlukan teknik tambahannya.",
    'Gaya pendukung · '+', '.join(p['base'][1:]),'',
    '## Proyek','',f'Untuk proyek baru jalankan `python3 "{root}/tools/start.py" {name} "/jalur/proyek-baru"` dengan jalur tujuan baru. Ini menggantikan langkah new dan attach. Lanjutkan penyiapan sumber sesuai mesin utama. Baca tech-assets/BRIEF.md untuk strategi dan gunakan PNG dalam tech-assets sebagai sisipan. Pada proyek lama, ikuti GUIDE.md tanpa membuat ulang proyek.','','## Rencana edit','']
    text.extend(f"{i}. {beat}" for i,beat in enumerate(p['beats'],1))
    text+=['',p['rule'],'','## Komponen dan aset','',f"Baca panduan integrasi di `{root}/GUIDE.md` dan pilih komponen yang sesuai kata pemicu.",'',
           ' · '.join(f'`{k}`' for k in components),'',f"Acuan ritme {', '.join(p['refs'])} di `{kit}/REFERENCES.md`. Jangan gunakan isi video referensi dalam render.",'']
    for k in components:rows.append([name,'motion',k,f'kit/tech.js'])
    for stem in p['assets'].split():
        a=paths[stem]
        text.append(f"- `{a}`")
        rows.append([name,a.suffix[1:],stem,str(a.relative_to(kit.parents[1]))])
    text+=['','## Pemeriksaan akhir','','Pertahankan bahasa, warna kamera dan arahan pengguna. Cocokkan teks dengan ucapan dan bukti. Simpan proyek terpisah dari sumber. Periksa keterbacaan di layar kecil, sinkronisasi dialog, kredit aset dan hasil MP4 sebelum menyerahkan file.']
    (d/'SKILL.md').write_text('\n'.join(text)+'\n')
    (d/'agents/openai.yaml').write_text('interface:\n  display_name: "'+p['label']+'"\n  short_description: "'+p['description'].split('.')[0]+'"\n  default_prompt: "Gunakan $'+name+' untuk mengedit rekaman ini sesuai isi dan bahasa sumber."\n')
assert used==kinds,kinds-used
with (root/'mapping.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['skill','type','name','source']);w.writerows(rows)
(root/'kit/profiles.js').write_text('globalThis.profiles='+json.dumps(profiles,ensure_ascii=False,indent=2)+';\n')
if '--install' in sys.argv:
 for link,d in links:
    link.parent.mkdir(exist_ok=True,parents=True)
    if not link.is_symlink():link.symlink_to(d,target_is_directory=True)
    assert (link/'SKILL.md').samefile(d/'SKILL.md')
print(len(profiles),'skills',len(used),'motions',len(rows),'mappings')
