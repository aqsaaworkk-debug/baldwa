import cv2, numpy as np, json, sys, subprocess
from PIL import Image, ImageDraw, ImageFont
MASTER='C:/Users/USER/Downloads/Drone_shot_of_hotel_construction_c60e3202_1080p.mp4'
SITE='../../public/videos/hero-mobile.mp4'
FF='C:/Users/USER/AppData/Local/CapCut/Apps/9.1.0.3879/ffmpeg.exe'
# the site encode: scrub-friendly (a keyframe every 8 frames, no B-frames), faststart. cq 19 (client, 2026-12-12: "quality too
# degraded" on phones): 95% of the frames' fine detail kept, 15.8 MB; cq 25 (7.2 MB, the first version) kept 86%
ENC=['-c:v','h264_nvenc','-preset','p7','-tune','hq','-multipass','2','-spatial-aq','1','-rc','vbr','-cq','19','-b:v','11M','-maxrate','15M','-bufsize','30M','-g','8','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart']
CFG=dict(
  text='NISHIT', font='C:/Windows/Fonts/arialbd.ttf', track_em=0.14,
  ref=100, anchor=(554.5,995.0), width=36.0, cap=6.4,   # at the reference frame: text centre, text width, cap height (px)
  sag=0.30,            # how much the ends of the line rise (a latitude on the dome seen from above), x radius
  ink=(70,60,54),      # BGR, the desktop film's slate grey
  alpha=0.88, blur=0.55, first=22, fade=(152,160), samples=5, shutter=0.05,
)
def load(p):
    c=cv2.VideoCapture(p); F=[]
    while True:
        a,f=c.read()
        if not a: break
        F.append(f)
    return F
M=load(MASTER); W=load(SITE); N=len(M)
# --- the mark patch from the site file (blurred-out generator mark), feathered
pm=np.zeros(M[0].shape[:2],np.float32)
x0,x1,y0,y1=842,970,1675,1808   # the generator's mark, blurred in the site file (diff box 856-955 x 1689-1794)
pm[y0:y1,x0:x1]=1; pm=cv2.GaussianBlur(pm,(0,0),5)[...,None]
print('mark patch',x0,x1,y0,y1)
# --- track, smoothed
T=json.load(open('track.json')); T={int(k):v for k,v in T.items()}
ks=sorted(k for k in T if k<=158)
cx=np.array([T[k]['cx'] for k in ks]); cy=np.array([T[k]['cy'] for k in ks]); ls=np.log([T[k]['s'] for k in ks])
def sg(y,win,order=2):
    h=win//2; out=y.copy()
    for i in range(len(y)):
        a,b=max(0,i-h),min(len(y),i+h+1); xs=np.arange(a,b)-i
        out[i]=np.polyval(np.polyfit(xs,y[a:b],min(order,b-a-1)),0)
    return out
raw=(cx.copy(),cy.copy())
cx,cy,ls=sg(cx,5),sg(cy,5),sg(ls,9)
fast=np.array(ks)<36             # the fast drone pull-up: follow every frame's match, unsmoothed
cx[fast],cy[fast]=raw[0][fast],raw[1][fast]
# extrapolate to frames before the first tracked one (helmet entering at the bottom)
k0=ks[0]; v=np.array([cx[1]-cx[0],cy[1]-cy[0],ls[1]-ls[0]])
pre=[k for k in range(CFG['first'],k0)]
ks=pre+ks
cx=np.concatenate([[cx[0]-v[0]*(k0-k) for k in pre],cx]); cy=np.concatenate([[cy[0]-v[1]*(k0-k) for k in pre],cy]); ls=np.concatenate([[ls[0]-v[2]*(k0-k) for k in pre],ls])
def at(t):  # fractional frame -> centre, scale
    return np.interp(t,ks,cx),np.interp(t,ks,cy),np.exp(np.interp(t,ks,ls))
r=CFG['ref']; rcx,rcy,rs=at(r)
off=((CFG['anchor'][0]-rcx)/rs,(CFG['anchor'][1]-rcy)/rs)
# --- text, drawn large
SS=200
font=ImageFont.truetype(CFG['font'],int(SS*1.4))
asc=font.getbbox('H')[1]; cap=font.getbbox('H')[3]-asc
ws=[font.getlength(ch) for ch in CFG['text']]; trk=CFG['track_em']*SS*1.4
tw=int(sum(ws)+trk*(len(ws)-1))+20
img=Image.new('L',(tw,int(cap*1.8)),0); dr=ImageDraw.Draw(img); x=10
for ch,w in zip(CFG['text'],ws):
    dr.text((x,int(cap*0.4)-asc),ch,fill=255,font=font); x+=w+trk
TXT=np.array(img,np.float32)/255
cols=np.nonzero(TXT.max(0)>0.5)[0]; rows=np.nonzero(TXT.max(1)>0.5)[0]
tx0,tx1,ty0,ty1=cols.min(),cols.max()+1,rows.min(),rows.max()+1
TCX,TCY=(tx0+tx1)/2,(ty0+ty1)/2; TW,TH=tx1-tx0,ty1-ty0
def stamp(t, H, Wd, up=3):
    """alpha of the lettering for fractional frame t, as a full-res patch (x0,y0,patch)"""
    c_x,c_y,s=at(t); k=s/rs
    ax,ay=c_x+off[0]*s,c_y+off[1]*s
    width=CFG['width']*k; capp=CFG['cap']*k; R=44.0*k*1.0   # helmet half-width at the reference: ~44 px
    bw,bh=int(width*0.8+6),int(capp*2+R*CFG['sag']*0.4+6)
    X0,Y0=int(ax)-bw,int(ay)-bh
    xs=(np.arange(2*bw*up)+0.5)/up+X0; ys=(np.arange(2*bh*up)+0.5)/up+Y0
    gx,gy=np.meshgrid(xs,ys)
    dx=(gx-ax)/R; dx=np.clip(dx,-0.999,0.999)
    arc=np.arcsin(dx)                         # angle round the dome
    u=arc*R                                    # distance along the surface
    lift=CFG['sag']*R*(1-np.cos(arc))          # the ends of the line rise
    v=(gy-ay)+lift
    shrink=np.cos(arc)**0.5                    # letters a touch shorter towards the sides
    mx=(u/width*TW+TCX).astype(np.float32); my=(v/(capp*shrink)*TH+TCY).astype(np.float32)
    a=cv2.remap(TXT,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
    a=cv2.resize(a,(2*bw,2*bh),interpolation=cv2.INTER_AREA)
    return X0,Y0,a
def frame(i):
    f=M[i].astype(np.float32)
    f=f*(1-pm)+W[i].astype(np.float32)*pm
    if i<CFG['first'] or i>=CFG['fade'][1] or i>ks[-1]: return f
    fa=1.0
    if i>=CFG['fade'][0]: fa=1-(i-CFG['fade'][0])/(CFG['fade'][1]-CFG['fade'][0])
    n=CFG['samples']
    st=[stamp(i+((j+0.5)/n-0.5)*CFG['shutter'],1920,1080) for j in range(n)]
    BX=min(X0 for X0,Y0,a in st); BY=min(Y0 for X0,Y0,a in st)
    acc=np.zeros((max(Y0+a.shape[0] for X0,Y0,a in st)-BY+8,max(X0+a.shape[1] for X0,Y0,a in st)-BX+8),np.float32)
    BX-=4; BY-=4
    for X0,Y0,a in st: acc[Y0-BY:Y0-BY+a.shape[0],X0-BX:X0-BX+a.shape[1]]+=a/n
    a=cv2.GaussianBlur(acc,(0,0),CFG['blur'])*CFG['alpha']*fa
    # clip to the frame
    h,w=a.shape; x0,y0=max(0,BX),max(0,BY); x1,y1=min(1080,BX+w),min(1920,BY+h)
    if x1<=x0 or y1<=y0: return f
    a=a[y0-BY:y1-BY,x0-BX:x1-BX][...,None]
    reg=f[y0:y1,x0:x1]
    L=cv2.cvtColor(np.clip(reg,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)
    L=cv2.GaussianBlur(L,(0,0),1.5)
    shade=np.clip(L/232.0,0.35,1.08)[...,None]
    ink=np.array(CFG['ink'],np.float32)*shade
    f[y0:y1,x0:x1]=reg*(1-a)+ink*a
    return f
if __name__=='__main__':
    if sys.argv[1]=='preview':
        idx=[int(x) for x in sys.argv[2].split(',')]; cr=[]
        for i in idx:
            f=np.clip(frame(i),0,255).astype(np.uint8); c_x,c_y,s=at(i); z=int(70*s)+20
            c=cv2.copyMakeBorder(f,200,200,200,200,cv2.BORDER_CONSTANT)[int(c_y)-z+200:int(c_y)+z+200,int(c_x)-z+200:int(c_x)+z+200]
            c=cv2.resize(c,(300,300),interpolation=cv2.INTER_CUBIC); cv2.putText(c,str(i),(4,18),0,.6,(0,0,255),2); cr.append(c)
        while len(cr)%6: cr.append(np.zeros_like(cr[0]))
        cv2.imwrite('preview.jpg',np.vstack([np.hstack(cr[k:k+6]) for k in range(0,len(cr),6)]))
    else:
        out=sys.argv[2]
        # `lossless`: an FFV1 master of the finished frames, to try encodes from without rendering again
        enc=['-c:v','ffv1','-level','3'] if sys.argv[1]=='lossless' else ENC
        p=subprocess.Popen([FF,'-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','24','-i','-','-an',*enc,out],stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
        for i in range(N):
            p.stdin.write(np.clip(frame(i)+0.5,0,255).astype(np.uint8).tobytes())
        p.stdin.close(); print('ffmpeg exit',p.wait())
