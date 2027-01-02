// The 2.5D pictures of the notifications: each is a small model, lit softly and photographed once. The app only gets the
// flat picture (with its own soft shadow, on nothing), so it's as light as any other picture.
//   node tools/notify-art/clay.cjs <folder> [names]        writes <folder>/<name>.png
// Models are in models.cjs: x = right, y = up (0 = the ground), z = towards you. About 2 wide and 2 high.
const { MODELS } = require('./models.cjs');

const HEAD = `#version 300 es
precision highp float; out vec4 o; uniform vec2 R, OFF; uniform vec4 VIEW; uniform vec2 TURN;
float D; vec3 C; float G;
void put(float d, vec3 c, float g){ if(d<D){ D=d; C=c; G=g; } }
vec3 hex(int h){ vec3 c=vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.; return pow(c,vec3(2.2)); }
#define OR hex(0xff8426)
#define OD hex(0xe8600f)
#define OL hex(0xffb070)
#define BL hex(0x1cb0f6)
#define BD hex(0x0f86d0)
#define BX hex(0x9bddfb)
#define YE hex(0xffc61a)
#define YD hex(0xf09a0a)
#define MI hex(0x18c99c)
#define MD hex(0x0d9a78)
#define RE hex(0xff4f4f)
#define RD hex(0xd93446)
#define VI hex(0x9a63ec)
#define VD hex(0x6a3fc4)
#define PI hex(0xff9ab8)
#define IN hex(0x2c3752)
#define WH hex(0xf4f6fb)
#define GY hex(0xc3cbdb)
#define BR hex(0x9a6238)
#define BN hex(0x6b4226)
#define SK hex(0xffd9a6)
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ball(vec3 p,float r){ return length(p)-r; }
float egg(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float stick(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,c=b-a; return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.))-r; }
float cyl(vec3 p,float r,float h,float e){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; } // standing
float coin(vec3 p,float r,float h,float e){ return cyl(p.xzy,r,h,e); } // facing you
float ring(vec3 p,float r,float t){ return length(vec2(length(p.xz)-r,p.y))-t; } // lying
float hoop(vec3 p,float r,float t){ return ring(p.xzy,r,t); } // facing you
float cone(vec3 p,float r1,float r2,float h){ if(r1-r2>h*.93)return egg(p,vec3(r1,h,r1)); float b=(r1-r2)/h,a=sqrt(1.-b*b); vec2 q=vec2(length(p.xz),p.y); float k=dot(q,vec2(-b,a)); if(k<0.)return length(q)-r1; if(k>a*h)return length(q-vec2(0,h))-r2; return dot(q,vec2(a,b))-r1; }
float slab2(float d,float z,float h,float e){ vec2 w=vec2(d,abs(z)-h)+e; return min(max(w.x,w.y),0.)+length(max(w,0.))-e; } // a flat shape, thick
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,c=b-a; return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.)); }
float star2(vec2 p,float r,float rf){ const vec2 k1=vec2(.809016994,-.587785252),k2=vec2(-k1.x,k1.y); p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r; vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0,1); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }
float tri2(vec2 p,vec2 a,vec2 b,vec2 c){ vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c; vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.); float s=sign(e0.x*e2.y-e0.y*e2.x); vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x))); return -sqrt(d.x)*sign(d.y); }
float box2(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float drop(vec3 p,float r,float h){ float b=(r-.012)/h,a=sqrt(1.-b*b); vec2 q=vec2(length(p.xz),p.y); float k=dot(q,vec2(-b,a)); if(k<0.)return length(q)-r; if(k>a*h)return length(q-vec2(0,h))-.012; return dot(q,vec2(a,b))-r; }
vec3 fire(vec3 f,float r){ return mix(hex(0xff7a1a),hex(0xffe88a),smoothstep(r*.8,r*.3,length((f.xy-vec2(r*.1,-r*.15))*vec2(1.25,.9)))); }
float dot2(vec3 v){ return dot(v,v); }
float sheet(vec3 p,vec3 a,vec3 b,vec3 c,float t){ vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c,n=cross(ba,ac); return sqrt(sign(dot(cross(ba,n),pa))+sign(dot(cross(cb,n),pb))+sign(dot(cross(ac,n),pc))<2.?min(min(dot2(ba*clamp(dot(ba,pa)/dot2(ba),0.,1.)-pa),dot2(cb*clamp(dot(cb,pb)/dot2(cb),0.,1.)-pb)),dot2(ac*clamp(dot(ac,pc)/dot2(ac),0.,1.)-pc)):dot(n,pa)*dot(n,pa)/dot2(n))-t; }
void flag(vec3 p,float h,vec3 c){ put(stick(p,vec3(0),vec3(0,h,0),.022),IN,.3); vec3 q=p-vec3(.17,h-.1,.02*sin(p.x*16.)); put(box(q,vec3(.17,.1,.018),.016),c,.3); }
`;
const TAIL = `
float map(vec3 p){ D=1e3; C=vec3(1); G=.3; scene(p); return D; }
float shade(vec3 a,vec3 l){ float t=.03,r=1.; for(int i=0;i<34;i++){ float h=map(a+l*t); r=min(r,10.*h/t); t+=clamp(h,.02,.2); if(r<.005||t>4.)break; } r=clamp(r,0.,1.); return r*r*(3.-2.*r); }
float corner(vec3 p,vec3 n){ float a=0.,k=1.; for(int i=1;i<6;i++){ float h=.07*float(i); a+=(h-map(p+n*h))*k; k*=.72; } return clamp(1.-1.35*a,0.,1.); }
vec4 look(vec2 uv){
  float ya=TURN.x, pi=TURN.y; vec3 f=-vec3(sin(ya)*cos(pi),sin(pi),cos(ya)*cos(pi)),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
  vec3 ro=vec3(VIEW.x,VIEW.y,0)-f*9.+(r*uv.x+u*uv.y)*VIEW.z*.82, tgt=vec3(VIEW.x,VIEW.y,0)+(r*uv.x+u*uv.y)*VIEW.z, rd=normalize(tgt-ro);
  float t=6.; bool hit=false; for(int i=0;i<150;i++){ float h=map(ro+rd*t); if(h<.0012){hit=true;break;} t+=h*.8; if(t>13.)break; }
  vec3 L=normalize(vec3(-.55,.95,.62)),F=normalize(vec3(.8,.35,.5));
  if(!hit){ float g=-ro.y/rd.y; if(rd.y>-.01||VIEW.w<.5)return vec4(0); vec3 p=ro+rd*g; float s=1.-shade(p+vec3(0,.004,0),normalize(vec3(-.25,1.,.3))),a=1.-corner(p,vec3(0,1,0)); vec2 m=vec2(R.x/R.y,1.)-abs(uv); float k=clamp(s*.2+a*.36,0.,.46)*smoothstep(0.,.3,min(m.x,m.y)); return vec4(vec3(.08,.1,.2)*k,k); }
  vec3 p=ro+rd*t; map(p); vec3 c=C; float g=G; vec2 e=vec2(.0016,0); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));
  float sh=shade(p+n*.012,L),ao=corner(p,n),df=max(dot(n,L),0.),wr=max((dot(n,L)+.35)/1.35,0.),nv=max(dot(n,-rd),0.);
  vec3 lit=vec3(1.,.96,.9)*mix(wr*.35,df,.72)*mix(.25,1.,sh)*1.75+mix(vec3(.62,.6,.66),vec3(.78,.86,1.),n.y*.5+.5)*.62*ao+vec3(1.,.9,.85)*max(dot(n,F),0.)*.22*ao;
  vec3 col=c*lit; col+=c*c*(1.-ao)*.35; // (light that bounces inside)
  vec3 H=normalize(L-rd); float sp=pow(max(dot(n,H),0.),mix(18.,160.,g))*mix(.12,1.1,g)*sh; vec3 rf=reflect(rd,n); float win=smoothstep(.55,.95,rf.y)*.24*g+pow(1.-nv,4.)*.3*ao; col+=vec3(sp)+win*vec3(.9,.95,1.);
  if(g>1.)col=c*(1.05+.35*nv);
  col=col/(1.+max(max(col.r,col.g),col.b)*.13)*mix(1.,.9,smoothstep(.35,.75,min(min(c.r,c.g),c.b))); col=pow(clamp(col,0.,1.),vec3(1./2.2)); float y=dot(col,vec3(.3,.59,.11)); col=clamp(mix(vec3(y),col,1.1),0.,1.); return vec4(col,1.);
}
void main(){ vec2 s=vec2(0); vec4 a=vec4(0); for(int j=0;j<2;j++)for(int i=0;i<2;i++){ vec2 q=gl_FragCoord.xy+OFF+vec2(float(i),float(j))*.5-.25; a+=look((2.*q-R)/R.y); } o=a/4.; }`;

/** Runs in the browser: the picture as a PNG */
function shoot([src, w, h, view, turn]) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}')); g.attachShader(p, sh(g.FRAGMENT_SHADER, src)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0);
  const U = n => g.getUniformLocation(p, n); g.uniform2f(U('R'), w, h); g.uniform2f(U('OFF'), 0, 0); g.uniform4f(U('VIEW'), ...view); g.uniform2f(U('TURN'), ...turn);
  g.enable(g.SCISSOR_TEST); for (let y = 0; y < h; y += 32) { g.scissor(0, y, w, 32); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); }
  const png = cv.toDataURL('image/png').split(',')[1]; g.getExtension('WEBGL_lose_context').loseContext(); // (a page holds only so many)
  if (!png) throw new Error('no picture');
  return png;
}

/** All of them (or those asked for) into a folder */
async function photograph(dir, only, log) {
  const { chromium } = require('playwright'), fs = require('fs'), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const source = k => { const m = MODELS[k]; return [HEAD + `void scene(vec3 p){${m.glsl}}` + TAIL, m.w || 320, m.h || 320, [m.x || 0, m.y ?? .92, m.zoom || 1.22, m.ground === false ? 0 : 1], m.turn || [.42, .34]]; }, mark = k => require('crypto').createHash('md5').update(JSON.stringify(source(k))).digest('hex');
  const todo = Object.keys(MODELS).filter(k => (!only || only.test(k)) && !(fs.existsSync(`${dir}/${k}.md5`) && fs.readFileSync(`${dir}/${k}.md5`, 'utf8') === mark(k))); // (only what changed)
  await Promise.all([0, 1].map(async () => { const p = await b.newPage(); for (let k; (k = todo.shift());) { const t = Date.now(); try { const png = Buffer.from(await p.evaluate(shoot, source(k)), 'base64'); fs.writeFileSync(`${dir}/${k}.png`, png); fs.writeFileSync(`${dir}/${k}.md5`, mark(k)); if (log) console.log(k, Date.now() - t, 'ms'); } catch (e) { console.log(k, 'FAILED', e.message.slice(0, 300)); } } }));
  await b.close();
}
/** Where they're kept between runs */
const CLAY = require('path').join(require('os').tmpdir(), 'noto-clay');
module.exports = { photograph, CLAY };
if (require.main === module) photograph(process.argv[2], process.argv[3] && new RegExp(process.argv[3]), true);
