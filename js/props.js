/* Sarhad Siege · real-looking vehicles. Trucks get a cab-over cab with glass, grille, lights, mirrors and a painted
   crown panel, a ribbed trailer with rails, doors and landing legs, and proper wheels (rounded tyres, steel rims,
   hubs, twin tyres at the back). Train cars get bogies, wheels, couplers, doors and ladders.
   Collision stays exactly the same boxes as before (now invisible); the speed code joins the new parts into a few draws. */
'use strict';
(function(){
const HIDE=new THREE.MeshBasicMaterial({visible:false});
const hideSolid=m=>{m.material=HIDE;m.userData.gfxSkip=1;m.castShadow=m.receiveShadow=false};
/* shared shapes, built once */
const tyre=pts=>{const g=new THREE.LatheGeometry(pts.map(a=>new THREE.Vector2(a[0],a[1])),16);g.rotateX(Math.PI/2);return g};
const TYRE=tyre([[.3,-.15],[.45,-.155],[.495,-.11],[.5,0],[.495,.11],[.45,.155],[.3,.15]]);
/* twin rear tyres as one shape with the gap between them */
const TWIN=tyre([[.3,-.15],[.45,-.155],[.495,-.11],[.5,.12],[.47,.145],[.47,.165],[.5,.19],[.495,.41],[.45,.455],[.3,.45]]);
const RIM=new THREE.CylinderGeometry(.27,.27,.03,16).rotateX(Math.PI/2),HUB=new THREE.CylinderGeometry(.1,.13,.09,10).rotateX(Math.PI/2);
/* cab-over cab side profile (x forward, y up), pushed out to the cab width */
const CAB=(()=>{const s=new THREE.Shape();s.moveTo(-1.2,.85);s.lineTo(1.12,.85);s.quadraticCurveTo(1.25,.85,1.25,1);s.lineTo(1.25,1.75);s.lineTo(1.12,2.7);s.quadraticCurveTo(1.08,2.95,.9,2.95);s.lineTo(-1.15,2.95);s.quadraticCurveTo(-1.2,2.95,-1.2,2.9);s.lineTo(-1.2,.85);
 const g=new THREE.ExtrudeGeometry(s,{depth:2.36,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:2,curveSegments:5});g.translate(0,0,-1.18);return g})();
const B=BOXG,C=CYL;
function part(grp,geo,c,x,y,z,sx=1,sy=1,sz=1,sh=true){const m=new THREE.Mesh(geo,typeof c==='number'?mat(c):c);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=sh;
 m.userData.kind=geo===B&&sx>=7.9&&sy>2.4?'ribbed':'paint';grp.add(m);return m}
/* a wheel on the outer side (side = +1 right, -1 left): tyre with a dished steel rim facing out */
function wheel(grp,x,z,side,twin){const t=part(grp,twin?TWIN:TYRE,0x17191b,x,.5,z);if(side<0)t.rotation.y=Math.PI;
 const zo=z+side*(twin?.44:.14);part(grp,RIM,0x7d848a,x,.5,zo);part(grp,HUB,0xa9b0b6,x,.5,zo+side*.04)}
/* a truck along +x in its own space: trailer centred at 0, cab at +5.4 (same boxes as before) */
function buildTruck(c){const g=new THREE.Group(),W=1.25;
 /* trailer: ribbed box with rails, corner posts, rear doors, underrun guard, landing legs, lights */
 part(g,B,c,0,2.02,0,8,2.56,2.5);
 part(g,B,0x2b2e31,0,.66,0,8.04,.16,2.54);part(g,B,0x2b2e31,0,3.33,0,8.04,.1,2.54);
 for(const x of[-4,4])for(const z of[-W,W])part(g,B,0x3a3e42,x,2,z,.12,2.7,.12);
 part(g,B,0x3a3e42,-4.03,2,0,.04,2.5,.04,false);for(const z of[-.62,.62])for(const d of[-.12,.12])part(g,C,0x6a7075,-4.06,2,z+d,.025,2.4,.025,false);
 for(const z of[-1.1,1.1])for(const y of[1.3,2.7])part(g,B,0x55595e,-4.05,y,z,.05,.18,.08,false);
 for(const z of[-1.05,1.05]){part(g,B,0xc0221a,-4.06,.86,z,.04,.12,.22,false);part(g,B,0xd89a1a,-4.06,.86,z*.72,.04,.1,.1,false)}
 for(const z of[-W+.05,W-.05]){part(g,B,0x8a9095,-.2,.55,z,4.4,.06,.05,false);part(g,B,0x8a9095,-.2,.36,z,4.4,.06,.05,false)}
 for(const z of[-.8,.8]){part(g,B,0x2b2e31,1.6,.35,z,.12,.62,.12);part(g,B,0x2b2e31,1.6,.04,z,.3,.06,.3)}
 for(const z of[-.45,.45])part(g,B,0x24272a,0,.5,z,8,.22,.14);
 for(const x of[-3.1,-1.7])for(const z of[-1,1])wheel(g,x,z*.8,z,true);
 for(const z of[-1,1]){part(g,B,0x1a1c1e,-3.95,.32,z*.95,.03,.5,.45,false);part(g,B,0x1a1c1e,-1.0,.32,z*.95,.03,.5,.45,false)}
 /* painted band along the trailer bottom */
 for(const z of[-1,1])for(let i=0;i<8;i++)part(g,B,[0xd8a21e,0xc0392b,0x2e86c1,0x27ae60][i%4],-3.5+i,.83,z*(W+.005),.9,.12,.02,false);
 /* cab */
 const cab=new THREE.Group();cab.position.set(5.4,0,0);g.add(cab);
 part(cab,CAB,c,0,0,0);
 part(cab,B,0x9fd0ff,1.19,2.22,0,.04,.9,2.1,false).rotation.z=-.14;
 for(const z of[-1,1])part(cab,B,0x9fd0ff,.35,2.3,z*1.215,1.1,.75,.04,false);
 part(cab,B,0x22262a,1.27,1.3,0,.06,.62,1.5);for(let i=0;i<5;i++)part(cab,B,0x8a9095,1.3,1.06+i*.12,0,.03,.03,1.46,false);
 for(const z of[-.95,.95]){part(cab,B,0xfff2c0,1.28,1.25,z,.04,.2,.28,false);part(cab,B,0xd89a1a,1.28,1.02,z,.04,.08,.16,false)}
 part(cab,B,0x2b2e31,1.3,.86,0,.22,.24,2.5);
 for(const z of[-1,1]){part(cab,B,0x22262a,.05,1.55,z*1.215,.03,1.2,.03,false);part(cab,B,0x22262a,.62,1.55,z*1.215,.03,1.2,.03,false);part(cab,B,0x8a9095,.45,1.45,z*1.22,.18,.04,.03,false);
  part(cab,C,0x3a3e42,1.05,2.3,z*1.45,.015,.5,.015,false).rotation.x=Math.PI/2;part(cab,B,0x1c1e20,1.05,2.2,z*1.68,.08,.42,.16);
  part(cab,B,0x3a3e42,.8,.62,z*1.2,.5,.05,.2,false);part(cab,B,0x3a3e42,.8,.38,z*1.2,.5,.05,.2,false)}
 /* painted crown panel over the windscreen, roof marker lights, sun visor */
 part(cab,B,0xd8a21e,1.0,3.12,0,.08,.36,2.3);for(let i=0;i<6;i++)part(cab,B,[0xc0392b,0x2e86c1,0x27ae60][i%3],1.05,3.12,-.95+i*.38,.02,.22,.2,false);
 for(let i=0;i<5;i++)part(cab,B,0xffb43a,.95,3.33,-.8+i*.4,.08,.06,.1,false);
 part(cab,B,0x22262a,1.18,2.84,0,.25,.05,2.3);
 /* fuel tanks, exhaust stack, chassis, wheels */
 for(const z of[-1,1])part(cab,C,0xc5ccd2,-.55,.62,z*1.0,.26,.9,.26).rotation.z=Math.PI/2;
 part(cab,C,0x8a9095,-1.3,2.4,1.05,.07,2.4,.07);part(cab,C,0x2b2e31,-1.3,3.62,1.05,.08,.1,.08,false);
 for(const z of[-.45,.45])part(cab,B,0x24272a,-.6,.5,z,3.4,.22,.14);
 for(const z of[-1,1]){wheel(cab,.55,z*1.02,z,false);wheel(cab,-1.9,z*.8,z,true)}
 return g}
truck=function(x,z,rotZ,c){
 /* same collision boxes as before, now invisible */
 if(rotZ){hideSolid(solidBox(x,0,z,2.6,3.3,8,c));hideSolid(solidBox(x,0,z+5.4,2.5,2.7,2.4,0x2e3a46))}
 else{hideSolid(solidBox(x,0,z,8,3.3,2.6,c));hideSolid(solidBox(x+5.4,0,z,2.4,2.7,2.5,0x2e3a46))}
 const g=buildTruck(c);g.position.set(x,0,z);if(rotZ)g.rotation.y=-Math.PI/2;world.add(g);g.updateMatrixWorld(true);
 for(const o of g.children.slice()){if(o.isGroup){for(const k of o.children.slice())world.attach(k);g.remove(o)}else world.attach(o)}world.remove(g)};

/* train cars (they float 0.3 m up): bogies with wheels, couplers, sliding doors and end ladders */
const WH=new THREE.CylinderGeometry(.42,.42,.12,16).rotateX(Math.PI/2);
for(const id of['khokhrapar']){const base=BUILD[id];BUILD[id]=function(){base();
 for(const s of solids.slice()){if(Math.abs(s.y0-.3)>.01||Math.abs(s.y1-s.y0-3.1)>.01)continue;const L=s.x1-s.x0,cx=(s.x0+s.x1)/2,cz=(s.z0+s.z1)/2,hz=(s.z1-s.z0)/2;
  for(const k of[-1,1]){const bx=cx+k*(L/2-1.6);part(world,B,0x24272a,bx,.42,cz,2.2,.2,2.2);for(const d of[-.65,.65])for(const zz of[-1,1])part(world,WH,0x2b2e31,bx+d,.42,cz+zz*1.05)
   part(world,B,0x1c1e20,cx+k*(L/2+.2),.95,cz,.4,.16,.2);part(world,B,0x3a3e42,cx+k*(L/2+.03),1.9,cz+.9,.06,2.6,.06,false);for(let r=0;r<6;r++)part(world,B,0x3a3e42,cx+k*(L/2+.06),.9+r*.4,cz+.7,.04,.04,.42,false)}
  for(const zz of[-1,1]){part(world,B,0x2b2e31,cx,1.85,cz+zz*(hz+.02),2.2,2.3,.04,false);part(world,B,0x8a9095,cx,3.05,cz+zz*(hz+.06),3.2,.06,.06,false);part(world,B,0x8a9095,cx,.7,cz+zz*(hz+.06),3.2,.06,.06,false)}}}}
})();
