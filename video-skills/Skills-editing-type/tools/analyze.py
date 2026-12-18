from pathlib import Path
import numpy as np, subprocess as sp,json,csv,hashlib
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]; out=root/'analysis'
def capture(*args):return sp.check_output(args)
summary=[]
# Never reassign existing reference IDs when a filename sorts before them.
out.mkdir(exist_ok=True)
index=out/'index.json'
old=json.loads(index.read_text()) if index.exists() else []
src=root.parents[1]/'workspace/references/Talking Head'
files=[src/v['file'] for v in old]
for v,p in zip(old,files):
 if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest()!=v['sha256']:
  raise ValueError('Review reference and bookmarks before replacing '+v['id'])
files+=sorted(set(src.glob('*.mp4'))-set(files))
for k,p in enumerate(files,1):
 id='TH%02d'%k
 pts=np.array([float(f['best_effort_timestamp_time']) for f in json.loads(capture('ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','json',p))['frames']])
 rgb=np.frombuffer(capture('ffmpeg','-loglevel','error','-i',p,'-map','0:v:0','-vf','scale=108:192:flags=area','-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'),np.uint8).reshape(-1,192,108,3)
 audio=np.frombuffer(capture('ffmpeg','-loglevel','error','-i',p,'-vn','-ac','1','-ar','16000','-f','f32le','-'),np.float32)
 assert len(pts)==len(rgb)
 end=pts[-1]+np.median(np.diff(pts));last=None;rows=[]
 for i,(t,tt,f) in enumerate(zip(pts,[*pts[1:],end],rgb)):
  y=f.astype(np.float32);g=y.mean(2);delta=np.abs(y-last).mean(2) if i else g*0;last=y
  wave=audio[round(16000*t):round(16000*tt)]
  rows.append([i,round(t,6),round(float(delta.mean()),2),round(float((delta>40).mean()),3),round(float(g.mean()),1),round(float((g<38).mean()),3),round(float((g>220).mean()),3),round(float(10*np.log10(1e-10+np.mean(wave**2))),1) if len(wave) else -100])
 d=np.array(rows)[:,2];peaks=[]
 for ix in np.argsort(-d):
  if d[ix]<17:break
  if all(abs(pts[ix]-pts[j])>.18 for j in peaks):peaks.append(int(ix))
 peaks.sort()
 with open(out/(id+'.csv'),'w') as file:
  w=csv.writer(file);w.writerow(['frame','pts_s','delta_rgb','changed_fraction','brightness','dark_fraction','light_fraction','audio_rms_dbfs','transition_candidate'])
  for r in rows:w.writerow(r+[int(r[0] in peaks)])
 frames=sorted(set([*np.searchsorted(pts,np.arange(.08,end-.07,1.25)),*peaks, len(pts)-1]))
 def sheet(frames,filename):
  s=Image.new('RGB',(1080,214*((len(frames)+9)//10)),'#161923');draw=ImageDraw.Draw(s)
  for j,i in enumerate(frames):
   x=j%10*108;y=j//10*214;s.paste(Image.fromarray(rgb[i]),(x,y));draw.text((x+1,y+193),f'{pts[i]:.2f}  #{i}',fill='#ffd777' if i in peaks else 'white',font_size=12)
  s.save(out/filename,quality=89)
 sheet(frames,id+'.jpg')
 sheet([min(i+1,len(pts)-1) for i in range(0,len(pts),max(1,len(pts)//29))][:30],id+'-overview.jpg')
 info=dict(id=id,file=p.name,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),frames=len(pts),duration=round(float(end),3),candidates=peaks)
 summary.append(info);print(id,len(pts),end,len(peaks),flush=True)
(out/'index.json').write_text(json.dumps(summary,indent=2))
