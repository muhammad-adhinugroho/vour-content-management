"""Create seekable, frame-exact thumbnail atlases, including variable-rate inputs."""
from pathlib import Path
import subprocess,json
base=Path(__file__).resolve().parents[1]
for v in json.loads((base/'analysis/index.json').read_text()):
    source=base.parents[1]/'workspace/references/Talking Head'/v['file']
    dest=base/'analysis'/v['id']
    dest.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',source,'-an','-vf','scale=180:320:flags=area,tile=10x10','-fps_mode','passthrough','-q:v','3','-start_number','0',dest/'%d.jpg'],check=True)
    assert (dest/f"{(v['frames']-1)//100}.jpg").exists()
