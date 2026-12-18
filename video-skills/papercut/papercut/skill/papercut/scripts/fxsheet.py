import sys, subprocess, os
from PIL import Image, ImageDraw
ref, out, t0, t1 = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
tmp = out + '_tmp'; os.makedirs(tmp, exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t0),'-to',str(t1),'-i',ref,'-vf','crop=1080:608:0:656,scale=540:304',f'{tmp}/%03d.png'],check=True)
fs = sorted(os.listdir(tmp)); n=len(fs); cols=4; rows=(n+cols-1)//cols
sh = Image.new('RGB',(cols*544, rows*308),'gray')
for i,f in enumerate(fs):
    im = Image.open(f'{tmp}/{f}'); ImageDraw.Draw(im).text((4,4), f'{t0+i/30:.3f}', fill=(255,0,255))
    sh.paste(im,((i%cols)*544,(i//cols)*308))
sh.save(out)
for f in fs: os.remove(f'{tmp}/{f}')
os.rmdir(tmp)
