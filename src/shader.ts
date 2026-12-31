export const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const NOISE = `
vec3 perm(vec3 x){return mod((x*34.+1.)*x,289.);}
float snoise(vec2 v){const vec4 C=vec4(.211324865,.366025404,-.577350269,.024390244);
vec2 i=floor(v+dot(v,C.yy)),x0=v-i+dot(i,C.xx);vec2 i1=x0.x>x0.y?vec2(1,0):vec2(0,1);
vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.);
vec3 p=perm(perm(i.y+vec3(0,i1.y,1))+i.x+vec3(0,i1.x,1));
vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m*=m;m*=m;
vec3 x=2.*fract(p*C.www)-1.,h=abs(x)-.5,a=x-floor(x+.5);m*=1.79284291-.85373472*(a*a+h*h);
vec3 g;g.x=a.x*x0.x+h.x*x0.y;g.yz=a.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}`;

/** Pass 1: smooth control-point field, domain warped, mapped to an OKLab ramp */
export const FIELD = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 res,off;uniform vec3 pts[6],ramp[4];uniform int n;uniform float warp,soft,angle,pure;
${NOISE}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
  float c=cos(angle),s=sin(angle);p=mat2(c,-s,s,c)*p;
  vec2 q=vec2(snoise(p*.5+off),snoise(p*.5+off+7.3));
  p+=warp*(.3*q+.04*vec2(snoise(p*.8+off.yx),snoise(p*.8+off)));
  p.y+=warp*.26*sin(p.x*2.6+off.x);
  float sum=0.,w=0.;
  for(int i=0;i<n;i++){vec2 d=(p-pts[i].xy)*vec2(.45,1.5);float k=exp(-dot(d,d)*mix(16.,5.,soft))+1e-5/(dot(d,d)+.02);sum+=k*pts[i].z;w+=k;}
  float t=clamp(sum/w,0.,1.)*3.;
  int i=int(min(t,2.));float f=t-float(i);
  f=mix(f,f*f*(3.-2.*f),1.-soft);
  f=mix(f,smoothstep(.25,.75,f),pure);
  vec3 col=mix(ramp[i],ramp[i+1],f);
  float u=t/3.,band=(u-.17-.03*q.x)/(.025+.04*soft);
  col=mix(col,ramp[3],.85*exp(-band*band));
  o=vec4(col,1);
}`;

/** Pass 2: scatter + film grain + dither. Sizes are relative to the short side. */
export const GRAIN = `#version 300 es
precision highp float;out vec4 o;uniform sampler2D tex;uniform float amt,size;uniform vec2 res;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
vec3 rgb(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;
l=l*l*l;m=m*m*m;s=s*s*s;return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s);}
bool ok(vec3 c){vec3 v=rgb(c);return all(greaterThanEqual(v,vec3(-.001)))&&all(lessThanEqual(v,vec3(1.001)));}
void main(){
  float unit=min(res.x,res.y)/1080.;
  vec2 g=gl_FragCoord.xy/(unit*size);
  vec2 jit=(vec2(vn(g+17.),vn(g+53.))-.5)*amt*90.*unit;
  vec3 c=texture(tex,(gl_FragCoord.xy+jit)/res).rgb;
  if(!ok(c)){float lo=0.,hi=1.;for(int i=0;i<9;i++){float m=(lo+hi)*.5;if(ok(vec3(c.x,c.yz*m)))lo=m;else hi=m;}c.yz*=lo;}
  vec3 v=clamp(rgb(c),0.,1.);
  v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
  float weight=mix(.4,1.,4.*c.x*(1.-c.x));
  v+=(vn(g)+vn(g*1.7+9.)-1.)*amt*weight;
  v+=(hash(gl_FragCoord.xy)+hash(gl_FragCoord.xy+71.)-1.)/255.;
  o=vec4(v,1);
}`;
