# The mountains as small sculptures: the same ridges, but cut into clean faces with soft edges, thick snow and turf lying on
# the rock, and little round trees. Flat pictures in the end, like everything else. legs.py paints with these.
# Needs numpy, Pillow and scipy.
from draw import *; from scipy.spatial import Delaunay; from scipy.interpolate import LinearNDInterpolator; from scipy.ndimage import gaussian_filter as gf, map_coordinates as mcs, maximum_filter
def carve(H,X,Y,p,many=520):
    """Clean faces: points are put where the ground bends most, and everything between three of them is flat"""
    st=3; h=gf(H,p.get('calm',3.6))[::st,::st]; n=h.shape[0]; jj,ii=np.mgrid[0:n,0:n]; r=np.random.default_rng(p['seed']); g=np.linspace(0,n-1,9)
    t=np.unravel_index(np.argmax(H[::st,::st]-p.get('mid',0)*np.abs(X[::st,::st]-p['peaks'][0][0])),h.shape); h[t]=h[t] if p.get('round') else H[::st,::st][t]; P=[(a,b) for a in g for b in g]+[t];
    if 'crater' in p:   # its rim stays round
        c=2*EXT/(N-1)*st; cx,cy,sx=p['peaks'][0][0],p['peaks'][0][1],p['peaks'][0][5]; w=np.hypot((X[::st,::st]-cx)/sx,Y[::st,::st]-cy)/p['crater'][0]; k=np.clip(2.6-w,0,1); h=h*(1-k)+gf(H,1.3)[::st,::st]*k
        for q in (0,.55,1.05,1.5,2.3): P+=[((cy+np.sin(a+q)*q*p['crater'][0]+EXT)/c,(cx+np.cos(a+q)*q*sx*p['crater'][0]+EXT)/c) for a in np.linspace(0,2*np.pi,11)[:-1]]
    on=np.clip(h/h.max(),.25,1)
    while len(P)<many:
        q=np.array(P,float); z=mcs(h,q.T,order=1); f=LinearNDInterpolator(Delaunay(q),z)(jj,ii); e=np.abs(h-np.nan_to_num(f,nan=0))*on; e=np.where(e==maximum_filter(e,15),e,0); k=np.argsort(e.ravel())[::-1][:max(12,len(P)//4)]; k=k[e.ravel()[k]>.0015]
        if not len(k): break
        P+=[(a,b) for a,b in zip(*np.unravel_index(k,h.shape))]
    q=np.unique(np.array(P,float),axis=0); z=mcs(h,q.T,order=1); a,b=np.mgrid[0:H.shape[0],0:H.shape[1]]/st; f=LinearNDInterpolator(Delaunay(q),z)(a,b); return np.where(np.isfinite(f),f,gf(H,3))
def rich(h,s=1.35,v=1.0):
    """The same colour, fuller"""
    c=np.asarray(h,float); g=c@np.array([.3,.59,.11]); return np.clip((g+(c-g)*s)*v,0,1)
def cover(p,X,Y,H,top,steep):
    """Where the snow and the turf lie: with a clear edge that swings a little, and not on the steep faces"""
    w=noise(p['seed']+60,2.2,X,Y)*.9+noise(p['seed']+61,5.5,X,Y)*.55; hh=H/top; e=p.get('edge',.006); s=np.clip(steep-.34,0,1)*p.get('bare',.8)*.9
    return sm(p['snow']-e,p['snow']+e,hh+w*.085-s), 1-sm(p['tree']-e,p['tree']+e,hh+w*.10+np.clip(steep-.30,0,1)*.5)
def lie(p,F,top):
    """Snow and turf have a thickness: the edge catches the light"""
    a,b=np.gradient(F.H,F.st); steep=gf(1-1/np.sqrt(1+a*a+b*b),.008/F.st); F.ks,F.kg=cover(p,F.X,F.Y,F.H,top,steep); F.kg=F.kg*(1-F.ks); e=.0028/F.st; F.H=F.H+gf(F.ks,e)*.016+gf(F.kg,e)*.009; F.d=np.zeros_like(F.H)
def colours(p,F,Hc,top):
    st=F.st; H=gf(F.H,.0022/st); gy,gx=np.gradient(H,st); n=np.stack([-gx,-gy,np.ones_like(H)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); S=np.array(p['sun'],float); S[2]*=.9; S/=np.linalg.norm(S); lam=n@S
    cell=2*EXT/(N-1); jj,ii=np.mgrid[0:N,0:N].astype(float); hx=np.hypot(S[0],S[1]); sh=np.ones_like(Hc)
    for t in np.concatenate([np.arange(3,60,3),np.arange(60,260,8)]): sh=np.minimum(sh,1-np.clip((bil(Hc,ii+S[0]/hx*t,jj+S[1]/hx*t)-(Hc+t*cell*S[2]/hx))*26/(1+t*.03),0,1))
    sh=mcs(gf(sh,1.5),[F.gy,F.gx],order=1,mode='nearest'); wide=np.clip((gf(F.H,.05/st)-F.H)*6,0,.34)+np.clip((gf(F.H,.012/st)-F.H)*22,0,.22); ao=1-wide
    lit=sm(.04,.92,lam); L=lit*(.22+.78*sh); edge=np.clip((F.H-gf(F.H,.007/st))*55,0,1)*(.35+.65*L);
    c2=lambda s:[C(v) for v in s.split()]; mk=C(p['mist'])
    def skin(s,k,up): a,b=c2(s); a=rich(a,1.5)*(1-k)+mk*k; b=rich(b,1.3,1.03); v=L[...,None]**up; c=a*(1-v)+b*v; return c+(1-c)*(np.clip(L-.84,0,1)*1.1+edge*.30)[...,None]
    a,b=p['ice'].split(); ice=a+' #'+''.join('%02x'%int(255*(x*.35+.65)) for x in C(b))
    rock,snow,turf=skin(p['rock'],.10,1),skin(ice,.0,.55),skin(p['grass'],.06,1); ks,kg=F.ks[...,None],F.kg[...,None]; col=rock*(1-kg)+turf*kg; col=col*(1-ks)+snow*ks
    if p.get('cloth'): e,cc=p['cloth']; m=sm(e-.05,e-.02,F.H/top+.10*noise(p['seed']+90,2.4,F.X,F.H*.6)); col=col*(1-m[...,None])+C(cc)*np.clip(.93+.1*lam,0,1)[...,None]*m[...,None]
    tint=(rich(C(p['rock'].split()[0]),1.4)*.6+.1)[None,None]*(1-ks)+rich(C(a),1.5)[None,None]*.94*ks; A=ao[...,None]; col=col*(A+(1-A)*tint); return np.clip(col,0,1),F.kg,1-n[...,2],L
def ball(X,Y,cx,cy,rx,ry):
    """A soft round body: how much of it is here, and how lit"""
    u,v=(X-cx)/rx,(Y-cy)/ry; d=np.hypot(u,v); z=np.sqrt(np.clip(1-d*d,0,1)); return np.clip((1-d)*min(rx,ry)*128/1.5+.5,0,1),np.clip(.34+.44*u-.40*v+.30*z,0,1)
def sprite(kind,seed,lo,hi,sun):
    """One tree or stone, 128 px high, lit from the sun's side: round and simple"""
    r=np.random.default_rng(seed); S=128; Y,X=np.mgrid[0:S,0:S]/S; X=(X-.5)*sun; a=np.zeros((S,S)); c=np.zeros((S,S,3)); bark=lo*.45+np.array([.42,.26,.18])*.55
    def put(m,l,c0=lo,c1=hi): nonlocal a,c; l=np.clip(l,0,1)[...,None]; q=c0*(1-l)+c1*l; q=q+(1-q)*np.clip(l-.84,0,1)*1.1; M=m[...,None]; c=c*(1-M)+q*M; a=np.maximum(a,m)
    def trunk(w,y0): put(np.clip((w-np.abs(X))*S/1.5+.5,0,1)*(Y>y0)*(Y<.96),.35+X/w*.35,bark*.7,bark*1.35)
    if kind=='pine':
        trunk(.035,.78); k=r.uniform(.9,1.08)
        for y0,y1,w in ((.42,.88,.30),(.22,.66,.245),(.03,.44,.18)):
            w*=k; t=np.clip((Y-y0)/(y1-y0),0,1); e=w*(t**.9)*np.where(t>.80,np.sqrt(np.clip(1-((t-.80)/.20)**2,0,1))*.12+.88,1); m=np.clip((e-np.abs(X))*S/1.5+.5,0,1)*(Y>y0)*(Y<y1-.02*(X/w)**2*0); low=y1-.055*(1-(X/w)**2)*0; m*=(Y<low); put(m,.50+X/(e+.03)*.46-.22*t+.10)
            a_=np.clip((w*.86-np.abs(X))*S/3,0,1)*np.clip((Y-y1)/.01,0,1)*np.clip(1-(Y-y1)/.06,0,1)*(a>0)*.30; c=c*(1-a_[...,None])+lo*.55*a_[...,None]
    elif kind=='stone':
        for x,y,q in ((-.12*sun,.80,.20),(.13*sun,.84,.14)): q*=r.uniform(.85,1.15); m,l=ball(X,Y,x,y,q*1.15,q*.85); put(m*(Y<.95),l+.08)
    elif kind=='flat':
        trunk(.022,.40)
        for x,y,w,h in ((.0,.36,.44,.12),(-.16,.27,.24,.10),(.15,.26,.25,.10)): m,l=ball(X,Y,x,y,w,h); put(m,l+.05)
    else:
        trunk(.036,.62); k=r.uniform(.92,1.06)
        for x,y,q in ((-.14,.50,.19),(.15,.48,.20),(.0,.30,.24)): m,l=ball(X,Y,x*k,y,q*k,q*k); put(m,l+.02)
    return Image.fromarray((np.dstack([np.clip(c,0,1),np.clip(a,0,1)])*255).astype('u1'),'RGBA')
