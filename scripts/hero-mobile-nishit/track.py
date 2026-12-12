import cv2, numpy as np, json
m=cv2.VideoCapture('C:/Users/USER/Downloads/Drone_shot_of_hotel_construction_c60e3202_1080p.mp4')
M=[]
while True:
    a,f=m.read()
    if not a: break
    M.append(f)
REF=100
f=M[REF]; hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV)
x,y,w,h=512,958,86,71
pad=6
T=f[y-pad:y+h+pad, x-pad:x+w+pad].copy()
sub=hsv[y-pad:y+h+pad, x-pad:x+w+pad]
TM=((sub[...,1]<60)&(sub[...,2]>140)).astype(np.uint8)
TM=cv2.morphologyEx(TM,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
# fill holes: largest component, convex hull
n,lab,st,cen=cv2.connectedComponentsWithStats(TM); k=1+np.argmax(st[1:,4]); TM=(lab==k).astype(np.uint8)
cnt,_=cv2.findContours(TM,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); TM=np.zeros_like(TM); cv2.drawContours(TM,[cv2.convexHull(cnt[0])],-1,1,-1)
ys,xs=np.nonzero(TM); tb=(xs.min(),ys.min(),xs.max()-xs.min()+1,ys.max()-ys.min()+1)  # helmet box inside template
print('template helmet box',tb, T.shape)
cv2.imwrite('tmpl.png',np.hstack([T,cv2.cvtColor(TM*255,cv2.COLOR_GRAY2BGR)]))
G=lambda im: cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
Tg=G(T)
def match(i,cx,cy,s,ss):
    img=G(M[i]); best=(-2,)
    for sc in ss:
        tw=max(8,int(round(T.shape[1]*sc))); th=max(8,int(round(T.shape[0]*sc)))
        t=cv2.resize(Tg,(tw,th),interpolation=cv2.INTER_AREA); mk=cv2.resize(TM,(tw,th),interpolation=cv2.INTER_NEAREST)
        r=int(max(40,tw*0.9))
        x0,y0=int(max(0,cx-r-tw/2)),int(max(0,cy-r-th/2)); x1,y1=int(min(1080,cx+r+tw/2)),int(min(1920,cy+r+th/2))
        win=img[y0:y1,x0:x1]
        if win.shape[0]<th or win.shape[1]<tw: continue
        res=cv2.matchTemplate(win,t,cv2.TM_CCORR_NORMED,mask=mk)
        res=np.nan_to_num(res,nan=-1,posinf=-1,neginf=-1)
        _,mv,_,ml=cv2.minMaxLoc(res)
        if mv>best[0]: best=(mv,sc,x0+ml[0],y0+ml[1],tw,th)
    return best
track={}
for rng in (range(REF,175),range(REF-1,23,-1)):
    cx=x-pad+T.shape[1]/2; cy=y-pad+T.shape[0]/2; sc=1.0
    if rng.start!=REF: 
        t=track[REF]; cx,cy,sc=t['cx'],t['cy'],t['s']
    for i in rng:
        b=match(i,cx,cy,sc,[sc*k for k in np.linspace(0.9,1.1,9)])
        mv,s2,X,Y,tw,th=b
        hx,hy,hw,hh=[v*s2 for v in tb]
        track[i]=dict(score=float(mv),s=float(s2),cx=float(X+tw/2),cy=float(Y+th/2),hx=float(X+hx),hy=float(Y+hy),hw=float(hw),hh=float(hh))
        cx,cy,sc=track[i]['cx'],track[i]['cy'],s2
json.dump(track,open('track.json','w'))
cr=[]
for i in range(24,175,4):
    t=track[i]; cx=int(t['cx']); cy=int(t['cy']); s=90
    c=cv2.copyMakeBorder(M[i],s,s,s,s,cv2.BORDER_CONSTANT)[cy:cy+2*s, cx:cx+2*s].copy()
    X=int(t['hx']-cx+s); Y=int(t['hy']-cy+s)
    cv2.rectangle(c,(X,Y),(X+int(t['hw']),Y+int(t['hh'])),(0,0,255),1)
    cv2.putText(c,f"{i} {t['hw']:.0f} {t['score']:.2f}",(3,14),0,.45,(0,0,255),1); cr.append(c)
while len(cr)%8: cr.append(np.zeros_like(cr[0]))
cv2.imwrite('crops.jpg',np.vstack([np.hstack(cr[k:k+8]) for k in range(0,len(cr),8)]))
