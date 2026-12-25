# A mountain drawn from numbers: ridges, rain that carves valleys, light, shadow, and a path to the top.
import numpy as np, heapq, json, sys
from PIL import Image, ImageFilter
N=760; EXT=1.7
def noise(seed,f,X,Y):
    r=np.random.default_rng(seed); G=r.uniform(0,2*np.pi,(256,256)); x=X*f+91.3; y=Y*f+37.7
    xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); u=x-xi; v=y-yi; F=lambda t:t*t*t*(t*(t*6-15)+10)
    def g(a,b): A=G[(xi+a)%256,(yi+b)%256]; return np.cos(A)*(u-a)+np.sin(A)*(v-b)
    U,V=F(u),F(v); return (g(0,0)*(1-U)+g(1,0)*U)*(1-V)+(g(0,1)*(1-U)+g(1,1)*U)*V
def blur(a,s):
    r=int(3*s)+1; k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum()
    for ax in (0,1): a=np.apply_along_axis(lambda m:np.convolve(np.pad(m,r,mode='edge'),k,'valid'),ax,a)
    return a
def bil(H,gx,gy):
    gx=np.clip(gx,0,N-1.001); gy=np.clip(gy,0,N-1.001); i=gx.astype(int); j=gy.astype(int); u=gx-i; v=gy-j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
def build(p):
    a=np.linspace(-EXT,EXT,N); X,Y=np.meshgrid(a,a); s=p['seed']
    wx=X+.16*noise(s+1,1.7,X,Y)+.05*noise(s+2,4.1,X,Y); wy=Y+.16*noise(s+3,1.7,X,Y)+.05*noise(s+4,4.1,X,Y)
    H=np.zeros_like(X)
    for (cx,cy,h,r,pw,sx) in p['peaks']:
        d=np.sqrt(((wx-cx)/sx)**2+(wy-cy)**2)/r; ang=np.arctan2(wy-cy,wx-cx)
        spur=1+p['spur']*(np.abs(np.sin(ang*p['arms']/2+p['turn']+.6*noise(s+9,2,X,Y)))*2-1)*np.clip(d*2,0,1)
        H=np.maximum(H,h*np.clip(1-d/spur,0,1)**pw)+0
    if 'flat' in p: c=p['flat']; H=np.where(H>c-.12,c-.12+.12*np.tanh((H-c+.12)/.12),H)            # a table top
    if 'crater' in p: r,dp=p['crater']; d=np.hypot((X-p['peaks'][0][0])/p['peaks'][0][5],Y-p['peaks'][0][1]); H=H-dp*np.clip(1-(d/r)**4,0,1)
    base=H.copy(); amp,f,w=p['rough'],2.6,1.0
    for o in range(p.get('oct',5)):
        n=1-np.abs(noise(s+20+o,f,wx,wy))*2.1; n=np.clip(n,0,1)**2*w; H+=amp*n*(.12+np.clip(base,0,1)**.8); w=np.clip(n*1.5,0.15,1); amp*=.5; f*=2.03
    H+=.02*noise(s+40,1.2,X,Y)
    # rain: drops run down and carve valleys
    r=np.random.default_rng(s)
    for b in range(p.get('rain',7)):
        M=p.get('drops',14000); px=r.uniform(1,N-2,M); py=r.uniform(1,N-2,M); dx=np.zeros(M); dy=np.zeros(M); sed=np.zeros(M); sp=np.ones(M); wa=np.ones(M)
        for t in range(48):
            i=px.astype(int); j=py.astype(int); u=px-i; v=py-j; a0,a1,b0,b1=H[j,i],H[j,i+1],H[j+1,i],H[j+1,i+1]
            gx=(a1-a0)*(1-v)+(b1-b0)*v; gy=(b0-a0)*(1-u)+(b1-a1)*u; h0=(a0*(1-u)+a1*u)*(1-v)+(b0*(1-u)+b1*u)*v
            dx=dx*.25-gx*.75; dy=dy*.25-gy*.75; L=np.hypot(dx,dy)+1e-9; dx/=L; dy/=L
            nx=np.clip(px+dx,1,N-2.01); ny=np.clip(py+dy,1,N-2.01); dh=bil(H,nx,ny)-h0
            cap=np.maximum(-dh,.0004)*sp*wa*5; dep=np.where(dh>0,np.minimum(dh,sed),np.where(sed>cap,(sed-cap)*.25,-np.minimum((cap-sed)*.28,-dh*.6)))
            for (jj,ii,ww) in ((j,i,(1-u)*(1-v)),(j,i+1,u*(1-v)),(j+1,i,(1-u)*v),(j+1,i+1,u*v)): np.add.at(H,(jj,ii),dep*ww*.55)
            sed-=dep; sp=np.sqrt(np.maximum(sp*sp-dh*60,.05)); wa*=.97; px,py=nx,ny
    H=blur(H,p.get('soft',1.8))*p['tall']; front=np.clip((-Y-1.0)/.5,0,1); H=H-front*front*.10; return X,Y,H
class Cam:
    def __init__(c,p,W,Hh): c.W,c.H=W,Hh; c.y,c.z,c.f,c.hor=p['cam']; c.cx=p.get('cx',0)
    def proj(c,x,y,z): d=y-c.y; k=c.f*c.W/d; return c.W/2+(x-c.cx)*k, c.hor*c.H-(z-c.z)*k, d
def shade(p,X,Y,H,W,Hh):
    cell=2*EXT/(N-1); gy,gx=np.gradient(H,cell); n=np.stack([-gx,-gy,np.ones_like(H)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    S=np.array(p['sun'],float); S/=np.linalg.norm(S); lam=np.clip(n@S,0,1)
    sh=np.ones_like(H); jj,ii=np.mgrid[0:N,0:N].astype(float); hxy=np.hypot(S[0],S[1]); 
    for t in np.concatenate([np.arange(2,60,2),np.arange(60,260,6)]):
        h=bil(H,ii+S[0]/hxy*t,jj+S[1]/hxy*t)-(H+t*cell*S[2]/hxy); sh=np.minimum(sh,1-np.clip(h*46/(1+t*.05),0,1))
    sh=blur(sh,1.0); ao=np.clip(1+(H-blur(H,9))*7,.55,1.25)
    C=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
    L=np.clip(lam*1.25,0,1)*sh; L=L[...,None]; mix=lambda a,b,t:a*(1-t)+b*t
    steep=1-n[...,2]; nz=noise(p['seed']+60,14,X,Y)*.5+noise(p['seed']+61,34,X,Y)*.35
    rock=mix(C(p['rockS']),C(p['rockL']),L); rock*= (1+.10*nz[...,None])
    sn=mix(C(p['snowS']),C(p['snowL']),np.clip(L*1.15,0,1)); gr=mix(C(p['grassS']),C(p['grassL']),L)*(1+.12*nz[...,None])
    sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
    top=H.max(); hh=H/top
    ks=sm(p['snow']-.05,p['snow']+.07,hh+nz*.10-np.clip(steep-.30,0,1)*p.get('bare',.8))[...,None]; kg=(1-sm(p['tree']-.12,p['tree']+.12,hh+nz*.16+np.clip(steep-.25,0,1)*.5))[...,None]
    col=mix(mix(rock,gr,kg),sn,ks); col=col*np.clip(ao,0,1.12)[...,None]
    cam=Cam(p,W,Hh); D=np.concatenate([np.linspace(cam.y*0+.25,3.2,900),np.linspace(3.2,cam.y*-1+EXT,900)[1:]]); D=np.linspace(max(.2,-EXT-cam.y+.002),EXT-cam.y-.002,1700)
    img=np.zeros((Hh,W,3)); dep=np.full((Hh,W),np.inf); rows=np.arange(Hh)
    for c in range(W):
        x=(c+.5-W/2)/(cam.f*W)*D+cam.cx; y=cam.y+D; g=(x+EXT)/cell; q=(y+EXT)/cell; h=bil(H,g,q); h=np.where(np.abs(x)<EXT,h,-9)
        sy=cam.hor*Hh-(h-cam.z)*cam.f*W/D; up=np.minimum.accumulate(sy); 
        k=np.searchsorted(-up,-rows.astype(float)); ok=k<len(D); kk=k[ok]; dep[ok,c]=D[kk]; 
        gg=np.clip(g[kk],0,N-1.001); qq=np.clip(q[kk],0,N-1.001); i=gg.astype(int); j=qq.astype(int); u=(gg-i)[:,None]; v=(qq-j)[:,None]
        img[ok,c]=(col[j,i]*(1-u)+col[j,i+1]*u)*(1-v)+(col[j+1,i]*(1-u)+col[j+1,i+1]*u)*v
    return img,dep,cam,n,C
def trail(p,X,Y,H,cam,dep,n):
    st=3; h=H[::st,::st]; x=X[::st,::st]; y=Y[::st,::st]; M=h.shape[0]; cell=2*EXT/(N-1)*st
    sx,sy,d=cam.proj(x,y,h); si=np.clip(sx.astype(int),0,cam.W-1); sj=np.clip(sy.astype(int)-1,0,cam.H-1)
    vis=(dep[sj,si]>d-.035)&(sx>cam.W*.10)&(sx<cam.W*.90); 
    q=max(1,cam.W//195); e=np.where(np.isfinite(dep),dep,99)[::q,::q]; f=e.copy()                        # the edges of ridges, seen against something far behind: stay on the rock face
    for _ in range(9): g=np.pad(f,1,mode='edge'); f=np.maximum.reduce([f,g[1:-1,:-2],g[1:-1,2:],g[:-2,1:-1]])
    lip=np.clip((f-e)/.35,0,1)[np.minimum(sj//q,e.shape[0]-1),np.minimum(si//q,e.shape[1]-1)]
    face=np.clip(-n[::st,::st,1],0,1); pen=np.where(vis,1,9)+np.clip(.25-face,0,1)*6+lip*p.get('lip',5)
    top=np.unravel_index(np.argmax(h-p.get('mid',0)*np.abs(x-p['peaks'][0][0])-(9*(~vis) if p.get('mid') else 0)),h.shape); bx,by=p['start']; s=(int((by+EXT)/cell),int((bx+EXT)/cell))
    dist=np.full((M,M),1e18); prev={}; dist[s]=0; q=[(0,s)]; nb=[(a,b) for a in range(-2,3) for b in range(-2,3) if (a,b)!=(0,0) and np.gcd(a,b)==1]
    while q:
        c,u=heapq.heappop(q)
        if u==top: break
        if c>dist[u]: continue
        for a,b in nb:
            v=(u[0]+a,u[1]+b)
            if not(0<=v[0]<M and 0<=v[1]<M): continue
            l=np.hypot(a,b)*cell; g=(h[v]-h[u])/l; w=l*(1+p['steep']*max(0,abs(g)-p['grade'])**1.5+ (6 if g<0 else 0))*pen[v]
            if c+w<dist[v]: dist[v]=c+w; prev[v]=u; heapq.heappush(q,(c+w,v))
    P=[top]
    while P[-1]!=s: P.append(prev[P[-1]])
    P=np.array(P[::-1],float); r=9; k=np.exp(-np.arange(-r,r+1)**2/(2*3.2**2)); k/=k.sum()   # one calm line
    Q=np.stack([np.convolve(np.concatenate([2*P[0,i]-P[r:0:-1,i],P[:,i],2*P[-1,i]-P[-2:-r-2:-1,i]]),k,'valid') for i in (0,1)],1); Q[0],Q[-1]=P[0],P[-1]; P=np.clip(Q,0,M-1.01)
    xx=P[:,1]*cell-EXT; yy=P[:,0]*cell-EXT; hh=bil(H,P[:,1]*st,P[:,0]*st); a,b,d=cam.proj(xx,yy,hh); hh=np.maximum.accumulate(hh)
    return [[round(float(u)/cam.W*390,1),round(float(v)/cam.H*844,1),round(float(t/hh[-1]),4),float(w)] for u,v,t,w in zip(a,b,hh,d)]
