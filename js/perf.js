/* Sarhad Siege · speed. Same picture, much less work for the computer.
   1. Each map is drawn as a few big meshes instead of hundreds of small ones (one per crate, post, rock...).
   2. Each enemy's armour pieces are joined into a few meshes per body part.
   3. Shaders are prepared on the loading screen, so the first enemy of each kind does not cause a hitch.
   4. Settings: FPS counter, and auto resolution that renders slightly fewer pixels only while the frame rate is low.
   The original meshes stay where they were, hidden: hidden meshes still block bullets and sight lines,
   so hitboxes, cover and line of sight work exactly as before. */
'use strict';
(function(){
const _m4=new THREE.Matrix4(),_inv=new THREE.Matrix4(),_c=new THREE.Color();

/* join many meshes into one geometry (positions, normals, uvs, and optional per-mesh colour) */
function joinGeos(list,root,withColor,uvOf){
 root.updateMatrixWorld(true);_inv.copy(root.matrixWorld).invert();
 const parts=[];let n=0,uvOk=true;
 for(const o of list){let g=o.geometry;g=g.index?g.toNonIndexed():g.clone();_m4.multiplyMatrices(_inv,o.matrixWorld);g.applyMatrix4(_m4);
  if(!g.attributes.uv)uvOk=false;parts.push({g,o});n+=g.attributes.position.count}
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=uvOk?new Float32Array(n*2):null,col=withColor?new Float32Array(n*3):null;let k=0;
 for(const{g,o}of parts){const c=g.attributes.position.count;pos.set(g.attributes.position.array,k*3);nor.set(g.attributes.normal.array,k*3);
  if(uv){const a=g.attributes.uv.array,s=uvOf?uvOf(o):null;if(s){for(let i=0;i<c;i++){uv[(k+i)*2]=a[i*2]*s[0];uv[(k+i)*2+1]=a[i*2+1]*s[1]}}else uv.set(a,k*2)}
  if(col){_c.copy(o.material.color);for(let i=0;i<c;i++){col[(k+i)*3]=_c.r;col[(k+i)*3+1]=_c.g;col[(k+i)*3+2]=_c.b}}
  k+=c;g.dispose()}
 const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(pos,3));G.setAttribute('normal',new THREE.BufferAttribute(nor,3));
 if(uv)G.setAttribute('uv',new THREE.BufferAttribute(uv,2));if(col)G.setAttribute('color',new THREE.BufferAttribute(col,3));
 G.computeBoundingSphere();G.computeBoundingBox();return G}

/* ---------- 1. maps: one mesh per surface type ---------- */
const VCM={};
function vcMat(src){ /* same material, colour taken from each vertex instead of one colour per mesh */
 const sf=src.userData.surf,key=SETTINGS.gfx+'|'+(sf?sf.join('|'):src.isMeshLambertMaterial&&src.map===TEX.wall?'wall':src.uuid);
 if(VCM[key])return VCM[key];
 const m=sf?surfMat(sf[0],0xffffff,{flat:sf[1]}).clone():src.clone();m.vertexColors=true;m.color.setHex(0xffffff);
 return VCM[key]=m}
function canJoin(o){const m=o.material;return o.isMesh&&!o.isInstancedMesh&&(o.visible||o.userData.hid)&&m&&!Array.isArray(m)&&m.visible!==false&&!m.transparent&&!o.userData.joined&&o!==ground}
function joinWorld(){
 if(!world)return;
 if(world.userData.joined){world.remove(world.userData.joined);world.userData.joined.traverse(o=>{if(o.isMesh)o.geometry.dispose()})}
 const groups=new Map();
 world.traverse(o=>{if(!canJoin(o))return;const m=o.material;
  const vc=!!(m.userData.surf||(m.isMeshLambertMaterial&&m.map===TEX.wall)),key=(vc?vcMat(m).uuid:m.uuid)+(o.castShadow?'c':'')+(o.receiveShadow?'r':'');
  if(!groups.has(key))groups.set(key,{mat:vc?vcMat(m):m,vc,cast:o.castShadow,recv:o.receiveShadow,list:[]});groups.get(key).list.push(o)});
 const J=new THREE.Group();J.userData.joined=1;
 for(const gr of groups.values()){if(gr.list.length<2&&!gr.vc)continue;
  const me=new THREE.Mesh(joinGeos(gr.list,world,gr.vc),gr.mat);me.castShadow=gr.cast;me.receiveShadow=gr.recv;me.userData.joined=1;me.userData.gfxSkip=1;J.add(me);
  for(const o of gr.list){o.visible=false;o.userData.hid=1}}
 world.add(J);world.userData.joined=J;
}
const _uw=upgradeWorld;upgradeWorld=function(){_uw();try{joinWorld()}catch(e){console.warn('join',e)}};

/* decoration (fence mesh, rails, boulders, far hills): nothing ever hits these, so the originals are removed */
function joinDecor(){
 const D=DECOR.g;if(!D)return;const groups=new Map(),panels=[];
 for(const o of D.children.slice()){if(!o.isMesh||o.isInstancedMesh)continue;const m=o.material;
  if(m.map&&m.map!==LINK_TEX&&m.map.image===LINK_TEX.image&&m.alphaTest>0){panels.push(o);continue}
  const k=m.uuid+(o.castShadow?'c':'')+(o.receiveShadow?'r':'');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o)}
 const add=(list,mat,uvOf)=>{const me=new THREE.Mesh(joinGeos(list,D,false,uvOf),mat),f=list[0];
  me.castShadow=f.castShadow;me.receiveShadow=f.receiveShadow;me.renderOrder=f.renderOrder;D.add(me);for(const o of list)D.remove(o);return me};
 if(panels.length){ /* chain-link: each panel had its own copy of the texture; now one material with the tiling baked into the uvs */
  const mat=panels[0].material.clone();mat.map=LINK_TEX;const me=add(panels,mat,o=>[o.material.map.repeat.x,o.material.map.repeat.y]);me.userData.own=1;
  for(const o of panels){o.geometry.dispose();o.material.map.dispose();o.material.dispose()}}
 /* rails, boulders and hills share materials and shapes, so only the new joined shape belongs to the decoration */
 for(const list of groups.values())if(list.length>1){const me=add(list,list[0].material);me.userData.ownGeo=1;me.userData.ownMat=list[0].userData.ownMat}
}
const _bd=buildDecor;buildDecor=function(){
 /* free the joined meshes of the previous decoration before graphics.js rebuilds it */
 if(DECOR.g)DECOR.g.traverse(o=>{if(o.userData.ownGeo)o.geometry.dispose()});
 _bd();try{joinDecor()}catch(e){console.warn('decor',e)}};

/* ---------- 2. enemies: armour joined per body part ---------- */
function joinEnemy(e){
 const rig=e.type==='drone'?[e.g]:[e.body,...e.legs,...e.arms];e.g.updateMatrixWorld(true);e._jg=[];
 const keep=new Set([e.visor,e.edge,e.bubble,e.headBox,...(e.rotor||[])].filter(Boolean));
 for(const R of rig){const groups=new Map();
  R.traverse(o=>{if(o===R||!o.isMesh||keep.has(o))return;let p=o.parent;while(p&&!rig.includes(p))p=p.parent;if(p!==R)return;
   const m=o.material;if(!m||Array.isArray(m)||m.visible===false||m.transparent||!m.isMeshStandardMaterial)return;
   const glow=!!m.userData.glow,lod=o.userData.lod||'',key=(glow?m.uuid:m.metalness>=.55?'vc|metal':'vc|armour')+(o.castShadow?'c':'')+lod; /* plain armour and bare steel: two looks per body part */
   if(!groups.has(key))groups.set(key,{m,glow,lod,key:glow?m.uuid:m.metalness>=.55?'vc|metal':'vc|armour',cast:o.castShadow,list:[]});groups.get(key).list.push(o)});
  for(const gr of groups.values()){if(gr.list.length<2)continue;
   let mat=gr.m;if(!gr.glow){mat=e._mc[gr.key];if(!mat){mat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:gr.m.roughness,metalness:gr.m.metalness});mat.userData.baseEm=0;e._mc[gr.key]=mat}}
   const me=new THREE.Mesh(joinGeos(gr.list,R,!gr.glow),mat);me.castShadow=gr.cast;me.receiveShadow=true;if(gr.lod)me.userData.lod=gr.lod;R.add(me);e._jg.push(me.geometry);
   for(const o of gr.list){o.visible=false;o.userData.jo=1}}}
 if(window.EMODEL&&e._lodNear!==undefined){e._lodInit=0;EMODEL.setLod(e,e._lodNear)}
}
function freeEnemy(e){if(e._jg){for(const g of e._jg)g.dispose();e._jg=null}}
const _me=makeEnemy;makeEnemy=function(type,x,z){const e=_me(type,x,z);try{if(e._mc)joinEnemy(e)}catch(err){console.warn('join enemy',err)}return e};
const _ke=killEnemy;killEnemy=function(e,head){_ke(e,head);freeEnemy(e)};
const _ca=clearActors;clearActors=function(){for(const e of ENEMIES)freeEnemy(e);_ca()};

/* ---------- 3. prepare shaders on the loading screen ---------- */
const WARM=new Set();
function warmUp(){
 const k=SETTINGS.gfx;if(WARM.has(k)||!MAP)return;WARM.add(k);
 const sb=SFX.boss,bm=bigMsg,made=[];SFX.boss=()=>{};bigMsg=()=>{};
 try{for(const t of['brawler','bluebot','shooter','spammer','drone','jugg','jayboss','titan'])made.push(makeEnemy(t,MAP.bx-2,MAP.bz-2));
  eShot(new V3(0,-40,0),new V3(0,1,0),1,0,0xff8a20,{});renderer.compile(scene,camera)}catch(err){console.warn('warm',err)}
 finally{SFX.boss=sb;bigMsg=bm;
  /* the materials are kept (not disposed) on purpose: disposing them would also throw away the shaders just prepared */
  for(const e of made){scene.remove(e.g);const i=ENEMIES.indexOf(e);if(i>=0)ENEMIES.splice(i,1);freeEnemy(e)}
  for(const s of SHOTS)scene.remove(s.g);SHOTS.length=0;rebuildTargets()}
}
const _aq=applyQuality;applyQuality=function(){_aq();if(MODE.cur==='load')warmUp()};

/* ---------- 4. FPS counter + auto resolution ---------- */
if(SETTINGS.fps===undefined)SETTINGS.fps=false;
if(SETTINGS.sharp===undefined)SETTINGS.sharp=SETTINGS.autoRes===false?'full':'auto';
const st=document.createElement('style');
st.textContent='#fps{position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:60;font:700 13px/1 system-ui,sans-serif;color:#7dff9a;background:rgba(8,10,12,.55);padding:4px 7px;border-radius:6px;pointer-events:none;display:none;letter-spacing:.3px}#fps.mid{color:#ffd24a}#fps.low{color:#ff6a5a}#fps small{color:#cfd6dc;font-weight:500;margin-left:5px}';
document.head.appendChild(st);
const el=document.createElement('div');el.id='fps';document.body.appendChild(el);
function showFps(){el.style.display=SETTINGS.fps?'block':'none'}showFps();
const sF=$('sFps'),sR=$('sSharp');
if(sF){sF.checked=!!SETTINGS.fps;sF.onchange=()=>{SETTINGS.fps=sF.checked;saveSettings();showFps()}}
if(sR){sR.value=SETTINGS.sharp;sR.onchange=()=>{SETTINGS.sharp=sR.value;saveSettings();RES.scale=1;applyRes()}}
const _rs=renderSettings;renderSettings=function(){_rs();if(sF)sF.checked=!!SETTINGS.fps;if(sR)sR.value=SETTINGS.sharp};
let frames=0,last=performance.now(),slow=0,fast=0,hold=0,lastUp=0,wasPlay=false;
function tick(now){requestAnimationFrame(tick);frames++;const dt=now-last;if(dt<500)return;
 const fps=frames*1000/dt;frames=0;last=now;
 if(SETTINGS.fps){el.innerHTML=Math.round(fps)+' FPS'+(RES.scale<1?'<small>'+Math.round(RES.scale*100)+'% res</small>':'');el.className=fps>=50?'':fps>=30?'mid':'low'}
 const play=MODE.cur==='play';
 /* every match starts at full sharpness */
 if(play&&!wasPlay&&RES.scale<1){RES.scale=1;applyRes()}wasPlay=play;
 if(SETTINGS.sharp==='full'||!play||document.hidden){slow=fast=0;if(SETTINGS.sharp==='full'&&RES.scale<1){RES.scale=1;applyRes()}return}
 /* three seconds under 42 FPS: render 10% fewer pixels (auto: never below 75%, fast: 60%);
    two seconds at 52+: go back up. If it has to drop again right after going up, stay put for 30 s instead of flickering. */
 const minS=SETTINGS.sharp==='fast'?.6:.75;
 if(fps<42){slow++;fast=0}else if(fps>=52){fast++;slow=0}else{slow=Math.max(0,slow-1);fast=0}
 if(slow>=6&&RES.scale>minS){RES.scale=Math.max(minS,Math.round((RES.scale-.1)*10)/10);applyRes();slow=0;if(now-lastUp<8000)hold=now+30000}
 else if(fast>=4&&RES.scale<1&&now>hold){RES.scale=Math.min(1,Math.round((RES.scale+.1)*10)/10);applyRes();fast=0;lastUp=now}
}
requestAnimationFrame(tick);
})();
