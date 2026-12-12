/* Sarhad Siege · graphics quality: Low, Medium, High, Epic, Ultra.
   Looks only. Nothing here changes hitboxes, damage, movement or AI:
   collision boxes stay in world.js, and every extra mesh added here is decoration that bullets and players ignore. */
'use strict';
const GFX_LEVELS=['low','medium','high','epic','ultra'];
const GFX={
 low:   {pr:.75,shadow:0,   soft:0,ext:0, tex:0,   pbr:0,env:0,post:0,fogK:.85,clouds:0,grass:0,   rocks:0, hills:0},
 medium:{pr:1,  shadow:1024,soft:0,ext:42,tex:256, pbr:1,env:0,post:0,fogK:1,  clouds:0,grass:500, rocks:12,hills:1,lam:1}, /* lam: light worked out per corner, much cheaper for weaker PCs */
 high:  {pr:1.25,shadow:2048,soft:1,ext:40,tex:512, pbr:1,env:1,post:0,fogK:1.15,clouds:1,grass:1400,rocks:24,hills:1},
 epic:  {pr:1.5,shadow:2048,soft:1,ext:36,tex:1024,pbr:1,env:1,post:1,fogK:1.3, clouds:1,grass:2600,rocks:36,hills:1},
 ultra: {pr:2,  shadow:4096,soft:1,ext:44,tex:1024,pbr:1,env:1,post:2,fogK:1.5, clouds:1,grass:4200,rocks:48,hills:1},
};
/* first run (or the old 4-step setting): phones start on Low, computers on High */
if(!GFX[SETTINGS.gfx]){const q=SETTINGS.q;SETTINGS.gfx=q===.6?'low':q===2?'ultra':q===1.5?'high':COARSE?'low':'high';delete SETTINGS.shadow;saveSettings()}
const gq=()=>GFX[SETTINGS.gfx]||GFX.medium;

/* ---------- procedural textures (seamless, made in code, no downloads) ---------- */
function gRand(seed){let s=seed>>>0||1;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
function vnoise(N,cells,rnd){const g=new Float32Array(cells*cells);for(let i=0;i<g.length;i++)g[i]=rnd();
 const o=new Float32Array(N*N),k=cells/N;
 for(let y=0;y<N;y++){const fy=y*k,iy=fy|0,ty=fy-iy,sy=ty*ty*(3-2*ty),r0=(iy%cells)*cells,r1=((iy+1)%cells)*cells;
  for(let x=0;x<N;x++){const fx=x*k,ix=fx|0,tx=fx-ix,sx=tx*tx*(3-2*tx),c0=ix%cells,c1=(ix+1)%cells;
   const a=g[r0+c0]+(g[r0+c1]-g[r0+c0])*sx,b=g[r1+c0]+(g[r1+c1]-g[r1+c0])*sx;o[y*N+x]=a+(b-a)*sy}}
 return o}
function fbm(N,base,oct,seed,pers=.5){const rnd=gRand(seed),o=new Float32Array(N*N);let amp=1,tot=0;
 for(let i=0;i<oct;i++){const c=base<<i;if(c>N)break;const n=vnoise(N,c,rnd);for(let j=0;j<o.length;j++)o[j]+=n[j]*amp;tot+=amp;amp*=pers}
 for(let j=0;j<o.length;j++)o[j]/=tot;return o}
function texFrom(N,fill){const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N);fill(im.data);x.putImageData(im,0,0);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());return t}
function albedoTex(N,a){return texFrom(N,d=>{for(let i=0;i<N*N;i++){const v=clamp(a[i],0,1)*255;d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255}})}
function normalTex(N,h,str){return texFrom(N,d=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const dx=(h[y*N+(x+1)%N]-h[y*N+(x-1+N)%N])*str,dy=(h[((y+1)%N)*N+x]-h[((y-1+N)%N)*N+x])*str,l=Math.hypot(dx,dy,1),i=(y*N+x)*4;
 d[i]=(-dx/l*.5+.5)*255;d[i+1]=(-dy/l*.5+.5)*255;d[i+2]=(1/l*.5+.5)*255;d[i+3]=255}})}
function blobs(N,h,a,n,rmin,rmax,seed,dh,da){const r=gRand(seed);for(let k=0;k<n;k++){const cx=r()*N,cy=r()*N,rad=rmin+r()*(rmax-rmin),sh=r()*.6+.7,tone=(r()-.5)*da;
 for(let y=-rad;y<=rad;y++)for(let x=-rad*sh;x<=rad*sh;x++){const q=1-(x*x/(sh*sh)+y*y)/(rad*rad);if(q<=0)continue;const i=(((cy+y)|0)%N+N)%N*N+(((cx+x)|0)%N+N)%N;h[i]+=Math.sqrt(q)*dh;if(a)a[i]+=tone*Math.sqrt(q)}}}
const SURF={};
function makeSurfaces(N){
 const s=N/256,out={};
 { /* concrete / plaster */
  const h=fbm(N,4,6,11),f=fbm(N,32,3,12),st=fbm(N,2,4,13),a=new Float32Array(N*N);
  for(let i=0;i<N*N;i++){h[i]=h[i]*.7+f[i]*.3;a[i]=.86+(f[i]-.5)*.16+(h[i]-.5)*.18-(st[i]>.58?(st[i]-.58)*.9:0)}
  blobs(N,h,a,Math.round(30*s*s),.6,1.4*s,14,-.12,-.12);
  out.concrete={map:albedoTex(N,a),normal:normalTex(N,h,2.2*s),rough:.92,T:2.6}}
 { /* paving slabs with joints (parade ground) */
  const h=fbm(N,4,5,21),f=fbm(N,48,2,22),a=new Float32Array(N*N),J=N/2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,jx=Math.min(x%J,J-x%J),jy=Math.min(y%J,J-y%J),j=Math.min(jx,jy);const gap=j<1.6*s?1:0;
   h[i]=h[i]*.5+f[i]*.2-(gap?.5:0);a[i]=.84+(f[i]-.5)*.14+(h[i]-.3)*.15-(gap?.22:0)+(((x/J|0)+(y/J|0))%2?.03:-.02)}
  out.slab={map:albedoTex(N,a),normal:normalTex(N,h,2.6*s),rough:.85,T:4}}
 { /* sand with wind ripples */
  const w=fbm(N,4,3,31),f=fbm(N,64,2,32),m=fbm(N,2,3,33),h=new Float32Array(N*N),a=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,r=.5+.5*Math.sin(2*Math.PI*(x/N*7+y/N*2)+w[i]*7);h[i]=r*.6+f[i]*.4;a[i]=.8+(f[i]-.5)*.12-(1-r)*.05+(m[i]-.5)*.12}
  out.sand={map:albedoTex(N,a),normal:normalTex(N,h,1.6*s),rough:.96,T:5}}
 { /* dirt and gravel */
  const h=fbm(N,6,6,41),f=fbm(N,5,4,42),a=new Float32Array(N*N);
  for(let i=0;i<N*N;i++)a[i]=.82+(f[i]-.5)*.32+(h[i]-.5)*.12;
  blobs(N,h,a,Math.round(120*s*s),1*s,3.2*s,43,.35,.3);
  out.dirt={map:albedoTex(N,a),normal:normalTex(N,h,2.8*s),rough:.95,T:4}}
 { /* rough rock */
  const h=fbm(N,3,7,51,.58),f=fbm(N,24,3,52),a=new Float32Array(N*N);
  for(let i=0;i<N*N;i++){const rd=1-Math.abs(f[i]-.5)*2;a[i]=.78+(h[i]-.5)*.4+(rd-.5)*.08;h[i]=h[i]+rd*rd*.18}
  out.rock={map:albedoTex(N,a),normal:normalTex(N,h,4*s),rough:.9,T:6}}
 { /* painted metal, ridged (train cars, containers) */
  const f=fbm(N,8,4,61),st=fbm(N,3,4,62),h=new Float32Array(N*N),a=new Float32Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,u=x/N*8%1,r=u<.12||u>.88?0:u<.2?(u-.12)/.08:u>.8?(.88-u)/.08:1;h[i]=r*.5+f[i]*.05;a[i]=.9+(f[i]-.5)*.08-(st[i]>.62?(st[i]-.62)*1.2:0)}
  out.ribbed={map:albedoTex(N,a),normal:normalTex(N,h,3*s),rough:.55,metal:.35,T:3}}
 { /* smooth painted metal with light wear (vehicle cabs, rims, fittings) */
  const f=fbm(N,6,4,63),st=fbm(N,4,3,64),h=new Float32Array(N*N),a=new Float32Array(N*N);
  for(let i=0;i<N*N;i++){h[i]=f[i]*.04;a[i]=.94+(f[i]-.5)*.05-(st[i]>.7?(st[i]-.7)*1.1:0)}
  out.paint={map:albedoTex(N,a),normal:normalTex(N,h,1.5*s),rough:.4,metal:.3,T:2}}
 /* large-scale patchiness so the ground never looks like one repeated tile */
 out.macro=albedoTex(128,fbm(128,2,4,71));
 return out}
function surfaces(){const N=gq().tex;return SURF[N]||(SURF[N]=makeSurfaces(N))}
/* chain-link fence panel */
const LINK_TEX=(()=>{const t=canvasTex(128,(c,s)=>{c.clearRect(0,0,s,s);c.strokeStyle='rgba(205,212,218,1)';c.lineWidth=5;
 for(let i=-s;i<=s*2;i+=s/4){c.beginPath();c.moveTo(i,0);c.lineTo(i+s,s);c.stroke();c.beginPath();c.moveTo(i,s);c.lineTo(i+s,0);c.stroke()}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t})();

/* ---------- world materials ---------- */
const GMC={},GEOC={};
function surfMat(kind,color,o={}){const k=SETTINGS.gfx+kind+color+(o.flat?'f':'');if(GMC[k])return GMC[k];const S=surfaces()[kind];
 const m=gq().lam?new THREE.MeshLambertMaterial({color,map:S.map}):new THREE.MeshStandardMaterial({color,map:S.map,normalMap:S.normal,roughness:S.rough,metalness:S.metal||0,flatShading:!!o.flat,envMapIntensity:.4});
 if(m.normalScale)m.normalScale.set(1,1);m.userData.surf=[kind,!!o.flat];return GMC[k]=m}
/* box UVs sized in metres, so a big wall and a small crate show the same texture scale */
function uvBox(sx,sy,sz,T){const k='b'+[sx,sy,sz,T].map(v=>v.toFixed(2)).join('|');if(GEOC[k])return GEOC[k];
 const g=BOXG.clone(),uv=g.attributes.uv,o=((sx*7.13+sy*3.7+sz*1.9)%1);
 for(let f=0;f<6;f++){const[u,v]=f<2?[sz,sy]:f<4?[sx,sz]:[sx,sy];for(let j=0;j<4;j++){const i=f*4+j;uv.setXY(i,uv.getX(i)*u/T+o,uv.getY(i)*v/T+o*.7)}}
 return GEOC[k]=g}
function uvScaled(geo,us,vs){const k=geo.uuid+us.toFixed(2)+'|'+vs.toFixed(2);if(GEOC[k])return GEOC[k];const g=geo.clone(),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*us,uv.getY(i)*vs);return GEOC[k]=g}
const MAP_SURF={wagah:{ground:'slab',walls:'concrete'},khokhrapar:{ground:'sand',walls:'concrete',dune:'sand'},torkham:{ground:'dirt',walls:'rock',rock:'rock'},taftan:{ground:'dirt',walls:'concrete'}};
/* macro patches + soft distance darkening on the ground (High and up) */
function groundMat(kind,color){const k=SETTINGS.gfx+'ground'+kind+color;if(GMC[k])return GMC[k];const m=surfMat(kind,color).clone();
 if(gq().env){const mac=surfaces().macro;m.onBeforeCompile=sh=>{sh.uniforms.tMacro={value:mac};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWxz;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWxz=(modelMatrix*vec4(transformed,1.0)).xz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWxz;uniform sampler2D tMacro;').replace('#include <map_fragment>','#include <map_fragment>\nfloat mcr=texture2D(tMacro,vWxz/70.0).r*0.6+texture2D(tMacro,vWxz/17.0+0.37).r*0.4;diffuseColor.rgb*=mix(0.8,1.14,mcr);')};
  m.customProgramCacheKey=()=>'ssground'}
 return GMC[k]=m}
function isUpgradable(o){return o.isMesh&&o.material&&o.material.isMeshLambertMaterial&&!o.userData.gfxSkip}
function upgradeWorld(){
 if(!world)return;const q=gq(),S=MAP_SURF[MAP.id]||{ground:'dirt',walls:'concrete'};
 const wallSet=new Set(solids.filter(s=>s.wall).map(s=>s.m));
 world.traverse(o=>{
  if(!o.isMesh)return;const u=o.userData;
  if(!u.baseMat){if(!isUpgradable(o))return;u.baseMat=o.material;u.baseGeo=o.geometry}
  if(!q.pbr){o.material=u.baseMat;o.geometry=u.baseGeo;o.visible=true;return}
  const c=u.baseMat.color.getHex(),sc=o.scale,g=u.baseGeo;
  if(o===ground){o.material=groundMat(S.ground,c);const T=surfaces()[S.ground].T,gk='ground'+T;o.geometry=GEOC[gk]||(GEOC[gk]=uvScaled(new THREE.PlaneGeometry(300,300),300/T,300/T));return}
  if(wallSet.has(o)){o.material=FENCE_HIDE;return} /* the solid fence box stays for collision; a see-through panel is drawn instead */
  if(c===0x9fd0ff){o.material=GLASS;return}
  let kind=o.userData.kind||S.walls;
  if(o.userData.kind){}else if(g===SPH)kind=S.dune||'dirt';else if(g===ICO)kind=S.rock||'rock';
  else if(c===0x15181b||c===0x2a2420||c===0x2e3a46)kind='concrete';
  else if(g===BOXG&&sc.y>2.5&&sc.y<3.6&&Math.max(sc.x,sc.z)>=7.9&&Math.min(sc.x,sc.z)<2.9)kind='ribbed'; /* truck boxes and train cars */
  const T=surfaces()[kind].T;o.material=surfMat(kind,c,{flat:g===ICO});
  if(g===BOXG)o.geometry=uvBox(sc.x,sc.y,sc.z,T);
  else if(g===CYL)o.geometry=uvScaled(g,Math.max(1,2*Math.PI*Math.max(sc.x,sc.z)/T),Math.max(1,sc.y/T));
  else if(g===SPH||g===ICO)o.geometry=uvScaled(g,Math.max(1,2*Math.PI*Math.max(sc.x,sc.z)/T),Math.max(1,Math.PI*sc.y/T));
 });
 if(DECOR.g)DECOR.g.visible=q.pbr>0;
}
const FENCE_HIDE=new THREE.MeshBasicMaterial({visible:false});
const GLASS=new THREE.MeshStandardMaterial({color:0x6f97b8,roughness:.08,metalness:.6,envMapIntensity:1.2});

/* ---------- decoration that bullets and players ignore: fence mesh, grass, pebbles, rocks and far hills ---------- */
const DECOR={g:null};
const TUFT_TEX=canvasTex(128,(c,s)=>{c.clearRect(0,0,s,s);const r=gRand(9);for(let i=0;i<26;i++){const x=s*.2+r()*s*.6,h=s*(.45+r()*.5),bend=(r()-.5)*s*.35;
 c.strokeStyle='rgba('+(200+r()*55|0)+','+(200+r()*55|0)+','+(170+r()*60|0)+',1)';c.lineWidth=2+r()*3;c.beginPath();c.moveTo(x,s);c.quadraticCurveTo(x+bend*.3,s-h*.5,x+bend,s-h);c.stroke()}});
TUFT_TEX.wrapS=TUFT_TEX.wrapT=THREE.ClampToEdgeWrapping;
/* three crossed cards, each with a front and a back copy that both face the sky for lighting, so no side looks black */
const TUFT_GEO=(()=>{const a=new THREE.PlaneGeometry(1,1).translate(0,.5,0),gs=[];for(const r of[0,Math.PI/2,Math.PI/4])for(const f of[0,Math.PI])gs.push(a.clone().rotateY(r+f));
 const pos=[],uv=[],nor=[];for(const g of gs){pos.push(...g.attributes.position.array);uv.push(...g.attributes.uv.array);for(let i=0;i<g.attributes.position.count;i++)nor.push(0,1,0)}
 const idx=[];gs.forEach((g,n)=>{for(const i of g.index.array)idx.push(i+n*4)});const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));G.setIndex(idx);return G})();
const GRASS_COL={wagah:0x77804a,khokhrapar:0x9c875a,torkham:0x6c7643,taftan:0x8c7f5c};
const GRASS_IN={wagah:.12,khokhrapar:.5,torkham:.7,taftan:.35}; /* how much grows inside the arena vs outside the fence */
const WIND={value:0};
function grassMat(c){const k='grass'+c;if(GMC[k])return GMC[k];const m=new THREE.MeshLambertMaterial({color:c,map:TUFT_TEX,alphaTest:.5});
 m.onBeforeCompile=sh=>{sh.uniforms.uWind=WIND;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uWind;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 wp0=instanceMatrix*vec4(0.,0.,0.,1.);float sway=sin(uWind*1.7+wp0.x*.35+wp0.z*.21)*.09*position.y;transformed.x+=sway;transformed.z+=sway*.6;')};
 m.customProgramCacheKey=()=>'ssgrass';return GMC[k]=m}
function buildDecor(){
 if(DECOR.g){scene.remove(DECOR.g);DECOR.g.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.own){o.geometry.dispose();if(o.material.map&&o.material.map!==LINK_TEX)o.material.map.dispose();o.material.dispose()}if(o.userData.ownMat)o.material.dispose()});DECOR.g=null}
 const q=gq();if(!q.pbr||!world)return;const g=new THREE.Group(),m=MAP,r=gRand(m.id.length*977+q.grass),S=MAP_SURF[m.id]||{};
 /* chain-link panels + top rail where the solid fence is */
 const lm=q.lam?new THREE.MeshLambertMaterial({map:LINK_TEX,color:0xb8c0c8,alphaTest:.45,side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({map:LINK_TEX,color:0xb8c0c8,metalness:.7,roughness:.45,alphaTest:.45,side:THREE.DoubleSide,transparent:false});
 for(const s of solids.filter(s=>s.wall)){const w=s.x1-s.x0,d=s.z1-s.z0,h=s.y1-s.y0,len=Math.max(w,d),along=w>d;
  const t=LINK_TEX.clone();t.needsUpdate=true;t.repeat.set(len/1.1,h/1.1);const mm=lm.clone();mm.map=t;
  const p=new THREE.Mesh(new THREE.PlaneGeometry(len,h),mm);p.position.set((s.x0+s.x1)/2,s.y0+h/2,(s.z0+s.z1)/2);if(!along)p.rotation.y=Math.PI/2;p.castShadow=true;p.userData.own=1;g.add(p);
  const rail=new THREE.Mesh(CYL,surfMat('concrete',0x6a737b));rail.scale.set(.05,len,.05);rail.rotation[along?'z':'x']=Math.PI/2;rail.position.set(p.position.x,s.y1,p.position.z);g.add(rail)}
 /* grass tufts across the arena (they never block anything) */
 const n=q.grass*(m.id==='khokhrapar'||m.id==='taftan'?.45:1)*(m.bx*m.bz/900);
 if(n>0){const im=new THREE.InstancedMesh(TUFT_GEO,grassMat(GRASS_COL[m.id]||0x8f9a52),Math.round(n)),o=new THREE.Object3D(),col=new THREE.Color();let k=0;
  for(let i=0;i<n*3&&k<im.count;i++){const x=(r()*2-1)*(m.bx+18),z=(r()*2-1)*(m.bz+18);if(inSolid(x,z,.3,.5))continue;if(Math.abs(x)<m.bx&&Math.abs(z)<m.bz&&r()>(GRASS_IN[m.id]??.6))continue;
   const s=.35+r()*.55;o.position.set(x,0,z);o.rotation.set(0,r()*6.3,0);o.scale.set(s*1.3,s,s*1.3);o.updateMatrix();im.setMatrixAt(k,o.matrix);im.setColorAt(k,col.setHSL(0,0,.75+r()*.35));k++}
  im.count=k;im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;im.frustumCulled=false;im.receiveShadow=true;g.add(im)}
 /* pebbles on the floor, rocks and boulders beyond the fence */
 const rk=surfMat(S.rock||'rock',m.id==='khokhrapar'?0xb49a72:m.id==='taftan'?0x8a7e6c:0x7a7268,{flat:true});
 const pg=uvScaled(ICO,1,1);
 {const pn=q.rocks*8,im=new THREE.InstancedMesh(pg,rk,pn),o=new THREE.Object3D();let k=0;
  for(let i=0;i<pn*3&&k<pn;i++){const x=(r()*2-1)*m.bx,z=(r()*2-1)*m.bz;if(inSolid(x,z,.3,.5))continue;const s=.05+r()*.13;o.position.set(x,s*.2,z);o.rotation.set(r()*3,r()*3,r()*3);o.scale.set(s*1.4,s*.7,s);o.updateMatrix();im.setMatrixAt(k++,o.matrix)}
  im.count=k;im.receiveShadow=true;g.add(im)}
 for(let i=0;i<q.rocks;i++){const a=r()*Math.PI*2,R=Math.max(m.bx,m.bz)+4+r()*30,x=clamp(Math.cos(a)*R,-(m.bx+40),m.bx+40),z=clamp(Math.sin(a)*R,-(m.bz+40),m.bz+40);
  if(Math.abs(x)<m.bx+2&&Math.abs(z)<m.bz+2)continue;const s=.8+r()*3.2,b=new THREE.Mesh(uvScaled(ICO,2,1.5),rk);b.scale.set(s*(1+r()*.6),s*(.5+r()*.5),s*(1+r()*.6));b.position.set(x,s*.15,z);b.rotation.set(r(),r()*6,r()*.4);b.castShadow=b.receiveShadow=true;g.add(b)}
 /* far hills: a ring of soft silhouettes that blend into the haze (no fog so they stay visible as a skyline) */
 if(q.hills){const fogC=new THREE.Color(m.fog[0]),base=new THREE.Color(m.id==='torkham'?0x5a5348:m.id==='khokhrapar'?0xc6a06a:0x8a7a64);
  for(let ring=0;ring<2;ring++){const hm=new THREE.MeshBasicMaterial({color:base.clone().lerp(fogC,ring?.72:.5),fog:false});
   for(let i=0;i<22;i++){const a=(i+r()*.6)/22*Math.PI*2,R=170+ring*45+r()*20,hh=(m.id==='torkham'?40:m.id==='khokhrapar'||m.id==='taftan'?12:18)*(.6+r()*.9)*(ring?1.4:1);
    const h=new THREE.Mesh(ICO,hm);h.scale.set(30+r()*30,hh,22+r()*16);h.position.set(Math.cos(a)*R,-hh*.25,Math.sin(a)*R);h.rotation.y=-a;h.renderOrder=-.5;h.userData.ownMat=1;g.add(h)}}}
 scene.add(g);DECOR.g=g;
}

/* ---------- environment light (reflections on armour, glass and metal) ---------- */
const ENVC={};let pmrem=null;
function buildEnv(){
 if(!gq().env){scene.environment=null;return}
 const k=MAP.id;if(ENVC[k]){scene.environment=ENVC[k];return}
 pmrem=pmrem||new THREE.PMREMGenerator(renderer);
 const es=new THREE.Scene(),sky=new THREE.Mesh(new THREE.SphereGeometry(40,24,12),SKY_MAT);es.add(sky);
 const gd=new THREE.Mesh(new THREE.CircleGeometry(38,24),new THREE.MeshBasicMaterial({color:new THREE.Color(MAP.ground).multiplyScalar(.85)}));gd.rotation.x=-Math.PI/2;gd.position.y=-3;es.add(gd);
 const rt=pmrem.fromScene(es,0,.1,100);ENVC[k]=rt.texture;scene.environment=rt.texture;sky.geometry.dispose();gd.geometry.dispose();gd.material.dispose();
}

/* ---------- sky clouds (High and up) ---------- */
/* the cloud noise is worked out once into a tiling picture, so each sky pixel does 2 lookups instead of 10 noise sums */
const CLOUD_TEX=albedoTex(256,fbm(256,8,5,91));CLOUD_TEX.anisotropy=1;
SKY_MAT.uniforms.uTime={value:0};SKY_MAT.uniforms.uClouds={value:0};SKY_MAT.uniforms.uCover={value:.5};SKY_MAT.uniforms.tCloud={value:CLOUD_TEX};
SKY_MAT.fragmentShader='uniform vec3 top,mid,bot,sunCol,sunDir;uniform float uTime,uClouds,uCover;uniform sampler2D tCloud;varying vec3 vP;'+
 'float fb(vec2 p){return texture2D(tCloud,p*0.125,-0.6).r*0.97;}'+
 'void main(){float h=vP.y;vec3 c=h>0.0?mix(mid,top,pow(clamp(h*1.6,0.0,1.0),0.7)):mix(mid,bot,clamp(-h*4.0,0.0,1.0));'+
 'float s=max(dot(vP,sunDir),0.0);'+
 'if(uClouds>0.5&&h>0.0){vec2 uv=vP.xz/(h+0.12)*1.6+vec2(uTime*0.012,uTime*0.004);float d=fb(uv);float cl=smoothstep(1.0-uCover,1.0-uCover+0.28,d)*smoothstep(0.0,0.18,h);'+
 'vec3 cc=mix(vec3(0.94,0.95,0.97)*mix(mid,vec3(1.0),0.6),sunCol,0.25)*(0.82+0.3*fb(uv*2.0+3.0))+sunCol*pow(s,8.0)*0.35;c=mix(c,cc,cl*0.85);}'+
 'c+=sunCol*(pow(s,350.0)*1.4+pow(s,18.0)*0.28);gl_FragColor=linearToOutputTexel(vec4(c,1.0));}'; /* encoded so the reflection map (RGBE) reads it right */
SKY_MAT.needsUpdate=true;
const CLOUD_COVER={wagah:.42,khokhrapar:.22,torkham:.55,taftan:.3};

/* ---------- post effects: soft bloom + light colour grade (Epic and Ultra) ---------- */
let composer=null,bloomPass=null,gradePass=null,inComposer=false;
const GRADE={uniforms:{tDiffuse:{value:null},sat:{value:1.08},con:{value:1.06},vig:{value:.32}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform sampler2D tDiffuse;uniform float sat,con,vig;varying vec2 vUv;void main(){vec4 t=texture2D(tDiffuse,vUv);vec3 c=t.rgb;float l=dot(c,vec3(0.299,0.587,0.114));c=mix(vec3(l),c,sat);c=(c-0.5)*con+0.5;vec2 d=vUv-0.5;c*=1.0-vig*dot(d,d)*1.8;gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);}'};
function setupPost(){
 const q=gq();if(!q.post||!THREE.EffectComposer){if(composer){composer.renderTarget1.dispose();composer.renderTarget2.dispose();composer=null}return}
 const pr=renderer.getPixelRatio(),w=innerWidth,h=innerHeight;
 if(!composer){let rt;const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat};
  if(renderer.capabilities.isWebGL2&&THREE.WebGLMultisampleRenderTarget){rt=new THREE.WebGLMultisampleRenderTarget(w*pr,h*pr,o);rt.samples=q.post>1?8:4}else rt=new THREE.WebGLRenderTarget(w*pr,h*pr,o);
  composer=new THREE.EffectComposer(renderer,rt);composer.addPass(new THREE.RenderPass(scene,camera));
  bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(w,h),.38,.45,.9);composer.addPass(bloomPass);
  gradePass=new THREE.ShaderPass(GRADE);composer.addPass(gradePass)}
 if(composer.renderTarget1.samples!==undefined)composer.renderTarget1.samples=composer.renderTarget2.samples=q.post>1?8:4;
 composer.setPixelRatio(pr);composer.setSize(w,h);bloomPass.strength=q.post>1?.45:.38;
}
const _render=renderer.render.bind(renderer);
renderer.render=function(s,c){if(composer&&s===scene&&c===camera&&!inComposer){inComposer=true;try{composer.render()}finally{inComposer=false}}else _render(s,c)};

/* ---------- applying a level ---------- */
/* auto resolution (perf.js) can lower the render scale a little when the frame rate drops */
const RES={scale:1};
/* Sharpness setting: auto = the screen's own resolution (capped per level) and auto resolution only steps in when FPS really falls;
   full = always the screen's resolution; fast = the older lower caps (softer, fastest). */
const SHARP_CAP={low:1,medium:1.5,high:1.5,epic:1.5,ultra:2};
function basePR(){const q=gq(),d=devicePixelRatio||1,m=SETTINGS.sharp||'auto';if(m==='fast')return Math.min(d,q.pr);return Math.min(d,m==='full'?(SETTINGS.gfx==='low'?1.5:2):(SHARP_CAP[SETTINGS.gfx]||1.5))}
function applyRes(){const q=gq();renderer.setPixelRatio(basePR()*RES.scale);renderer.setSize(innerWidth,innerHeight);
 if(composer){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight)}}
function applyGfx(){
 const q=gq();
 renderer.setPixelRatio(basePR()*RES.scale);renderer.setSize(innerWidth,innerHeight);
 const on=q.shadow>0;renderer.shadowMap.enabled=sun.castShadow=on;
 if(on){renderer.shadowMap.type=q.soft?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
  if(sun.shadow.mapSize.x!==q.shadow){sun.shadow.mapSize.set(q.shadow,q.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  Object.assign(sun.shadow.camera,{left:-q.ext,right:q.ext,top:q.ext,bottom:-q.ext,near:1,far:200});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.03}
 if(MAP&&scene.fog){scene.fog.near=MAP.fog[1]*q.fogK;scene.fog.far=MAP.fog[2]*q.fogK}
 SKY_MAT.uniforms.uClouds.value=q.clouds;
 if(MAP){upgradeWorld();buildEnv()}
 hemi.intensity=MAP?MAP.hemi[2]*(q.env?.8:1):hemi.intensity;
 setupPost();
 scene.traverse(o=>{if(o.material&&o.material.needsUpdate!==undefined)o.material.needsUpdate=true});
}
const _bm2=buildMap;
buildMap=function(m){
 _bm2(m);SKY_MAT.uniforms.uCover.value=CLOUD_COVER[m.id]??.4;
  upgradeWorld();buildDecor();buildEnv();
};
function setGfx(level){if(!GFX[level])return;SETTINGS.gfx=level;RES.scale=1;saveSettings();if(MAP){upgradeWorld();buildDecor()}applyQuality()}

/* the sun's shadow box follows the player, so shadows stay sharp on every map size */
const _sv=new V3();
const _updG=updateFX;updateFX=function(dt){_updG(dt);
 WIND.value+=dt;SKY_MAT.uniforms.uTime.value+=dt;
 if(!sun.castShadow)return;const q=gq(),c=rig.position,tex=2*q.ext/q.shadow;
 _sv.set(Math.round(c.x/tex)*tex,0,Math.round(c.z/tex)*tex);sun.target.position.copy(_sv);sun.position.set(_sv.x+30,45,_sv.z+20);sun.target.updateMatrixWorld()};
