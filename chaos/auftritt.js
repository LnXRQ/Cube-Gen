// Jede Sorte hat ihren Auftritt: Das Pack auf dem Band wächst zum ganzen Gemälde, dort passiert etwas (Feuer, Nebel, Funken …), dann schrumpft
// es wieder zum Pack. Dauert knapp zwei Sekunden. Gemalt wird auf der Grafikkarte (WebGL), je Sorte ein eigenes kleines Programm.
export const DAUER = 1.9;                       // Sekunden
const AUF = .27, ZU = .3;                       // so lange wächst und schrumpft das Bild
// Zeitrechnung in den Programmen: t = Sekunden seit dem Halt, der Knall sitzt bei .26. q = Bildschirm, Mitte 0, Höhe 1, unten plus. an(uv) = Stelle im Gemälde.
const KOPF = `precision highp float;
uniform vec2 R; uniform float t; uniform vec4 box; uniform float rund, deck, packt, aus; uniform sampler2D P, K; uniform vec2 pq, fc, sh; uniform vec3 far;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float a=h1(p); return vec2(a,h1(p+a+7.1)); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
float fb3(vec2 p){ float s=0.,a=.55; for(int i=0;i<3;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.7; a*=.5; } return s; }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec2 an(vec2 uv){ return (uv-fc)*pq; }
vec2 zuv(vec2 q){ return fc+q/pq; }
vec3 B(vec2 q){ vec2 u=zuv(q); float d=max(max(-u.x,u.x-1.),0.); u.x=abs(mod(u.x+1.,2.)-1.); u.y=clamp(u.y,.002,.998); return texture2D(P,u).rgb*exp(-d*8.); }
mat2 dreh(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float hub(float a,float b,float x){ return clamp((x-a)/(b-a),0.,1.); }
float puls(float a,float an_,float ab){ float x=t-a; return x<0.?0.:min(1.,x/an_)*exp(-max(0.,x-an_)*ab); }
float str(vec2 r,float k,float v){ vec2 n=normalize(r+1e-5); return n2(n*k+v)*.6+n2(n*k*2.7-v*1.4)*.5; }
vec3 feu(float x){ x=clamp(x,0.,1.6); return vec3(min(1.25,x*2.5),clamp(x*1.55-.42,0.,.95),clamp(x*1.7-1.35,0.,.62)); }
// Schwebeteilchen: Raster mit je einem Punkt, v = Bewegung, g = Größe
float staub(vec2 q,float n,vec2 v,float g){ vec2 p=q*n-v*t*n,i=floor(p),f=fract(p); vec2 o=.2+.6*h2(i); float w=.55+.45*sin(t*(3.+6.*h1(i+3.))+h1(i)*40.); return smoothstep(g*(.45+.75*h1(i+5.)),0.,length(f-o))*w*step(.62,h1(i+9.)); }
// Lichtbogen von a nach b, k = Zufall
float bogen(vec2 q,vec2 a,vec2 b,float k,float w){ vec2 d=b-a; float l=length(d); d/=l; vec2 r=q-a; float x=dot(r,d),y=dot(r,vec2(-d.y,d.x)),m=clamp(x/l,0.,1.),z=sin(m*3.14159);
  y+=((fb3(vec2(x*7.+k*13.,k*5.7))-.48)*w+(n2(vec2(x*34.,k*9.1))-.5)*w*.22)*z*l; float e=step(0.,x)*step(x,l); return e*(.0024/(abs(y)+.0011))*(.45+.55*z); }
float stern(vec2 p,float g){ vec2 a=abs(p); return g*g*.02/(a.x*a.y*40.+dot(p,p)*3.+g*g*.012)*smoothstep(g,0.,length(p)); }
`;
const FUSS = `
void main(){
  vec2 f=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y), m=box.xy+box.zw*.5, h=box.zw*.5, e=abs(f-m)-h+rund; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-rund, in_=clamp(.5-d,0.,1.);
  float g=max(box.z/R.x,box.w/R.y); vec2 q=(f-m)/(g*R.y)+sh; vec3 c=vec3(0.);
  if(in_>0.){ c=fx(q); float A=R.x/R.y; vec2 v=q/vec2(max(A,1.),1.); c*=1.-.42*smoothstep(.32,.85,length(v)); c*=1.-.5*smoothstep(.16,.5,q.y)*smoothstep(1.,.55,t/1.9); float bz=puls(.2,.05,11.); c=c*(1.+1.5*bz)+vec3(1.,.97,.9)*.13*bz; c=c/(1.+max(vec3(0.),c-.82)*.62);
    c=mix(c,texture2D(K,clamp((f-m)/max(box.z/480.,box.w/760.)/vec2(480.,760.)+.5,0.,1.)).rgb,packt); }
  float a=in_+(1.-in_)*deck; gl_FragColor=vec4(clamp(c,0.,1.)*in_,a)*aus; }`;
// w = wie breit das Gemälde höchstens stehen muss (Anteil der Bildschirmbreite, Rest wird gespiegelt und dunkel), f = Blickpunkt, z = Zoom von – bis, r = Rütteln
const F = {
vintage: {f: [.503, .5], z: [1.3, 1.06], x: `
vec3 fx(vec2 q){ vec2 a=an(vec2(.503,.42)); float E=.22+.62*puls(.24,.12,1.6); vec3 c=B(q),s=vec3(0.); vec2 d=(a-q)/22.,p=q+d*h1(q*91.); float w=1.;
  for(int i=0;i<18;i++){ vec3 b=B(p); s+=b*pow(lum(b),3.)*w; w*=.93; p+=d; } s/=8.;
  vec2 r=q-a; float l=length(r),st=pow(str(r,4.2,t*.8),2.6)*2.6;
  c=c*(.62+.25*E)+s*vec3(1.35,1.08,.68)*E*.62; c+=vec3(1.,.84,.5)*(st*exp(-l*1.5)*.85+.022/(l*l+.03))*E;
  c+=vec3(1.,.85,.5)*(staub(q,9.,vec2(.05,-.12),.09)+staub(q+3.,17.,vec2(-.04,-.2),.1)*.8)*hub(.3,.7,t); return c; }`},
commander: {f: [.5, .26], z: [1.16, 1.04], w: 1, r: .004, x: `
vec3 fx(vec2 q){ vec2 a=an(vec2(.3,.12)),b=an(vec2(.62,.2)),m=an(vec2(.75,.72)); float k=exp(-dot(q-a,q-a)*9.)+.8*exp(-dot(q-b,q-b)*26.)+.7*exp(-dot(q-m,q-m)*22.);
  q+=k*.016*vec2(sin(q.x*17.+q.y*9.+t*17.),sin(q.x*13.-q.y*6.+t*21.)); vec3 c=B(q)*1.08; float G=hub(.2,.45,t);
  float bl=puls(.3,.03,9.)+.7*puls(.62,.03,10.); c*=1.+bl*vec3(.9,1.,1.35)*smoothstep(.35,-.5,q.y); vec2 z=an(vec2(.95,.02)); c+=vec3(.8,.88,1.)*(bogen(q,an(vec2(1.12,-.05)),an(vec2(1.02,.42)),floor(t*14.),.34)+.6*bogen(q,an(vec2(1.07,.12)),an(vec2(1.22,.36)),floor(t*14.)+3.,.4))*min(1.,bl*2.4);
  float s=fbm(vec2(q.x*1.6+t*4.6,q.y*4.6-q.x*.7)); s=smoothstep(.4,.74,s)*smoothstep(-.45,.4,q.y); float st=smoothstep(.8,1.,n2(vec2(q.x*1.7+t*13.,q.y*88.+q.x*3.)))*n2(vec2(q.x*2.+t*8.,q.y*5.));
  c=mix(c,vec3(.93,.8,.6),s*.72*G); c+=vec3(1.,.9,.74)*st*.6*G; c+=vec3(1.,.85,.6)*(staub(vec2(q.x*.35,q.y),20.,vec2(-1.1,-.2),.16)+staub(vec2(q.x*.3,q.y)+4.,34.,vec2(-1.4,-.1),.2))*G; return c; }`},
themen: {f: [.5, .46], z: [1.2, 1.05], x: `
float herz(vec2 p){ p.x=abs(p.x); p.y=-p.y+.42; p*=1.05; float a=p.x+p.y>1.?length(p-vec2(.25,.75))-.3536:min(length(p-vec2(0.,1.)),length(p-.5*max(p.x+p.y,0.)))*sign(p.x-p.y); return a; }
float farbe(vec2 p,float k){ if(k<1.) return herz(p); if(k<2.) return (abs(p.x)*1.35+abs(p.y))-.6; if(k<3.){ vec2 r=vec2(p.x,-p.y); return min(herz(r+vec2(0.,.06)),max(abs(p.x)-.05-.12*max(0.,p.y-.2),abs(p.y-.4)-.24)); }
  p.y+=.05; float a=min(length(p-vec2(0.,-.3))-.25,min(length(p-vec2(.27,.08))-.25,length(p-vec2(-.27,.08))-.25)); return min(a,max(abs(p.x)-.05-.12*max(0.,p.y-.2),abs(p.y-.33)-.28)); }
vec3 fx(vec2 q){ vec3 c=B(q)*(1.04+.25*puls(.24,.05,5.)); vec2 a=an(vec2(.47,.66));
  for(int i=0;i<11;i++){ float k=float(i),s=.24+k*.052,x=t-s; if(x<0.||x>1.25) continue; float w=h1(vec2(k,2.7))*6.2832+k*2.4,g=.07+.36*x*x+.05*x; vec2 z=a+vec2(cos(w)*1.25,sin(w)*.62-.42)*(x*1.05)+vec2(0.,x*x*.55);
    vec2 p=dreh(w+x*(3.+3.*h1(vec2(k,5.)))*(h1(vec2(k,8.))>.5?1.:-1.))*(q-z)/g; float y=cos(x*(7.+4.*h1(vec2(k,3.)))+k); p.x/=max(.06,abs(y)); vec2 e=abs(p)-vec2(.62,.9)+.12; float d=(length(max(e,0.))+min(max(e.x,e.y),0.)-.12)*g*max(.25,abs(y));
    vec2 e2=abs(p-vec2(.09,.12))-vec2(.62,.9)+.12; float d2=length(max(e2,0.))-.12; c*=1.-.4*smoothstep(.16,-.05,d2);
    float in_=smoothstep(.0022,-.0008,d); if(in_<=0.) continue; vec3 f; float art=mod(k*3.+floor(k/4.),4.);
    if(y>0.){ f=vec3(.97,.95,.89); vec3 tf=art<2.?vec3(.8,.1,.13):vec3(.08,.09,.14); float m=smoothstep(.03,-.03,farbe(p*1.15,art)); vec2 ec=p.y<0.?p:-p; m=max(m,smoothstep(.08,-.08,farbe((ec-vec2(-.44,-.68))*5.2,art))); f=mix(f,tf,m); }
    else { f=mix(vec3(.07,.32,.27),vec3(.36,.79,.65),smoothstep(.42,.5,abs(fract((p.x+p.y)*4.)-.5))+smoothstep(.42,.5,abs(fract((p.x-p.y)*4.)-.5))); vec2 e3=abs(p)-vec2(.5,.78); f=mix(f,vec3(.95,.93,.86),smoothstep(-.01,.01,max(e3.x,e3.y))); }
    f*=.72+.3*abs(y)+.12*p.y*-1.; c=mix(c,f,in_*smoothstep(1.25,1.,x)); } return c; }`},
neuzeit: {f: [.62, .42], z: [1.12, 1.03], x: `
vec3 fx(vec2 q){ float A=R.x/R.y,s=mix(-.62*A,.66*A,smoothstep(.26,1.3,t)),d=q.x-s; vec3 c; float zit=step(.86,h1(vec2(floor(q.y*26.),floor(t*16.))))*exp(-abs(d)*5.);
  q.x+=zit*.05*(h1(vec2(floor(q.y*26.),floor(t*16.)+4.))-.5);
  if(d<0.){ c=B(q)*(1.06+.5*exp(d*9.)); }
  else { float g=mix(46.,20.,clamp(d*1.4,0.,1.)); vec2 z=(floor(q*g)+.5)/g; float L=lum(B(z)),e=.0035; float k=length(vec2(lum(B(q+vec2(e,0.)))-lum(B(q-vec2(e,0.))),lum(B(q+vec2(0.,e)))-lum(B(q-vec2(0.,e))))); vec2 i=abs(fract(q*g)-.5);
    c=vec3(.01,.03,.1)+mix(vec3(.05,.3,.9),vec3(.95,.15,.75),clamp(d*.9+.1*sin(t*9.),0.,1.))*(k*2.2+L*.34*step(max(i.x,i.y),.42)); c+=vec3(.2,.6,1.)*smoothstep(.47,.5,max(i.x,i.y))*.13; }
  c+=vec3(.55,.9,1.)*(.010/(abs(d)+.006))*(.8+.4*n2(vec2(q.y*40.,t*30.)))*smoothstep(1.42,1.2,t); c+=vec3(.4,.8,1.)*staub(q,26.,vec2(.5,0.),.13)*exp(-abs(d)*4.)*1.6; c*=.95+.05*sin(gl_FragCoord.y*1.6); return c; }`},
masters: {f: [.5, .52], z: [1.32, 1.08], x: `
vec3 fx(vec2 q){ float s=smoothstep(.2,.85,t); vec2 a=an(mix(vec2(.12,.42),vec2(.51,.5),s)); vec3 b=B(q); vec2 r=(q-a)*vec2(.85,1.); float l=length(r),g=.2+.2*s+1.5*smoothstep(.8,1.15,t),L=smoothstep(g*1.5,g*.35,l); float K=puls(.86,.08,2.2);
  vec3 hell=pow(b,vec3(.62))*vec3(1.75,1.5,1.12); vec3 c=mix(b*.22,hell*(.95+.6*K),L);
  vec2 o=an(vec2(.1+.4*s,-.25)),d=a-o,p=q-o; float h=dot(p,d)/dot(d,d),y=abs(p.x*d.y-p.y*d.x)/length(d); float ke=smoothstep(.05+.24*h,0.,y)*step(0.,h)*smoothstep(1.35,.4,h); c+=vec3(1.,.82,.5)*ke*(.2+.16*fbm(q*4.-vec2(t*.6,0.)))*(1.-.6*smoothstep(.9,1.2,t));
  c+=vec3(1.,.78,.36)*(staub(q,11.,vec2(.06,-.1),.08)+staub(q+5.,21.,vec2(-.05,-.16),.1))*(.25+L)*1.2*hub(.3,.8,t); c+=vec3(1.,.8,.4)*K*.2*exp(-l*2.); return c; }`},
oldschool: {oben: 1, f: [.52, .68], z: [1.14, 1.04], r: .006, x: `
vec3 fx(vec2 q){ vec2 w=an(vec2(.905,.235)),r=q-w; float k=exp(-dot(r,r)*42.); q=w+dreh(k*t*3.4)*r; vec2 a=an(vec2(.405,.865)); float F=hub(.24,.42,t)*(1.-hub(1.35,1.75,t)); q+=(vec2(n2(q*14.+vec2(0.,t*9.)),n2(q*14.+9.-vec2(0.,t*9.)))-.5)*.012*F;
  vec3 c=B(q); vec2 z=normalize(vec2(1.,-.36)),p=q-a; float x=dot(p,z),y=dot(p,vec2(-z.y,z.x))+.05*sin(x*5.-t*8.)*x; float L=2.6*hub(.24,.62,t),b=.028+x*.3; float n=fbm(vec2(x*3.4-t*9.5,y/b*1.25+3.))*1.15+.45*fbm(vec2(x*8.-t*17.,y*11.));
  float f=(1.-smoothstep(.15,1.15,abs(y)/b+.35*x/2.))*smoothstep(-.015,.02,x)*smoothstep(L,L*.55,x)*F; float fl=f*(.02+pow(n,1.5)*1.5); c*=1.+F*1.5*vec3(1.,.5,.18)*exp(-length(p-z*.45)*1.5)*(.92+.08*sin(t*15.)); c*=1.-.35*F*(1.-smoothstep(0.,1.,f*2.));
  c=mix(c,feu(fl*1.05),smoothstep(.12,.42,fl)); c+=vec3(1.,.5,.15)*pow(max(0.,1.-abs(y)/(b*2.6)),2.)*smoothstep(L,0.,x)*step(0.,x)*.45*F; c+=vec3(1.,.55,.2)*(staub(q,15.,vec2(.9,-.5),.08)+staub(q+4.,24.,vec2(1.3,-.7),.09))*F*1.6; return c; }`},
block: {f: [.5, .47], z: [1.22, 1.05], w: .94, x: `
vec3 fx(vec2 q){ vec3 c=B(q)*1.05; float T=hub(.2,1.5,t),of=.1+1.5*smoothstep(.22,1.35,t); vec2 w=vec2(t*.95,t*.1); float a=fbm(q*2.1+w+fbm(q*3.-w)*1.1),b=fbm(q*4.6+w*2.1+4.); float l=length((q-an(vec2(.5,.47)))*vec2(1.,.75));
  float D=smoothstep(.3,.72,a*.75+b*.35+.55*smoothstep(of-.75,of+.1,l)-.12); float vorn=smoothstep(.12,.42,lum(c)); D*=mix(.32+.68*(1.-hub(.3,.65,t)),1.,vorn); D=max(D,1.-smoothstep(.2,.55,t+.18*a));
  vec3 n=mix(vec3(.62,.72,.86),vec3(.97,.98,1.),b*.9+.25); c=mix(c,n,clamp(D,0.,1.)*.96); float s=smoothstep(.78,1.,n2(vec2(q.x*1.5+t*9.,q.y*52.+q.x*4.)))*n2(q*3.+t); c+=s*.22*T; return c; }`},
urza: {f: [.51, .4], z: [1.24, 1.06], r: .003, x: `
vec3 fx(vec2 q){ vec2 a=an(vec2(.525,.135)); vec3 b=B(q); float k=floor(t*17.),E=hub(.22,.3,t)*(1.-.75*hub(1.45,1.8,t)),fl=E*(.88+.16*n2(vec2(t*6.,1.)))+puls(.26,.03,5.); float l=length(q-a); vec3 c=b*(.8-.25*E)+pow(b,vec3(.58))*vec3(.62,.85,1.5)*fl*1.15*exp(-l*1.15);
  float s=0.; for(int i=0;i<7;i++){ float j=float(i),w=j*.8976+.5*h1(vec2(k,j))+.3,r=.38+.62*h1(vec2(k+3.,j)); s+=step(.24,h1(vec2(k,j+20.)))*bogen(q,a,a+vec2(cos(w)*1.15,sin(w))*r,k+j*7.,.3); }
  c+=vec3(.6,.8,1.)*s*E*1.2; c+=vec3(.55,.75,1.)*(.0075/(l*l+.006))*fl; c+=vec3(1.,.75,.45)*staub(q-a,20.,vec2(.1,.75),.09)*E*exp(-l*1.6)*2.2; return c; }`},
collector: {f: [.5, .35], z: [1.14, 1.03], w: 1, x: `
vec3 reg(float x){ return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67))); }
vec3 fx(vec2 q){ vec3 c=B(q)*1.05; float A=R.x/R.y,L=lum(c),x=dot(q,normalize(vec2(1.,.55))),s=mix(-1.25,1.25,smoothstep(.24,1.35,t)),d=x-s*max(1.,A*.62); float korn=.75+.5*n2(q*150.);
  float band=exp(-d*d*9.),E=hub(.24,.4,t); c+=reg(x*1.5+L*.55-t*.75+.25*fbm(q*5.))*korn*(.2+.62*band)*(.25+L*1.25)*E; c+=vec3(1.,.97,.9)*exp(-d*d*260.)*.6*E;
  for(int i=0;i<16;i++){ float j=float(i),z=.26+j*.075,g=t-z; if(g<0.||g>.6) continue; vec2 p=(h2(vec2(j,3.3))-.5)*vec2(A*.92,.86); float o=sin(min(1.,g/.6)*3.1416); c+=mix(vec3(1.,.86,.5),reg(j*.17)*.6+.5,.35)*stern(dreh(.25+g)*(q-p),(.1+.12*h1(vec2(j,8.)))*o+.001)*1.5*o; }
  c+=vec3(1.,.86,.5)*staub(q,14.,vec2(.02,.1),.07)*E; return c; }`},
mystery: {f: [.47, .55], z: [1.25, 1.08], x: `
vec3 fx(vec2 q){ vec2 u=zuv(q); float w=smoothstep(.795,.83,u.y); q+=w*vec2(.012*sin(u.y*190.-t*9.)+.006*sin(q.x*22.+t*5.),.004*sin(u.y*120.+t*7.)); vec3 b=B(q),c=mix(b,lum(b)*vec3(.62,.72,1.12),.55)*(.95-.35*hub(.25,.8,t));
  float a=fbm(q*vec2(1.7,2.6)+vec2(t*.42,0.)+fbm(q*2.6-vec2(t*.5,t*.12))*1.4),d=fbm(q*vec2(2.6,4.)-vec2(t*.7,0.)+7.); float unten=smoothstep(-.32,.42,q.y),re=smoothstep(.12,.95,abs(q.x)/max(1.,R.x/R.y)*2.); float D=smoothstep(.33,.85,a*.72+d*.4+.34*unten+.3*re-.28+.35*(1.-hub(.2,.7,t)));
  c=mix(c,mix(vec3(.24,.12,.36),vec3(.86,.7,.92),d*.85+.18*a),D*.9); for(int i=0;i<5;i++){ float j=float(i),o=t*(.8+.3*j)+j*2.1; vec2 p=vec2((j-2.)*.33*max(.55,R.x/R.y*.56)+.07*sin(o*1.7),.14+.09*sin(o*1.3+j)+.05*mod(j,2.)); float l=length(q-p),z=hub(.3+j*.13,.6+j*.13,t)*(.7+.3*sin(t*11.+j*3.)); c+=mix(vec3(.45,1.,.78),vec3(1.,.55,.85),mod(j,2.))*(.0011/(l*l+.0009)*.55+.016/(l+.05)*.5)*z; }
  return c; }`},
ub: {f: [.5, .42], z: [1.18, 1.05], r: .003, x: `
vec3 fx(vec2 q){ vec2 a=an(vec2(.5,.36)),r=q-a; float l=length(r),w=atan(r.y,r.x),G=min(.4,R.x/R.y*.46)*smoothstep(.22,.62,t)+.03*sin(t*7.)*hub(.5,.7,t),ra=G*(1.+.09*(fb3(vec2(cos(w),sin(w))*1.7+t*1.3)-.5)*2.+.05*sin(w*5.+t*6.));
  vec2 p=a+r*(1.-.0+(G*G*.5)/(l*l+.02)*-.35)+vec2(-r.y,r.x)*exp(-abs(l-ra)*7.)*.9*hub(.24,.5,t); vec3 c=B(p)*(1.-.35*hub(.3,.6,t)); c+=vec3(.25,.7,1.)*.2*exp(-abs(l-ra)*4.5)*hub(.24,.4,t);
  if(l<ra){ vec2 s=r/max(.05,ra); float W=w+2.4*(1.-l/ra)+t*1.1; float n1=fbm(vec2(cos(W),sin(W))*(1.6+l*3.)+t*.7),n3=fbm(vec2(cos(W),sin(W))*2.7-t*.5+5.); vec3 v=mix(vec3(.015,.01,.07),vec3(.42,.12,.75),smoothstep(.38,.8,n1)); v=mix(v,vec3(.1,.75,.95),smoothstep(.5,.85,n3)*.75);
    for(int i=0;i<3;i++){ float j=float(i),z=fract(t*.8+j*.333),g=mix(26.,3.,z); vec2 k=r*g+j*17.,ii=floor(k),ff=fract(k)-.5; vec2 o=(h2(ii)-.5)*.6; v+=vec3(.85,.93,1.)*smoothstep(.13,0.,length(ff-o))*step(.55,h1(ii+2.))*z*(1.-z)*5.; }
    v+=vec3(.9,.97,1.)*.012/(l*l+.02)*.6; c=mix(c,v,smoothstep(0.,.02,ra-l)); }
  c+=vec3(.55,.92,1.)*(.0068/(abs(l-ra)+.0045))*(.6+.8*fb3(vec2(cos(w),sin(w))*5.+vec2(t*4.,l*9.)))*hub(.22,.34,t); c+=vec3(.6,.9,1.)*staub(q-a,16.,normalize(r+.001)*-.0,.08)*exp(-abs(l-ra)*6.)*1.5; return c; }`},
chaos: {f: [.5, .48], z: [1.22, 1.1], r: .02, x: `
float ris(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),o=h2(i+g); float d=length(g+o-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
vec3 fx(vec2 q){ q=dreh(.05*sin(t*8.)*exp(-max(0.,t-.3)*1.5)*step(.24,t))*q; vec2 a=an(vec2(.47,.42)),r=q-a; float l=length(r),V=smoothstep(.24,1.05,t)*1.5; vec2 p=q*2.5+(vec2(fb3(q*4.),fb3(q*4.+8.))-.5)*.8+(vec2(n2(q*30.),n2(q*30.+9.))-.5)*.09; float e=ris(p),of=step(l,V+.25*(n2(q*7.)-.5)),br=.05*smoothstep(V+.1,V-.75,l)*(.35+1.1*n2(q*5.));
  q+=normalize(r+.001)*.022*smoothstep(br*2.5,0.,e)*of; vec3 c=B(q); float gl=hub(.24,.4,t); c=c*(1.-.2*gl)+c*vec3(1.5,.45,.15)*gl*.55*exp(-l*1.8); c*=1.-.8*smoothstep(br*2.4+.012,br,e)*of; float k=smoothstep(br,br*.45,e)*of; c=mix(c,feu(.55+.5*n2(q*13.-vec2(0.,t*3.))+.25*sin(t*19.)),k); c+=vec3(1.,.35,.08)*of*.013/(e+.03)*(.6+.3*sin(t*23.))*smoothstep(V+.1,V-.6,l);
  float bl=puls(.27,.02,8.)+.8*puls(.7,.02,9.)+.9*puls(1.08,.02,9.); float s=floor(t*3.1); c+=bl*(vec3(.24,.28,.4)*(1.-smoothstep(-.5,.4,q.y))+vec3(.8,.88,1.)*(bogen(q,vec2((h1(vec2(s,2.))-.5)*1.1,-.56),vec2((h1(vec2(s,5.))-.5)*1.3,.1),s,.4)*1.6));
  c+=vec3(1.,.5,.15)*(staub(q,12.,vec2(.1,-.55),.085)+staub(q+5.,22.,vec2(-.15,-.8),.09))*gl*1.8; return c; }`},
pauper: {f: [.6, .6], z: [1.16, 1.04], x: `
vec3 fx(vec2 q){ vec3 b=B(q); float g=smoothstep(.12,.3,b.r-b.b)*smoothstep(.3,.5,zuv(q).y); q.x+=g*.0085*sin(q.x*13.+q.y*21.-t*10.)*(.5+n2(vec2(q.x*3.-t*3.,q.y*4.))); q.y+=g*.003*sin(q.x*25.-t*13.); vec3 c=B(q); float A=R.x/R.y,s=mix(-1.,1.15,smoothstep(.22,1.25,t))*A*.6,d=q.x+q.y*.45-s,E=hub(.22,.45,t);
  c*=1.04+.12*E; c+=c*vec3(1.05,.72,.3)*exp(-d*d*7.)*1.15; c+=vec3(1.,.84,.5)*.09*E*(1.-smoothstep(-.5,.2,q.y));
  for(int i=0;i<26;i++){ float j=float(i),v=.7+.75*h1(vec2(j,1.)),gr=.007+.02*h1(vec2(j,4.))*h1(vec2(j,6.)),x=(t-.2-.3*h1(vec2(j,2.)))*v; if(x<0.) continue; vec2 z=vec2(-A*.62+x*A*1.05,(h1(vec2(j,9.))-.5)*1.05+.1*sin(x*7.+j)-.12*x); vec2 p=dreh(j+x*9.)*(q-z)/gr; p.x/=.35+.3*abs(sin(x*12.+j)); float o=length(p*vec2(1.,.42)); float bla=step(.62,h1(vec2(j,12.))); c=mix(c,mix(vec3(1.,.82,.36),vec3(.45,.5,.16),bla)*(.8+.5*(p.x*.3+.4)),smoothstep(1.,.75,o)); }
  c+=vec3(1.,.86,.5)*(staub(q,18.,vec2(.55,-.08),.075)+staub(q+3.,30.,vec2(.8,-.05),.1)*.7)*E; return c; }`},
power: {f: [.37, .5], z: [1.36, 1.08], r: .004, x: `
vec3 fx(vec2 q){ vec2 a=an(vec2(.35,.52)),r=q-a; float l=length(r),k=floor(t*20.),E=hub(.2,.3,t),x=max(0.,t-.3),ri=x*1.5,W=exp(-pow((l-ri)*13.,2.))*exp(-x*1.6)*step(.3,t); q-=normalize(r+.0001)*W*.05; vec3 b=B(q),c=b*(1.-.45*E*(1.-hub(1.2,1.7,t)));
  float st=pow(str(r,3.6,t*1.2),2.6)*2.6,pu=.92+.08*n2(vec2(t*6.,3.)); c+=b*vec3(1.25,1.15,.85)*E*.75*exp(-l*2.1)*pu; c+=vec3(1.,.93,.68)*(st*exp(-l*2.1)*.7+.003/(l*l+.0034))*E*pu;
  float s=0.; for(int i=0;i<5;i++){ float j=float(i),z=j*1.2566+h1(vec2(k,j))*1.1; s+=step(.3,h1(vec2(k,j+30.)))*bogen(q,a,a+vec2(cos(z)*1.2,sin(z))*(.22+.5*h1(vec2(k+7.,j))),k+j*5.,.32); } c+=vec3(1.,.9,.6)*s*E*(1.-.6*hub(1.2,1.6,t));
  vec2 f=abs(r); c+=vec3(1.,.94,.75)*(.0016/(f.y+.0016)*exp(-f.x*2.4)+.0011/(f.x+.0016)*exp(-f.y*5.))*E*pu*1.1; c+=vec3(1.,.92,.65)*W*.5; return c; }`},
forbidden: {f: [.52, .55], z: [1.14, 1.04], w: .82, r: .003, x: `
vec3 fx(vec2 q){ float E=hub(.22,.5,t),A=max(1.,R.x/R.y); q+=(vec2(n2(q*11.+vec2(0.,t*7.)),n2(q*11.+vec2(5.,t*7.)))-.5)*.014*E*smoothstep(-.4,.4,q.y); vec3 b=B(q),c=b*mix(vec3(1.),vec3(1.08,.62,.5),E*.8); vec2 a=an(vec2(.69,.7)),r=q-a;
  float re=abs(q.x)/(A*.5),H=(.13+.5*pow(re,2.4))*E*(1.+.35*puls(.26,.1,3.)); vec2 p=vec2(q.x*2.7,q.y*1.9+t*2.9); float n=fbm(p+vec2(0.,fbm(p*1.7+t)*.8)),y=(.52-q.y)/max(.02,H); float f=n*1.75-y*.82+.12; f*=smoothstep(1.7,.6,y)*E; c=mix(c,feu(f),smoothstep(.24,.62,f)); c+=vec3(1.,.3,.07)*exp(-max(0.,y)*1.5)*.34*E;
  vec2 s=vec2(r.x+.03*sin(r.y*13.+t*9.)*smoothstep(0.,-.4,r.y),r.y); float br=.05+.10*smoothstep(0.,-.8,s.y),sl=step(s.y,.0)*(1.-smoothstep(br*.3,br*1.5,abs(s.x)))*(fbm(vec2(s.x*9.,s.y*4.+t*4.4))*1.5-.05)*smoothstep(-1.15*E,-.0,s.y); c=mix(c,feu(sl*.95)+vec3(.12,.0,.05),smoothstep(.2,.65,sl)*E*.85);
  vec2 k=(q-vec2(0.,-.03))/min(1.,R.x/R.y*1.05); float l=length(k),w=fract(atan(k.y,k.x)/6.2832+.75),z=step(w,hub(.26,.75,t)); vec2 k2=dreh(t*1.3)*k; float w2=fract(atan(k2.y,k2.x)/6.2832+.5)*40.,i=floor(w2),fr=fract(w2)-.5,yy=(l-.40)/.022,ru=step(abs(yy),1.)*max(step(abs(fr),.09),max(step(abs(abs(yy)-.8*h1(vec2(i,1.))),.22)*step(abs(fr),.34),step(abs(fr-yy*(h1(vec2(i,4.))-.5)*.9),.08))); float ring=.0022/(abs(l-.37)+.0018)+.0022/(abs(l-.43)+.0018)+ru*.9;
  c+=vec3(1.,.24,.12)*ring*z*.75*(.8+.3*sin(t*17.));
  c+=vec3(1.,.5,.15)*(staub(q,13.,vec2(.12,-.75),.08)+staub(q+4.,22.,vec2(-.1,-1.05),.09))*E*1.8; return c; }`},
nuller: {f: [.55, .3], z: [1.12, 1.03], w: 1, x: `
vec3 fx(vec2 q){ vec3 b=B(q),c; vec2 u=zuv(q); float T=smoothstep(.22,1.55,t),nacht=smoothstep(.18,.42,T)*(1.-smoothstep(.62,.86,T)),rot=smoothstep(.02,.2,T)*(1.-smoothstep(.25,.42,T))+smoothstep(.58,.72,T)*(1.-smoothstep(.8,.98,T)); float himmel=smoothstep(.3,.16,u.y)*smoothstep(.3,.5,lum(b));
  c=mix(b,b*vec3(1.4,.72,.5),rot*.8); c=mix(c,lum(b)*vec3(.16,.23,.52)*1.05,nacht*.93); float wo=fbm(vec2(q.x*1.5-t*2.6,q.y*5.+3.)); c=mix(c,mix(vec3(1.,.95,.9),vec3(.12,.13,.28),nacht)*mix(vec3(1.),vec3(1.2,.62,.45),rot),smoothstep(.5,.8,wo)*himmel*.6); c+=vec3(.85,.9,1.)*(staub(q+1.,34.,vec2(.0),.09)*1.5+staub(q,19.,vec2(.0),.055)*1.5)*himmel*nacht;
  float A=max(1.,R.x/R.y); for(int i=0;i<2;i++){ float j=float(i),x=T*1.9-j*1.05+.05; if(x<-.1||x>1.1) continue; vec2 p=vec2((x-.5)*A*1.15,-.06-.36*sin(clamp(x,0.,1.)*3.1416)); float l=length(q-p); vec3 f=mix(vec3(1.,.42,.16),vec3(1.,.9,.66),sin(clamp(x,0.,1.)*3.1416)); c+=f*(.009/(l*l+.006)*.55+.05/(l+.12)*.5)*smoothstep(-.1,.12,x)*smoothstep(1.1,.9,x)*(1.-nacht*.7); }
  vec2 z=q-vec2(0.,-.07); float l=length(z),w=atan(z.x,-z.y)/6.2832,E=hub(.24,.45,t)*(1.-hub(1.5,1.75,t)),rr=min(.36,R.x/R.y*.44); float m=abs(fract(w*60.+.5)-.5)/60.*6.2832*l,g=abs(fract(w*12.+.5)-.5)/12.*6.2832*l; float s=.0014/(abs(l-rr)+.0014)*.9+smoothstep(.0022,.0008,m)*step(abs(l-rr+.018),.009)*.8+smoothstep(.006,.003,g)*step(abs(l-rr+.03),.022);
  float W=T*T*(3.-2.*T)*6.2832*3.; vec2 z1=dreh(W)*z*.36/rr,z2=dreh(W/12.)*z*.36/rr; s+=smoothstep(.0055,.002,abs(z1.x))*step(z1.y,.03)*step(-.285,z1.y)+smoothstep(.009,.005,abs(z2.x))*step(z2.y,.03)*step(-.19,z2.y)+.006/(l+.004)*.4; c=mix(c,c*.72,E*smoothstep(rr+.03,rr-.03,l)*.6); c+=mix(far,vec3(1.),.45)*s*E*.95; return c; }`},
ikonen: {f: [.5, .245], z: [1.1, 1.0], w: .6, x: `
vec3 fx(vec2 q){ float A=R.x/R.y,ha=A*.5,o=smoothstep(.34,.98,t); o=o+.05*sin(o*3.1416*2.)*o; vec3 b=B(q),c=pow(b,vec3(.82))*vec3(1.22,1.14,1.); vec2 a=an(vec2(.5,.2)); float l=length((q-a)*vec2(1.1,.9)); c*=.42+1.05*smoothstep(.62,.12,l)*(.7+.5*puls(.8,.1,2.));
  for(int i=0;i<4;i++){ float j=float(i),g=puls(.62+j*.19,.02,16.); vec2 p=vec2((h1(vec2(j,3.))-.5)*A*.8,.05+.38*h1(vec2(j,7.))); c+=vec3(.95,.97,1.)*g*(.10+.02/(dot(q-p,q-p)+.012)); }
  float seite=sign(q.x),x=abs(q.x),rand=mix(0.,ha*.74,o)+.02*sin(q.y*6.+t*7.)*o*(1.-o)*4.+.05*o*q.y; if(x>rand){ float s=(x-rand)/max(.05,ha*1.05-rand),fa=s*7.5+.35*sin(q.y*3.+seite+t*3.*(1.-o)); float k=.5+.5*cos(fa*6.2832),kl=.5+.5*cos(fa*2.*6.2832+1.3); vec3 v=mix(vec3(.16,.005,.02),vec3(.82,.06,.09),k*.8+.2*kl); v+=vec3(.5,.12,.1)*pow(k,7.)*.7; v*=.62+.5*smoothstep(.7,-.4,q.y); v*=.93+.1*n2(q*vec2(190.,60.)); v*=mix(1.12,.92,o);
      float gd=smoothstep(.022,.016,abs(x-rand-.024)); v=mix(v,mix(vec3(.45,.27,.05),vec3(1.,.84,.4),.5+.5*sin(q.y*150.+x*60.)),gd); c=v*(1.+.25*puls(.24,.04,7.)); } else c*=1.-.6*exp(-(rand-x)*13.);
  for(int i=0;i<34;i++){ float j=float(i),x2=t-.6-.35*h1(vec2(j,1.)); if(x2<0.) continue; vec2 z=vec2((h1(vec2(j,2.))-.5)*A*.86+.05*sin(x2*6.+j),-.56+x2*(.55+.75*h1(vec2(j,4.)))); float g=.009+.009*h1(vec2(j,5.)); vec2 p=dreh(j+x2*5.)*(q-z)/g; float y=cos(x2*11.+j*2.); p.y/=max(.12,abs(y)); c=mix(c,mix(vec3(.7,.45,.1),vec3(1.,.93,.6),abs(y))*1.1,step(max(abs(p.x),abs(p.y)*.62),1.)); } return c; }`},
chain: {f: [.52, .5], z: [1.16, 1.06], r: .016, x: `
vec3 fx(vec2 q){ float A=max(.75,R.x/R.y*.56); vec3 c=vec3(0.); float hell=0.; vec2 ver=vec2(0.); vec3 o=vec3(0.); float deck2=0.;
  for(int i=0;i<5;i++){ float j=float(i),s=.24+j*.2-j*j*.012,x=t-s; if(x<0.) continue; vec2 p=vec2((j-2.)*.37*A,.12-.2*mod(j,2.)+.1*h1(vec2(j,3.))); vec2 r=q-p; float l=length(r),gr=(.23+.05*j)*(1.-exp(-x*6.5)),w=exp(-pow((l-x*1.45)*15.,2.))*exp(-x*3.4); ver-=r/(l+.001)*w*.05; hell+=exp(-x*5.)*exp(-l*1.7)*1.8;
    float n=fbm(r*(6.5-1.5*min(1.,x))+j*9.+vec2(0.,x*1.2))+.35*fbm(r*17.-j*3.),f=(1.-l/(gr*(.55+1.05*n)))*exp(-x*.9); float h=clamp(f*1.9,0.,1.)*exp(-x*2.3)*1.9; vec3 fa=feu(h*(.12+1.15*pow(n,1.6)))+vec3(.11,.085,.08)*(.6+n)*(1.-exp(-x*4.)); float al=smoothstep(.02,.26,f)*exp(-max(0.,x-.45)*2.2); o=mix(o,fa,al); deck2=max(deck2*(1.-al)+al,al); o+=vec3(1.,.8,.5)*w*.35; hell+=0.; }
  c=B(q+ver)*1.02; c+=c*vec3(1.7,.85,.4)*hell; c=mix(c,vec3(0.),deck2)+o*step(.001,deck2+length(o)); c+=vec3(1.,.55,.2)*(staub(q,14.,vec2(.2,-.45),.08)+staub(q+4.,25.,vec2(-.25,-.6),.1))*hub(.26,.5,t)*1.7; return c; }`}
};
export const AUFTRITTE = Object.keys(F);
let G = null;                        // eine Leinwand für alles: neu anlegen würde jedes Mal ruckeln
function grafik() {
  if (G && !G.gl.isContextLost()) return G;
  const lw = document.createElement("canvas"), gl = lw.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!window.auftrittTest}); if (!gl) return null;
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return G = {lw, gl, prog: {}, bild: {}};
}
function programm(g, b) {
  if (g.prog[b]) return g.prog[b]; const {gl} = g, p = gl.createProgram();
  for (const [art, q] of [[gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"], [gl.FRAGMENT_SHADER, KOPF + F[b].x + FUSS]]) { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); gl.attachShader(p, s); p.s = s; }
  gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
  return g.prog[b] = {p, u: {}, da: false};
}
// Die Grafikkarte übersetzt im Hintergrund. Erst fragen, wenn sie fertig ist, sonst stockt das Band
async function bereit(g, b) {
  const {gl} = g, x = programm(g, b), ext = gl.getExtension("KHR_parallel_shader_compile"); if (x.da) return x;
  if (ext) for (let i = 0; i < 300 && !gl.getProgramParameter(x.p, ext.COMPLETION_STATUS_KHR); i++) await new Promise(f => setTimeout(f, 20));
  if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw new Error(b + ": " + gl.getShaderInfoLog(x.p.s)); x.da = true; return x;
}
// Vor dem Event: alle Programme schon einmal übersetzen, eins nach dem anderen
export async function auftrittVorbereiten(l) { for (const b of new Set(l)) { const g = F[b] && grafik(); if (!g) return; try { await bereit(g, b); } catch (e) { console.warn("Auftritt:", e.message); } await new Promise(f => setTimeout(f, 60)); } }
const lade = u => new Promise((ja, nein) => { const i = new Image(); i.onload = () => i.decode ? i.decode().then(() => ja(i), () => ja(i)) : ja(i); i.onerror = nein; i.src = u; });
function textur(gl, bild) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; }
// Schon laden, während das Band noch läuft: Gemälde, Pack und das Programm für die Grafikkarte
export function auftrittLaden(b, pfad = "chaos/") {
  const g = F[b] && grafik(); if (!g) return Promise.resolve(null);
  programm(g, b);
  return g.bild[b] ??= Promise.all([lade(`${pfad}bild/${b}.webp`), lade(`${pfad}${b}.jpg`), bereit(g, b)]).then(([m, k]) => {
    const {gl} = g; for (const x of Object.keys(g.bild)) if (x !== b && g.bild[x].fertig) { g.bild[x].fertig.t.forEach(y => gl.deleteTexture(y)); delete g.bild[x]; }
    return {g, gr: [m.naturalWidth, m.naturalHeight], t: [textur(gl, m), textur(gl, k)]};
  }).then(x => { if (g.bild[b]) g.bild[b].fertig = x; return x; }).catch(e => { delete g.bild[b]; console.warn("Auftritt:", e.message || e); return null; });
}
const glatt = x => x * x * (3 - 2 * x), sanft = x => 1 - Math.pow(1 - x, 3);
// rect: wo das Pack gerade steht. voll(): wird gerufen, sobald das Gemälde alles verdeckt, und gibt zurück, wo das Pack danach liegen soll.
// Ergebnis: false, wenn der Auftritt nicht gezeigt werden konnte (dann läuft es wie früher weiter)
export async function auftrittZeigen({b, name = "", farbe = "#fff", pfad = "chaos/", rect, voll = null, klang = null, ziel = document.body}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const d = await Promise.race([auftrittLaden(b, pfad), new Promise(f => setTimeout(f, 700))]); if (!d) return false;
  const {g, gr, t: tx} = d, {gl, lw} = g, {p, u} = programm(g, b), f = F[b], W = innerWidth, H = innerHeight, A = W / H;
  const huelle = document.createElement("div"), text = document.createElement("b"), test = window.auftrittTest; huelle.id = "auftritt";
  huelle.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;overflow:hidden";
  text.textContent = name; const hoch = Math.min(H * .2, W * .92 / (Math.max(5, name.length) * .56), W * .17);
  text.style.cssText = `position:absolute;left:0;right:0;${f.oben ? "top" : "bottom"}:${A < 1 ? 13 : 5}%;text-align:center;white-space:nowrap;font:800 ${hoch}px/1 Barlow,system-ui,sans-serif;color:#fff;-webkit-text-stroke:${hoch * .035}px ${farbe};paint-order:stroke fill;text-shadow:0 0 ${hoch * .3}px ${farbe},0 ${hoch * .03}px ${hoch * .1}px rgba(0,0,0,.8),0 0 ${hoch * .7}px rgba(0,0,0,.75);opacity:0;will-change:transform,opacity`;
  let teil = Math.min(devicePixelRatio || 1, Math.sqrt(1.5e6 / (W * H))); const groesse = () => { lw.width = Math.round(W * teil); lw.height = Math.round(H * teil); gl.viewport(0, 0, lw.width, lw.height); }; groesse();
  lw.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; huelle.append(lw, text);
  const start = rect || {left: W / 2 - H * .15, top: H * .26, width: H * .3, height: H * .475}; let ende = start, war = false;
  gl.useProgram(p); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.disable(gl.BLEND);
  tx.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
  const U = n => u[n] ??= gl.getUniformLocation(p, n), F3 = [1, 3, 5].map(i => parseInt(farbe.slice(i, i + 2), 16) / 255);
  const male = t => {
    const auf = sanft(Math.min(1, t / AUF)), zu = glatt(Math.max(0, Math.min(1, (t - DAUER + ZU) / ZU))), k = Math.min(auf, 1 - zu), r = zu > 0 ? ende : start, mi = (a, b) => a + (b - a) * k;
    const s = lw.width / W, z = f.z[0] + (f.z[1] - f.z[0]) * sanft(Math.min(1, t / 1.5)), bild = gr[0] / gr[1], breit = Math.max(A * (f.w || 1), bild) * z, hoch2 = breit / bild, halb = [.5 * A / breit, .5 / hoch2];
    const fc = f.f.map((v, i) => halb[i] >= .5 ? .5 : Math.max(halb[i], Math.min(1 - halb[i], v))), ru = (f.r || 0) * (t > .24 ? Math.exp(-(t - .24) * 1.9) : 0);
    gl.uniform2f(U("R"), lw.width, lw.height); gl.uniform1f(U("t"), t); gl.uniform4f(U("box"), mi(r.left, 0) * s, mi(r.top, 0) * s, mi(r.width, W) * s, mi(r.height, H) * s); gl.uniform1f(U("rund"), mi(14, 0) * s);
    gl.uniform1f(U("deck"), .62 * k); gl.uniform1f(U("packt"), zu > 0 ? glatt(Math.max(0, zu * 2 - 1)) : Math.pow(Math.max(0, 1 - t / (AUF * .55)), 1.5)); gl.uniform1f(U("aus"), 1);
    gl.uniform1i(U("P"), 0); gl.uniform1i(U("K"), 1); gl.uniform2f(U("pq"), breit, hoch2); gl.uniform2f(U("fc"), fc[0], fc[1]); gl.uniform2f(U("sh"), ru * Math.sin(t * 71), ru * Math.cos(t * 59)); gl.uniform3f(U("far"), ...F3);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const e = Math.max(0, Math.min(1, (t - .3) / .16)), w = Math.max(0, Math.min(1, (t - DAUER + ZU + .08) / .16)); text.style.opacity = Math.min(1, e * 2) * (1 - w); text.style.transform = `scale(${1 + .55 * Math.pow(1 - e, 3) + .035 * Math.max(0, t - .46)})`;
  };
  male(0); ziel.appendChild(huelle); if (klang) klang(b);
  await new Promise(fertig => {
    let s0 = 0, vor = 0, lahm = 0, bilder = 0, aus = false; const schluss = () => { if (aus) return; aus = true; if (!war && voll) { war = true; ende = voll() || ende; } fertig(); }, notaus = setTimeout(schluss, DAUER * 1000 + 2500);
    const bild = jetzt => {
      if (aus) return; if (!huelle.isConnected) return schluss();
      s0 ||= jetzt; let t = (jetzt - s0) / 1000; if (test && lw.halt !== undefined) t = lw.halt;
      if (vor && !test) { bilder++; if (jetzt - vor > 30) lahm++; if (bilder === 8 && lahm > 5 && teil > .5) { teil *= .6; groesse(); } } vor = jetzt;       // langsamer Rechner: gröber malen statt ruckeln
      if (!war && t > AUF + .02) { war = true; ende = voll && voll() || start; }
      if (t >= DAUER) { clearTimeout(notaus); return schluss(); } male(Math.min(t, DAUER)); requestAnimationFrame(bild);
    }; requestAnimationFrame(bild);
  });
  huelle.remove(); return true;
}
export function auftrittAn() { try { return localStorage.getItem("chaos-auftritt") !== "0"; } catch (e) { return true; } }
export function auftrittSetzen(x) { try { localStorage.setItem("chaos-auftritt", x ? "1" : "0"); } catch (e) {} }
