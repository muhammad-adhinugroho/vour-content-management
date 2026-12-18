"""Report installation and model setup separately. No user media or logs are sent."""
from pathlib import Path
import datetime,subprocess,time,sys
root=Path(__file__).resolve().parents[1]
logs=root/'analysis/setup'
logs.mkdir(exist_ok=True)
def sync():
    processes=subprocess.check_output(['ps','-axo','command'],text=True).splitlines()
    active=any('for spec in gym-edits/gym' in cmd and 'node ' in cmd for cmd in processes)
    rows=['# Status instalasi', '',datetime.datetime.now().astimezone().isoformat(timespec='seconds'),'','Validasi direktori dipisahkan dari pengunduhan model. Status setup mengikuti keluaran skrip paket.','', '| Skill | Claude + Agents | Setup |','|---|---|---|']
    for line in (root/'profiles/styles.txt').read_text().splitlines():
        n,cli,*_=line.split('|')
        installed=all((Path.home()/app/'skills'/n/'SKILL.md').resolve()==root/'library'/n/'SKILL.md' for app in ('.claude','.agents')) and (root/'library'/n/'SKILL.md').exists()
        files=[Path('/tmp')/(n+'-setup.log'),logs/(n+'.log')]
        if n=='skylight':files.append(Path('/tmp/sky-first.log'))
        files=[p for p in files if p.is_file()]
        log=max(files,key=lambda p:p.stat().st_mtime).read_text(errors='replace') if files else ''
        running=any(f'library/{n}/scripts/{cli}.mjs setup' in cmd and cmd.strip().startswith('node ') for cmd in processes)
        active|=running
        status='Berjalan' if running else 'All set' if 'All set' in log and ' MISSING ' not in log else 'Periksa log' if log else 'Belum diverifikasi'
        test=Path('/tmp')/(n+'-doctor.log')
        if status=='Belum diverifikasi' and active and n in ('amethyst','cortex','eclipse','lightbox'):
            status='Antrean model'
        if test.is_file() and 'All set' in test.read_text() and status!='All set':
            status+=' · doctor OK'
        rows.append(f"| {n} | {'OK' if installed else 'Cek tautan'} | {status} |")
    rows+=['','Model dan aset hanya diperlukan oleh fitur yang memakainya. Periksa ulang dengan `python3 tools/status.py`. Untuk melanjutkan setup yang terputus, jalankan `bash tools/setup.sh nama-skill`.']
    import os
    tmp=root/f'STATUS-{os.getpid()}.tmp'
    tmp.write_text('\n'.join(rows)+'\n')
    tmp.replace(root/'STATUS.md')
    print('\n'.join(rows),flush=True) if '--watch' not in sys.argv else None
    return active
while sync() and '--watch' in sys.argv:
    time.sleep(30)
