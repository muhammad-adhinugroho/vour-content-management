"""Every style that listens to a voice transcribes in the language asked for or detects it, and passes the user's
own terms (SPEECH_TERMS) to the speech model. The speech models are faked."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json,os,shutil,subprocess,sys,wave
root=Path(__file__).resolve().parents[1]
FAKE='''
import sys,types,runpy
from types import SimpleNamespace as N
WORDS=[N(word=w,start=a,end=b) for w,a,b in [(' Halo',.1,.4),(' Next',.5,.7),('.js',.7,.9)]]
class WhisperModel:
    def __init__(self,name,**_): print('model',name)
    def transcribe(self,_,language=None,hotwords=None,**k):
        print('asked',language); print('terms',hotwords)
        return [N(start=.1,end=.9,text=' Halo Next.js',words=WORDS)],N(language=language or 'id')
sys.modules['faster_whisper']=types.SimpleNamespace(WhisperModel=WhisperModel)
script=sys.argv[1]; sys.argv=sys.argv[1:]
'''
RUN="runpy.run_path(script,run_name='__main__')"
# Skylight's cut and breakdown need a whole episode: call the function both use
SKYLIGHT="import json; sys.path.insert(0,script); from common import transcribe; json.dump(transcribe(sys.argv[1])[0],open(sys.argv[2],'w'))"
TERMS='Claude Code, Next.js'
for name in ['GRAPHITE_LANG','LB_LANG','EDIT_LANG','SPEECH_TERMS']: os.environ.pop(name,None)

def run(python,code,args,**env):
    done=subprocess.run([python,'-c',FAKE+code,*args],env={**os.environ,**env},capture_output=True,text=True)
    assert done.returncode==0,done.stderr
    return done.stdout.splitlines()

def whole_names(temp,style):
    """Whisper splits "Next.js" in two: a caption would show "Next .js"."""
    made=Path(temp)/'work'/('take_words.json' if style=='lightbox' else 'words.json'); words=json.loads(made.read_text()); made.unlink()
    words=words if isinstance(words,list) else words['words']
    assert [w['w'] for w in words]==['Halo','Next.js'] and words[1]['e']==.9,(style,words)

def silence(path):
    with wave.open(str(path),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b'\0\0'*16000)

with TemporaryDirectory() as temp:
    for folder in ['work','raw']:(Path(temp)/folder).mkdir()
    for name in ['work/voice16k.wav','raw/take.mp4']: silence(Path(temp)/name)
    python={s:str(Path.home()/f'.{s}/venv/bin/python') for s in ['graphite','lightbox']}
    library=root/'library'
    for style,var,py,code,args in [
        ('graphite','GRAPHITE_LANG',python['graphite'],RUN,[str(library/'graphite/scripts/words.py'),temp]),
        ('lightbox','LB_LANG',python['lightbox'],RUN,[str(library/'lightbox/scripts/words.py'),temp]),
        ('skylight','EDIT_LANG',python['lightbox'],SKYLIGHT,[str(library/'skylight/scripts'),f'{temp}/work/voice16k.wav',f'{temp}/work/words.json']),
    ]:
        for value,model,asked in [(None,'small.en','en'),('id','small','id'),('auto','small','None')]:
            out=run(py,code,args,**({var:value} if value else {}))
            assert f'model {model}' in out and f'asked {asked}' in out and 'terms None' in out,(style,value,out)
        assert f'terms {TERMS}' in run(py,code,args,SPEECH_TERMS=TERMS),style
        whole_names(temp,style)
    papercut=[str(root.parent/'papercut/papercut/skill/papercut/scripts/transcribe.py'),f'{temp}/work/voice16k.wav',f'{temp}/work/words.json']
    out=run(python['graphite'],RUN,papercut,SPEECH_TERMS=TERMS)
    assert 'asked None' in out and f'terms {TERMS}' in out,out
    whole_names(temp,'papercut')

# Vour Editor and Faceless Reel: Parakeet (through HyperFrames) hears European languages only and turns the rest into
# nonsense, so faster-whisper, borrowed from the Graphite or Lightbox install, names the language and hears the rest.
NPX='''#!/bin/sh
echo "hyperframes $*" >> "$LOG"
printf '[{"text":"Hello","start":0.1,"end":0.4}]' > "$LOG.json"
echo '{"engine":"parakeet","transcriptPath":"'"$LOG.json"'"}'
'''
WHISPER='''
import os,sys,types,runpy
from types import SimpleNamespace as N
def log(*a): print(*a,file=open(os.environ['LOG'],'a'))
class WhisperModel:
    def __init__(self,name,**k):
        if not os.environ['HEARD']: raise RuntimeError('model is not on this computer')
        assert k['local_files_only']; log('whisper',name)
    def detect_language(self,*_,**k): return os.environ['HEARD'],.97,[]
    def transcribe(self,_,language=None,hotwords=None,**k):
        log('asked',language,'terms',hotwords)
        return [N(words=[N(word=' Next',start=.1,end=.4),N(word='.js',start=.4,end=.6)])],N(language=language)
sys.modules['faster_whisper']=types.SimpleNamespace(WhisperModel=WhisperModel)
sys.argv=sys.argv[1:]; runpy.run_path(sys.argv[0],run_name='__main__')
'''
def vour_editor(*args,heard='id',installed=True,**env):
    with TemporaryDirectory() as temp:
        temp=Path(temp); bin=temp/'bin'; bin.mkdir()
        (bin/'npx').write_text(NPX); (bin/'npx').chmod(0o755)
        if installed:
            venv=temp/'.lightbox/venv'; (venv/'lib/python3.12/site-packages/faster_whisper').mkdir(parents=True); (venv/'bin').mkdir()
            (temp/'fake.py').write_text(WHISPER)
            (venv/'bin/python').write_text(f'#!/bin/sh\n[ "$1" = -I ] && shift\nexec "{Path.home()}/.lightbox/venv/bin/python" "{temp}/fake.py" "$@"\n'); (venv/'bin/python').chmod(0o755)
        silence(temp/'vo.wav')
        path=os.pathsep.join([str(bin),str(Path(shutil.which('ffmpeg')).parent),'/usr/bin','/bin'])
        done=subprocess.run([str(Path.home()/'.cache/vour-editor/venv/bin/python'),str(root.parent/'VourEditor/skill/vour-editor/scripts/transcribe.py'),str(temp),'--src',str(temp/'vo.wav'),*args],
            env={**os.environ,'HOME':str(temp),'PATH':path,'LOG':str(temp/'log'),'HEARD':heard,**env},capture_output=True,text=True)
        assert done.returncode==0,done.stderr
        read=lambda f:json.loads((temp/'work/tx'/f).read_text())
        return (temp/'log').read_text(),read('lang.json'),' '.join(w['w'] for w in read('words.json')),done.stdout

log,lang,words,out=vour_editor(SPEECH_TERMS=TERMS)
assert log==f'whisper small\nasked id terms {TERMS}\n' and lang=={'language':'id','source':'detected'} and words=='Next.js',(log,lang,words)
log,lang,words,out=vour_editor(heard='en')
assert 'hyperframes' in log and '--language en' in log and 'asked' not in log and lang['source']=='detected' and words=='Hello',(log,lang)
log,lang,words,out=vour_editor('--language','id',heard='en')
assert 'asked id terms None' in log and 'hyperframes' not in log and lang=={'language':'id','source':'forced'},(log,lang)
log,lang,words,out=vour_editor('--language','fr')
assert log.startswith('hyperframes') and '--language fr' in log and lang['source']=='forced',(log,lang)
for missing in [dict(installed=False),dict(heard='')]:
    log,lang,words,out=vour_editor(**missing)
    assert '--language' not in log and words=='Hello' and 'CHECK language' in out,(log,out)

# Long takes are heard in 20 s windows that overlap by 2 s and disagree on word times by up to 0.3 s (from two real takes).
JOIN='''
import sys; sys.path.insert(0,sys.argv[1]); from transcribe import join
a=[('kalian',18.36,18.66),('mau',18.66,18.81),('buat',18.81,19.01),('apa',19.01,19.16),('nih',19.16,19.31),('guys?',19.31,19.71)]
b=[('Ini',18.0,18.14),('kalian',18.72,18.99),('mau',18.99,19.12),('buat',19.13,19.3),('apa',19.33,19.46),('nih',19.46,19.6),('guys?',19.6,20.0),('Coba',20.0,20.22)]
c=[('like',18.64,18.8),('you',18.8,18.96),('thought',18.96,19.12),('it',19.12,19.2)]
d=[('you',18.88,19.04),('thought',19.04,19.28),('it',19.28,19.36),('was',19.36,19.52)]
early=[(w,s-.4,e-.4) for w,s,e in d]
for x,y in [(a,b),(c,d),(c,early),([('satu',18.5,18.7),('dua',19.2,19.4)],[('tiga',18.6,18.8),('empat',19.3,19.5)]),([],d)]:
    out=join(x,y,18.0); assert [s for _,s,_ in out]==sorted(s for _,s,_ in out),out
    print(' '.join(w for w,_,_ in out))
'''
python=Path.home()/'.cache/vour-editor/venv/bin/python'
done=subprocess.run([str(python),'-c',JOIN,str(root.parent/'VourEditor/skill/vour-editor/scripts')],capture_output=True,text=True)
assert done.stdout.splitlines()==['kalian mau buat apa nih guys? Coba','like you thought it was','like you thought it was','satu empat','you thought it was'],done.stdout+done.stderr
print('language OK')
