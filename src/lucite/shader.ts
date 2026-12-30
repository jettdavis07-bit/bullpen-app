/**
 * Draws one block of clear acrylic by following light through it: in through the front, around the inside, out to a pretend photo studio.
 * Three slightly different bends for red, green and blue give the edges their color. The label is a flat sheet cast inside the block.
 */
export const VERTEX = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

export const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform mat3 uRot; uniform int uShape; uniform vec3 uSize; uniform float uRound; uniform vec3 uTint; uniform vec3 uField;
uniform sampler2D uLabel; uniform float uLabelZ; uniform int uAA; uniform vec4 uCore; uniform vec3 uCoreCol; uniform float uCamY; uniform float uZoom;
out vec4 o;
const float IOR=1.49;
float sdBox(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float sdRound2(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float extr(float d2, float z, float h, float r){ vec2 w=vec2(d2+r,abs(z)-h+r); return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }
float sdHex(vec2 p, float r){ const vec3 k=vec3(-0.866025404,0.5,0.577350269); p=abs(p); p-=2.*min(dot(k.xy,p),0.)*k.xy; p-=vec2(clamp(p.x,-k.z*r,k.z*r),r); return length(p)*sign(p.y); }
float shape(vec3 p){
  if(uShape==0) return sdBox(p,uSize,uRound);
  if(uShape==1){ // tombstone: arched top
    float r=uSize.x; vec2 q=p.xy; float cy=uSize.y-r; float d2 = q.y>cy ? length(q-vec2(0.,cy))-r : sdRound2(q-vec2(0.,(cy-uSize.y)*.5+.5), vec2(r,(cy+uSize.y)*.5+.5),0.02);
    return extr(d2,p.z,uSize.z,uRound); }
  if(uShape==2){ float d2=sdHex(p.xy,uSize.x*0.94); return extr(d2,p.z,uSize.z,uRound); }
  if(uShape==3){ // wedge: thicker at the bottom
    float k=mix(1.0,0.42,(p.y+uSize.y)/(2.*uSize.y)); vec3 q=p; q.z=(p.z+uSize.z*(1.-k)); return sdBox(vec3(p.x,p.y,q.z),vec3(uSize.x,uSize.y,uSize.z*k),uRound)*0.86; }
  if(uShape==4){ float d2=length(p.xy)-uSize.x; return extr(d2,p.z,uSize.z,uRound); }
  return sdBox(p,uSize,uRound);
}
vec3 nrm(vec3 p){ const vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*shape(p+e.xyy)+e.yyx*shape(p+e.yyx)+e.yxy*shape(p+e.yxy)+e.xxx*shape(p+e.xxx)); }
float floorY(){ return -uSize.y; }
vec3 gRo; // toy space -> world via uRot
float rect(vec3 d, vec3 c, vec3 u, vec3 v, vec2 s, float soft){ float k=dot(d,c); if(k<=0.) return 0.; vec3 h=d/k-c; vec2 q=vec2(dot(h,u),dot(h,v)); vec2 a=smoothstep(s+soft,s-soft,abs(q)); return a.x*a.y; }
vec3 env(vec3 d){ // world direction
  vec3 f=uField;
  float up=d.y;
  vec3 c=mix(f*0.92,f*1.08+0.02,smoothstep(-.4,.7,up));
  // studio: big softbox top left, strip right, low fill, black flags
  vec3 c1=normalize(vec3(-.62,.62,.5)); vec3 u1=normalize(cross(vec3(0,1,0),c1)), v1=cross(c1,u1);
  c+=vec3(1.0,.99,.97)*2.6*rect(d,c1,u1,v1,vec2(.55,.42),.05);
  vec3 c2=normalize(vec3(.95,.25,.12)); vec3 u2=normalize(cross(vec3(0,1,0),c2)), v2=cross(c2,u2);
  c+=vec3(.95,.97,1.)*1.5*rect(d,c2,u2,v2,vec2(.12,.75),.04);
  vec3 c3=normalize(vec3(-.9,.05,-.45)); vec3 u3=normalize(cross(vec3(0,1,0),c3)), v3=cross(c3,u3);
  c+=vec3(1.)*.9*rect(d,c3,u3,v3,vec2(.1,.8),.05);
  vec3 c4=normalize(vec3(.1,1.,-.25)); vec3 u4=normalize(cross(vec3(0,0,1),c4)), v4=cross(c4,u4);
  c+=vec3(1.)*.55*rect(d,c4,u4,v4,vec2(.8,.5),.2);
  // dark flags give the edges their line
  vec3 c5=normalize(vec3(.75,-.08,-.65)); vec3 u5=normalize(cross(vec3(0,1,0),c5)), v5=cross(c5,u5);
  c*=1.-.62*rect(d,c5,u5,v5,vec2(.16,.9),.08);
  vec3 c6=normalize(vec3(-.55,-.3,-.8)); vec3 u6=normalize(cross(vec3(0,1,0),c6)), v6=cross(c6,u6);
  c*=1.-.35*rect(d,c6,u6,v6,vec2(.1,.9),.08);
  return c;
}
float fres(float c){ float f0=pow((IOR-1.)/(IOR+1.),2.); return f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.); }
vec3 outside(vec3 p, vec3 d){ // leaves the toy at p (toy space) along d: floor or studio
  vec3 wd=uRot*d, wp=uRot*p; 
  if(wd.y<-.02){ float t=(floorY()-wp.y)/wd.y; vec3 q=wp+wd*t; float r=length(q.xz*vec2(1.,1.3))/ (uSize.x*1.6); vec3 fl=uField*mix(.50,1.0,smoothstep(.1,1.5,r)); return mix(fl,env(wd),smoothstep(1.2,6.,length(q.xz))); }
  return env(wd);
}
float coreSd(vec3 p){ return uCore.w<=0. ? 1e3 : sdBox(p-vec3(0.,uCore.y,uCore.x), vec3(uSize.x*uCore.z,uCore.w,uSize.z*.62), .03); }
vec3 inside(vec3 p, vec3 d, float ior){
  vec3 col=vec3(0.), thr=vec3(1.);
  for(int b=0;b<5;b++){
    float t=.004; bool core=false; 
    for(int i=0;i<44;i++){ vec3 q=p+d*t; float s=-shape(q); float c=coreSd(q); if(c<.002){core=true;break;} if(s<.0012) break; t+=max(min(s,c),.002); }
    // label plane
    if(abs(d.z)>1e-4){ float tl=(uLabelZ-p.z)/d.z; if(tl>.001 && tl<t){ vec3 q=p+d*tl; vec2 uv=q.xy/(uSize.xy*vec2(1.,1.))*.5+.5; if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){ if(d.z>0.) uv.x=uv.x; vec4 L=texture(uLabel,vec2(uv.x,1.-uv.y)); vec3 lit=L.rgb*(d.z<0.?1.02:.75); col+=thr*exp(-uTint*tl)*lit*L.a; thr*=1.-L.a; } } }
    thr*=exp(-uTint*t);
    vec3 q=p+d*t;
    if(core){ vec3 e=vec3(.002,0.,0.); vec3 n=normalize(vec3(coreSd(q+e.xyy)-coreSd(q-e.xyy),coreSd(q+e.yxy)-coreSd(q-e.yxy),coreSd(q+e.yyx)-coreSd(q-e.yyx))); vec3 wn=uRot*n; float k=.62+.38*max(dot(wn,normalize(vec3(-.5,.7,.55))),0.); col+=thr*uCoreCol*k; return col; }
    vec3 n=nrm(q); float c=dot(d,n); vec3 r=refract(d,-n,ior);
    if(dot(r,r)<.5){ d=reflect(d,-n); }
    else { float F=fres(sqrt(max(0.,1.-ior*ior*(1.-c*c)))); col+=thr*(1.-F)*outside(q,r); thr*=F; d=reflect(d,-n); }
    p=q-n*.003;
    if(max(thr.r,max(thr.g,thr.b))<.02) break;
  }
  col+=thr*uField*.6;
  return col;
}
float hit(vec3 ro, vec3 rd){ float t=0.; for(int i=0;i<80;i++){ float s=shape(ro+rd*t); if(s<.0009) return t; t+=s; if(t>14.) break; } return -1.; }
vec4 pix(vec2 xy){
  vec2 uv=(xy*2.-uRes)/uRes.y;
  vec3 ro=vec3(0.,uCamY,6.2), ta=vec3(0.,-.08,0.); vec3 w=normalize(ta-ro), u=normalize(cross(w,vec3(0,1,0))), v=cross(u,w);
  vec3 rd=normalize(uv.x*u+uv.y*v+uZoom*w);
  mat3 inv=transpose(uRot); vec3 lo=inv*ro, ld=inv*rd;
  float t=hit(lo,ld);
  if(t>0.){ vec3 p=lo+ld*t, n=nrm(p); float F=fres(-dot(ld,n)); vec3 refl=env(uRot*reflect(ld,n)); vec3 r=refract(ld,n,1./IOR); vec3 c;
    vec3 pin=p-n*.004;
    vec3 a=inside(pin,refract(ld,n,1./(IOR-.012)),IOR-.012), g=inside(pin,r,IOR), bb=inside(pin,refract(ld,n,1./(IOR+.014)),IOR+.014);
    c=vec3(a.r,g.g,bb.b); c=mix(c,refl,F); c+=.0; return vec4(c,1.); }
  // floor: what the key light does after going through the toy
  if(rd.y<0.){ float tf=(floorY()-ro.y)/rd.y; vec3 q=ro+rd*tf; float r=length(q.xz); if(r<4.){
     vec3 L=normalize(vec3(-.5,.86,.35)); float s=0.; const int N=5; for(int i=0;i<N;i++){ float a=float(i)*2.399; float rr=sqrt((float(i)+.5)/float(N))*.16; vec3 l=normalize(L+rr*vec3(cos(a),0.,sin(a))); vec3 lq=inv*(q+vec3(0,.004,0)), ll=inv*l; float th=hit(lq,ll); if(th<0.){ s+=1.; continue; } vec3 p=lq+ll*th,n=nrm(p); vec3 rr1=refract(ll,n,1./IOR); vec3 pin=p-n*.004; float tt=.004; for(int k=0;k<30;k++){ float d=-shape(pin+rr1*tt); if(d<.002) break; tt+=max(d,.002);} vec3 e=pin+rr1*tt; vec3 en=nrm(e); vec3 ex=refract(rr1,-en,IOR); if(dot(ex,ex)<.5){ s+=.12; continue;} float al=max(dot(ex,ll),0.); s+= .18+2.1*pow(al,60.); }
     s/=float(N); float ao=smoothstep(0.,.9,length((q.xz)/(uSize.xz+.25))-.55); s*=mix(.72,1.,ao); float k=s-1.; k*=smoothstep(4.,1.6,r); if(k<0.) return vec4(vec3(0.02,0.02,.12),-k*.62); return vec4(vec3(1.),min(k*.35,.6)); } }
  return vec4(0.);
}
void main(){ vec4 s=vec4(0.); for(int j=0;j<uAA;j++) for(int i=0;i<uAA;i++){ vec4 c=pix(gl_FragCoord.xy+(vec2(float(i),float(j))+.5)/float(uAA)-.5); c.rgb=min(c.rgb,vec3(1.6)); c.rgb=c.rgb/(1.+max(c.rgb-.9,0.)*.55); s+=vec4(c.rgb*c.a,c.a);} s/=float(uAA*uAA); o=s; }`;
