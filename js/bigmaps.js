/* Jay Bohol · bigger maps. Each arena grows by about half, and the new ground gets its own places to fight in:
   customs halls, container yards, guard towers, a rail station, a fuel stop and more trucks and cover.
   The old middle of every map stays exactly where it was. Built from the same boxes as before, so the
   graphics levels texture them and the speed code joins them into a few draws. */
'use strict';
(function(){
const SIZE={wagah:[34,56],khokhrapar:[50,50],torkham:[22,62],taftan:[48,48],llcc:[42,58]};
for(const m of MAPS){const s=SIZE[m.id];if(!s)continue;const k=Math.sqrt((s[0]*s[1])/(m.bx*m.bz));
 m.area0=m.bx*m.bz;m.old=[m.bx,m.bz];m.bx=s[0];m.bz=s[1];m.fog=[m.fog[0],m.fog[1]*Math.min(k,1.3),m.fog[2]*Math.min(k,1.35)]}

/* ---------- building blocks ---------- */
const GLASSC=0x9fd0ff,DOOR=0x2e3a46,ROOF=0x6e6a64;
/* a closed building with a roof lip, windows and a door on the given faces */
function building(x,z,w,d,h,c,o={}){
 solidBox(x,0,z,w,h,d,c);deco(BOXG,o.roof||ROOF,x,h+.15,z,w+.5,.3,d+.5);
 deco(BOXG,c,x,h+.55,z-d/2-.05,w+.5,.5,.25);deco(BOXG,c,x,h+.55,z+d/2+.05,w+.5,.5,.25);deco(BOXG,c,x-w/2-.05,h+.55,z,.25,.5,d+.5);deco(BOXG,c,x+w/2+.05,h+.55,z,.25,.5,d+.5);
 const win=(fx,fz,along,len)=>{const n=Math.max(1,Math.floor(len/3.2));for(let i=0;i<n;i++){const t=(i+.5)/n-.5;
  for(const y of h>5.5?[1.8,4.6]:[1.9]){if(along==='x')deco(BOXG,GLASSC,fx+t*len,y,fz,1.6,1.1,.06,false);else deco(BOXG,GLASSC,fx,y,fz+t*len,.06,1.1,1.6,false)}}};
 for(const f of o.faces||['n','s']){if(f==='n')win(x,z+d/2+.04,'x',w-2);if(f==='s')win(x,z-d/2-.04,'x',w-2);if(f==='e')win(x+w/2+.04,z,'z',d-2);if(f==='w')win(x-w/2-.04,z,'z',d-2)}
 if(o.door){const[f,off]=o.door;if(f==='n'||f==='s')deco(BOXG,DOOR,x+off,1.15,z+(f==='n'?1:-1)*(d/2+.05),1.6,2.3,.1,false);else deco(BOXG,DOOR,x+(f==='e'?1:-1)*(w/2+.05),1.15,z+off,.1,2.3,1.6,false)}
 if(o.ac)for(const[ax,az]of o.ac)deco(BOXG,0x9aa0a6,x+ax,h+.75,z+az,1.2,.9,1)}
/* a shipping box, 8 m long, ribbed by the graphics code; two high when stack */
function container(x,z,alongZ,c,stack){const[w,d]=alongZ?[2.6,8]:[8,2.6];solidBox(x,0,z,w,2.7,d,c);if(stack)solidBox(x,2.7,z,w,2.7,d,stack)}
/* a guard tower on four legs with a cabin */
function tower(x,z,c){for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])deco(CYL,0x4a4f55,x+a*1.1,2.6,z+b*1.1,.12,5.2,.12);
 solidBox(x,0,z,1.2,1,1.2,0x6b6f74);solidBox(x,5.2,z,3,2.2,3,c);deco(BOXG,ROOF,x,7.55,z,3.6,.3,3.6);
 for(const[a,b]of[[0,1],[0,-1]])deco(BOXG,GLASSC,x,6.5,z+b*1.53,2.2,.8,.06,false);for(const a of[-1,1])deco(BOXG,GLASSC,x+a*1.53,6.5,z,.06,.8,2.2,false)}
/* sandbag wall: a solid row with bags drawn on top */
function sandbags(x,z,len,alongZ,c=0xa89a78){solidBox(x,0,z,alongZ?1:len,1.05,alongZ?len:1,c);const n=Math.max(2,Math.round(len/.7));
 for(let i=0;i<n;i++){const t=(i+.5)/n-.5,ox=alongZ?0:t*len,oz=alongZ?t*len:0;deco(SPH,c,x+ox,1.08,z+oz,alongZ?.42:.38,.14,alongZ?.38:.42,false)}}
function barrier(x,z,alongZ){solidBox(x,0,z,alongZ?.7:3,1.1,alongZ?3:.7,0xbfbab0)}
function lamp(x,z){deco(CYL,0x5a5f66,x,3,z,.09,6,.09);deco(BOXG,0x3a3f45,x,6.05,z,.9,.15,.35);deco(BOXG,0xfff2c0,x,5.95,z,.6,.04,.22,false)}
function crates(x,z){solidBox(x,0,z,1.3,1.3,1.3,0x7b6a4e);solidBox(x+1.4,0,z+.2,1.2,1.2,1.2,0x8a7752);solidBox(x+.6,1.3,z+.1,1.1,1.1,1.1,0x7b6a4e)}
/* steps up to a flat roof, so players can take the high ground (enemies stay below) */
function stairsTo(x,z,h,dir,w=2){const n=Math.ceil(h/.5);for(let i=0;i<n;i++){const y=(i+1)*h/n,o=i*.75;
 if(dir==='x+')solidBox(x+o+.375,0,z,.75,y,w,0x9a958c);if(dir==='x-')solidBox(x-o-.375,0,z,.75,y,w,0x9a958c);if(dir==='z+')solidBox(x,0,z+o+.375,w,y,.75,0x9a958c);if(dir==='z-')solidBox(x,0,z-o-.375,w,y,.75,0x9a958c)}}

/* ---------- new ground for each map ---------- */
const EXTRA={
 wagah(){
  /* customs halls at the north end with a road between them */
  building(-16,49,16,8,5,0xd8d2c4,{faces:['s'],door:['s',-3],ac:[[-4,0],[3,1]]});building(16,49,16,8,5,0xd8d2c4,{faces:['s'],door:['s',3],ac:[[2,0]]});
  for(const x of[-6,6])solidBox(x,0,46,.9,3.4,.9,0xbfbab0);deco(BOXG,0xb33a2e,0,3.6,46,13,.5,.9);
  /* bus park at the south end, behind the spawn */
  truck(-24,-48,0,0xc8b04a);truck(16,-48,0,0x2f6b8a);
  for(const x of[-12,-4,4,12])barrier(x,-42,0);sandbags(-20,-36,5,0);sandbags(20,-36,5,0);
  /* container yards on both sides, some stacked two high */
  for(const s of[-1,1]){container(s*28,-30,1,s<0?0x8e3b2a:0x3f5a6b,s<0?0x3f5a6b:null);container(s*28,-12,1,0x7a6a4a);container(s*29,8,1,0x3f5a6b,0x8e3b2a);container(s*27,26,1,0x8e3b2a);
   tower(s*30.5,-46,0xcfc9bb);tower(s*30.5,40,0xcfc9bb);crates(s*25,-2);crates(s*24,36);for(const z of[-24,-4,16,34])lamp(s*23,z)}
  /* a flat-roofed guard post you can climb */
  solidBox(-28,0,44,6,3,5,0xcdd5cf);stairsTo(-24.6,44,3,'x+');deco(BOXG,ROOF,-28,3.1,44,6.4,.2,5.4);
 },
 khokhrapar(){
  /* the big dune in front of the old north fence would poke through the new station platform: move it aside */
  for(const o of world.children)if(o.geometry===SPH&&Math.abs(o.position.x)<1&&Math.abs(o.position.z-38)<1){o.position.set(24,o.position.y*.75,44);o.scale.multiplyScalar(.75)}
  /* rail station with a low platform and canopy */
  building(0,45,26,7,5.5,0xc9a777,{faces:['s'],door:['s',0],ac:[[-8,0],[8,0]]});
  solidBox(0,0,39,30,.5,3.4,0xa8885e);for(let x=-13;x<=13;x+=6.5)deco(CYL,0x5a4a3a,x,2.4,39,.12,4.8,.12);deco(BOXG,0x7a4a30,0,4.9,39,31,.25,4);
  /* outer track with more cars */
  deco(BOXG,0x4a3b2c,0,.06,-43.7,98,.12,.12,false);deco(BOXG,0x4a3b2c,0,.06,-42.3,98,.12,.12,false);for(let x=-48;x<49;x+=1.6)deco(BOXG,0x5a4632,x,.03,-43,.3,.06,2,false);
  for(const[x,l,c]of[[-30,10,0x8e3b2a],[-12,9,0x3f5a6b],[16,10,0x7a6a4a],[34,9,0x8e3b2a]]){solidBox(x,.3,-43,l,3.1,2.8,c);deco(BOXG,0x2a2420,x,3.5,-43,l,.15,2.9)}
  /* warehouses and a water tank */
  building(-42,-12,10,18,6.5,0xb89a6e,{faces:['e'],door:['e',2]});building(42,18,10,16,6,0xb89a6e,{faces:['w'],door:['w',-3]});
  for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])deco(CYL,0x5a4a3a,40+a*1.5,3.5,-40+b*1.5,.18,7,.18);solidBox(40,7,-40,4.6,3.6,4.6,0x6d7a80);
  for(const[x,z]of[[-40,10],[40,-8],[-24,40],[26,30],[-44,30],[44,42]])crates(x,z);
  sandbags(-30,-30,6,0,0xc9a777);sandbags(30,-26,6,1,0xc9a777);sandbags(-36,22,5,1,0xc9a777);
  for(const z of[-30,-10,10,30])lamp(-47,z);
 },
 torkham(){
  /* more trucks and a checkpoint on the longer road */
  truck(6,-40,1,0x2f6b8a);truck(-6,38,1,0x9a4a2e);truck(5,52,1,0xc29a3a);truck(-4.5,-54,1,0x6b7a3a);
  for(const s of[-1,1])for(const z of[-58,-47,47,58])deco(ICO,0x6a6158,s*(MAP.bx+14),7+Math.abs(z)%5,z,10,16,9);
  building(-11,-46,6,7,4.5,0x8a7f70,{faces:['e'],door:['e',1]});building(11,48,6,7,4.5,0x8a7f70,{faces:['w'],door:['w',-1]});
  solidBox(0,0,44,.8,4,.8,0x8a7f70);deco(BOXG,0xb33a2e,4,4.2,44,8.6,.35,.5);deco(BOXG,0xe8e0c8,4,3.6,44,8,.12,.3);
  for(const[x,z]of[[-4,-32],[3,30],[-10,56],[10,-50]])barrier(x,z,0);
  sandbags(-12,26,5,1,0x8c7a5e);sandbags(12,-28,5,1,0x8c7a5e);sandbags(0,-46,6,0,0x8c7a5e);
  for(const[x,z,s]of[[-12,8,2.2],[12,-6,2],[-11,-22,1.8],[11.5,20,2.2],[-12,40,2],[12,-38,1.8]])solidBox(x,0,z,s*1.3,s,s*1.2,0x7a6f60);
  tower(-11,58,0x8a7f70);tower(11,-58,0x8a7f70);
 },
 taftan(){
  /* the highway runs on through the new ground */
  for(const s of[-1,1]){deco(BOXG,0x55504a,0,.015,s*41,10,.03,14,false);for(let z=36;z<48;z+=6)deco(BOXG,0xe8e0c8,0,.035,s*z,.25,.03,3,false)}
  /* customs warehouse, a fuel stop with a canopy, a container yard */
  building(-40,12,12,20,7,0xd2c2a2,{faces:['e'],door:['e',-4],ac:[[0,-5],[0,5]]});
  solidBox(36,0,-34,8,4,6,0xd9d6cf);for(const[x,z]of[[30,-26],[42,-26],[30,-18],[42,-18]])deco(CYL,0xd9d6cf,x,2.6,z,.2,5.2,.2);deco(BOXG,0xc23a2a,36,5.35,-22,14,.5,10);deco(BOXG,0xe9e2d2,36,5.05,-22,13.6,.2,9.6);
  for(const x of[33,39])solidBox(x,0,-22,1,1.6,.7,0x3f6f8f);
  container(38,28,0,0x3f5a6b,0x8e3b2a);container(38,34,0,0x7a6a4a);container(30,40,1,0x8e3b2a);
  truck(-26,-40,0,0xc8c2b4);truck(14,42,0,0x2f6b8a);
  for(const[x,z]of[[-30,30],[24,6],[-44,-30],[44,8],[-20,44]])crates(x,z);
  sandbags(-36,-12,6,1,0xa89a78);sandbags(28,-6,5,0,0xa89a78);for(const x of[-8,8])barrier(x,-40,0);
  tower(-45,-45,0xd9d6cf);tower(45,45,0xd9d6cf);for(const z of[-36,36])for(const s of[-1,1])lamp(s*6.5,z);
 },
};
for(const id in EXTRA){const base=BUILD[id];BUILD[id]=function(){base();try{EXTRA[id]()}catch(e){console.warn('map extra',id,e)}}}

/* ---------- keep fights close on the bigger ground: enemies arrive 22 to 50 m away when possible ---------- */
const _sp=MATCH.spawnPoint.bind(MATCH);
MATCH.spawnPoint=function(type){const min=type==='titan'?26:22,max=type==='titan'?56:48;
 for(let i=0;i<60;i++){const a=Math.random()*Math.PI*2,r=min+Math.random()*(max-min),x=P.pos.x+Math.cos(a)*r,z=P.pos.z+Math.sin(a)*r;
  if(Math.abs(x)>MAP.bx-3||Math.abs(z)>MAP.bz-3)continue;if(type!=='drone'&&inSolid(x,z,ETYPE[type].radius+.6))continue;return[x,z]}
 return _sp(type)};
})();
