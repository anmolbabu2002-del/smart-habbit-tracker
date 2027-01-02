# The three places on every mountain: its foot, its shoulder, and just under the top. The camera stands higher each time, so the
# trees, the hills and the clouds end up below you. Two pictures each: what is far away (390 x 844, it stays put), and the
# mountain itself with a clear sky (390 x 944: it sinks as you climb).
#   python3 legs.py <out dir> <width> [id[:leg] ...]     PLAIN=1: also one flat picture of each, to look at
import heapq,os,sys,json; from draw import *; import terrain
from looks import LOOK
def gb(a,s):
    """Blur, by three box blurs (fast at any size)"""
    a=a.astype(float)
    for w in (lambda i:[2*int(round((np.sqrt(4*s*s+1)-1)/2+d))+1 for d in (0,0,.3)])(0):
        r=w//2
        if r<1: continue
        for ax in (0,1): b=np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(a.ndim)],mode='edge'); c=np.cumsum(b,axis=ax); n=a.shape[ax]; a=(np.take(c,np.arange(w,w+n),axis=ax)-np.take(c,np.arange(0,n),axis=ax))/w
    return a
def mc(A,g,**_):
    y=np.clip(g[0],0,A.shape[0]-1.001); x=np.clip(g[1],0,A.shape[1]-1.001); j=y.astype(int); i=x.astype(int); v=y-j; u=x-i
    return (A[j,i]*(1-u)+A[j,i+1]*u)*(1-v)+(A[j+1,i]*(1-u)+A[j+1,i+1]*u)*v
FH=944; UP=100; HOR=50        # the mountain picture is 100 taller; the far one sits in the middle of that
CACHE=os.environ.get('PEAKS_TMP','/tmp/peaks'); os.makedirs(CACHE,exist_ok=True)
def ground(k,p):
    f=f'{CACHE}/{k}.npz'
    if os.path.exists(f): z=np.load(f); return z['X'],z['Y'],z['H']
    X,Y,H=build(p); np.savez(f,X=X,Y=Y,H=H); return X,Y,H
def cam_of(p,leg,H,X,Y):
    """Where you look from. The peak is always in the picture, near its top edge; the horizon is where your eyes are"""
    a=Y.shape[0]; mid=p.get('mid',0); t=np.unravel_index(np.argmax(H-mid*np.abs(X-p['peaks'][0][0])),H.shape); tx,ty,tz=X[t],Y[t],H[t]
    y,z,f,top=[(-2.75,.30,2.05,292),(-2.05,.60,2.0,286),(-1.62,1.02,2.0,318)][leg]; y,z,f,top=(np.array((y,z*tz,f,top))+np.array(p.get('eye',{}).get(leg,(0,0,0,0)))).tolist()
    hor=(top+(tz-z)*f*390/(ty-y))/FH; side=p.get('side',1)*(1 if p['sun'][0]<0 else -1); q=dict(p,cam=(y,z,f,hor),cx=tx*.8+side*(.07,.20,-.13)[leg]); return q,(tx,ty,tz)
class Fine:
    """The ground close by: the same mountain, with the small folds and stones you only see when you stand on it"""
    def __init__(s,p,X,Y,H,x0,x1,y0,y1,st):
        c=2*EXT/(N-1); s.x=np.arange(x0,x1,st); s.y=np.arange(y0,y1,st); s.st=st; gx,gy=np.meshgrid((s.x+EXT)/c,(s.y+EXT)/c); s.X,s.Y=np.meshgrid(s.x,s.y); s.H=gb(mc(H,[gy,gx]),c*.6/st); s.gx,s.gy=gx,gy
        a,b=np.gradient(gb(s.H,.012/st),st); st_=np.hypot(a,b); k=np.clip(st_/1.1,.12,1.2); d=np.zeros_like(s.H); wx=s.X+.02*noise(p['seed']+71,9,s.X,s.Y); wy=s.Y+.02*noise(p['seed']+72,9,s.X,s.Y)
        for i,(f,am) in enumerate(((17,.0125),(36,.0068),(74,.0034),(150,.0016))): n=1-np.abs(noise(p['seed']+50+i,f,wx,wy))*2.0; d+=am*(n-.55)
        s.d=d*k*.55*p.get('fine',1)*(1-.72*sm(p['snow']-.10,p['snow']+.05,s.H/H.max())); s.H=s.H+s.d
    def at(s,x,y,A): return mc(A,[(y-s.y[0])/s.st,(x-s.x[0])/s.st],order=1,mode='nearest')
def colours(p,F,Hc,top):
    st=F.st; gy,gx=np.gradient(F.H,st); n=np.stack([-gx,-gy,np.ones_like(F.H)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); S=np.array(p['sun'],float); S/=np.linalg.norm(S); lam=np.clip(n@S,0,1)
    cell=2*EXT/(N-1); jj,ii=np.mgrid[0:N,0:N].astype(float); hx=np.hypot(S[0],S[1]); sh=np.ones_like(Hc)
    for t in np.concatenate([np.arange(3,60,3),np.arange(60,260,8)]): sh=np.minimum(sh,1-np.clip((bil(Hc,ii+S[0]/hx*t,jj+S[1]/hx*t)-(Hc+t*cell*S[2]/hx))*46/(1+t*.05),0,1))
    sh=mc(gb(sh,1.2),[F.gy,F.gx],order=1,mode='nearest'); ao=np.clip(1+(F.H-gb(F.H,.034/st))*7+F.d*16,.52,1.22); L=(np.clip(lam*1.25,0,1)*sh)[...,None]; mix=lambda a,b,t:a*(1-t)+b*t; c2=lambda s:[C(v) for v in s.split()]
    steep=1-n[...,2]; soft=1-gb(n[...,2],.01/st); nz=noise(p['seed']+60,14,F.X,F.Y)*.5+noise(p['seed']+61,34,F.X,F.Y)*.35+noise(p['seed']+62,90,F.X,F.Y)*.25; hh=F.H/top
    rs,rl=c2(p['rock']); band=noise(p['seed']+63,1,F.X*2,F.H*15+noise(p['seed']+64,3,F.X,F.Y)*.8); rock=mix(rs,rl,L)*(1+.12*nz+.10*band*np.clip(soft*2.4,0,1))[...,None]; ss,sl=c2(p['ice']); sn=mix(ss,sl,np.clip(L*1.15,0,1)); gs,gl=c2(p['grass']); gr=mix(gs,gl,L)*(1+.16*nz)[...,None]
    ks=sm(p['snow']-.05,p['snow']+.07,hh+nz*.10-np.clip(soft-.30,0,1)*p.get('bare',.8)-np.clip(steep-soft-.05,0,1)*1.1)[...,None]; kg=(1-sm(p['tree']-.12,p['tree']+.12,hh+nz*.16+np.clip(soft-.25,0,1)*.5))[...,None]; col=mix(mix(rock,gr,kg),sn,ks)
    if p.get('cloth'):   # Table Mountain's cloud pours over its edge and fades on the way down
        e,cc=p['cloth']; m=sm(e-.20,e+.02,hh+.13*noise(p['seed']+90,3.1,F.X,F.H*.6)+.07*noise(p['seed']+91,9,F.X,F.H*1.4))*.94; col=mix(col,C(cc)*np.clip(.86+.2*lam+.10*noise(p['seed']+92,7,F.X,F.H*3),0,1.0)[...,None],m[...,None])
    return np.clip(col*np.clip(ao,0,1.14)[...,None],0,1),kg[...,0]*(1-ks[...,0]),steep,L[...,0]
def look(q,F,col,W,Hh,Hc,Cc):
    """What you see: colour and distance of every pixel. The fine ground where it reaches, the coarse one behind it"""
    cam=Cam(q,W,Hh); cam.hor=q['cam'][3]; far=EXT-cam.y-.002; near=max(.22,F.y[0]-cam.y+.002); D=np.r_[np.geomspace(near,F.y[-1]-cam.y,2100),np.linspace(F.y[-1]-cam.y+.004,far,260)]; img=np.zeros((Hh,W,3)); dep=np.full((Hh,W),np.inf); rows=-np.arange(Hh).astype(float); cell=2*EXT/(N-1)
    for c in range(W):
        x=(c+.5-W/2)/(cam.f*W)*D+cam.cx; y=cam.y+D; inn=(x>F.x[0])&(x<F.x[-1])&(y<F.y[-1]); h=np.where(inn,F.at(x,y,F.H),bil(Hc,(x+EXT)/cell,(y+EXT)/cell)); h=np.where(np.abs(x)<EXT,h,-9); sy=cam.hor*Hh-(h-cam.z)*cam.f*W/D; up=np.minimum.accumulate(sy)
        k=np.searchsorted(-up,rows); ok=k<len(D); kk=k[ok]; a=np.maximum(kk-1,0); t=np.clip((up[a]+rows[ok])/np.maximum(up[a]-up[kk],1e-6),0,1); t=np.where(D[kk]-D[a]>.03,1,t); dk=D[a]+(D[kk]-D[a])*t; dep[ok,c]=dk; i=inn[kk]; r=np.zeros((len(kk),3)); xk=(c+.5-W/2)/(cam.f*W)*dk+cam.cx; yk=cam.y+dk     # between two steps of the ray: smooth on steep walls
        for ch in range(3): r[:,ch]=np.where(i,F.at(xk,yk,col[...,ch]),bil(Cc[...,ch],(xk+EXT)/cell,(yk+EXT)/cell))
        img[ok,c]=r
    return img,dep,cam
def way(p,leg,F,cam,dep,img,tc):
    """A route over the ground you see: walls, ledges into gullies and round ribs, dips. x, y, how lit, how near"""
    W=dep.shape[1]; K=W/390; g=max(1,int(round(.0135/F.st))); h=gb(F.H,g*.5)[::g,::g]; X=F.X[::g,::g]; Y=F.Y[::g,::g]; cell=F.st*g; sx,sy,d=cam.proj(X,Y,h); d=np.maximum(d,.05); U,V=sx/K,sy/K; si=np.clip(sx.astype(int),0,W-1); sj=np.clip(sy.astype(int)-2,0,dep.shape[0]-1)
    vis=(dep[sj,si]>d-.05)&(U>30)&(U<360)&(V<790)&(d>.3); q=max(1,W//195); e=np.where(np.isfinite(dep),dep,99)[::q,::q]; f=e.copy()
    for _ in range(4): z=np.pad(f,1,mode='edge'); f=np.maximum.reduce([f,z[1:-1,:-2],z[1:-1,2:],z[:-2,1:-1]])
    lip=np.clip((f-e)/.25,0,1)[np.minimum(sj//q,e.shape[0]-1),np.minimum(si//q,e.shape[1]-1)]; pen=np.where(vis,1,14)+lip*4; on=np.isfinite(dep)
    G=dict(leg=leg,W=W,K=K,h=h,X=X,Y=Y,cell=cell,d=d,U=U,V=V,vis=vis,lip=lip,pen=pen,on=on,dep=dep,img=img,tc=tc); best=None
    for t in range(26):
        T=one(p,G,p.get('way',1)*7+leg+t*31); a=np.array(T)[:,:2]; D=np.hypot(a[:,None,0]-a[None,:,0],a[:,None,1]-a[None,:,1]); i=np.arange(len(a)); far_=np.abs(i[:,None]-i[None])>9; q=np.diff(a,axis=0); L=np.hypot(*q.T); turn=np.abs(np.diff(np.unwrap(np.arctan2(q[:,1],q[:,0])))); st=L.sum()/len(L)
        sc=np.clip(26-D[far_&(np.abs(i[:,None]-i[None])*st>44)],0,None).sum()/60+np.clip(turn-.42,0,None).sum()*2+max(0,430-L.sum())/60+max(0,L.sum()-680)/80+t*.03+np.clip(44-a[:,0],0,None).sum()/40+np.clip(a[:,0]-346,0,None).sum()/40+np.clip(a[:,1]-770,0,None).sum()/40
        if best is None or sc<best[0]: best=(sc,T)
    print('   way',round(float(best[0]),2),flush=True); return best[1]
def one(p,G,seed):
    leg,W,K,h,X,Y,cell,d,U,V,vis,lip,pen,on,dep,img,tc=[G[k] for k in 'leg W K h X Y cell d U V vis lip pen on dep img tc'.split()]; rng=np.random.default_rng(seed); tx,ty,_=tc; pk=np.unravel_index(np.argmin(np.hypot(X-tx,Y-ty)),h.shape); snap=lambda x,y:np.unravel_index(np.argmin(np.hypot(U-x,V-y)+np.where(vis,0,400)+lip*30),h.shape); y0=742
    x0=195+rng.uniform(60,105)*rng.choice([-1,1]); s=snap(x0,y0); peakv=V[pk]
    if leg==2: top=pk
    else: yt=p.get('stop',{}).get(leg,(468,404)[leg]); row=np.where(on[int(yt*K)])[0]/K; top=snap(np.clip(195+rng.uniform(-70,70),row[0]+40,row[-1]-40),yt)
    fx,fy=U[s],V[s]; ex,ey=U[top],V[top]; span=fy-ey; turns=int(rng.choice([2,2,3])); lv=np.cumsum(rng.uniform(.6,1.4,turns+1)); lv=lv/lv[-1]*.92; side=1 if x0<195 else -1; P0=[(s,0)]; x=fx
    for i in range(turns):
        y=fy-span*lv[i]; row=np.where(on[int(np.clip(y,0,FH-1)*K)])[0]/K; a,b=max(row[0]+24,42),min(row[-1]-24,348); a,b=min(a,b),max(a,b); x=float(np.clip(x+rng.uniform(-26,26),a,b)); mid=fx+(ex-fx)*lv[i]; to=float(np.clip((195 if leg<2 else mid)+side*rng.uniform(60,140)*(1-.25*lv[i]),a,b)); dip=rng.choice([0,14,24])
        P0.append((snap(x,y),0)); P0+=([(snap(x+(to-x)*rng.uniform(.35,.65),y+dip),1)] if dip and abs(to-x)>60 else [])+[(snap(to,y-rng.uniform(-4,20)),1)]; x=to; side=-side
    P0.append((top,0)); nb=[(a,b) for a in range(-2,3) for b in range(-2,3) if (a,b)!=(0,0) and np.gcd(a,b)==1]; P=[s]; used=np.zeros_like(h); A,B=h.shape
    for (u0,_),(goal,ledge) in zip(P0,P0[1:]):
        if u0==goal: continue
        dist=np.full((A,B),1e18); prev={}; dist[u0]=0; Q=[(0,u0)]; slope=(h[goal]-h[u0])/max(.05,cell*np.hypot(goal[0]-u0[0],goal[1]-u0[1]))
        while Q:
            w0,u=heapq.heappop(Q)
            if u==goal: break
            if w0>dist[u]: continue
            for a,b in nb:
                v=(u[0]+a,u[1]+b)
                if not(0<=v[0]<A and 0<=v[1]<B): continue
                dh=h[v]-h[u]; l=np.hypot(a,b)*cell; w=w0+np.hypot(l,dh)*(pen[v]+used[v])*(1+(5*max(0,abs(dh/l-slope)-.12) if ledge else 4*max(0,-dh/l)))
                if w<dist[v]: dist[v]=w; prev[v]=u; heapq.heappush(Q,(w,v))
        L=[goal]
        while L[-1]!=u0: L.append(prev[L[-1]])
        P+=L[::-1][1:]
        for r in P[:-8:2]: used[np.hypot(U-U[r],V-V[r])<20]=7
    i=tuple(np.array(P).T); x,y=U[i].copy(),V[i].copy(); even=lambda x,y,n:(lambda l:[np.interp(np.linspace(0,l[-1],n),l,v) for v in (x,y)])(np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y))+1e-6)]); x,y=even(x,y,480); r=30; kr=np.exp(-np.arange(-r,r+1)**2/(2*7.**2)); kr/=kr.sum()
    calm=lambda v:np.r_[v[0],np.convolve(np.r_[2*v[0]-v[r:0:-1],v,2*v[-1]-v[-2:-r-2:-1]],kr,'valid')[1:-1],v[-1]]; x,y=even(calm(x),calm(y),140); lum=img@np.array([.3,.59,.11]); lo,hi=np.percentile(lum[on],[8,92]); lit=[]; n=[]; r=max(1,int(3*K))
    for u,v in zip(x,y): j,i=int(v*K),int(np.clip(u,4,386)*K); b=(slice(max(0,j-r),j+r+1),slice(max(0,i-r),i+r+1)); m=on[b]; lit.append((lum[b][m].mean()-lo)/(hi-lo) if m.any() else .6); n.append(np.median(dep[b][m]) if m.any() else (n[-1] if n else 1))
    soft=lambda v,h:np.convolve(np.pad(v,h,mode='edge'),np.ones(2*h+1)/(2*h+1),'valid'); n=soft(n,9); n=np.clip((np.median(n)/n)**.6*1.12,.86,1.3); return [[round(float(u),1),round(float(v),1),round(float(w),2),round(float(z),2)] for u,v,w,z in zip(x,y,np.clip(soft(lit,2),0,1),n)]

# ── trees and stones: they tell you how high you are ──
def sprite(kind,seed,lo,hi,sun):
    """One tree or stone, 128 px high, lit from the sun's side"""
    r=np.random.default_rng(seed); S=128; Y,X=np.mgrid[0:S,0:S]/S; X=(X-.5)*sun; a=np.zeros((S,S)); l=np.zeros((S,S)); g=lambda m:np.clip(m*S/1.6+.5,0,1)
    if kind=='pine':
        t=np.clip((Y-.03)/.89,0,1); saw=(t*6.2+r.uniform())%1; w=(.03+.25*t**.85)*(.70+.36*saw)+.012*np.sin(Y*90+r.uniform(0,6)); a=g(w-np.abs(X))*(Y<.93)*(Y>.03); l=np.clip(.40+X/(w+.05)*.52-.30*saw+.10*(1-t),0,1); tr=g(.022-np.abs(X))*(Y>=.9)*(Y<.99); l=np.where(a<tr,.05,l); a=np.maximum(a,tr)
    elif kind=='stone':
        for _ in range(3): cx,cy,q=r.uniform(-.16,.16),r.uniform(.62,.74),r.uniform(.17,.30); th=np.arctan2((Y-cy)*1.35,X-cx); d=np.hypot(X-cx,(Y-cy)*1.35)/(1+.13*np.cos(3*th+r.uniform(0,6))+.08*np.cos(5*th+r.uniform(0,6))); m=g(q-d)*(Y<.93); v=np.clip(.62+(X-cx)/q*.42-(Y-cy)/q*.36,0,1); v=np.where(v>.56,.86,np.where(v>.30,.50,.16))+0*v; l=l*(1-m)+v*m; a=np.maximum(a,m)
        l=np.asarray(Image.fromarray((l*255).astype('u1')).filter(ImageFilter.GaussianBlur(2.2)))/255.
    else:   # round: a leafy crown; flat: an acacia's umbrella
        fl=kind=='flat'; tr=g(.020+.012*(Y>.85)-np.abs(X-.02*np.sin(Y*7)))*(Y>.38)*(Y<.97); a=tr.copy(); l=tr*.15
        for _ in range(15 if fl else 13):
            an=r.uniform(0,6.28); q=r.uniform(0,1)**.5; cx,cy,z=(np.cos(an)*q*.33,.30+np.sin(an)*q*.055,r.uniform(.075,.12)) if fl else (np.cos(an)*q*.20,.40+np.sin(an)*q*.22,r.uniform(.11,.17)); d=np.hypot(X-cx,(Y-cy)*(1.7 if fl else 1.05)); m=g(z-d); v=np.clip(.50+(X-cx)/z*.24-(Y-cy)/z*.30+cx*.7-(cy-(.30 if fl else .40))*1.1,0,1); l=l*(1-m)+v*m; a=np.maximum(a,m)
    a=np.clip(a,0,1); o=np.concatenate([(lo*(1-l[...,None])+hi*l[...,None])*255,a[...,None]*255],-1).astype('u1'); return Image.fromarray(o,'RGBA')
def scatter(p,leg,F,cam,dep,kg,steep,lit,T,W,ks=None):
    """Where they stand: clumps on the gentle ground, never on your way. Far ones first"""
    r=np.random.default_rng(p['seed']+17+leg); K=W/390; kinds=[]; out=[]; kind,size,many=p.get('wood',('pine',.052,1)); size*=(1,.52,.4)[leg]; many*=(1,1.6,1.6)[leg]; edge=dep.copy(); edge[~np.isfinite(edge)]=99; back=np.full_like(edge,0); back[int(9*K):]=edge[:-int(9*K)]; stony=F.H/F.H.max()<p['snow']-.12; w=np.array(T)
    for kd,sz,n,ok in ((kind,size,int(26000*many),lambda i:kg[i]>.55),('stone',p.get('stone',.020),int(3400*p.get('rocks',1)),lambda i:(kg[i]<.8)&stony[i])):
        if not n: continue
        j=r.integers(0,F.H.shape[0],n); i=r.integers(0,F.H.shape[1],n); q=(j,i); x,y=F.X[q],F.Y[q]; cl=noise(p['seed']+75,2.6,x,y)+.5*noise(p['seed']+76,7,x,y); keep=ok(q)&(steep[q]<(.40 if kd!='stone' else .34))&(y>cam.y+.42)
        keep&=(cl>r.uniform(-.25,.42,n)) if kd!='stone' else (cl<.15)
        x,y,h,l=x[keep],y[keep],F.H[q][keep],lit[q][keep]; sx,sy,d=cam.proj(x,y,h); s=sz*r.lognormal(0,.26 if kd!='stone' else .5,len(x))*cam.f*W/d; vis=(sx>-30*K)&(sx<W+30*K)&(sy<dep.shape[0]+s)&(s>1.3*K)&(s<(74 if kd!='stone' else 20)*K); a=np.clip(sx.astype(int),0,W-1); b=np.clip((sy-1.5*K).astype(int),0,dep.shape[0]-1); vis&=(dep[b,a]>d-.05); vis&=(back[b,a]<d+.5) if kd=='stone' else True
        for X_,Y_,S_,D_,L_ in zip(sx[vis],sy[vis],s[vis],d[vis],l[vis]):
            gap=np.min(np.hypot(w[:,0]-X_/K,(w[:,1]-(Y_-S_*.35)/K)*.8))
            if gap>9+S_/K*.42: out.append((D_,X_,Y_,S_,kd,L_))
    return sorted(out,key=lambda t:-t[0])[-9000:]
# ── far away ──
def hills(o,p,W,Hh,hor,rows,mist,Y):
    for i,(up,amp,f,col,k,kind) in enumerate(rows):   # up: how far their line stands above the horizon, in units of 390 wide
        s=W/390; l=line(7+i+p['seed'],W,1,f)*amp*s
        if kind=='peaks': x=np.arange(W)/W; r=np.random.default_rng(p['seed']+30+i); l=-np.max([(1-np.abs(x-c)/w_)*h_ for c,w_,h_ in zip(r.uniform(-.05,1.05,9),r.uniform(.10,.22,9),r.uniform(.4,1,9))],0).clip(0)*amp*s*2.2+line(40+i+p['seed'],W,amp*.16*s,14)
        l=hor*Hh-up*s+l; m=np.clip((Y-l)/1.5+.5,0,1)[...,None]; dn=np.clip((Y-l)/(70*s),0,1)[...,None]; c=C(col)
        if kind=='peaks':   # snow on their sunny side
            sl=np.gradient(l)[None,:]*(-1 if p['sun'][0]<0 else 1); t=np.clip(.55-sl*.55,0,1)*np.clip(1-(Y-l)/(26*s),0,1); c=c*(1-.6*t[...,None])+C(p['ice'].split()[1])*.6*t[...,None]
        o=o*(1-m*k)+(c*(1-dn)+mist*dn)*m*k
    return o
def far(p,leg,cam,W):
    Hh=W*PH//390; s=W/390; hor=(cam.hor*FH-HOR)/PH; mk=C(p['mist']); sky=[C(c) for c in p['sky'].split()]; Y,X=np.mgrid[0:Hh,0:W].astype(float); y=Y[:,:1]/Hh/max(.3,hor); o=np.stack([np.interp(y[:,0],[0,.40,.80,1.02],[c[i] for c in sky]) for i in range(3)],-1)[:,None,:].repeat(W,1); r=np.random.default_rng(p['seed']); u,v=X/s,Y/s
    add=lambda o,a,c:o*(1-a[...,None])+c*a[...,None]
    if p.get('milky'):   # the Milky Way
        k=p['milky']; d=(u-250)*.80+(v-170)*.60; al=(v-170)*.80-(u-250)*.60; n=noise(5,.020,al,d)*.5+noise(6,.05,al,d)*.35+noise(7,.12,al,d)*.2; b=np.exp(-((d+n*24)/46)**2)*(.65+n*.9); b-=np.exp(-((d-4+n*30)/11)**2)*.42*np.clip(.7+n,0,1); fade=np.clip(1.08-y/.82,0,1); o=add(o,np.clip(b,0,1)*.52*k*fade,C('#d9d2ff')); o=add(o,np.clip(np.exp(-((d+n*20)/20)**2)*(.4+n),0,1)*.35*k*fade,C('#ffe6dc'))
        for _ in range(1500):
            a=r.uniform(-330,330); q=r.normal(0,30); x_=250+q*.80-a*.60; y_=170+q*.60+a*.80
            if 1<x_<388 and 1<y_<hor*PH*.8: i,j=int(x_*s),int(y_*s); z=r.uniform(.15,.6)*(1-y_/(hor*PH)); o[j:j+max(1,int(.6*s)),i:i+max(1,int(.6*s))]+=(1-o[j:j+max(1,int(.6*s)),i:i+max(1,int(.6*s))])*z
    for _ in range(p.get('stars') or 0):
        x_,y_=r.uniform(0,W),r.uniform(0,.92*hor)*Hh; q=r.uniform(.42,.95)*s; a=r.uniform(.3,.9)*(1-(y_/Hh/hor)**2); a0,b0=int(x_),int(y_); g=slice(max(0,b0-6),b0+7),slice(max(0,a0-6),a0+7); o[g]+=(1-o[g])*(a*np.exp(-((X[g]-x_)**2+(Y[g]-y_)**2)/(q*q)))[...,None]
    sx,sy,sc=p['sunat']; sy=sy*hor; d=np.hypot(X/W-sx,(Y/Hh-sy)*Hh/W); o=add(o,np.exp(-(d/.42)**1.3)*p.get('glow',.55 if p.get('dark') else .72),C(sc))
    for x_,y_,q,c,ph in p.get('disc') or []:   # the sun, or a moon with its own shadow
        d=np.hypot(X/W-x_,(Y/Hh-y_*hor)*Hh/W); b=np.clip((q-d)*W/1.6+.5,0,1); o=add(o,np.exp(-(d/(q*3.2))**1.2)*.45,C(c)); f=np.ones_like(d) if ph is None else np.clip((np.hypot(X/W-x_-ph*q,(Y/Hh-y_*hor)*Hh/W)-q*.96)*W/2.5+.5,0,1); o=add(o,b*(.96 if ph is None else .10+.88*f),C(c))
    fc=p['far'].split(); hs=p.get('hills') or [[(34,17,3,fc[0],.7,0),(13,13,4,fc[1],.85,0)],[(9,8,4,fc[0],.7,0),(-3,7,5,fc[1],.8,0)],[(2,4,5,fc[0],.7,0),(-5,4,7,fc[1],.75,0)]][leg]
    hz=hor*Hh; under=np.clip((Y-hz)/(1.2),0,1)
    if p.get('sea'):     # water, with the light lying on it
        a,b=[C(c) for c in p['sea'].split()]; t=np.clip((Y-hz)/(Hh-hz+1),0,1)**.55; w=a*(1-t[...,None])+b*t[...,None]; gl=np.exp(-((X/W-sx)/(.05+.30*t))**2)*(1-t)*.55*(1+.8*noise(9,1,u/22,(v-hor*PH)*.55)); w=add(w,np.clip(gl,0,.8),C(sc)); o=o*(1-under[...,None])+w*under[...,None]
    elif p.get('plain'): # land, far below
        a,b=[C(c) for c in p['plain'].split()]; dd=60/np.maximum((Y-hz)/s,.5); t=np.clip((Y-hz)/(Hh*.30),0,1); n=noise(p['seed']+95,1.1,(u-195)*dd/60,dd*1.7)*.6+noise(p['seed']+96,3,(u-195)*dd/60,dd*1.7)*.4; w=mk*(1-t[...,None])+(a*(.5-n[...,None]*.8)+b*(.5+n[...,None]*.8))*t[...,None]; o=o*(1-under[...,None])+w*under[...,None]
    o=hills(o,p,W,Hh,hor,hs,mk if not p.get('sea') else o[min(Hh-1,int(hz+3)),W//2],Y) if not p.get('curve') else o
    if p.get('curve'):   # so high that the ground curves, under a thin line of air
        l=hz+((X/W-.5)**2)*W*.20; d=(l-Y)/s; o=add(o,np.where(d>0,np.exp(-d/16)*.85,0),C(p['curve'].split()[0])); o=add(o,np.clip((Y-l)/1.5+.5,0,1),C(p['curve'].split()[1])); o=add(o,np.clip((Y-l)/1.5+.5,0,1)*np.exp(-np.clip(-d,0,99)/30)*.6,C(p['curve'].split()[0]))
    if p.get('cloud'):
        c2=Cam(p,W,Hh); c2.hor=hor; c,a=clouds(p,c2,np.full((Hh,W),np.inf)); a*=np.clip((Y-hz)/(3*s),0,1)*p.get('thin',1); o=o*(1-a[...,None])+c*a[...,None]
    elif not (p.get('sea') or p.get('plain') or p.get('curve')): o=add(o,sm(0,26*s,Y-hz)*.9,mk)
    if p.get('isles'): o=isles(o,p,W,Hh,hz,mk,None,Y)
    if not p.get('curve'): o=add(o,np.where(Y<hz,np.exp(-((Y-hz)/(9*s))**2),np.exp(-((Y-hz)/(16*s))**2))*p.get('line',.92),mk)
    return np.clip(o,0,1)
def faraway(k,p):
    """A mountain from far away, in this light: picture and cover, 300 px wide"""
    m={**BASE,**M[k]}; m.pop('views',None); X,Y,H=ground(k,m); q=dict(m,rock=p['rock'],ice=p['ice'],grass=p['rock'],sun=p['sun'],snow=.44 if p['snow']<1.5 else 2,tree=-1,bare=.75,cam=(-9.0,H.max()*.95,3.0,.30),cx=0)
    for a,b in (('rock','rock'),('ice','snow'),('grass','grass')): q[b+'S'],q[b+'L']=q[a].split()
    f=f"{CACHE}/far-{k}-{abs(hash((q['rock'],q['ice'],q['sun'][0],q['snow'])))}.npz"; img,dep,cam,_,_=shade(q,X,Y,H,420,260); return img,np.isfinite(dep)*1.,.30*260
def isles(o,p,W,Hh,hz,mist,cov,Y):
    s=W/390; far_=[n for n in ('blanc','everest','annapurna','k2','kosciuszko') if n!=p.get('id')]
    for n,(x,h,w,c) in enumerate(sorted(p.get('isles') or [],key=lambda t:t[3])):   # where, how high over the clouds, how wide (units of 390), how far below the horizon
        img,al,top=faraway(far_[n%len(far_)] if p['snow']<1.5 else ('table','olympus','nevis')[n%3],p); ys=np.arange(260); t0=np.argmax(al.max(1)>0); h*=1.5; k=h*s/118; W2,H2=max(8,int(420*k)),max(8,int(260*k)); im=np.asarray(Image.fromarray((np.dstack([np.where(al[...,None]>0,img,mist),al])*255).clip(0,255).astype('u1'),'RGBA').resize((W2,H2),Image.LANCZOS))/255.; t0=int(t0*k)
        if n%2 and len(p.get('isles'))>3: im=im[:,::-1]
        Y0=int(hz+c*s-h*s)-t0; X0=int(x*s-W2/2); yy=np.arange(H2)[:,None]; edge=line(int(x)+9,W2,1,9)[None]*1.8*s; a=im[...,3]*np.clip((Y0+yy-(hz+c*s)+0*edge)/-(h*s*.26)+edge/(h*s*.26),0,1); a0,a1=max(0,X0),min(W,X0+W2); b0,b1=max(0,Y0),min(Hh,Y0+H2)
        if a1<=a0 or b1<=b0: continue
        g=(slice(b0-Y0,b1-Y0),slice(a0-X0,a1-X0)); fg=.30+.22*np.clip(1-c/30,0,1); v=(slice(b0,b1),slice(a0,a1)); A=a[g][...,None]; o[v]=o[v]*(1-A)+(im[g][...,:3]*(1-fg)+mist*fg)*A
    return o
def near(p,leg,img,dep,cam,F,kg,steep,lit,T,W):
    """The mountain, with nothing behind it"""
    Hh,_=dep.shape; s=W/390; on=np.isfinite(dep); mk=C(p['mist']); peakd=-cam.y+.2; hz0,hz1=p.get('haze',(.0,.34)); fog=lambda d:np.clip(hz0+(hz1-hz0)*np.clip((d-.6)/(peakd*1.15-.6),0,1.5),0,.85); al=np.asarray(Image.fromarray((on*255).astype('u1')).filter(ImageFilter.GaussianBlur(.55*s)))/255.*on; f=fog(np.where(on,dep,0))[...,None]; o=img*(1-f)+mk*f
    things=scatter(p,leg,F,cam,dep,kg,steep,lit,T,W); full=np.where(on[...,None],o,mk); I=Image.fromarray((np.clip(full,0,1)*255).astype('u1')).convert('RGBA'); sun=1 if p['sun'][0]>0 else -1; gs,gl=[C(c) for c in p['grass'].split()]; rs,rl=[C(c) for c in p['rock'].split()]; sprites={}; A=Image.fromarray((al*255).astype('u1'))
    dk=p.get('leaf') and [C(c) for c in p['leaf'].split()] or (gs*.62,gs*.35+gl*.62); tone=lambda kd,v:(dk if kd!='stone' else (rs*.80,rl*.98))
    for d,x,y,sz,kd,l in things:
        q=int(d*5+x)%6; b=int(np.clip(fog(d)*12,0,10)); lt=int(l>.35); key=(kd,q,b,lt)
        if key not in sprites: a,c=tone(kd,0); c=c if lt else a*.45+c*.55; sprites[key]=sprite(kd,q*7+3,a*(1-b/12)+mk*b/12,c*(1-b/12)+mk*b/12,sun)
        h=max(2,int(sz)); w=h; t=sprites[key].resize((w,h),Image.LANCZOS if h>5*s else Image.BILINEAR); sh=Image.new('RGBA',(int(w*.9),max(2,int(h*.16))),(0,0,0,0)); 
        if h>7*s: ImageDraw.Draw(sh).ellipse((0,0,sh.width-1,sh.height-1),fill=(20,28,60,46)); I.alpha_composite(sh,(max(0,int(x-sh.width/2-sun*w*.22)),max(0,int(y-sh.height*.55)))) if 0<x-sh.width<W-sh.width*2 and y<Hh-sh.height else 0
        px,py=int(x-w/2),int(y-h*.95); cx,cy=max(0,-px),max(0,-py)
        if cx<w and cy<h and px+cx<W and py+cy<Hh: t=t.crop((cx,cy,min(w,W-px),min(h,Hh-py))); I.alpha_composite(t,(px+cx,py+cy)); A.paste(255,(px+cx,py+cy),t.getchannel('A'))
    o=np.asarray(I.convert('RGB'))/255.; al=np.asarray(A)/255.; Y,X=np.mgrid[0:Hh,0:W]
    if p.get('cloud'):   # the clouds in front of the mountain
        z=p['cloud']; c,a=clouds(p,cam,dep); a=np.asarray(Image.fromarray((a*255).astype('u1')).filter(ImageFilter.GaussianBlur(.6*s)))/255.; a=a*sm(.02*Hh,.09*Hh,Y-cam.hor*Hh)*np.where(on,1,.0+sm(.10*Hh,.24*Hh,Y-cam.hor*Hh))*p.get('thin',1); na=a+al*(1-a); o=(c*a[...,None]+o*(al*(1-a))[...,None])/np.maximum(na,1e-4)[...,None]; al=na
    lo0,lo1=p.get('low',(.80,.985)); wob=(line(41,W,.016,3)+line(42,W,.007,6))[None,:]; m=sm(lo0,lo1,Y/Hh+wob); na=m+al*(1-m); o=(mk*m[...,None]+o*(al*(1-m))[...,None])/np.maximum(na,1e-4)[...,None]; o=np.where(na[...,None]<.004,mk,o); return np.dstack([np.clip(o,0,1),na])
def flag(fr,x,W):
    """Where the flag stands: on the edge you see, at the peak"""
    c=int(np.clip(x,2,W-3)); return [round(c*390/W,1),round(float(np.argmax(fr[:,c,3]>.5))*390/W+1,1)]
PH=844
from PIL import ImageDraw
def three(k,out,W,legs=(0,1,2)):
    p={**BASE,**M[k]}; p.pop('views',None); p.pop('cloud',None); p.setdefault('ice','#ffffff #ffffff'); X,Y,H=ground(k,p); Hh=W*FH//390
    for leg in legs:
        q={**p,**LOOK[k].get('all',{}),**LOOK[k]['legs'][leg],'id':k}; q,tc=cam_of(q,leg,H,X,Y); q['cloud']=q.get('cloud') and (q['cloud'][0]*tc[2]/1.45*1.0,*q['cloud'][1:])
        for a,b in (('rock','rock'),('ice','snow'),('grass','grass')): q[b+'S'],q[b+'L']=q[a].split()
        cy=q['cam'][0]; st=(.0030,.0024,.0020)[leg]; wx=(1.25,.95,.72)[leg]; F=Fine(q,X,Y,H,max(-EXT+.01,tc[0]-wx),min(EXT-.01,tc[0]+wx),max(-EXT+.01,cy+.22),min(EXT,tc[1]+.22),st); top=H.max(); col,kg,steep,lit=colours(q,F,H,top)
        qc=dict(q); _c=coarse(qc,X,Y,H); img,dep,cam=look(q,F,col,W,Hh,H,_c); T=way(q,leg,F,cam,dep,img,tc); fr=near(q,leg,img,dep,cam,F,kg,steep,lit,T,W); bg=far(q,leg,cam,W*2//3)
        r=np.random.default_rng(1); I=Image.fromarray((np.clip(fr*255+np.dstack([r.uniform(-.5,.5,fr.shape[:2]+(3,)),np.zeros(fr.shape[:2])]),0,255)).astype('u1'),'RGBA'); B=Image.fromarray((np.clip(bg+r.uniform(-.5,.5,bg.shape)*1.6/255,0,1)*255).astype('u1')); n=leg+1
        I.save(f'{out}/{k}-{n}.webp',quality=82,alpha_quality=80,method=4); B.save(f'{out}/{k}-{n}far.webp',quality=86,method=4)
        json.dump(dict(sky=q['sky'].split()[0],mist=q['mist'],dark=bool(q.get('dark')),sun=1 if q['sun'][0]>0 else -1,peak=flag(fr,cam.proj(*tc)[0],W) if leg<2 else T[-1][:2],way=T),open(f'{out}/{k}-{n}.json','w'),separators=(',',':'))
        if os.environ.get('PLAIN'):
            a=B.resize((W,W*PH//390)).convert('RGBA'); u=int(UP*W/390*.5); a.alpha_composite(I.crop((0,u,W,u+a.height))); d=ImageDraw.Draw(a); d.line([(x*W/390,y*W/390-u) for x,y,*_ in T],fill='#ff7a1f',width=max(2,int(3*W/390))); a.convert('RGB').save(f'{out}/{k}-{n}.png')
        print(k,n,'KB',os.path.getsize(f'{out}/{k}-{n}.webp')//1024,os.path.getsize(f'{out}/{k}-{n}far.webp')//1024,flush=True)
def whole(k,out,W,to):
    p={**BASE,**M[k]}; p.pop('views',None); p.pop('cloud',None); p.setdefault('ice','#ffffff #ffffff'); X,Y,H=ground(k,p); a=LOOK[k].get('all',{}); q={**p,**a,**LOOK[k]['legs'][2],'id':k,'cam':p['cam'],'cx':p.get('cx',0),'low':(.70,.90)}; q['wood']=(a.get('wood',('pine',.05,1))[0],a.get('wood',('pine',.05,1))[1]*.55,a.get('wood',('pine',.05,1))[2]*1.5); q['stone']=.012; q['cloud']=q.get('cloud') and (.30,min(.9,q['cloud'][1]),*q['cloud'][2:])
    for x,b in (('rock','rock'),('ice','snow'),('grass','grass')): q[b+'S'],q[b+'L']=q[x].split()
    q['disc']=[(x,y*.86,*z) for x,y,*z in q.get('disc') or []]; q['isles']=[(x,h*.8,w*.8,c*.5) for x,h,w,c in q.get('isles') or []]; Hh=W*PH//390; F=Fine(q,X,Y,H,-1.35,1.35,-EXT+.01,.75,.0034); col,kg,steep,lit=colours(q,F,H,H.max()); img,dep,cam=look(q,F,col,W,Hh,H,coarse(q,X,Y,H)); j=json.load(open(f'{out}/{k}.json')); fr=near(q,0,img,dep,cam,F,kg,steep,lit,j['way'],W); c2=Cam(q,W,Hh); c2.hor=(q['cam'][3]*PH+HOR)/FH; bg=far(q,2,c2,W); o=bg*(1-fr[...,3:])+fr[...,:3]*fr[...,3:]
    Image.fromarray((np.clip(o+np.random.default_rng(1).uniform(-.5,.5,o.shape)*1.4/255,0,1)*255).astype('u1')).save(f'{to}/{k}.webp',quality=86,method=4); json.dump(dict(sky=q['sky'].split()[0],mist=q['mist'],dark=bool(q.get('dark')),sun=1 if q['sun'][0]>0 else -1,way=j['way']),open(f'{to}/{k}.json','w'),separators=(',',':')); print(k,'whole KB',os.path.getsize(f'{to}/{k}.webp')//1024,flush=True)
def coarse(q,X,Y,H):
    class G: pass
    g=G(); g.X,g.Y,g.H=X,Y,H; g.st=2*EXT/(N-1); g.d=np.zeros_like(H); g.gx,g.gy=np.meshgrid(np.arange(N).astype(float),np.arange(N).astype(float)); return colours(q,g,H,H.max())[0]
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for a in sys.argv[3:] or M: k,_,l=a.partition(':'); whole(k,os.path.dirname(os.path.abspath(__file__))+'/../../src/climb/art',int(sys.argv[2]),sys.argv[1]) if l=='0' else three(k,sys.argv[1],int(sys.argv[2]),[int(l)-1] if l else (0,1,2))
