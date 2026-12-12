/* Sarhad Siege · detailed enemy soldiers (looks only). Rounded armour, plate carriers, pouches, helmets with
   ear cups and mounts, gloves, knee pads and boots, plus a proper rifle. The old block bodies stay as the hitboxes
   (unchanged aim and damage) and as the far-away version, so crowds stay cheap: near enemies show the detailed
   model, far ones the simple one. Low graphics keeps the simple one. Shapes are shared and built once. */
'use strict';
(function(){
const EM=window.EMODEL={};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* ---------- shape helpers (built once, shared by every enemy) ---------- */
function rbox(w,h,d,r){r=Math.min(r,w/2-.001,h/2-.001);const s=new THREE.Shape(),x=w/2-r,y=h/2-r;
 s.moveTo(-x,-h/2);s.lineTo(x,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-y);s.lineTo(w/2,y);s.quadraticCurveTo(w/2,h/2,x,h/2);s.lineTo(-x,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,y);s.lineTo(-w/2,-y);s.quadraticCurveTo(-w/2,-h/2,-x,-h/2);
 const b=Math.min(r,d*.3),g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b*.9,bevelSegments:Math.max(w,h)>.2?2:1,curveSegments:Math.max(w,h)>.2?3:2});g.translate(0,0,-(d-2*b)/2);return g}
const cyl=(r0,r1,h,seg=12)=>new THREE.CylinderGeometry(r1,r0,h,seg,1);
const sph=(r,ws=14,hs=10)=>new THREE.SphereGeometry(r,ws,hs);
const lathe=(pts,seg=18)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(Math.max(.0001,p[0]),p[1])),seg);
const T=(g,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>{const m=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(sx,sy,sz));return g.clone().applyMatrix4(m)};
/* ---------- the parts: [where (body, leg, arm, gun), colour slot, geometry, look] ----------
   colour slots: suit (T.body), pants, armour (T.trim), gear (dark nylon), boot, skin (balaclava), metal, black */
const G={};
function build(){
 const P=[];const add=(at,slot,g,look)=>P.push({at,slot,g,look:look||''});
 /* body: torso, hips, neck, head, helmet, carrier, pouches, belt, pack */
 const torso=lathe([[.0,.86],[.2,.86],[.235,.9],[.25,1.0],[.265,1.14],[.29,1.3],[.305,1.42],[.285,1.5],[.23,1.56],[.12,1.6],[0,1.61]],20);torso.scale(1,1,.62);add('body','suit',torso);
 add('body','pants',T(rbox(.46,.22,.3,.07),0,.86,0));
 add('body','suit',T(sph(.105,12,8),-.33,1.49,0,0,0,0,1,.85,1));add('body','suit',T(sph(.105,12,8),.33,1.49,0,0,0,0,1,.85,1));
 add('body','skin',T(cyl(.07,.062,.12),0,1.63,0));
 add('body','skin',T(sph(.132,16,12),0,1.785,.005,0,0,0,1,1.12,1.06));
 add('body','armour',T(lathe([[0,.175],[.09,.168],[.145,.14],[.178,.09],[.19,.035],[.192,0],[.186,-.012],[0,-.012]],20),0,1.832,-.005,0,0,0,1,1,1.08),'helmet');
 for(const s of[-1,1]){add('body','gear',T(cyl(.058,.058,.045,14),s*.158,1.77,-.005,0,0,Math.PI/2),'');add('body','black',T(rbox(.03,.06,.15,.01),s*.19,1.885,-.01));add('body','gear',T(rbox(.02,.1,.03,.008),s*.16,1.84,-.005))}
 add('body','black',T(rbox(.07,.05,.05,.012),0,1.93,.17));add('body','gear',T(rbox(.1,.06,.06,.015),0,1.91,-.19));add('body','black',T(cyl(.012,.012,.32,8),0,1.84,0,0,0,Math.PI/2,1,1,1),'');
 /* plate carrier */
 add('body','armour',T(rbox(.46,.42,.065,.035),0,1.31,.205,-.05));add('body','armour',T(rbox(.46,.44,.065,.035),0,1.31,-.205,.04));
 for(const s of[-1,1]){add('body','armour',T(rbox(.07,.24,.3,.025),s*.27,1.2,0));add('body','gear',T(rbox(.1,.04,.42,.015),s*.16,1.545,0))}
 for(const x of[-.14,0,.14]){add('body','gear',T(rbox(.12,.15,.065,.02),x,1.17,.255));add('body','gear',T(rbox(.125,.04,.07,.012),x,1.255,.258))}
 add('body','gear',T(rbox(.12,.1,.06,.018),-.12,1.43,.25));add('body','black',T(cyl(.012,.012,.12,6),-.16,1.52,.25));add('body','gear',T(rbox(.12,.09,.06,.018),.12,1.43,.25));
 add('body','gear',T(rbox(.36,.38,.13,.04),0,1.26,-.29));add('body','black',T(rbox(.3,.05,.14,.015),0,1.12,-.29));
 /* belt and drop pouches */
 add('body','gear',T(new THREE.TorusGeometry(.252,.032,6,22),0,.95,0,Math.PI/2,0,0,1,.62,1));add('body','metal',T(rbox(.07,.05,.02,.01),0,.95,.165),'metal');
 for(const s of[-1,1]){add('body','gear',T(rbox(.1,.13,.08,.02),s*.22,.86,.06));add('body','gear',T(rbox(.08,.11,.07,.02),s*.2,.87,-.13))}
 /* legs (pivot at the hip, foot at -.85) */
 add('leg','pants',T(cyl(.115,.088,.44,12),0,-.2,0));add('leg','pants',T(sph(.088,12,8),0,-.44,0));
 add('leg','armour',T(rbox(.13,.13,.05,.025),0,-.45,.085,-.15));add('leg','pants',T(cyl(.085,.066,.3,12),0,-.6,0));
 add('leg','gear',T(rbox(.12,.08,.1,.02),.075,-.2,.0,0,0,-.05));add('leg','boot',T(rbox(.135,.14,.26,.04),0,-.775,.045));add('leg','black',T(rbox(.145,.035,.28,.012),0,-.835,.047));
 /* arms (pivot at the shoulder, hand at -.65) */
 add('arm','armour',T(sph(.11,12,8),0,-.02,0,0,0,0,1,.8,1.05));add('arm','suit',T(cyl(.076,.064,.3,12),0,-.17,0));
 add('arm','gear',T(sph(.07,10,8),0,-.335,.0,0,0,0,1,.9,1.1));add('arm','suit',T(cyl(.066,.054,.25,12),0,-.46,0));add('arm','gear',T(cyl(.06,.06,.04,12),0,-.575,0));
 add('arm','gear',T(rbox(.1,.13,.1,.03),0,-.65,.0));add('arm','gear',T(rbox(.03,.08,.06,.012),-.055,-.64,.02));
 G.parts=P;
 /* enemy rifle: built along +z (the way e.gun points), merged into one shape per colour */
 const gun=[];const gadd=(slot,g)=>gun.push({slot,g});
 gadd('black',T(rbox(.07,.1,.42,.015),0,0,.05));gadd('black',T(rbox(.05,.06,.3,.012),0,.012,.36));gadd('metal',T(cyl(.016,.016,.24,8),0,.012,.62,Math.PI/2));
 gadd('black',T(cyl(.024,.024,.06,8),0,.012,.75,Math.PI/2));gadd('gear',T(rbox(.06,.16,.08,.015),0,-.1,.1,-.25));gadd('black',T(rbox(.055,.13,.06,.015),0,-.08,-.1,.35));
 gadd('gear',T(rbox(.06,.09,.22,.02),0,-.01,-.28));gadd('black',T(rbox(.04,.05,.12,.012),0,.08,.05));gadd('black',T(rbox(.035,.02,.32,.006),0,.058,.2));
 G.gun=gun;
}
/* colours per slot for one enemy type */
function cols(T){const c=new THREE.Color(T.body),dark=c.clone().multiplyScalar(.62);
 return{suit:T.body,pants:dark.getHex(),armour:T.trim,gear:0x2b2e2a,boot:0x2a231d,skin:0x1f2225,metal:0x9aa3ab,black:0x151719}}
/* merge a part list into one geometry per colour slot */
function merged(list,slots){const by={};for(const p of list){if(slots&&!slots.includes(p.at))continue;(by[p.slot]=by[p.slot]||[]).push(p.g)}
 const out={};for(const k in by){let n=0;const gs=by[k].map(g=>{const x=g.index?g.toNonIndexed():g;n+=x.attributes.position.count;return x});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;for(const g of gs){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);o+=g.attributes.position.count}
  const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.BufferAttribute(pos,3));m.setAttribute('normal',new THREE.BufferAttribute(nor,3));m.computeBoundingSphere();out[k]=m}return out}
let GEO=null;
function geos(){if(GEO)return GEO;build();GEO={body:merged(G.parts,['body']),leg:merged(G.parts,['leg']),arm:merged(G.parts,['arm']),gun:merged(G.gun)};return GEO}
const LOOK={metal:{m:.75,r:.32},black:{m:.3,r:.5},armour:{m:.2,r:.48},suit:{m:0,r:.82},pants:{m:0,r:.85},gear:{m:0,r:.8},boot:{m:0,r:.7},skin:{m:0,r:.9}};
/* ---------- dress one enemy ---------- */
function dress(e){if(e.type==='drone'||!e.legs||!e.arms)return;const C=cols(e.T),Gm=geos(),near=[];
 const put=(parent,set)=>{for(const k in set){const lk=LOOK[k]||{};const me=new THREE.Mesh(set[k],eMat(e,C[k],{m:lk.m,r:lk.r}));me.castShadow=true;me.receiveShadow=true;me.userData.lod='near';parent.add(me);near.push(me)}};
 put(e.body,Gm.body);for(const L of e.legs)put(L,Gm.leg);
 e.arms.forEach((A,i)=>{put(A,Gm.arm)});
 if(e.gun){/* the rifle lies along the forearm, pointing where the arm points; the old gun box is lined up with it so shots leave the muzzle */
  const gp=e.gun.parent,len=e.gun.scale.z,s=Math.max(.6,Math.min(1.3,len/.8)),k=MUZ[e.type]||.7,g=new THREE.Group();g.position.set(0,-.55,.1);g.rotation.x=Math.PI/2;g.scale.setScalar(s);gp.add(g);put(g,Gm.gun);
  e.gun.rotation.x=Math.PI/2;e.gun.position.set(0,-.55-.78*s+k*len,.1+.012*s)}
 /* the old block look becomes the far-away version (and keeps doing the hit tests) */
 const far=new Set(e.hits);if(e.gun)far.add(e.gun);
 e.body.traverse(o=>{if(o.isMesh&&o.userData.gen)far.add(o)});
 for(const o of far){if(o===e.headBox||o===e.visor||o.userData.lod==='near')continue;if((e.type==='jugg'||e.type==='jayboss')&&o.userData&&o.userData.enemy&&o.parent===e.body&&o.position.y>1.5&&o.scale.x>.7)continue;o.userData.lod='far'}
 /* accessories (boss plates, fists, packs) get softened edges too */
 if(!EM.RB)EM.RB=rbox(1,1,1,.16);
 e.g.traverse(o=>{if(o.isMesh&&!o.userData.lod&&o.geometry===BOXG&&o.material&&o.material.visible!==false&&!o.material.transparent)o.geometry=EM.RB});
 e._lodNear=true;
}
EM.dress=dress;
const MUZ={shooter:.7,spammer:.55,jugg:1,jayboss:1}; /* where each type's shots start along its gun (from enemies.js) */
/* ---------- near / far switch ---------- */
const LODR={low:0,medium:24,high:34,epic:48,ultra:64};
function setLod(e,nearOn){e._lodNear=nearOn;e.g.traverse(o=>{if(!o.isMesh||o.userData.jo)return;const l=o.userData.lod;if(l==='near')o.visible=nearOn;else if(l==='far')o.visible=!nearOn&&!o.userData.hitOnly})}
const _me=makeEnemy;
makeEnemy=function(type,x,z){const e=_me(type,x,z);try{dress(e)}catch(err){console.warn('enemy model',err)}return e};
const _ue=updateEnemies;
updateEnemies=function(dt){_ue(dt);const R=LODR[SETTINGS.gfx]??34,cx=rig.position.x,cz=rig.position.z;
 for(const e of ENEMIES){if(e._lodNear===undefined||!e.g)continue;const d=Math.hypot(e.g.position.x-cx,e.g.position.z-cz)/Math.max(1,(e.T.scale||1)*.8),want=R>0&&d<(e._lodNear?R+3:R);if(want!==e._lodNear||!e._lodInit){e._lodInit=1;setLod(e,want)}}};
EM.setLod=setLod;
})();
