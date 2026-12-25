# Draws the mountains of Climb: python3 draw.py <out dir> <width> [id ...]   (needs numpy and Pillow)
# Each one: <id>.webp, and <id>.json with its colours and the path to the top in a 390 x 844 picture.
# In the app: src/climb/art (python3 draw.py ../../src/climb/art 1080)
import sys,json,os; from terrain import *
SIDE=[(-.70,.5,.60,.85,1.25,1.1),(.80,.4,.52,.8,1.25,1.1)]
BASE=dict(tall=1.45,spur=.30,arms=5,turn=.4,rough=.125,rain=5,soft=1.0,oct=6,start=(.1,-1.0),steep=26,grade=.34,cam=(-3.3,.95,1.95,.60),sun=(-.85,-.30,.62),snow=.76,tree=.50)
EAST=dict(sun=(.88,-.28,.5))
S=lambda h,k: [(x*1.0,y,a*k,r,p,s) for x,y,a,r,p,s in SIDE]
M={
'sugarloaf':dict(seed=3,peaks=[(.0,.2,.92,.62,.42,.92),(-.85,.55,.40,.6,.6,1.3),(.80,.35,.30,.6,.6,1.3)],spur=.05,rough=.035,rain=2,mid=.8,tall=1.38,snow=2,tree=.40,cam=(-3.3,.72,1.95,.58),steep=8,
  rock='#7d8fa8 #f3dcc2',grass='#2f7d6c #9fd28c',sky='#8ecbe8 #c8e8ee #fdf1da #ffe6c4',mist='#f3efe0',sunat=(.76,.20,'#fff6dc'),far='#a9cfd8 #8fbfca'),
'table':dict(seed=9,peaks=[(.0,.45,1.75,.95,.80,1.25),(-1.25,.35,.80,.62,1.1,.8),(1.3,.55,.62,.6,1.2,.8)],flat=.86,mid=.5,spur=.10,arms=9,rough=.038,tall=1.42,snow=2,tree=.60,cam=(-3.3,.78,1.95,.60),steep=14,**EAST,
  rock='#6f83ad #f6dcc4',grass='#3d8478 #b5d79a',sky='#6fb2e8 #a9d6f3 #e4f2f2 #fdf0d8',mist='#eff0e4',sunat=(.80,.16,'#fffaf0'),far='#a8c6e2 #8fb4d6'),
'nevis':dict(seed=22,peaks=[(.05,.2,.96,1.35,.95,1.15),*S(0,1.0)],spur=.24,rough=.10,tall=1.4,snow=2,tree=.78,cam=(-3.3,.88,1.95,.60),
  rock='#76809c #e6d6cc',grass='#4d7f6d #bcd28f',sky='#86b2dc #b9d3e6 #ece8e2 #fbe0cc',mist='#eee8e2',sunat=(.24,.22,'#fff2e2'),far='#b3bfd2 #9daec6'),
'kosciuszko':dict(seed=71,peaks=[(.04,.2,1.08,1.3,1.4,1.0),*SIDE],
  rock='#5f719f #efd6bd',ice='#b4c8ec #fffaf2',grass='#3f7a72 #a8d18c',sky='#7fb4e6 #b9d9f0 #fbe9d4 #ffe3c2',mist='#f6ead9',sunat=(.22,.17,'#fff3d6'),far='#b7cbe4 #a3bcdc'),
'olympus':dict(seed=46,peaks=[(-.06,.2,1.0,1.2,1.25,.95),(.34,.28,.86,.9,1.25,1.0),(-.72,.5,.62,.85,1.25,1.1),(.95,.5,.48,.8,1.25,1.1)],snow=1.05,tree=.34,**EAST,
  rock='#8478a8 #ffd9ae',ice='#c8c4e8 #fff6e6',grass='#5a7f7c #cfcf86',sky='#86aee0 #cfd6e6 #ffdcb4 #ffc890',mist='#fbe3c6',sunat=(.78,.30,'#fff0c4'),far='#c4bcd6 #aeaccf'),
'fuji':dict(seed=14,peaks=[(.0,.2,1.22,1.55,1.75,1.05)],crater=(.075,.10),spur=.06,arms=9,rough=.045,rain=4,snow=.56,bare=.15,tree=.20,cam=(-3.3,.92,1.95,.60),steep=14,
  rock='#66659c #d9b3c0',ice='#b9bdec #fff4f0',grass='#4f7f8c #a9c8a8',sky='#8fa6de #d4bfe4 #ffcfd0 #ffe0c8',mist='#fbdfda',sunat=(.22,.26,'#fff0e0'),far='#c2b4da #aaa4d2'),
'blanc':dict(seed=83,peaks=[(.02,.2,1.10,1.35,1.10,1.1),(-.62,.45,.78,.9,1.2,1.0),(.74,.4,.70,.85,1.2,1.0)],rough=.11,snow=.44,bare=.55,tree=.12,sun=(-.8,-.34,.66),
  rock='#5a6c9c #dfcdc4',ice='#a4bdec #ffffff',grass='#3e7080 #98c0a4',sky='#4f8fdc #8fc0f0 #d8ebf8 #f4f2ea',mist='#e8f0f6',sunat=(.20,.15,'#ffffff'),far='#a4c0e6 #8aaedc'),
'kilimanjaro':dict(seed=37,peaks=[(.0,.25,1.35,1.5,1.05,1.45),(-1.05,.4,.70,.6,1.3,1.0)],flat=1.06,mid=.4,spur=.10,arms=9,rough=.05,snow=.72,bare=.25,tree=.30,cam=(-3.3,.86,1.95,.60),steep=14,**EAST,
  rock='#7a5c86 #f2b486',ice='#c4b4e0 #fff4e2',grass='#6c6a60 #d8b86a',sky='#9db0e2 #e2b6c4 #ffbe86 #ffd99a',mist='#f8cf9e',sunat=(.76,.34,'#fff0b8'),far='#c89cac #b08aa8'),
'aconcagua':dict(seed=101,peaks=[(.05,.2,1.12,1.25,1.25,1.1),(-.60,.42,.78,.8,1.2,1.0),(.70,.45,.74,.8,1.2,1.0)],snow=.72,bare=.9,tree=-.2,
  rock='#7a6486 #f4c79c',ice='#b8bce4 #fff7ea',grass='#7a6486 #d8a87e',sky='#74b8cc #a4d0d0 #e8dcb8 #f8d09c',mist='#efd8b4',sunat=(.20,.28,'#fff4cc'),far='#a8b4b4 #8ea2ac'),
'annapurna':dict(seed=64,tall=1.5,peaks=[(-.08,.2,1.10,1.2,1.3,.95),(.42,.3,.92,.85,1.25,.9),(-.72,.5,.72,.8,1.2,1.0),(.95,.5,.6,.8,1.2,1.0)],snow=.42,bare=.7,tree=.05,cam=(-3.3,1.0,1.85,.60),dark=1,
  rock='#5c4f8c #f4a8a8',ice='#a894d8 #ffe6dc',grass='#4c4880 #a884b4',sky='#3a3478 #8a5ca4 #e88ca0 #ffc0a0',mist='#dca4b4',sunat=(.18,.38,'#ffdcc0'),far='#a07cb0 #8468a4'),
'k2':dict(seed=8,tall=1.55,peaks=[(.0,.2,1.16,1.2,1.12,.92),(-.74,.5,.60,.8,1.2,1.0),(.80,.5,.56,.8,1.2,1.0)],spur=.30,arms=4,snow=.36,bare=.8,tree=-.2,cam=(-3.3,1.02,1.85,.60),sun=(-.75,-.40,.55),dark=1,stars=70,
  rock='#26346e #8fa8e0',ice='#5c78c0 #eef4ff',grass='#26346e #6f88c8',sky='#0e1a4c #1f3a80 #4a74b8 #9cc0e0',mist='#88a8d0',sunat=(.22,.16,'#dce8ff'),far='#4868a8 #3a5898'),
'everest':dict(seed=57,tall=1.5,peaks=[(0,.2,1.12,1.25,1.35,.9),(-.66,.5,.66,.8,1.2,1.0),(.76,.45,.6,.8,1.2,1.0)],spur=.32,turn=1.1,rough=.13,cam=(-3.3,1.0,1.85,.60),start=(0,-1.0),grade=.36,snow=.44,tree=.10,**EAST,dark=1,
  rock='#565a9c #f3b49c',ice='#98a6e6 #fff0e2',grass='#474f88 #9a90c2',sky='#2f3a78 #6a63a8 #e59a94 #ffd0a0',mist='#d9a9b4',sunat=(.80,.40,'#ffe0b0'),far='#8f86bd #7a76b2'),
'maunakea':dict(seed=29,peaks=[(.0,.2,1.12,1.7,1.10,1.35)],spur=.12,arms=7,rough=.06,snow=.88,bare=.3,tree=.34,cam=(-3.3,.86,1.95,.60),steep=14,dark=1,stars=130,**EAST,
  rock='#34386c #9c94c4',ice='#8c9cd8 #fdf4ff',grass='#1f4a66 #5fa09c',sky='#0c1440 #2a2f74 #5c5aa4 #c08cb0',mist='#8c84b8',sunat=(.78,.42,'#f4c4c8'),far='#5a589c #484a8c'),
'pavonis':dict(seed=52,peaks=[(.0,.25,1.05,1.7,.85,1.4)],crater=(.20,.16),mid=.3,spur=.10,arms=11,rough=.045,snow=2,tree=-1,cam=(-3.3,.80,1.95,.60),steep=12,
  rock='#8c5464 #f8b48c',ice='#ffffff #ffffff',grass='#8c5464 #f8b48c',sky='#d8a48c #ecc4a0 #f8dcb8 #fce8cc',mist='#f4d2ae',sunat=(.24,.18,'#fffaf0'),far='#dcac94 #cc9484'),
'ascraeus':dict(seed=77,peaks=[(.0,.2,1.18,1.6,1.05,1.2),(.95,.5,.5,.8,1.2,1.0)],crater=(.13,.14),mid=.3,spur=.16,arms=9,rough=.07,snow=2,tree=-1,cam=(-3.3,.92,1.95,.60),steep=14,dark=1,stars=40,**EAST,
  rock='#5c3c5c #e89474',ice='#ffffff #ffffff',grass='#5c3c5c #d08070',sky='#4c3c5c #8c6470 #b89aa4 #9cc4e0',mist='#c09aa0',sunat=(.76,.42,'#d4f0ff'),far='#94707c #805c70'),
'mons':dict(seed=95,peaks=[(.0,.2,1.24,1.75,1.0,1.25)],crater=(.15,.16),mid=.3,spur=.14,arms=11,rough=.05,snow=2,tree=-1,cam=(-3.3,.94,1.95,.60),steep=14,dark=1,stars=170,
  rock='#4a2c54 #d88a78',ice='#ffffff #ffffff',grass='#4a2c54 #c87064',sky='#140e30 #38204c #7c3c5c #dc8468',mist='#b46c68',sunat=(.22,.40,'#ffd0a0'),far='#7c4460 #683854'),
}
C=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)/255
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def line(seed,W,amp,f):
    r=np.random.default_rng(seed); y=np.zeros(W); x=np.arange(W)/W; a=amp
    for o in range(6): n=int(f)+3; v=r.uniform(-1,1,n); y+=a*np.interp(x*(n-1),np.arange(n),v); a*=.5; f*=2
    return y
def paint(p,img,dep):
    """Sky, sun, far ridges and a sea of mist around the mountain"""
    Hh,W=dep.shape; s=W/390; al=np.isfinite(dep).astype(float); fr=np.where(al>0,np.clip((np.where(al>0,dep,0)-2.4)/2.6,0,1),1); mk=C(p['mist']); sky=[C(c) for c in p['sky'].split()]; sx,sy,sc=p['sunat']
    yy=np.linspace(0,1,Hh)[:,None]; o=np.stack([np.interp(yy[:,0],[0,.25,.50,.66],[c[i] for c in sky]) for i in range(3)],-1)[:,None,:].repeat(W,1)
    Y,X=np.mgrid[0:Hh,0:W]; r=np.random.default_rng(p['seed'])
    if p.get('stars'):
        for _ in range(p['stars']):
            x,y=r.uniform(0,W),r.uniform(0,.44)*Hh; q=r.uniform(.45,1.0)*s; a=r.uniform(.3,.85)*(1-y/Hh/.46); x0,y0=int(x),int(y); g=slice(max(0,y0-6),y0+7),slice(max(0,x0-6),x0+7); o[g]+=((1-o[g])*(a*np.exp(-((X[g]-x)**2+(Y[g]-y)**2)/(q*q)))[...,None])
    d=np.hypot(X/W-sx,(Y/Hh-sy)*Hh/W); g=(np.exp(-(d/.42)**1.3)*(.55 if p.get('dark') else .75))[...,None]; o=o*(1-g)+C(sc)*g
    for i,(b,am,k) in enumerate(((.50,.030,.55),(.565,.035,.75))):
        l=(b+line(7+i+p['seed'],W,am,4))*Hh; m=np.clip((Y-l)/1.5+.5,0,1)[...,None]; dn=np.clip((Y-l)/(Hh*.13),0,1)[...,None]; o=o*(1-m*k)+(C(p['far'].split()[i])*(1-dn)+mk*dn)*m*k
    a=np.asarray(Image.fromarray((al*255).astype('u1')).filter(ImageFilter.GaussianBlur(.6*s)))/255.; h=np.clip(fr*.42,0,.5)[...,None]; a=(a*al)[...,None]; o=o*(1-a)+(img*(1-h)+mk*h)*a
    r=np.random.default_rng(3); wob=(line(41,W,.018,3)+line(42,W,.008,6))[None,:]; mm=np.zeros((Hh,W))
    for _ in range(9):
        cx,cy,rx,ry=r.uniform(-.1,1.1)*W,r.uniform(.70,.80)*Hh,r.uniform(.3,.6)*W,r.uniform(.012,.024)*Hh; mm=1-(1-mm)*(1-.26*np.exp(-((X-cx)/rx)**2-((Y-cy)/ry)**2))
    mm=(1-(1-mm)*(1-sm(.66,.885,yy+wob)))[...,None]; o=o*(1-mm)+mk*mm
    return Image.fromarray((np.clip(o+np.random.default_rng(1).uniform(-.5,.5,o.shape)*1.4/255,0,1)*255).astype('u1'))
def path(T,img,dep):
    """The part that shows above the card, evenly spaced along the way: x, y, how lit the rock is there (0 to 1), how near it is"""
    c=next(i for i in range(len(T)) if all(q[1]<648 for q in T[i:])); a=np.array(T[c:])[:,[0,1,3]]; l=np.r_[0,np.cumsum(np.hypot(*np.diff(a[:,:2],axis=0).T))]; t=np.linspace(0,l[-1],96); x,y,d=[np.interp(t,l,a[:,i]) for i in (0,1,2)]
    kr=np.exp(-np.arange(-12,13)**2/(2*3.6**2)); kr/=kr.sum(); calm=lambda v:np.r_[v[0],np.convolve(np.r_[2*v[0]-v[12:0:-1],v,2*v[-1]-v[-2:-14:-1]],kr,'valid')[1:-1],v[-1]]
    x,y=calm(x),calm(y); m=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))]; t=np.linspace(0,m[-1],96); x,y,d=[np.interp(t,m,v) for v in (x,y,d)]     # a rope pulled a little tight: no kinks
    W=dep.shape[1]; k=W/390; g=img@np.array([.3,.59,.11]); ok=np.isfinite(dep); lo,hi=np.percentile(g[ok],[8,92]); r=max(1,int(3*k)); q=[]
    for u,v in zip(x,y):
        j,i=int(v*k),int(u*k); b=(slice(max(0,j-r),j+r+1),slice(max(0,i-r),i+r+1)); m=ok[b]; q.append((g[b][m].mean()-lo)/(hi-lo) if m.any() else .6)
    q=np.clip(np.convolve(np.pad(q,2,mode='edge'),np.ones(5)/5,'valid'),0,1); n=np.clip(3.0/d,.8,1.25)
    return [[round(float(u),1),round(float(v),1),round(float(w),2),round(float(z),2)] for u,v,w,z in zip(x,y,q,n)]
def make(k,out,W):
    p={**BASE,**M[k]}; p.setdefault('ice','#ffffff #ffffff')
    for a,b in (('rock','rock'),('ice','snow'),('grass','grass')): p[b+'S'],p[b+'L']=p[a].split()
    Hh=W*844//390; X,Y,H=build(p); img,dep,cam,n,_=shade(p,X,Y,H,W,Hh); T=path(trail(p,X,Y,H,cam,dep,n),np.clip(img,0,1),dep)
    paint(p,np.clip(img,0,1),dep).save(f'{out}/{k}.webp',quality=88,method=6); json.dump(dict(sky=p['sky'].split()[0],mist=p['mist'],dark=bool(p.get('dark')),sun=1 if p['sun'][0]>0 else -1,way=T),open(f'{out}/{k}.json','w'),separators=(',',':')); print(k,'top',T[-1],'KB',os.path.getsize(f'{out}/{k}.webp')//1024,flush=True)
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for k in sys.argv[3:] or M: make(k,sys.argv[1],int(sys.argv[2]))
