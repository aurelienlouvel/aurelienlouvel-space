# Floute les bords (vignettage) d'une vidéo 6:7 de story card et en sort le poster.
# python3 scripts/vignette-video.py entree.mp4 sortie.mp4 poster.webp (demande ffmpeg et Pillow)
import sys,subprocess
from PIL import Image
i,o,p=sys.argv[1:]
W,H=map(int,subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',i]).decode().strip().split(','))
# Vignette: rounded-rectangle distance to the edges, a bit deeper at the top and
# bottom where the label and the logo sit.
def mask(full,end,p):
    w,h=W//4,H//4; m=Image.new('L',(w,h)); n=3
    def a(x,y):
        dx=abs((x+.5)/w*2-1); dy=abs((y+.5)/h*2-1)
        r=((dx*.90)**n+dy**n)**(1/n); t=min(1,max(0,(r-end)/(full-end))); return round(255*t*t*(3-2*t))
    m.putdata([a(x,y) for y in range(h) for x in range(w)]); m.resize((W,H),Image.BICUBIC).save(p)
mask(.82,.50,'/tmp/m1.png'); mask(.97,.66,'/tmp/m2.png')
fc=(f"[0:v]split=3[s][a][b];"
f"[a]scale=360:420,gblur=sigma=4,scale={W}:{H},format=gbrp[a1];[b]scale=180:210,gblur=sigma=6,scale={W}:{H},format=gbrp[b1];"
"[1:v]format=gray[m1];[2:v]format=gray[m2];[a1][m1]alphamerge[a2];[b1][m2]alphamerge[b2];"
"[s][a2]overlay=shortest=1:format=auto[t];[t][b2]overlay=shortest=1:format=auto,format=yuv420p[o]")
subprocess.check_call(['ffmpeg','-v','error','-y','-i',i,'-loop','1','-i','/tmp/m1.png','-loop','1','-i','/tmp/m2.png','-filter_complex',fc,'-map','[o]','-an','-c:v','libx264','-preset','slow','-crf','22','-movflags','+faststart',o])
subprocess.check_call(['ffmpeg','-v','error','-y','-i',o,'-frames:v','1','-quality','78',p])
