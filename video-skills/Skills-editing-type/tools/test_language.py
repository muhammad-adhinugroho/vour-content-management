"""Graphite and Lightbox transcribe in the language asked for; "auto" lets the model detect it. The speech model is faked."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os,subprocess,sys,wave
root=Path(__file__).resolve().parents[1]
FAKE='''
import sys,types,runpy
from types import SimpleNamespace as N
class WhisperModel:
    def __init__(self,name,**_): print('model',name)
    def transcribe(self,_,language=None,**k):
        print('asked',language)
        w=N(word='Halo',start=.1,end=.4)
        return [N(start=.1,end=.4,text='Halo',words=[w])],N(language=language or 'id')
sys.modules['faster_whisper']=types.SimpleNamespace(WhisperModel=WhisperModel)
script=sys.argv[1]; sys.argv=sys.argv[1:]
runpy.run_path(script,run_name='__main__')
'''
def transcribe(style,python,args,**env):
    code=subprocess.run([python,'-c',FAKE,str(root/'library'/style/'scripts/words.py'),*args],env={**os.environ,**env},capture_output=True,text=True)
    assert code.returncode==0,code.stderr
    return code.stdout
with TemporaryDirectory() as temp:
    for folder in ['work','raw']:(Path(temp)/folder).mkdir()
    for name in ['work/voice16k.wav','raw/take.mp4']:
        with wave.open(str(Path(temp)/name),'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b'\0\0'*16000)
    for style,var in [('graphite','GRAPHITE_LANG'),('lightbox','LB_LANG')]:
        python=str(Path.home()/f'.{style}/venv/bin/python')
        os.environ.pop(var,None)
        for value,model,asked,found in [(None,'small.en','en','en'),('id','small','id','id'),('auto','small','None','id')]:
            out=transcribe(style,python,[temp],**({var:value} if value else {}))
            assert f'model {model}\n' in out and f'asked {asked}\n' in out and f'language: {found}\n' in out,(style,value,out)
print('language OK')
