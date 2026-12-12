/* Jay Bohol · made by Jay Bohol
   Blue Brawler (blue robot with a friendly chrome face) and Jay Bot (the boss: blocky chrome face plate,
   dark hair and sunglasses). Looks only; behaviour comes from the Brawler and Juggernaut. */
'use strict';
(function(){
const cache={};
function M(e,c,o){o=o||{};const k='jb'+c+'|'+(o.m||0)+'|'+(o.r||0)+'|'+(o.e||0);e._mc=e._mc||{};if(e._mc[k])return e._mc[k];
 const m=new THREE.MeshStandardMaterial({color:c,roughness:o.r!==undefined?o.r:.45,metalness:o.m!==undefined?o.m:.3,emissive:o.e?c:0x000000,emissiveIntensity:o.e?1:0});
 m.userData.baseEm=o.e?1:0;m.userData.glow=!!o.e;e._mc[k]=m;return m}
function box(e,p,c,sx,sy,sz,x,y,z,o){const m=new THREE.Mesh(BOXG,M(e,c,o));m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m}

/* friendly blue robot face: chrome plate, glowing visor band, smile, ear lights, antenna */
function blueFace(e){const b=e.body;
 box(e,b,0xe4f4ff,.31,.3,.035,0,1.775,.175,{m:.7,r:.22});                 /* chrome face plate */
 box(e,b,0xcfe8ff,.27,.05,.04,0,1.665,.17,{m:.7,r:.25});                  /* jaw */
 box(e,b,0x1c4fa8,.33,.045,.06,0,1.885,.17,{m:.4});                       /* blue brow */
 for(const s of[-1,1]){box(e,b,0x66f0ff,.05,.05,.03,s*.075,1.8,.205,{e:1}); /* two round-ish bright eyes */
  box(e,b,0x66f0ff,.035,.14,.2,s*.19,1.78,0,{e:1});                       /* glowing ear lights */
  box(e,b,0x1c4fa8,.05,.2,.24,s*.185,1.78,0,{m:.4});
  box(e,b,0xffa8c8,.04,.025,.02,s*.1,1.725,.2,{e:1})}                      /* little cheek blush lights */
 box(e,b,0x66f0ff,.12,.022,.02,0,1.7,.2,{e:1});                           /* smile */
 box(e,b,0x66f0ff,.04,.022,.02,-.075,1.713,.2,{e:1});box(e,b,0x66f0ff,.04,.022,.02,.075,1.713,.2,{e:1});
 box(e,b,0x1c4fa8,.02,.2,.02,.12,1.99,-.05,{m:.4});                       /* antenna */
 box(e,b,0x66f0ff,.06,.06,.06,.12,2.1,-.05,{e:1});
 if(e.visor)e.visor.visible=false;if(e.visorGlow)e.visorGlow.visible=false}

/* Jay Bot: chrome face plate, black hair with a fringe, silver-top sunglasses, moustache, smile strip */
function jayFace(e){const b=e.body,HAIR=0x14100e;
 box(e,b,0xd6ecff,.33,.34,.04,0,1.775,.172,{m:.75,r:.2});                 /* face plate */
 box(e,b,0xbfe0ff,.07,.09,.07,0,1.755,.205,{m:.7,r:.25});                 /* nose */
 box(e,b,0xbfe0ff,.29,.06,.04,0,1.64,.16,{m:.75,r:.22});                  /* chin */
 /* sunglasses */
 for(const s of[-1,1]){box(e,b,0x0a0d12,.135,.085,.04,s*.082,1.815,.205,{m:.9,r:.08});
  box(e,b,0x66f0ff,.05,.018,.02,s*.07,1.835,.228,{e:1})}                  /* lens shine */
 box(e,b,0xc7ced6,.33,.025,.05,0,1.865,.205,{m:.9,r:.2});                 /* silver top bar */
 box(e,b,0x0a0d12,.05,.025,.04,0,1.82,.205,{m:.6});                       /* bridge */
 for(const s of[-1,1])box(e,b,0x0a0d12,.02,.025,.22,s*.17,1.82,.1,{m:.6}); /* arms of the glasses */
 /* moustache and smile */
 box(e,b,HAIR,.12,.025,.05,0,1.715,.2,{m:0,r:.8});
 box(e,b,0x66f0ff,.1,.02,.02,0,1.68,.195,{e:1});
 /* hair: top, back, sides and a spiky fringe */
 box(e,b,HAIR,.46,.15,.46,0,2.07,0,{m:0,r:.85});
 box(e,b,HAIR,.46,.34,.1,0,1.9,-.19,{m:0,r:.85});
 for(const s of[-1,1])box(e,b,HAIR,.07,.2,.34,s*.205,1.93,-.01,{m:0,r:.85});
 for(const[x,h,tilt]of[[-.13,.1,.2],[-.045,.13,.05],[.045,.12,-.05],[.13,.1,-.2]]){const m=box(e,b,HAIR,.095,h,.07,x,1.945,.205,{m:0,r:.85});m.rotation.z=tilt}
 for(const x of[-.12,0,.12]){const m=box(e,b,HAIR,.1,.09,.1,x,2.17,.02,{m:0,r:.85});m.rotation.z=x*1.5}
 /* blue trim pieces so the head reads as a robot */
 for(const s of[-1,1]){box(e,b,0x66f0ff,.035,.12,.14,s*.19,1.76,0,{e:1});box(e,b,0x1a4fc4,.05,.18,.2,s*.18,1.76,0,{m:.5})}
 /* glowing chest core */
 box(e,b,0x66f0ff,.2,.2,.03,0,1.3,.215,{e:1});
 if(e.visor)e.visor.visible=false;if(e.visorGlow){e.visorGlow.material.color.setHex(0x66f0ff)}}

/* ---------- photo faces: the picture is a flat plate on the front of the robot's head (like a screen) ---------- */
const FACE={blue:{url:'img/face-blue.jpg',ok:false},jay:{url:'img/face-jay.png',ok:false}};
for(const k in FACE){const f=FACE[k];try{const t=new THREE.TextureLoader().load(f.url,()=>{f.ok=true},undefined,()=>{f.ok=false});
 t.encoding=THREE.sRGBEncoding;t.anisotropy=4;f.mat=new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.05})}catch(err){}}
function photo(e,which){const f=FACE[which],b=e.body;
 box(e,b,0x12171c,.37,.37,.03,0,1.78,.172,{m:.5,r:.5});                    /* dark screen frame */
 const p=new THREE.Mesh(new THREE.PlaneGeometry(.31,.33),f.mat);p.position.set(0,1.78,.19);b.add(p);
 if(e.visor)e.visor.visible=false;if(e.visorGlow)e.visorGlow.visible=false}
function blueTrim(e){const b=e.body;
 box(e,b,0x1c4fa8,.39,.045,.06,0,1.97,.16,{m:.4});                         /* blue brow over the screen */
 for(const s of[-1,1]){box(e,b,0x66f0ff,.035,.14,.2,s*.2,1.78,0,{e:1});box(e,b,0x1c4fa8,.05,.2,.24,s*.195,1.78,0,{m:.4})}
 box(e,b,0x1c4fa8,.02,.2,.02,.12,1.99,-.05,{m:.4});box(e,b,0x66f0ff,.06,.06,.06,.12,2.1,-.05,{e:1})}
function jayTrim(e){const b=e.body;
 for(const s of[-1,1]){box(e,b,0x66f0ff,.035,.12,.14,s*.2,1.76,0,{e:1});box(e,b,0x1a4fc4,.05,.18,.2,s*.195,1.76,0,{m:.5})}
 box(e,b,0xc7ced6,.4,.03,.06,0,1.975,.16,{m:.9,r:.2});                     /* silver brow */
 box(e,b,0x66f0ff,.2,.2,.03,0,1.3,.215,{e:1})}                             /* glowing chest core */

function redTrim(e){const b=e.body;
 box(e,b,0x8a2a1a,.39,.045,.06,0,1.97,.16,{m:.4});                         /* dark red brow over the screen */
 for(const s of[-1,1]){box(e,b,0xff3a2a,.035,.14,.2,s*.2,1.78,0,{e:1});box(e,b,0xc42a1c,.05,.2,.24,s*.195,1.78,0,{m:.4})}}

/* used by the duel to put a player's chosen face on their robot */
window.JB={face(e,id){try{if(!FACE[id]||!FACE[id].ok)return false;photo(e,id);if(id==='blue')blueTrim(e);else{redTrim(e)}return true}catch(err){return false}}};

const _me=makeEnemy;
makeEnemy=function(type,x,z){const e=_me(type,x,z);
 try{
  if(type==='brawler'){if(FACE.jay.ok){photo(e,'jay');redTrim(e)}}
  else if(type==='bluebot'){if(FACE.blue.ok){photo(e,'blue');blueTrim(e)}else blueFace(e)}
  else if(type==='jayboss'){if(FACE.jay.ok){photo(e,'jay');jayTrim(e)}else jayFace(e)}
 }catch(err){console.warn('jaybot',err)}
 return e};
})();
