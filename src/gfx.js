// Look of the game: surface textures made on the graphics chip, a cloud sky that lights the scene, and film-style processing on computers.
import * as THREE from 'three';
export const SUN = new THREE.Vector3(5, 9, 8).normalize(), clock = { value: 0 };

/* ---------- haze that glows toward the sun, for every material ---------- */
const S = THREE.ShaderChunk; S.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vFogDir;\n#endif'; S.fog_vertex = '#ifdef USE_FOG\nvFogDepth = - mvPosition.z; vFogDir = ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz;\n#endif';
S.fog_pars_fragment = S.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogDir;');
S.fog_fragment = S.fog_fragment.replace('gl_FragColor.rgb = mix', `vec3 fogDir = normalize( vFogDir ); fogFactor = 1. - ( 1. - fogFactor ) * exp( - vFogDepth * .0016 ); vec3 fogTint = fogColor + vec3( .30, .19, .07 ) * pow( max( dot( fogDir, vec3( ${SUN.toArray().map(v => v.toFixed(4))} ) ), 0. ), 6. );\n gl_FragColor.rgb = mix`).replace('fogColor, fogFactor', 'fogTint, fogFactor');

/* ---------- textures: each kind sets c (color), h (height) and r (roughness) at a point of a repeating tile ---------- */
const LIB = `precision highp float; varying vec2 vUv; uniform vec3 A,B,C; uniform vec2 N; uniform float off; uniform vec2 slope; uniform int pass;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float vn(vec2 p,vec2 q){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,q),b=mod(i+1.,q);return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y);}
float fbm(vec2 p,vec2 q){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,q);p*=2.;q*=2.;a*=.5;}return s/.97;}
float F(vec2 u,float n){return fbm(u*n,vec2(n));}
vec3 vor(vec2 p,vec2 q){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,k=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),w=mod(i+g,q);float t=h1(w);vec2 o=g+vec2(t,h1(w+7.7))-f;float d=dot(o,o);if(d<a){b=a;a=d;k=h1(w+3.1);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),k);}
void surf(vec2 u,out vec3 c,out float h,out float r){c=A;h=.5;r=.8;KIND}
void main(){vec3 c;float h,r;surf(vUv,c,h,r);if(pass==0)gl_FragColor=vec4(max(c,0.),1.);else if(pass==1){float e=1./512.,a,b,d;vec3 k;surf(vUv+vec2(e,0.),k,a,d);surf(vUv+vec2(0.,e),k,b,d);gl_FragColor=vec4(normalize(vec3(-(vec2(a,b)-h)/e*slope,1.))*.5+.5,1.);}else gl_FragColor=vec4(1.,clamp(r,.05,1.),0.,1.);}`;
const KIND = {
  wood: 'float n=fbm(u*vec2(3.,5.),vec2(3.,5.)),g=.5+.5*sin(6.2832*(u.y*5.+n*2.6)),f=fbm(u*vec2(5.,80.),vec2(5.,80.));c=mix(A,B,clamp(g*.32+(f-.42)*1.1,0.,1.));h=.5+f*.5-g*.2;r=.86-f*.2;',
  boards: 'float y=u.y*4.,w=floor(y),o=h1(vec2(w,3.)),x=fract(u.x+o),v=fract(y);vec2 p=vec2(u.x,u.y);float n=fbm(p*vec2(4.,8.)+w*vec2(0.,8.),vec2(4.,8.)),f=fbm(p*vec2(6.,120.),vec2(6.,120.)),g=.5+.5*sin(6.2832*(p.y*8.+n*2.4+o*5.));float s=smoothstep(0.,.022,v)*smoothstep(0.,.022,1.-v)*smoothstep(0.,.0022,x)*smoothstep(0.,.0022,1.-x);c=mix(A,B,clamp(g*.3+(f-.4)*.9+(o-.5)*.5,0.,1.))*mix(.35,1.,s);h=s*.8+f*.12;r=mix(.8,.34+f*.22,s);',
  osb: 'float best=-1.;vec2 p=u*15.;for(int l=0;l<2;l++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=floor(p+float(l)*.5)+vec2(x,y),w=mod(g,15.)+float(l)*31.;float k=h1(w),a=h1(w+5.)*3.14;vec2 d=p+float(l)*.5-g-.5;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;if(abs(d.x)<.95&&abs(d.y)<.2+.2*h1(w+9.)&&k>best){best=k;}}float f=F(u,60.);c=mix(B,A,clamp(best*.95+(f-.5)*.5,0.,1.));h=best*.7+f*.2;r=.72+.2*f;',
  concrete: 'float n=F(u,3.),f=F(u,48.);vec3 v=vor(u*26.,vec2(26.));float q=smoothstep(.05,.16,v.x+v.z*.24);c=mix(A,B,clamp((n-.3)*1.3+(f-.5)*.5,0.,1.))*mix(.72,1.,q);h=.5*q+f*.25+n*.2;r=.92-n*.28;',
  grass: 'float n=F(u,4.),f=F(u,46.),k=fbm(u*vec2(90.,34.),vec2(90.,34.));c=mix(A,B,clamp(n*1.5-.35+(f-.5)*.8,0.,1.));c=mix(c,C,smoothstep(.56,.8,F(u+.3,9.))*.5)*(.5+k*.95);h=k*.6+f*.4;r=.95;',
  soil: 'float n=F(u,5.),f=F(u,40.);vec3 v=vor(u*18.,vec2(18.));float q=smoothstep(.34,.1,v.x)*step(.62,v.z);c=mix(A,B,clamp(n*1.4-.3+(f-.5)*.9,0.,1.));c=mix(c,C,q*.75);h=n*.45+f*.35+q*.35;r=.95;',
  stones: 'vec3 v=vor(u*13.,vec2(13.));float e=smoothstep(.02,.28,v.y-v.x),f=F(u,40.);c=mix(A,B,v.z)*(.75+.5*f)*mix(.28,1.,e);h=e*(.6+.4*v.z)+f*.1;r=.88;',
  sand: 'float n=F(u,3.),f=F(u,90.),w=.5+.5*sin(6.2832*(u.y*11.+n*2.2+fbm(u*vec2(3.,2.),vec2(3.,2.))*2.));c=mix(A,B,clamp(n*.9-.15+(f-.5)*.8,0.,1.))*(.95+.07*w);h=w*.4+f*.25+n*.3;r=.95;',
  snow: 'float n=F(u,3.),f=F(u,60.);c=mix(A,B,clamp(1.2-n*1.5,0.,1.))*(.95+.08*f);h=n+f*.12;r=.55+.4*f;',
  asphalt: 'vec3 v=vor(u*64.,vec2(64.));float n=F(u,4.),q=smoothstep(.55,.1,v.x);c=mix(A,B,q*v.z*.75+n*.3)*(.8+.35*n);h=q*.8+n*.2;r=.95-.18*n;',
  slabs: 'vec2 p=u*2.,g=abs(fract(p)-.5);float j=smoothstep(.497,.485,max(g.x,g.y)),n=F(u,5.),f=F(u,60.),t=h1(floor(p));c=mix(A,B,clamp(n*1.2-.2+(f-.5)*.6+(t-.5)*.4,0.,1.))*mix(.42,1.,j);h=j*.8+f*.15;r=.9-n*.2;',
  fluff: 'float n=F(u,7.),f=fbm(u*22.+n*3.,vec2(22.));f=F(u,22.)*.6+n*.4;c=mix(B,A,smoothstep(.25,.7,f));h=f;r=1.;',
  plaster: 'float n=F(u,6.),f=F(u,34.);c=mix(A,B,clamp(n*.8+(f-.5)*.7,0.,1.));h=smoothstep(.3,.7,f)*.7+n*.3;r=.9;',
  shingle: 'vec2 p=u*vec2(6.,8.);float w=floor(p.y),x=p.x+mod(w,2.)*.5+(h1(vec2(w,1.))-.5)*.3,y=fract(p.y);vec2 k=vec2(mod(floor(x),6.),w);float t=h1(k),f=F(u,90.),s=smoothstep(0.,.03,fract(x))*smoothstep(0.,.03,1.-fract(x)),e=smoothstep(0.,.1,y);c=mix(A,B,t*.75+(f-.5)*.9)*mix(.3,1.,e)*mix(.5,1.,s)*(.82+.25*y);h=(1.-y)*.7*e+s*.2+t*.12+f*.12;r=.95;',
  brick: 'vec2 p=u*N;float w=floor(p.y);p.x+=mod(w,2.)*off;vec2 k=mod(floor(p),N),f=fract(p),g=min(f,1.-f)/N*max(N.x,1.);float n=F(u,30.),d=min(g.x,g.y)+(n-.5)*.02*step(.2,off),m=smoothstep(.018,.05,d);float t=h1(k+2.);c=mix(C*(.8+.3*n),mix(A,B,clamp(t*.9+(n-.5)*.8,0.,1.)),m);h=m*(.8+.12*t)+n*.14;r=mix(.95,.8+.15*n,m);',
  tile: 'vec2 p=u*N;float w=floor(p.y);p.x+=mod(w,2.)*off;vec2 k=mod(floor(p),N),f=fract(p),g=min(f,1.-f)/N*N.x;float d=min(g.x,g.y),m=smoothstep(.012,.04,d),t=h1(k+2.),n=F(u,6.);c=mix(C,mix(A,B,t*.6+n*.4),m);h=m;r=mix(.9,.16+n*.1,m);',
  lap: 'float y=u.y*N.y,f=fract(y),g=fbm(u*vec2(4.,60.),vec2(4.,60.));c=mix(A,B,clamp((g-.35)*.8,0.,1.))*mix(.4,1.,smoothstep(0.,.07,1.-f))*(.92+.08*f);h=(1.-f)*.0+f*.9*smoothstep(0.,.05,1.-f)+g*.05;h=(1.-f)*.9*smoothstep(0.,.05,f)+g*.05;c=mix(A,B,clamp((g-.35)*.8,0.,1.))*mix(.42,1.,smoothstep(0.,.07,f)*.6+.4*smoothstep(0.,.01,f));r=.62+.2*g;',
  log: 'float f=fract(u.y*N.y),g=fbm(u*vec2(4.,60.),vec2(4.,60.)),q=sqrt(max(0.,1.-pow(2.*f-1.,2.)));c=mix(B,A,clamp(q*1.1-.1,0.,1.))*(.65+.7*g);h=q+g*.08;r=.7+.2*g;',
  water: 'float a=F(u,5.),b=fbm(u*vec2(9.,16.)+a*2.,vec2(9.,16.)),d=F(u+.4,24.);c=mix(A,B,b);h=a*.5+b*.35+d*.12;r=1.;',
  weave: 'vec2 p=u*N;float a=vn(p*2.,N*2.),f=F(u,70.),k=F(u,4.);c=mix(B,A,clamp(a*.6+f*.6-.1,0.,1.))*(.9+.2*k);h=a*.6+f*.5;r=1.;',
  metal: 'float f=fbm(u*vec2(3.,160.),vec2(3.,160.)),n=F(u,4.);c=mix(A,B,(f-.5)*.6+n*.5);h=f*.2;r=.3+f*.18+n*.16;',
  bark: 'float f=fbm(u*vec2(16.,3.),vec2(16.,3.)),n=F(u,24.),q=abs(f-.5)*2.;c=mix(B,A,smoothstep(0.,.45,q))*(.7+.5*n);h=smoothstep(0.,.5,q)+n*.2;r=1.;',
  grid: 'vec2 g=min(u,1.-u);float m=smoothstep(.02,.026,min(g.x,g.y)),f=F(u,46.);vec3 v=vor(u*44.,vec2(44.));float q=smoothstep(.1,.24,v.x+v.z*.12);c=mix(C,mix(B,A,f*.6+.4)*mix(.72,1.,q),m);h=mix(.9,.35+q*.25+f*.1,m);r=.9;',
};
// name: [kind, light color, dark color, third color, tile size in metres, depth in metres, rows and columns, offset]
const G = '#ffffff', K = '#b8b8b8', TEX = {
  stud: ['wood', '#e8c78f', '#a87238', 0, 1.2, .3, .0012], treated: ['wood', '#a9ab70', '#5a6230', 0, 1.2, .3, .0012], header: ['wood', '#dca866', '#885222', 0, 1.2, .3, .0012], siding: ['wood', '#66889d', '#3f5a6b', 0, 1.6, .4, .001],
  plank: ['boards', '#c08a56', '#6b3f1e', 0, 2.4, .6, .0016], osb: ['osb', '#e0b778', '#86592b', 0, .8, .8, .002], concrete: ['concrete', '#bdbdb8', '#85868a', 0, 1.6, 1.6, .003], wet: ['concrete', '#8a8f91', '#6b7072', 0, 1.6, 1.6, .002],
  grass: ['grass', '#4c6b2a', '#7f9a48', '#a39a58', 2.6, 2.6, .03], lawn: ['grass', '#4f7a2c', '#7ba544', '#8fae58', 2.2, 2.2, .025], field: ['grass', '#66752e', '#a0a552', '#b8a862', 2.6, 2.6, .03], grit: ['soil', '#85837e', '#aaa8a2', '#c0beb8', 1.8, 1.8, .03], dirt: ['soil', '#7b6852', '#a89680', '#96918a', 1.8, 1.8, .03], topsoil: ['soil', '#3c2b1c', '#66503a', '#5d6b36', 1.2, 1.2, .04], ground: ['soil', '#a67a53', '#c89f75', '#b7a48c', 2, 2, .025],
  gravel: ['stones', '#c2c4c6', '#6d7176', 0, .9, .9, .02], insul: ['fluff', '#f6b9c3', '#c9707f', 0, .6, .6, .03], drywall: ['plaster', '#eae8e2', '#d2d0c9', 0, .9, .9, .0008], shingle: ['shingle', '#6a6d74', '#34363b', 0, 1.8, 1.15, .01], brick: ['plaster', '#b35c43', '#84402e', 0, .4, .4, .003],
  brickwall: ['brick', '#b9604a', '#7d3a2b', '#bdb6a8', .4064, .4064, .007, [2, 6], .5], blockwall: ['brick', '#b4b4ae', '#93948f', '#a3a39c', .8128, .4064, .006, [2, 2], .5], cmu: ['concrete', '#a6a8a4', '#7a7d7b', 0, .8, .8, .004], tilewall: ['tile', '#f3f8f7', '#dfe8e8', '#a9b2b2', .3048, .3048, .0016, [2, 4], .5], tilefloor: ['tile', '#dadfdb', '#bfc6c2', '#8c918e', .6096, .6096, .0016, [2, 2], 0], ceilgrid: ['grid', '#f6f6f1', '#d6d6cf', '#dfe1df', .6096, .6096, .006],
  sand: ['sand', '#c39c78', '#dcbf9c', 0, 2.4, 2.4, .02], beach: ['sand', '#d8c08f', '#f0dfb8', 0, 2.4, 2.4, .02], snow: ['snow', '#dfe8f1', '#ffffff', 0, 3.4, 3.4, .08], pave: ['slabs', '#b7b6b0', '#8f908c', 0, 2.4, 2.4, .006], road: ['asphalt', '#b0b0b0', '#ffffff', 0, 1.2, 1.2, .006], walk: ['slabs', '#ffffff', '#c4c4c0', 0, 3, 3, .006],
  sea: ['water', '#1d6478', '#2a7d8c', 0, 9, 9, .3],
  // Pale versions, tinted by each building's own color.
  tLap: ['lap', G, K, 0, 1.2, .8, .02, [1, 4]], tBrick: ['brick', G, '#c6c6c6', '#e8e4da', .92, .92, .008, [4, 12], .5], tLog: ['log', G, '#6a6a6a', 0, 1.2, 1.1, .06, [1, 4]], tPlaster: ['plaster', G, '#d4d4d4', 0, 1.3, 1.3, .004], tShingle: ['shingle', G, '#8a8a8a', 0, 1.8, 1.15, .012], tGrain: ['wood', G, '#cfcfcf', 0, 1.4, .35, .0008], tWeave: ['weave', G, '#a8a8a8', 0, .5, .5, .003, [90, 90]], tMetal: ['metal', G, '#dcdcdc', 0, .7, .7, .0002], tBark: ['bark', G, '#6f6f6f', 0, .5, 1, .02],
};
const USE = { sideWhite: 'tLap', sideBlue: 'tLap', sideGreen: 'tLap', sideRed: 'tLap', stucco: 'tPlaster', pWhite: 'drywallT', pSage: 'drywallT', pBlue: 'drywallT', pWarm: 'drywallT', pClay: 'drywallT', carpet: 'tWeave', carpetC: 'tWeave', roofGray: 'tShingle', roofBrown: 'tShingle', sofa: 'tWeave', linen: 'tWeave', fabric: 'tWeave', canvas: 'tWeave', paver: 'tPlaster', sealed: 'tPlaster', duct: 'tMetal', metal: 'tMetal', panelM: 'tMetal', roofMetal: 'tMetal', alum: 'tMetal', steel: 'tMetal', trunk: 'tBark', cabinet: 'tGrain', mortar: 'tPlaster', stain: 'tGrain' };
TEX.drywallT = ['plaster', G, '#efefef', 0, .7, .7, .0007];
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), flatScene = new THREE.Scene(); quad.frustumCulled = false; flatScene.add(quad); const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const baked = {}, programs = {}; let R = null, SZ = 512;
function blit(mat, target) { quad.material = mat; R.setRenderTarget(target); R.render(flatScene, cam); }
function bake(name) {
  if (baked[name]) return baked[name]; const [kind, a, b, c, su, sv, depth, n = [1, 1], off = 0] = TEX[name];
  const m = programs[kind] ??= new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: LIB.replace('KIND', KIND[kind]), uniforms: { A: { value: new THREE.Color() }, B: { value: new THREE.Color() }, C: { value: new THREE.Color() }, N: { value: new THREE.Vector2() }, off: { value: 0 }, slope: { value: new THREE.Vector2() }, pass: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false }), u = m.uniforms;
  u.A.value.set(a); u.B.value.set(b); u.C.value.set(c || a); u.N.value.set(...n); u.off.value = off; u.slope.value.set(depth / su, depth / sv);
  return baked[name] = [0, 1, 2].map(pass => { const s = pass === 2 ? SZ / 2 : SZ, t = new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: pass === 2 ? 1 : 8, colorSpace: pass ? THREE.NoColorSpace : THREE.SRGBColorSpace }); u.pass.value = pass; blit(m, t); t.texture.repeat.set(1 / su, 1 / sv); return t.texture; });
}

/* ---------- materials register here and receive their textures at the first real frame ---------- */
const waiting = [], all = [], extra = new WeakMap(); export const quality = { high: true, post: false, auto: true };
export function surface(m, name, o = {}) { all.push(m); waiting.push([m, name, o]); return m; }
function dress([m, name, o]) { const [c, n, r] = bake(name); m.map = c; extra.set(m, [n, r]); m.normalScale?.setScalar(o.bump || 1); m.roughness = o.rough ?? 1; if (o.metal !== undefined) m.metalness = o.metal; fit(m); }
function fit(m) { const e = extra.get(m); if (!e) return; const on = quality.high; m.normalMap = on ? e[0] : null; m.roughnessMap = on ? e[1] : null; m.needsUpdate = true; }
// Copy a material, keeping textures and shader changes in step with the original.
export function twin(b) { const m = b.clone(); m.onBeforeCompile = b.onBeforeCompile; m.customProgramCacheKey = b.customProgramCacheKey; const w = waiting.find(q => q[0] === b); if (w) surface(m, w[1], w[2]); else if (extra.has(b)) extra.set(m, extra.get(b)); if (!all.includes(m)) all.push(m); return m; }
export function dressAll(base) { for (const k in base) if (TEX[k]) { base[k].color.set('#ffffff'); surface(base[k], k); } else if (USE[k]) { const v = base[k].roughness, metal = base[k].metalness; surface(base[k], USE[k], { rough: metal > .1 ? Math.min(1, v * 1.5) : k === 'sealed' ? .45 : Math.min(1, v * 1.15) }); } }
// Break up visible repeats on big areas of ground.
export const wide = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\nvec4 ga = texture2D( map, vMapUv ), gb = texture2D( map, vMapUv * .137 + .31 ), gc = textureLod( map, vMapUv * .031, 4. ), gm = textureLod( map, vMapUv, 9. ); diffuseColor.rgb *= mix( ga.rgb, gm.rgb, .12 ) * mix( vec3( 1. ), gb.rgb / gm.rgb, .4 ) * mix( vec3( 1. ), gc.rgb / gm.rgb, .7 );\n#endif'); }; m.customProgramCacheKey = () => 'wide'; return m; };

/* ---------- sky ---------- */
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { Z: { value: new THREE.Color() }, M: { value: new THREE.Color() }, H: { value: new THREE.Color() }, G: { value: new THREE.Color() }, sun: { value: SUN }, W: { value: new THREE.Color() }, cover: { value: .5 }, disc: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `precision highp float;varying vec3 d;uniform vec3 Z,M,H,G,sun,W;uniform float cover,disc;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float dens(vec2 p){float b=fbm(p*.55+7.);return smoothstep(1.-cover,1.-cover+.32,fbm(p*1.25)*.72+b*.5);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sun),0.);vec3 c=mix(H,M,smoothstep(0.,.2,y));c=mix(c,Z,smoothstep(.12,.85,y));c+=W*(pow(s,5.)*.16+pow(s,40.)*.3);
if(v.y>.015){vec2 p=v.xz/(v.y+.16)*1.7+11.;float k=dens(p);if(k>.002){vec2 l=normalize(sun.xz)*.13;float t=k*.5+dens(p+l)*.7+dens(p+l*2.3)*.55;float lit=exp(-t*1.25);vec3 q=mix(M*.55+H*.22,vec3(1.28,1.22,1.14)*W+.12,lit);q+=W*pow(s,12.)*(1.-k)*1.1;c=mix(c,q,k*smoothstep(.015,.17,v.y)*.96);}}
if(disc>.5)c=mix(c,G,smoothstep(-.5,-1.,v.y)*.6);else{c=mix(c,mix(vec3(dot(G,vec3(.3,.55,.15))),G,.4),smoothstep(.0,-.05,v.y));c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.58);}if(disc>.5)c+=W*smoothstep(.99945,.9997,dot(v,sun))*26.;gl_FragColor=vec4(c,1.);}` });
const dome = new THREE.Scene(); dome.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), skyMat));
export const look = { env: null, listeners: [] }; let pending = null, pm = null, envRT = null, bg = null, scene = null;
const DAY = { sky: ['#2f6fb5', '#8fc0e4', '#dfe3da'], ground: '#6f7a4a', cover: .5, sun: ['#ffe7c2', 4.4], fog: 1 };
export function sky(p) { pending = { ...DAY, ...p }; }
function paint(p) {
  const u = skyMat.uniforms; u.Z.value.set(p.sky[0]); u.M.value.set(p.sky[1]); u.H.value.set(p.sky[2]); u.G.value.set(p.ground2 || p.ground).multiplyScalar(.8); u.W.value.set(p.sun[0]); u.cover.value = p.cover;
  const cube = (n, disc) => { const t = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, generateMipmaps: !!disc, minFilter: disc ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }), c = new THREE.CubeCamera(.1, 10, t); u.disc.value = disc; c.update(R, dome); return t; };
  const small = cube(128, 0), old = [envRT, bg]; pm ??= new THREE.PMREMGenerator(R); envRT = pm.fromCubemap(small.texture); small.dispose(); bg = cube(SZ >= 512 ? 1024 : 512, 1); scene.background = bg.texture; scene.environment = look.env = envRT.texture; scene.environmentIntensity = .85; for (const f of look.listeners) f(look.env); old.forEach(t => t?.dispose());
}

/* ---------- film-style processing, on computers only ---------- */
const post = {}; const pass = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false, ...o });
function setupPost(w, h) {
  if (post.w === w && post.h === h) return; for (const k of ['main', 'ao', 'blur']) post[k]?.dispose(); post.mips?.forEach(t => t.dispose()); const HF = THREE.HalfFloatType, rt = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { depthBuffer: false, ...o });
  post.w = w; post.h = h; post.main = rt(w, h, { type: HF, samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); post.ao = rt(w / 2, h / 2, {}); post.blur = rt(w / 2, h / 2, {}); post.mips = [2, 4, 8, 16, 32, 64].map(k => rt(w / k, h / k, { type: HF }));
  post.m ??= {
    ao: pass(`uniform sampler2D D;uniform mat4 P,Q;uniform vec2 px;
vec3 at(vec2 u){vec4 v=Q*vec4(vec3(u,texture2D(D,u).x)*2.-1.,1.);return v.xyz/v.w;}
void main(){vec2 uv=(floor(vUv/px)+.5)*px;float z=texture2D(D,uv).x;if(z>=1.){gl_FragColor=vec4(1.);return;}vec3 p=at(uv);vec3 a=at(uv+vec2(px.x,0.))-p,b=p-at(uv-vec2(px.x,0.)),c=at(uv+vec2(0.,px.y))-p,d=p-at(uv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
vec2 fc=mod(floor(gl_FragCoord.xy),4.);float g=fract((fc.x*4.+fc.y)*.618034)*6.283,o=0.,R0=.75;float sc=clamp(R0*P[1][1]*.5/-p.z,px.y*3.,.22);for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,k=g+float(i)*2.4;vec2 q=uv+vec2(cos(k),sin(k)*px.y/px.x*(px.x/px.y)*(px.y/px.x))*vec2(px.x/px.y,px.x/px.y)*t*sc;q=(floor(q/px)+.5)*px;vec3 v=at(q)-p;float l=length(v);o+=max(dot(n,v)/(l+.001)-.06,0.)*smoothstep(R0*1.4,R0*.2,l);}
gl_FragColor=vec4(vec3(clamp(1.-o/14.*2.1,0.,1.)),1.);}`, { D: null, P: new THREE.Matrix4(), Q: new THREE.Matrix4(), px: new THREE.Vector2() }),
    blur: pass(`uniform sampler2D T,D;uniform vec2 px;uniform vec2 nf;float L(vec2 u){float z=texture2D(D,u).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}void main(){float c=L(vUv),s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 u=vUv+(vec2(x,y)+.5)*px;float k=exp(-abs(L(u)-c)/(c*.02+.02));s+=texture2D(T,u).x*k;w+=k;}gl_FragColor=vec4(vec3(s/max(w,.001)),1.);}`, { T: null, D: null, px: new THREE.Vector2(), nf: new THREE.Vector2() }),
    down: pass('uniform sampler2D T;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 s=min(texture2D(T,vUv+(vec2(x,y)*2.-1.)*px).rgb,vec3(30.));if(first>.5){float l=max(s.r,max(s.g,s.b));s*=max(l-1.15,0.)/max(l,.001);s/=1.+.12*l;}c+=s;}gl_FragColor=vec4(c*.25,1.);}', { T: null, px: new THREE.Vector2(), first: 0 }),
    up: pass('uniform sampler2D T;uniform vec2 px;void main(){vec3 c=texture2D(T,vUv).rgb*4.;c+=2.*(texture2D(T,vUv+vec2(px.x,0.)).rgb+texture2D(T,vUv-vec2(px.x,0.)).rgb+texture2D(T,vUv+vec2(0.,px.y)).rgb+texture2D(T,vUv-vec2(0.,px.y)).rgb);c+=texture2D(T,vUv+px).rgb+texture2D(T,vUv-px).rgb+texture2D(T,vUv+px*vec2(1.,-1.)).rgb+texture2D(T,vUv-px*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/16.*.8,1.);}', { T: null, px: new THREE.Vector2() }, { blending: THREE.AdditiveBlending, transparent: true }),
    out: pass(`uniform sampler2D T,A,B;uniform vec2 px;void main(){vec3 c=texture2D(T,vUv).rgb;vec3 s=(texture2D(T,vUv+vec2(px.x,0.)).rgb+texture2D(T,vUv-vec2(px.x,0.)).rgb+texture2D(T,vUv+vec2(0.,px.y)).rgb+texture2D(T,vUv-vec2(0.,px.y)).rgb)*.25;float l=max(c.r,max(c.g,c.b));if(l<2.)c=max(c+(c-min(s,vec3(2.)))*.22,0.);
float a=texture2D(A,vUv).x;vec3 m=clamp(c,0.,1.);c*=max(vec3(a),((a*(2.04*m-.33)-(4.795*m-.6417))*a+(2.755*m+.6903))*a);c+=texture2D(B,vUv).rgb*.16;vec2 v=vUv-.5;c*=1.-dot(v,v)*.42;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/170.;}`, { T: null, A: null, B: null, px: new THREE.Vector2() }, { toneMapped: true }),
  };
}
const size = new THREE.Vector2();
function filmed(s, c) {
  R.getDrawingBufferSize(size); const w = size.x, h = size.y; setupPost(w, h); const { m, mips } = post; R.setRenderTarget(post.main); R.render(s, c); const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; const u = m.ao.uniforms;
  u.D.value = post.main.depthTexture; u.P.value.copy(c.projectionMatrix); u.Q.value.copy(c.projectionMatrixInverse); u.px.value.set(1 / w, 1 / h); blit(m.ao, post.ao); const b = m.blur.uniforms; b.T.value = post.ao.texture; b.D.value = post.main.depthTexture; b.px.value.set(2 / w, 2 / h); b.nf.value.set(c.near, c.far); blit(m.blur, post.blur);
  let src = post.main; mips.forEach((t, i) => { m.down.uniforms.T.value = src.texture; m.down.uniforms.px.value.set(.5 / src.width, .5 / src.height); m.down.uniforms.first.value = i ? 0 : 1; blit(m.down, t); src = t; }); R.autoClear = false; for (let i = mips.length - 1; i > 0; i--) { m.up.uniforms.T.value = mips[i].texture; m.up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); blit(m.up, mips[i - 1]); } R.autoClear = true;
  const o = m.out.uniforms; o.T.value = post.main.texture; o.A.value = post.blur.texture; o.B.value = mips[0].texture; o.px.value.set(1 / w, 1 / h); blit(m.out, null); R.shadowMap.autoUpdate = auto;
}

/* ---------- setup, quality and the frame ---------- */
const KEY = 'frame-a-room-graphics'; export const onQuality = [];
export function setQuality(high, save) { quality.high = high; if (save) { quality.auto = false; try { localStorage.setItem(KEY, high ? 'high' : 'fast'); } catch {} } R?.xr.setFoveation(high ? .6 : 1); for (const m of all) fit(m); for (const f of onQuality) f(high); }
export function start(renderer, s) {
  R = renderer; scene = s; const phone = matchMedia('(pointer:coarse)').matches || /OculusBrowser|Quest/.test(navigator.userAgent); quality.post = !phone; SZ = phone && !navigator.xr ? 256 : 512; try { const v = localStorage.getItem(KEY); if (v) { quality.auto = false; quality.high = v === 'high'; } } catch {}
  sky(); let busy = false; scene.onBeforeRender = () => { if (busy || (!waiting.length && !pending)) return; busy = true; const t = R.getRenderTarget(), x = R.xr.enabled, sh = R.shadowMap.needsUpdate; R.xr.enabled = false; R.shadowMap.needsUpdate = false; if (pending) { paint(pending); pending = null; } for (const w of waiting.splice(0)) dress(w); R.setRenderTarget(t); R.xr.enabled = x; R.shadowMap.needsUpdate = sh; busy = false; };
}
// Real time, not game time: after a few slow seconds, switch to the fast setting unless the player chose one.
let prev = 0, slow = 0, seen = 0;
export function frame(s, c, dt) {
  clock.value += dt; const t = Date.now(), d = t - prev; prev = t; if (quality.auto && quality.high && d < 200 && s.environment) { seen++; slow += d; if (seen === 150) { if (slow / seen > (R.xr.isPresenting ? 19 : 34)) setQuality(false); seen = slow = 0; } } else if (d >= 200) seen = slow = 0;
  if (quality.post && quality.high && !R.xr.isPresenting) filmed(s, c); else { R.setRenderTarget(null); R.render(s, c); }
}
export const filmOn = () => quality.post && quality.high && !R.xr.isPresenting;
