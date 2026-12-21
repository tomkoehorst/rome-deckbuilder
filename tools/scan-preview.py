# Snelle voorvertoning van een .bin (RSC1) vanuit 3 kanten, belicht.
import sys, struct, numpy as np
from PIL import Image, ImageDraw
def load(f):
    b=open(f,'rb').read(); n,ni=struct.unpack_from('<II',b,4); sx,sy,sz=struct.unpack_from('<fff',b,12)
    q=np.frombuffer(b,dtype='<i2',count=n*3,offset=24).astype(np.float32).reshape(-1,3)/32767*np.array([sx/2,sy/2,sz/2])
    off=24+n*6; off+= (off%4)
    idx=np.frombuffer(b,dtype='<u2' if n<65536 else '<u4',count=ni,offset=off).reshape(-1,3)
    return q,idx
def view(v,t,ax,S=300):
    if ax=='front': X,Y,Z=v[:,0],v[:,1],v[:,2]
    elif ax=='side': X,Y,Z=v[:,2],v[:,1],-v[:,0]
    else: X,Y,Z=v[:,0],-v[:,2],v[:,1]
    P=np.stack([X,Y,Z],1); tri=P[t]; nrm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); nrm/=np.linalg.norm(nrm,axis=1,keepdims=True)+1e-9
    L=np.array([0.4,0.5,0.75]); L/=np.linalg.norm(L); sh=np.clip(np.abs(nrm@L),0,1)
    order=np.argsort(tri[:,:,2].mean(1))
    mn=P[:,:2].min(0); ext=(P[:,:2].max(0)-mn).max()
    im=Image.new('L',(S,S),30); d=ImageDraw.Draw(im)
    for i in order:
        pts=[((p[0]-mn[0])/ext*(S-10)+5, S-((p[1]-mn[1])/ext*(S-10)+5)) for p in tri[i]]
        d.polygon(pts,fill=int(60+180*sh[i]))
    return im
v,t=load(sys.argv[1]); out=Image.new('L',(900,300))
for i,a in enumerate(['front','side','top']): out.paste(view(v,t,a),(i*300,0))
out.save(sys.argv[2])
