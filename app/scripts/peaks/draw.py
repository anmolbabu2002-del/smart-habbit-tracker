# Draws the mountains of Climb: python3 draw.py <out dir> <width> [id ...]   (needs numpy and Pillow)
# Each one: <id>.webp, and <id>.json with its colours and the path to the top in a 390 x 844 picture.
# In the app: src/climb/art (python3 draw.py ../../src/climb/art 1080)
import heapq,sys,json,os; from terrain import *
SIDE=[(-.70,.5,.60,.85,1.25,1.1),(.80,.4,.52,.8,1.25,1.1)]
BASE=dict(tall=1.45,spur=.30,arms=5,turn=.4,rough=.125,rain=5,soft=1.0,oct=6,start=(.1,-1.0),steep=26,grade=.34,cam=(-3.3,.95,1.95,.60),sun=(-.85,-.30,.62),snow=.76,tree=.50)
EAST=dict(sun=(.88,-.28,.5))
S=lambda h,k: [(x*1.0,y,a*k,r,p,s) for x,y,a,r,p,s in SIDE]
M={
'sugarloaf':dict(way=3,seed=3,peaks=[(.0,.2,.92,.62,.42,.92),(-.85,.55,.40,.6,.6,1.3),(.80,.35,.30,.6,.6,1.3)],spur=.05,rough=.035,rain=2,mid=.8,tall=1.38,snow=2,tree=.40,cam=(-3.3,.72,1.95,.58),steep=8,
  rock='#7d8fa8 #f3dcc2',grass='#2f7d6c #9fd28c',sky='#8ecbe8 #c8e8ee #fdf1da #ffe6c4',mist='#f3efe0',sunat=(.76,.20,'#fff6dc'),far='#a9cfd8 #8fbfca'),
'table':dict(way=8,seed=9,peaks=[(.0,.45,1.75,.95,.80,1.25),(-1.25,.35,.80,.62,1.1,.8),(1.3,.55,.62,.6,1.2,.8)],flat=.86,mid=.5,spur=.10,arms=9,rough=.038,tall=1.42,snow=2,tree=.60,cam=(-3.3,.78,1.95,.60),steep=14,**EAST,
  rock='#6f83ad #f6dcc4',grass='#3d8478 #b5d79a',sky='#6fb2e8 #a9d6f3 #e4f2f2 #fdf0d8',mist='#eff0e4',sunat=(.80,.16,'#fffaf0'),far='#a8c6e2 #8fb4d6'),
'nevis':dict(way=2,seed=22,peaks=[(.05,.2,.96,1.35,.95,1.15),*S(0,1.0)],spur=.24,rough=.10,tall=1.4,snow=2,tree=.78,cam=(-3.3,.88,1.95,.60),
  rock='#76809c #e6d6cc',grass='#4d7f6d #bcd28f',sky='#86b2dc #b9d3e6 #ece8e2 #fbe0cc',mist='#eee8e2',sunat=(.24,.22,'#fff2e2'),far='#b3bfd2 #9daec6'),
'kosciuszko':dict(way=6,seed=71,peaks=[(.04,.2,1.08,1.3,1.4,1.0),*SIDE],
  rock='#5f719f #efd6bd',ice='#b4c8ec #fffaf2',grass='#3f7a72 #a8d18c',sky='#7fb4e6 #b9d9f0 #fbe9d4 #ffe3c2',mist='#f6ead9',sunat=(.22,.17,'#fff3d6'),far='#b7cbe4 #a3bcdc'),
'olympus':dict(way=13,seed=46,peaks=[(-.06,.2,1.0,1.2,1.25,.95),(.34,.28,.86,.9,1.25,1.0),(-.72,.5,.62,.85,1.25,1.1),(.95,.5,.48,.8,1.25,1.1)],snow=1.05,tree=.34,**EAST,
  rock='#8478a8 #ffd9ae',ice='#c8c4e8 #fff6e6',grass='#5a7f7c #cfcf86',sky='#86aee0 #cfd6e6 #ffdcb4 #ffc890',mist='#fbe3c6',sunat=(.78,.30,'#fff0c4'),far='#c4bcd6 #aeaccf'),
'fuji':dict(way=6,seed=14,peaks=[(.0,.2,1.22,1.55,1.75,1.05)],crater=(.075,.10),spur=.06,arms=9,rough=.045,rain=4,snow=.56,bare=.15,tree=.20,cam=(-3.3,.92,1.95,.60),steep=14,
  rock='#66659c #d9b3c0',ice='#b9bdec #fff4f0',grass='#4f7f8c #a9c8a8',sky='#8fa6de #d4bfe4 #ffcfd0 #ffe0c8',mist='#fbdfda',sunat=(.22,.26,'#fff0e0'),far='#c2b4da #aaa4d2',cloud=(.34,.45,'#fff3ee','#cdb8dc'),
  views=[dict(rock='#64709f #a9b0d0',ice='#a9b5de #e6ebfa',grass='#54748f #93b0bf',sky='#7f95c8 #a9b9de #c9d2ea #dbdff0',mist='#d5dcee',sunat=(.22,.30,'#e9e6f4'),far='#a9b6d8 #93a3cd',haze=.62,veil=.10,low=.58,cloud=None),
         dict(rock='#77609a #e8bda6',ice='#c3b3e2 #fff1d8',grass='#5d7f8c #cfc79a',sky='#7d9ede #c9c3e6 #ffd3b0 #ffe2a8',mist='#ffe6c4',sunat=(.17,.47,'#fff3cf'),disc=(.17,.474,.042),far='#d9b4c4 #c39fc2',haze=.24,low=.80,cloud=(.56,1,'#fff4de','#c9a3c6'))]),
'blanc':dict(way=13,seed=83,peaks=[(.02,.2,1.10,1.35,1.10,1.1),(-.62,.45,.78,.9,1.2,1.0),(.74,.4,.70,.85,1.2,1.0)],rough=.11,snow=.44,bare=.55,tree=.12,sun=(-.8,-.34,.66),
  rock='#5a6c9c #dfcdc4',ice='#a4bdec #ffffff',grass='#3e7080 #98c0a4',sky='#4f8fdc #8fc0f0 #d8ebf8 #f4f2ea',mist='#e8f0f6',sunat=(.20,.15,'#ffffff'),far='#a4c0e6 #8aaedc'),
'kilimanjaro':dict(way=2,seed=37,peaks=[(.0,.25,1.35,1.5,1.05,1.45),(-1.05,.4,.70,.6,1.3,1.0)],flat=1.06,mid=.4,spur=.10,arms=9,rough=.05,snow=.72,bare=.25,tree=.30,cam=(-3.3,.86,1.95,.60),steep=14,**EAST,
  rock='#7a5c86 #f2b486',ice='#c4b4e0 #fff4e2',grass='#6c6a60 #d8b86a',sky='#9db0e2 #e2b6c4 #ffbe86 #ffd99a',mist='#f8cf9e',sunat=(.76,.34,'#fff0b8'),far='#c89cac #b08aa8'),
'aconcagua':dict(way=23,seed=101,peaks=[(.05,.2,1.12,1.25,1.25,1.1),(-.60,.42,.78,.8,1.2,1.0),(.70,.45,.74,.8,1.2,1.0)],snow=.72,bare=.9,tree=-.2,
  rock='#7a6486 #f4c79c',ice='#b8bce4 #fff7ea',grass='#7a6486 #d8a87e',sky='#74b8cc #a4d0d0 #e8dcb8 #f8d09c',mist='#efd8b4',sunat=(.20,.28,'#fff4cc'),far='#a8b4b4 #8ea2ac'),
'annapurna':dict(way=26,seed=64,tall=1.5,peaks=[(-.08,.2,1.10,1.2,1.3,.95),(.42,.3,.92,.85,1.25,.9),(-.72,.5,.72,.8,1.2,1.0),(.95,.5,.6,.8,1.2,1.0)],snow=.42,bare=.7,tree=.05,cam=(-3.3,1.0,1.85,.60),dark=1,
  rock='#5c4f8c #f4a8a8',ice='#a894d8 #ffe6dc',grass='#4c4880 #a884b4',sky='#3a3478 #8a5ca4 #e88ca0 #ffc0a0',mist='#dca4b4',sunat=(.18,.38,'#ffdcc0'),far='#a07cb0 #8468a4'),
'k2':dict(way=6,seed=8,tall=1.55,peaks=[(.0,.2,1.16,1.2,1.12,.92),(-.74,.5,.60,.8,1.2,1.0),(.80,.5,.56,.8,1.2,1.0)],spur=.30,arms=4,snow=.36,bare=.8,tree=-.2,cam=(-3.3,1.02,1.85,.60),sun=(-.75,-.40,.55),dark=1,stars=70,
  rock='#26346e #8fa8e0',ice='#5c78c0 #eef4ff',grass='#26346e #6f88c8',sky='#0e1a4c #1f3a80 #4a74b8 #9cc0e0',mist='#88a8d0',sunat=(.22,.16,'#dce8ff'),far='#4868a8 #3a5898'),
'everest':dict(way=2,seed=57,tall=1.5,peaks=[(0,.2,1.12,1.25,1.35,.9),(-.66,.5,.66,.8,1.2,1.0),(.76,.45,.6,.8,1.2,1.0)],spur=.32,turn=1.1,rough=.13,cam=(-3.3,1.0,1.85,.60),start=(0,-1.0),grade=.36,snow=.44,tree=.10,**EAST,dark=1,
  rock='#565a9c #f3b49c',ice='#98a6e6 #fff0e2',grass='#474f88 #9a90c2',sky='#2f3a78 #6a63a8 #e59a94 #ffd0a0',mist='#d9a9b4',sunat=(.80,.40,'#ffe0b0'),far='#8f86bd #7a76b2'),
'maunakea':dict(way=3,seed=29,peaks=[(.0,.2,1.12,1.7,1.10,1.35)],spur=.12,arms=7,rough=.06,snow=.88,bare=.3,tree=.34,cam=(-3.3,.86,1.95,.60),steep=14,dark=1,stars=130,**EAST,
  rock='#34386c #9c94c4',ice='#8c9cd8 #fdf4ff',grass='#1f4a66 #5fa09c',sky='#0c1440 #2a2f74 #5c5aa4 #c08cb0',mist='#8c84b8',sunat=(.78,.42,'#f4c4c8'),far='#5a589c #484a8c'),
'pavonis':dict(way=3,seed=52,peaks=[(.0,.25,1.05,1.7,.85,1.4)],crater=(.20,.16),mid=.3,spur=.10,arms=11,rough=.045,snow=2,tree=-1,cam=(-3.3,.80,1.95,.60),steep=12,
  rock='#8c5464 #f8b48c',ice='#ffffff #ffffff',grass='#8c5464 #f8b48c',sky='#d8a48c #ecc4a0 #f8dcb8 #fce8cc',mist='#f4d2ae',sunat=(.24,.18,'#fffaf0'),far='#dcac94 #cc9484'),
'ascraeus':dict(way=6,seed=77,peaks=[(.0,.2,1.18,1.6,1.05,1.2),(.95,.5,.5,.8,1.2,1.0)],crater=(.13,.14),mid=.3,spur=.16,arms=9,rough=.07,snow=2,tree=-1,cam=(-3.3,.92,1.95,.60),steep=14,dark=1,stars=40,**EAST,
  rock='#5c3c5c #e89474',ice='#ffffff #ffffff',grass='#5c3c5c #d08070',sky='#4c3c5c #8c6470 #b89aa4 #9cc4e0',mist='#c09aa0',sunat=(.76,.42,'#d4f0ff'),far='#94707c #805c70'),
'mons':dict(way=2,seed=95,peaks=[(.0,.2,1.24,1.75,1.0,1.25)],crater=(.15,.16),mid=.3,spur=.14,arms=11,rough=.05,snow=2,tree=-1,cam=(-3.3,.94,1.95,.60),steep=14,dark=1,stars=170,
  rock='#4a2c54 #d88a78',ice='#ffffff #ffffff',grass='#4a2c54 #c87064',sky='#140e30 #38204c #7c3c5c #dc8468',mist='#b46c68',sunat=(.22,.40,'#ffd0a0'),far='#7c4460 #683854'),
}
C=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def line(seed,W,amp,f):
    r=np.random.default_rng(seed); y=np.zeros(W); x=np.arange(W)/W; a=amp
    for o in range(6): n=int(f)+3; v=r.uniform(-1,1,n); y+=a*np.interp(x*(n-1),np.arange(n),v); a*=.5; f*=2
    return y
def clouds(p,cam,dep):
    """A sea of clouds at a height, seen from above: round tops with light on one side. It lies around the mountain, in front of
    its foot and behind its sides. cloud=(height, how closed it is 0..1, lit colour, shadow colour). Colour and cover per pixel"""
    z,full,hi,lo=p['cloud']; Hh,W=dep.shape; fw=cam.f*W; sun=-1 if p['sun'][0]<0 else 1; D=np.geomspace(.35,40,1100); x=((np.arange(W)+.5-W/2)/fw)[:,None]*D[None]; y=np.broadcast_to(D[None],x.shape)
    foot=D*np.gradient(np.log(D))+D*D/(fw*max(.12,cam.z-z))      # far away, small billows melt together
    def F(x,y,soft=1): return sum(a*np.abs(noise(p['seed']+80+i,f,x,y))*np.exp(-(foot*f*1.6)**2)+a*.2*(1-np.exp(-(foot*f*1.6)**2)) for i,(f,a) in enumerate(((.55,.70),(1.15,.55),(2.4,.30),(5,.15),(10.5,.075),(22,.035))[:6 if soft else 4]))
    b=F(x,y*.9); h=z+(b-.34)*.42*np.clip(1.2-D/60,.3,1); e=.035; dx=(F(x+e,y*.9)-F(x-e,y*.9))/(2*e)*.42; dy=(F(x,y*.9+e)-F(x,y*.9-e))/(2*e)*.42; nn=1/np.sqrt(1+dx*dx+dy*dy)
    lit=np.clip(.30+.62*(-dx*sun*.8+dy*.35+.45)*nn+(b-.34)*1.15,0,1); den=np.ones_like(b) if full>=1 else sm(.52-full*.6,.80-full*.6,b)
    sy=cam.hor*Hh-(h-cam.z)*fw/D; up=np.minimum.accumulate(sy,1); col=np.tile(C(p['mist']),(Hh,W,1)); a=np.zeros((Hh,W)); rows=-np.arange(Hh).astype(float); far=np.clip((D-2.2)/16,0,1)**.7*.7; c0,c1,m=C(lo),C(hi),C(p['mist']); dd=np.where(np.isfinite(dep),dep,99)
    for c in range(W):
        k=np.searchsorted(-up[c],rows); ok=k<len(D); k=k[ok]; l=lit[c][k][:,None]; f=far[k][:,None]; col[ok,c]=(c0*(1-l)+c1*l)*(1-f)+m*f; a[ok,c]=den[c][k]*np.clip((dd[ok,c]-D[k])/.14+.2,0,1)
    return col,a
def paint(p,img,dep,cam=None):
    """Sky, sun, far ridges and a sea of mist around the mountain"""
    Hh,W=dep.shape; s=W/390; al=np.isfinite(dep).astype(float); fr=np.where(al>0,np.clip((np.where(al>0,dep,0)-2.4)/2.6,0,1),1); mk=C(p['mist']); sky=[C(c) for c in p['sky'].split()]; sx,sy,sc=p['sunat']
    yy=np.linspace(0,1,Hh)[:,None]; o=np.stack([np.interp(yy[:,0],[0,.25,.50,.66],[c[i] for c in sky]) for i in range(3)],-1)[:,None,:].repeat(W,1)
    Y,X=np.mgrid[0:Hh,0:W]; r=np.random.default_rng(p['seed'])
    if p.get('stars'):
        for _ in range(p['stars']):
            x,y=r.uniform(0,W),r.uniform(0,.44)*Hh; q=r.uniform(.45,1.0)*s; a=r.uniform(.3,.85)*(1-y/Hh/.46); x0,y0=int(x),int(y); g=slice(max(0,y0-6),y0+7),slice(max(0,x0-6),x0+7); o[g]+=((1-o[g])*(a*np.exp(-((X[g]-x)**2+(Y[g]-y)**2)/(q*q)))[...,None])
    d=np.hypot(X/W-sx,(Y/Hh-sy)*Hh/W); g=(np.exp(-(d/.42)**1.3)*(.55 if p.get('dark') else .75))[...,None]; o=o*(1-g)+C(sc)*g
    if p.get('disc'): x,y,q=p['disc']; d=np.hypot(X/W-x,(Y/Hh-y)*Hh/W); g=(np.clip((q-d)/(.10*q)+.5,0,1)*.95)[...,None]; o=o*(1-g)+C('#fffaf0')*g; g=(np.exp(-(d/(q*3.4))**1.2)*.55)[...,None]; o=o*(1-g)+C('#fff1cf')*g
    for i,(b,am,k) in enumerate(((.50,.030,.55),(.565,.035,.75))):
        l=(b+line(7+i+p['seed'],W,am,4))*Hh; m=np.clip((Y-l)/1.5+.5,0,1)[...,None]; dn=np.clip((Y-l)/(Hh*.13),0,1)[...,None]; o=o*(1-m*k)+(C(p['far'].split()[i])*(1-dn)+mk*dn)*m*k
    a=np.asarray(Image.fromarray((al*255).astype('u1')).filter(ImageFilter.GaussianBlur(.6*s)))/255.; h=np.clip(fr*p.get('haze',.42)+p.get('veil',0),0,.8)[...,None]; a=(a*al)[...,None]; o=o*(1-a)+(img*(1-h)+mk*h)*a
    r=np.random.default_rng(3); wob=(line(41,W,.018,3)+line(42,W,.008,6))[None,:]; mm=np.zeros((Hh,W))
    for _ in range(9):
        cx,cy,rx,ry=r.uniform(-.1,1.1)*W,r.uniform(.70,.80)*Hh,r.uniform(.3,.6)*W,r.uniform(.012,.024)*Hh; mm=1-(1-mm)*(1-.26*np.exp(-((X-cx)/rx)**2-((Y-cy)/ry)**2))
    mm=(1-(1-mm)*(1-sm(p.get('low',.66),.885,yy+wob)))[...,None]; o=o*(1-mm)+mk*mm
    if p.get('cloud'): c,a=clouds(p,cam,dep); a=np.asarray(Image.fromarray((a*255).astype('u1')).filter(ImageFilter.GaussianBlur(.5*s)))/255.; o=o*(1-a[...,None])+c*a[...,None]
    return Image.fromarray((np.clip(o+np.random.default_rng(1).uniform(-.5,.5,o.shape)*1.4/255,0,1)*255).astype('u1'))
def path(p,G,img,dep):
    """A real route, not a straight line: up a wall, along a ledge that bends into every gully and out around every rib, down a
    little and up again, round to the other side. Evenly spaced points: x, y, how lit the rock is (0 to 1), how near it is"""
    h,cell,U,V,D,pen,top=[G[k] for k in 'h cell u v d pen top'.split()]; M=h.shape[0]; K=dep.shape[1]/390; on=np.isfinite(dep); rng=np.random.default_rng(p.get('way',p['seed'])); lum=img@np.array([.3,.59,.11]); tx,ty=U[top],V[top]
    snap=lambda x,y:np.unravel_index(np.argmin(np.hypot(U-x,V-y)+pen*9),h.shape); s=snap(p.get('foot',195+rng.uniform(-70,70)),645); fx,fy=U[s],V[s]; span=fy-ty; turns=p.get('turns',int(rng.choice([2,3,3,4])))
    lv=np.cumsum(rng.uniform(.55,1.5,turns+1)); lv=lv/lv[-1]*.9; side=int(rng.choice([-1,1])); W=[(s,0)]; x=fx
    for i in range(turns):   # up a wall to a ledge, along it, to the foot of the next wall
        y=fy-span*lv[i]; row=np.where(on[int(y*K)])[0]/K; mid=fx+(tx-fx)*lv[i]; a,b=max(row[0]+22,32),min(row[-1]-22,358); half=min((b-a)/2,150)*(1-.3*lv[i])
        x=float(np.clip(x+rng.uniform(-34,34),a,b)); to=float(np.clip(mid+side*half*rng.uniform(.3,1.1),max(a,mid-half),min(b,mid+half))); dip=rng.choice([0,16,26])
        W.append((snap(x,y),0)); W+=([(snap(x+(to-x)*rng.uniform(.35,.65),y+dip),1)] if dip and abs(to-x)>60 else [])+[(snap(to,y-rng.uniform(-4,22)),1)]; x=to; side=-side if rng.random()<.8 else side
    W.append((top,0)); nb=[(a,b) for a in range(-2,3) for b in range(-2,3) if (a,b)!=(0,0) and np.gcd(a,b)==1]; P=[s]; used=np.zeros_like(h)
    for (u0,_),(goal,ledge) in zip(W,W[1:]):
        if u0==goal: continue
        dist=np.full((M,M),1e18); prev={}; dist[u0]=0; q=[(0,u0)]; slope=(h[goal]-h[u0])/max(.05,cell*np.hypot(goal[0]-u0[0],goal[1]-u0[1]))
        while q:
            w0,u=heapq.heappop(q)
            if u==goal: break
            if w0>dist[u]: continue
            for a,b in nb:
                v=(u[0]+a,u[1]+b)
                if not(0<=v[0]<M and 0<=v[1]<M): continue
                dh=h[v]-h[u]; l=np.hypot(a,b)*cell; g=dh/l; w=w0+np.hypot(l,dh)*(pen[v]+used[v])*(1+(5*max(0,abs(g-slope)-.12) if ledge else 4*max(0,-g)))
                if w<dist[v]: dist[v]=w; prev[v]=u; heapq.heappush(q,(w,v))
        L=[goal]
        while L[-1]!=u0: L.append(prev[L[-1]])
        P+=L[::-1][1:]
        for r in P[:-8:2]: used[np.hypot(U-U[r],V-V[r])<17]=7     # its own rope is no way up
    i=tuple(np.array(P).T); x,y=U[i].copy(),V[i].copy(); even=lambda x,y,n:(lambda l:[np.interp(np.linspace(0,l[-1],n),l,v) for v in (x,y)])(np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y))+1e-6)])
    x,y=even(x,y,480); r=24; kr=np.exp(-np.arange(-r,r+1)**2/(2*5.2**2)); kr/=kr.sum(); calm=lambda v:np.r_[v[0],np.convolve(np.r_[2*v[0]-v[r:0:-1],v,2*v[-1]-v[-2:-r-2:-1]],kr,'valid')[1:-1],v[-1]]
    x,y=even(calm(x),calm(y),180); lo,hi=np.percentile(lum[on],[8,92]); q=[]; n=[]; r=max(1,int(3*K))
    for u,v in zip(x,y): j,i=int(v*K),int(u*K); b=(slice(max(0,j-r),j+r+1),slice(max(0,i-r),i+r+1)); m=on[b]; q.append((lum[b][m].mean()-lo)/(hi-lo) if m.any() else .6); n.append(np.median(dep[b][m]) if m.any() else n[-1])
    soft=lambda v,h:np.convolve(np.pad(v,h,mode='edge'),np.ones(2*h+1)/(2*h+1),'valid'); q=np.clip(soft(q,2),0,1); n=np.clip(3.0/soft(n,9),.8,1.25)
    return [[round(float(u),1),round(float(v),1),round(float(w),2),round(float(z),2)] for u,v,w,z in zip(x,y,q,n)]
def make(k,out,W):
    p={**BASE,**M[k]}; p.setdefault('ice','#ffffff #ffffff'); Hh=W*844//390; X,Y,H=build(p); T=None; views=[]
    for name,v in zip(('','-low','-top'),[{}]+list(p.pop('views',[]))):     # halfway, where you start, and near the top: the same mountain, another light
        q={**p,**v}
        for a,b in (('rock','rock'),('ice','snow'),('grass','grass')): q[b+'S'],q[b+'L']=q[a].split()
        img,dep,cam,n,_=shade(q,X,Y,H,W,Hh); img=np.clip(img,0,1)
        if T is None: T=path(q,ends(q,X,Y,H,cam,dep),img,dep)
        a=clouds(q,cam,dep)[1] if q.get('cloud') else np.zeros((Hh,W)); f=W/390; views.append((name,q,[round(float(a[min(Hh-1,int(y*f)),min(W-1,int(x*f))]),2) for x,y,*_ in T]))
        if not os.environ.get('WAY'): paint(q,img,dep,cam).save(f'{out}/{k}{name}.webp',quality=88,method=6)     # WAY=1: only the route
    one=lambda q,c:dict(sky=q['sky'].split()[0],mist=q['mist'],**({'cover':c} if any(c) else {})); D=dict(one(views[0][1],views[0][2]),dark=bool(p.get('dark')),sun=1 if p['sun'][0]>0 else -1,way=T)
    for name,q,c in views[1:]: D[name[1:]]=one(q,c)
    json.dump(D,open(f'{out}/{k}.json','w'),separators=(',',':')); print(k,'top',T[-1],'KB',*[os.path.getsize(f'{out}/{k}{v[0]}.webp')//1024 for v in views],flush=True)
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for k in sys.argv[3:] or M: make(k,sys.argv[1],int(sys.argv[2]))
