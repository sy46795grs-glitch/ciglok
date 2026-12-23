/* Der Weg von Urfa nach İzmir: Das Bild wird Knoten für Knoten zum Kelim, und aus dem Kelim webt sich die andere Stadt. window.CiglokWeben(canvas, {urfa, izmir, kelim}) gibt male(p) mit p von 0 bis 1 zurück. */
window.CiglokWeben = async function (cv, bilder) {
  'use strict';
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('kein WebGL2');
  const lade = u => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => x(Object.assign(new Error('Bild fehlt: ' + u), { laden: true })); i.src = u; });   // laden: nur das Netz, seite.js versucht es wieder
  const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `#version 300 es
precision highp float;
uniform sampler2D U,I,K; uniform vec2 G,gu,gi,ou,oi; uniform vec2 V; uniform float p,z,n1; uniform vec3 b0,b1; out vec4 o;
float h1(ivec2 c){uvec2 q=uvec2(c+ivec2(4096))*uvec2(1597334677u,3812015801u);uint n=(q.x^q.y)*1597334677u;return float(n>>8)/16777215.;}
vec2 decke(vec2 x,vec2 g,vec2 w){float s=max(G.x/g.x,G.y/g.y);vec2 r=g*s;return (x+(r-G)*w)/r;}   // wie object-fit: cover
// İzmir steht am Computer und quer als hohes Bild rechts (V: linker Rand und Breite), am Handy füllt es alles
vec3 garnI(vec2 c,vec2 g,vec2 w){vec2 q=vec2(V.y,G.y);float s=max(q.x/g.x,q.y/g.y);vec2 r=g*s,u=((c+.5)*z-vec2(V.x,0.)+(r-q)*w)/r;return textureLod(I,u,log2(max(1.,z/s))+.4).rgb;}
vec3 foto(sampler2D t,vec2 x,vec2 g,vec2 w){return texture(t,decke(x,g,w)).rgb;}
vec3 garn(sampler2D t,vec2 c,vec2 g,vec2 w){vec2 u=decke((c+.5)*z,g,w);float l=log2(max(1.,z*g.x/(max(G.x/g.x,G.y/g.y)*g.x)))+.4;return textureLod(t,u,l).rgb;}
void main(){
  vec2 x=vec2(gl_FragCoord.x,G.y-gl_FragCoord.y),c=floor(x/z),f=fract(x/z)-.5; float n=h1(ivec2(c)),reihen=G.y/z;
  float mitte=mix(reihen+58.,-58.,p); mitte=floor(mitte); float s=c.y-mitte;               // Abstand vom Kelim in Reihen: oben Urfa, unten İzmir
  float a=abs(s), zack=(n-.5)*13.+3.*sin(c.x*.35+s*.2);
  float stoff=step(a+zack*.55,27.), knoten=1.-smoothstep(33.,47.,a+zack);                   // Kelim, dann Knoten in Bildfarben, dann Foto
  bool ob=s<0.; vec3 F=ob?foto(U,x,gu,ou):vec3(0.), M=ob?garn(U,c,gu,ou):garnI(c,gi,oi);
  // Licht: Abendglut geht in die blaue Stunde über
  float w=smoothstep(.12,.8,p); vec3 kuehl=mix(vec3(1.),vec3(.70,.84,1.12),w); F*=kuehl; M*=ob?kuehl:mix(vec3(1.14,.92,.74),vec3(1.),w);
  float rund=length(max(abs(f)-vec2(.30,.24),0.)), relief=(1.-smoothstep(.10,.26,rund))*(.86-.42*f.y)+.10*sin((f.x*.8+f.y)*18.);
  vec3 kn=M*(.34+.86*relief)*1.06;
  vec2 ku=vec2(x.x/(72.*z),(s+28.5+f.y)/56.); vec3 k=texture(K,ku).rgb;
  float gross=step(max(abs(f.x),abs(f.y)),.5*smoothstep(0.,.28,knoten-n*.72));               // jeder Knoten wächst aus der Mitte
  vec4 r=ob?vec4(F,1.):vec4(vec3(.62,.27,.10)*.20*(1.-w),.20*(1.-w)*.55);
  float da=ob||V.x<1.?1.:clamp(((x.x-V.x)/V.y-.16)/.22,0.,1.); r=mix(r,vec4(kn,1.)*da,gross);   // links läuft İzmir in den Grund aus
  if(stoff>.5&&ku.y>0.&&ku.y<1.) r=vec4(k,1.);
  float saum=exp(-pow((a-28.)/5.,2.))*(ob?1.:-.0); r.rgb*=1.-.22*saum*r.a;                    // der Stoff liegt auf
  if(ob){float d=smoothstep(.62,1.,x.y/G.y)*(1.-smoothstep(.0,.16,p)); r.rgb*=1.-.55*d*(1.-n1); }
  // Rand oben und unten läuft in die Bodenfarbe, deckend: durchsichtig schiene dort die andere Stadt durch
  float y=x.y/G.y; r.rgb=mix(mix(b0,b1,w)*r.a,r.rgb,mix(1.,smoothstep(0.,.14,y)*(1.-smoothstep(.84,1.,y)),max(1.-n1,smoothstep(.04,.3,p))));   // n1: liegt nahtlos auf dem Bild von Urfa, der Rand kommt erst beim Weben
  o=r;
}`;
  const S = (t, q) => { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const P = gl.createProgram(); gl.attachShader(P, S(gl.VERTEX_SHADER, VS)); gl.attachShader(P, S(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P));
  gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const L = n => gl.getUniformLocation(P, n), [u, i, k] = await Promise.all([lade(bilder.urfa), lade(bilder.izmir), lade(bilder.kelim)]);
  [[u, 'U'], [i, 'I'], [k, 'K']].forEach(([b, n], j) => {
    gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, j === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.uniform1i(L(n), j);
  });
  gl.uniform2f(L('gu'), u.naturalWidth, u.naturalHeight); gl.uniform2f(L('gi'), i.naturalWidth, i.naturalHeight); gl.uniform2f(L('ou'), ...bilder.lageU); gl.uniform2f(L('oi'), ...bilder.lageI); gl.uniform1f(L('n1'), bilder.nahtlos ? 1 : 0);
  const cs = getComputedStyle(document.documentElement), ton = n => { const m = cs.getPropertyValue(n).trim().match(/^#([0-9a-f]{6})$/i), v = m ? parseInt(m[1], 16) : 0; return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
  gl.uniform3f(L('b0'), ...ton('--urfa-tief')); gl.uniform3f(L('b1'), ...ton('--meer-tief'));
  return function (p) {
    const b = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.8e6 / (b * h))), B = Math.round(b * d), H = Math.round(h * d);
    if (cv.width !== B || cv.height !== H) { cv.width = B; cv.height = H; }
    gl.viewport(0, 0, B, H); gl.uniform2f(L('G'), B, H); gl.uniform1f(L('z'), Math.max(4, Math.min(b, 640) * d / 72)); const f = bilder.feld ? bilder.feld() : [0, b]; gl.uniform2f(L('V'), Math.max(0, f[0]) * d, f[1] * d); gl.uniform1f(L('p'), p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
};
