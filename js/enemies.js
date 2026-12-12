/* Sarhad Siege · enemy AI: Brawler, Shooter, Drone, Spray Spammer, Juggernaut (mini-boss), Titan (final boss) */
const ENEMIES=[],SHOTS=[],BOMBS=[],PICKS=[];
const ETYPE={
 brawler:{name:'Brawler',hp:75,score:100,cash:20,body:0x3b4046,trim:0xd2642a,visor:0xffa040,scale:1,speed:6.2,radius:.45},
 shooter:{name:'Shooter',hp:50,score:100,cash:20,body:0x4b5140,trim:0x2a2e24,visor:0xff3a2a,scale:1,speed:5,radius:.45},
 drone:{name:'Drone',hp:30,score:75,cash:15,scale:1,speed:7,radius:.6},
 spammer:{name:'Spray Spammer',hp:100,score:150,cash:30,body:0x2a2a30,trim:0xb02a2a,visor:0xffe03a,scale:1,speed:6.5,radius:.45},
 bluebot:{name:'Blue Brawler',hp:90,score:130,cash:25,body:0x1f63d6,trim:0x9fe6ff,visor:0x66f0ff,scale:1,speed:6.4,radius:.45},
 jayboss:{name:'Jay Bot',hp:650,shield:220,score:1200,cash:300,body:0x1a4fc4,trim:0xdcecff,visor:0x66f0ff,scale:2.3,speed:2.9,radius:.95,boss:'mini'},
 jugg:{name:'Juggernaut',hp:300,shield:100,score:500,cash:120,body:0x5a5f66,trim:0xd8a020,visor:0xff7a1a,scale:2,speed:2.8,radius:.8,boss:'mini'},
 titan:{name:'Titan',hp:500,shield:160,score:1000,cash:250,body:0x2d3238,trim:0x8a1e1e,visor:0xff2a2a,scale:3,speed:1.7,radius:1.15,boss:'final'},
};
function limb(g,c,sx,sy,sz,x,y,z){const p=new THREE.Group();p.position.set(x,y,z);const m=mesh(BOXG,c,sx,sy,sz);m.position.y=-sy/2;p.add(m);g.add(p);return{p,m}}
const HEADBOX_MAT=new THREE.MeshBasicMaterial({visible:false}); // bigger, invisible head hitbox
function humanoid(e,T){
 const g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const legL=limb(body,0x22262a,.22,.85,.24,-.15,.85,0),legR=limb(body,0x22262a,.22,.85,.24,.15,.85,0);
 const torso=mesh(BOXG,T.body,.62,.72,.36);torso.position.y=1.22;body.add(torso);
 const vest=mesh(BOXG,T.trim,.66,.3,.4);vest.position.y=1.3;body.add(vest);
 const head=mesh(BOXG,T.body,.34,.34,.34);head.position.y=1.78;body.add(head);
 const helm=mesh(BOXG,0x22262a,.4,.12,.4);helm.position.y=1.97;body.add(helm);
 const visor=mesh(BOXG,mat(T.visor,1),.3,.08,.05,false);visor.position.set(0,1.8,.18);body.add(visor);
 const armL=limb(body,T.body,.17,.65,.18,-.42,1.55,0),armR=limb(body,T.body,.17,.65,.18,.42,1.55,0);
 for(const m of[torso,vest,legL.m,legR.m,armL.m,armR.m])m.userData={enemy:e}; // chest band is a body hithead.userData={enemy:e,head:1};helm.userData={enemy:e,head:1};
 const headBox=new THREE.Mesh(BOXG,HEADBOX_MAT);headBox.scale.set(.92,.62,.92);headBox.position.y=1.925;body.add(headBox);headBox.userData={enemy:e,head:1};
 visor.userData={enemy:e,head:1};e.headBox=headBox;e.hits=[visor,headBox,head,helm,torso,vest,legL.m,legR.m,armL.m,armR.m];e.legs=[legL.p,legR.p];e.arms=[armL.p,armR.p];e.visor=visor;e.body=body;
 body.scale.setScalar(T.scale);return g;
}
function gunIn(arm,len,c=0x15181b){const gun=mesh(BOXG,c,.09,.12,len);gun.position.set(0,-.6,len*.35);arm.add(gun);arm.rotation.x=-1.3;return gun}
function makeEnemy(type,x,z){
 const T=ETYPE[type],e={type,T,hp:T.hp,max:T.hp,alive:true,hits:[],state:'move',t:0,think:0,side:Math.random()<.5?-1:1,cd:rand(1,2),stuck:0,detour:0,dv:new V3(),vel:new V3(),phase:Math.random()*6,hurt:0,cover:null,peek:null,los:false,burst:0,radius:T.radius,height:2*T.scale,boss:T.boss,yaw:0,shield:T.shield||0,shMax:T.shield||0};
 let g;
 if(type==='drone'){
  g=new THREE.Group();const b=mesh(ICO,0x2c3238,.55,.42,.55);g.add(b);const r=mesh(BOXG,0x15181b,1.7,.06,.14);r.position.y=.38;g.add(r);const r2=r.clone();r2.rotation.y=Math.PI/2;g.add(r2);
  const eye=mesh(SPH,mat(0x50e0ff,1),.16,.16,.16,false);eye.position.set(0,-.2,.42);g.add(eye);const gl=glowSprite(0x50e0ff,.8);gl.position.copy(eye.position);g.add(gl);
  e.eye=eye;e.eyeGlow=gl;e.rotor=[r,r2];b.userData={enemy:e};const hb=new THREE.Mesh(BOXG,HEADBOX_MAT);hb.scale.set(1.5,1,1.5);hb.position.y=.05;hb.userData={enemy:e};g.add(hb);e.hits=[hb,b]; /* bigger invisible hitbox */e.alt=rand(7.5,9.5);e.orb=Math.atan2(z-P.pos.z,x-P.pos.x);e.height=.9;g.position.set(x,e.alt,z);
 }else{
  g=humanoid(e,T);g.position.set(x,0,z);
  if(type==='shooter')e.gun=gunIn(e.arms[1],.8);
  if(type==='spammer'){e.gun=gunIn(e.arms[1],.55,0x2a2a30);e.arms[0].rotation.x=-1.2;e.arms[0].rotation.z=-.5}
  if(type==='brawler'||type==='bluebot')for(const a of e.arms){const f=mesh(BOXG,T.trim,.22,.2,.22);f.position.y=-.7;a.add(f)}
  if(type==='jugg'||type==='jayboss'){e.gun=gunIn(e.arms[1],1,0x2a2e33);const pl=mesh(BOXG,T.trim,.8,.3,.5);pl.position.y=1.55;e.body.add(pl);pl.userData={enemy:e};e.hits.push(pl);
   const fist=mesh(BOXG,0x3a3a3a,.3,.3,.3);fist.position.y=-.7;e.arms[0].add(fist)}
  if(type==='titan'){
   const blade=mesh(BOXG,0xbfc6cc,.05,1.6,.22);blade.position.set(0,-1.2,0);e.arms[1].add(blade);const bar=mesh(BOXG,0x1a1d20,.12,.12,.7);bar.position.set(.1,-.65,.25);e.arms[1].add(bar);
   const edge=mesh(BOXG,mat(0xff3a2a,1),.055,1.5,.03,false);edge.position.set(0,-1.2,.12);e.arms[1].add(edge);e.edge=edge;e.blade=blade;
   const pack=mesh(BOXG,0x1a1d20,.5,.6,.25);pack.position.set(0,1.3,-.3);e.body.add(pack);
   e.jets=[-.15,.15].map(x=>{const s=glowSprite(0xff8a3a,.6);s.position.set(x,.95,-.35);s.visible=false;e.body.add(s);return s});
   e.flyCd=12;e.fly=0;e.summoned=false;
  }
 }
 e.g=g;scene.add(g);ENEMIES.push(e);rebuildTargets();
 if(e.boss){SFX.boss();bigMsg(T.name,e.boss==='final'?'Final boss':'Mini-boss')}
 return e;
}
/* floating damage numbers: hits on one enemy within 0.3 s merge into one number (shotgun pellets, burn) */
const DNUMS=[];
function dmgNum(e,d,head){if(!(d>0))return;const now=performance.now()/1000,n=e.dn;
 if(n&&n.el.isConnected&&now-n.last<.3&&n.age<1){n.amt+=d;n.last=now;if(head&&!n.head){n.head=true;n.el.classList.add('hd')}n.el.textContent=Math.round(n.amt);n.el.classList.remove('pop');void n.el.offsetWidth;n.el.classList.add('pop');return}
 const el=document.createElement('div');el.className='dnum pop'+(head?' hd':'');el.textContent=Math.max(1,Math.round(d));$('dnums').appendChild(el);
 const at=e.g.position.clone();at.y+=e.height*1.05+.2;at.x+=rand(-.3,.3);at.z+=rand(-.3,.3);
 e.dn={el,amt:d,last:now,age:0,head:!!head,at};DNUMS.push(e.dn)}
function updateDmgNums(dt){const W=innerWidth,H=innerHeight,v=new THREE.Vector3();
 for(let i=DNUMS.length-1;i>=0;i--){const n=DNUMS[i];n.age+=dt;  const since=performance.now()/1000-n.last;if(since>.9||n.age>4){n.el.remove();DNUMS.splice(i,1);continue}
  v.copy(n.at);v.y+=Math.min(n.age,1.2)*.9;v.project(camera);
  if(v.z>1||v.z<-1){n.el.style.display='none';continue}n.el.style.display='';
  n.el.style.transform='translate('+((v.x+1)/2*W).toFixed(1)+'px,'+((1-v.y)/2*H).toFixed(1)+'px) translate(-50%,-50%)';
  n.el.style.opacity=since>.55?((.9-since)/.35).toFixed(2):'1'}}
function clearDmgNums(){for(const n of DNUMS)n.el.remove();DNUMS.length=0}
function damageEnemy(e,d,head){if(!e.alive)return false;dmgNum(e,d,head);if(MATCH.state!=='idle')MATCH.dmg=(MATCH.dmg||0)+d;if(e.shield>0){const a=Math.min(e.shield,d);e.shield-=a;d-=a;e.shT=0;e.shHit=.15;if(e.shield<=0){e.shield=0;SFX.boom();spark(e.g.position.clone().setY(e.g.position.y+e.height*.6),0x6ad8ff,10);feed(e.T.name+' shield broken')}if(d<=0){e.wasHit=true;return false}}e.hp-=d;e.hurt=.1;e.wasHit=true;if(e.hp<=0){killEnemy(e,head);return true}return false}
function killEnemy(e,head){
 e.alive=false;scene.remove(e.g);ENEMIES.splice(ENEMIES.indexOf(e),1);rebuildTargets();SFX.kill();
 const p=e.g.position.clone();p.y+=e.height*.5;
 debris(p,e.type==='drone'?0x2c3238:e.T.body,e.boss?18:8);if(e.type==='drone'||e.boss){spark(p,0x50e0ff,6);SFX.boom()}
 const r=Math.random();if(e.boss||r<.28)dropPick(p.x,p.z,true);else if(r<.4)dropPick(p.x,p.z,false);
 MATCH.onKill(e,head);
}
function dropPick(x,z,med){const g=new THREE.Group();g.add(mesh(BOXG,med?0xe8e8e8:0x3f5a3a,.6,.4,.6));const c=mesh(BOXG,mat(med?0xff3a3a:0xe8c98a,1),.62,.12,.2,false);c.position.y=.05;g.add(c);if(med){const c2=c.clone();c2.scale.set(.2,.12,.62);g.add(c2)}
 if(med)g.add(glowSprite(0x3dff8a,1.4));g.position.set(clamp(x,-MAP.bx+1,MAP.bx-1),.5,clamp(z,-MAP.bz+1,MAP.bz-1));scene.add(g);PICKS.push({g,med,t:25})}

/* ---------- smooth steering ---------- */
function steer(e,tx,tz,speed,dt){
 const p=e.g.position,r=e.radius;let dx=tx-p.x,dz=tz-p.z;const dist=Math.hypot(dx,dz);
 if(dist<.4){e.vel.multiplyScalar(Math.max(0,1-dt*8));}
 else{dx/=dist;dz/=dist;
  for(const o of ENEMIES)if(o!==e&&o.type!=='drone'){const ox=p.x-o.g.position.x,oz=p.z-o.g.position.z,d=Math.hypot(ox,oz),min=r+o.radius+1.2;if(d<min&&d>.01){dx+=ox/d*(min-d)*.6;dz+=oz/d*(min-d)*.6}}
  if(inSolid(p.x+dx*(1+r*2),p.z+dz*(1+r*2),r)){const sx=-dz*e.side,sz=dx*e.side;if(!inSolid(p.x+sx*(1+r*2),p.z+sz*(1+r*2),r)){dx=dx*.3+sx;dz=dz*.3+sz}else e.side*=-1}
  if(e.detour>0){dx=e.dv.x;dz=e.dv.z}
  const l=Math.hypot(dx,dz)||1;const a=Math.min(1,dt*5);e.vel.x+=(dx/l*speed-e.vel.x)*a;e.vel.z+=(dz/l*speed-e.vel.z)*a;
 }
 const nx=p.x+e.vel.x*dt,nz=p.z+e.vel.z*dt;let moved=0;const bx=MAP.bx-r-.1,bz=MAP.bz-r-.1;
 if(!inSolid(nx,p.z,r)&&Math.abs(nx)<bx){p.x=nx;moved++}else e.vel.x*=.3;
 if(!inSolid(p.x,nz,r)&&Math.abs(nz)<bz){p.z=nz;moved++}else e.vel.z*=.3;
 if(moved<2&&dist>.5){e.stuck+=dt;if(e.stuck>.5){e.stuck=0;e.detour=1;e.side*=-1;e.dv.set(-dz*e.side,0,dx*e.side).normalize()}}else e.stuck=Math.max(0,e.stuck-dt);
 e.walk=Math.hypot(e.vel.x,e.vel.z);return dist;
}
function faceTo(e,x,z,dt,rate=6){const want=Math.atan2(x-e.g.position.x,z-e.g.position.z);let d=want-e.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));e.yaw+=clamp(d,-rate*dt,rate*dt);e.g.rotation.y=e.yaw}
function findCover(e){
 const pp=P.pos,ep=e.g.position;let best=null,bs=1e9;
 for(const s of solids){
  if(!s.cover)continue;const cx=(s.x0+s.x1)/2,cz=(s.z0+s.z1)/2;
  let ax=cx-pp.x,az=cz-pp.z;const al=Math.hypot(ax,az)||1;ax/=al;az/=al;const half=Math.max(s.x1-s.x0,s.z1-s.z0)/2;
  let px=cx+ax*(half*.6+.9),pz=cz+az*(half*.6+.9);for(let k=0;k<6&&inSolid(px,pz,.5);k++){px+=ax*.6;pz+=az*.6}
  if(inSolid(px,pz,.5)||Math.abs(px)>MAP.bx-1||Math.abs(pz)>MAP.bz-1)continue;
  const dp=Math.hypot(px-pp.x,pz-pp.z);if(dp<7||dp>32)continue;
  if(ENEMIES.some(o=>o!==e&&o.cover&&Math.hypot(o.cover.x-px,o.cover.z-pz)<3))continue;
  const sc=Math.hypot(px-ep.x,pz-ep.z)+Math.abs(dp-16)*.6+rand(0,4);if(sc<bs){bs=sc;best={x:px,z:pz,ax,az,half}}
 }
 return best;
}

/* ---------- enemy projectiles (all glowing, all dodgeable) ---------- */
function eShot(from,dir,speed,dmg,col,o={}){
 const g=new THREE.Group();const core=new THREE.Mesh(SPH,mat(0xffffff,1));core.scale.setScalar(o.size||.12);g.add(core);g.add(glowSprite(col,(o.size||.12)*9));
 if(!o.grav){const tr=new THREE.Mesh(BOXG,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));tr.scale.set(.07,.07,o.trail||1.3);tr.position.z=-(o.trail||1.3)/2;g.add(tr)}
 g.position.copy(from);g.lookAt(from.clone().add(dir));scene.add(g);SHOTS.push({g,v:dir.clone().normalize().multiplyScalar(speed),dmg,t:5,src:from.clone(),grav:o.grav,blast:o.blast,ring:o.ring,size:o.size||.12});
}
function aimAt(from,spreadAng,lead,speed){const t=pEye();t.y-=.45;if(lead){const tt=from.distanceTo(t)/speed;t.x+=P.vel.x*tt*lead;t.z+=P.vel.z*tt*lead}const d=t.sub(from).normalize();d.x+=rand(-1,1)*spreadAng;d.y+=rand(-1,1)*spreadAng*.5;d.z+=rand(-1,1)*spreadAng;return d.normalize()}
function lobGrenade(e,from){
 const tx=P.pos.x+P.vel.x*.5,tz=P.pos.z+P.vel.z*.5,T=1.5,g=16;
 const v=new V3((tx-from.x)/T,(0-from.y+.5*g*T*T)/T,(tz-from.z)/T);const ring=ringMark(tx,tz,3,0xff3020,T+.2);
 eShot(from,v,v.length(),15,0xff7a20,{grav:g,blast:3,ring,size:.22});
}
function updateShots(dt){
 const top=P.pos.y+1.65,bot=P.pos.y+.2;
 for(let i=SHOTS.length-1;i>=0;i--){const s=SHOTS[i],q=s.g.position;if(s.grav)s.v.y-=s.grav*dt;q.addScaledVector(s.v,dt);s.t-=dt;
  let gone=s.t<=0||q.y<0||Math.abs(q.x)>MAP.bx+2||Math.abs(q.z)>MAP.bz+2||pointInSolid(q),hitP=false;
  if(!gone&&!s.blast){const cy=clamp(q.y,bot,top);if(Math.hypot(q.x-P.pos.x,q.y-cy,q.z-P.pos.z)<.45+s.size){hurtPlayer(s.dmg,s.src);gone=hitP=true}}
  if(gone){if(s.blast){explode(q.clone(),s.blast,s.dmg,false);if(s.ring)s.ring.t=0}else if(!hitP)spark(q.clone(),0xffa030,1);scene.remove(s.g);SHOTS.splice(i,1)}}
 for(let i=BOMBS.length-1;i>=0;i--){const b=BOMBS[i];b.t-=dt;b.m.position.y=Math.max(.3,b.t/b.T*b.h);if(b.t<=0){explode(new V3(b.x,.4,b.z),3.5,25,false);scene.remove(b.m);BOMBS.splice(i,1)}}
}
function dropBomb(x,z){x=clamp(x,-MAP.bx+1,MAP.bx-1);z=clamp(z,-MAP.bz+1,MAP.bz-1);const T=1.4;ringMark(x,z,3.5,0xff2a10,T);const m=new THREE.Group();m.add(mesh(SPH,0x22262a,.3,.45,.3,false));m.add(glowSprite(0xff5020,1.2));m.position.set(x,16,z);scene.add(m);BOMBS.push({m,x,z,t:T,T,h:16})}

/* ---------- per-type behaviour ---------- */
function animateLegs(e,dt){const sw=e.walk>.3?Math.sin(e.phase+=dt*e.walk*1.6/e.T.scale)*.6:0;e.legs[0].rotation.x=sw;e.legs[1].rotation.x=-sw;e.g.position.y=e.air?e.g.position.y:(e.hurt>0?.05:0);return sw}
const AI={
 drone(e,dt,pp,dist){
  const p=e.g.position;e.orb+=dt*.3*e.side;const r=11+Math.sin(e.phase+e.t*.4)*2;
  const tx=pp.x+Math.cos(e.orb)*r,tz=pp.z+Math.sin(e.orb)*r,ty=e.alt+Math.sin(e.t*1.5+e.phase)*.35;
  e.vel.x+=(clamp(tx-p.x,-7,7)-e.vel.x)*dt*1.2;e.vel.z+=(clamp(tz-p.z,-7,7)-e.vel.z)*dt*1.2;
  const cb=camBasis(),to=p.clone().sub(cb.o).normalize();
  if(cb.f.dot(to)>.99&&e.juke<=0){e.vel.add(new V3(-to.z,0,to.x).multiplyScalar(e.side*6));e.juke=rand(2.5,3.5);e.side*=-1}
  e.juke=(e.juke||0)-dt;
  p.x=clamp(p.x+e.vel.x*dt,-MAP.bx+1,MAP.bx-1);p.z=clamp(p.z+e.vel.z*dt,-MAP.bz+1,MAP.bz-1);p.y+=(ty-p.y)*dt*2;
  e.g.lookAt(pp.x,pp.y+1,pp.z);e.rotor[0].rotation.y+=dt*30;e.rotor[1].rotation.y+=dt*30;
  if(e.think<=0){e.think=.3;e.los=hasLOS(p,pEye())}
  if(e.state==='charge'){e.eyeGlow.scale.setScalar(.8+(.6-e.cd)*2);if(e.cd<=0){const from=p.clone();from.y-=.3;eShot(from,aimAt(from,.02,0,18),18,8,0x50e0ff,{size:.14});e.state='move';e.cd=rand(2.4,3.4);e.eyeGlow.scale.setScalar(.8)}}
  else if(e.cd<=0&&e.los&&dist<40){e.state='charge';e.cd=.6;SFX.charge()}
 },
 brawler(e,dt,pp,dist,dx,dz){
  const sw=animateLegs(e,dt);e.arms[0].rotation.x=-sw*.8;e.arms[1].rotation.x=sw*.8;
  if(e.state==='wind'){e.arms[0].rotation.x=e.arms[1].rotation.x=-2.4;e.vel.multiplyScalar(.8);if(e.cd<=0){if(dist<2.6&&Math.abs(pp.y-e.g.position.y)<1.5)hurtPlayer(15,e.g.position);e.state='move';e.cd=1.1}}
  else{const off=Math.min(dist*.4,5)*(dist>5?1:0),px=-dz/(dist||1),pz=dx/(dist||1);if(dist<1.4)steer(e,e.g.position.x,e.g.position.z,0,dt);else steer(e,pp.x+px*off*e.side,pp.z+pz*off*e.side,e.T.speed,dt);if(dist<2.1&&e.cd<=0){e.state='wind';e.cd=.38;SFX.charge()}}
  faceTo(e,pp.x,pp.z,dt,8);
 },
 shooter(e,dt,pp,dist,dx,dz){
  animateLegs(e,dt);const p=e.g.position;
  if(e.think<=0){e.think=.25;const eye=p.clone();eye.y=1.7;e.los=hasLOS(eye,pEye());
   if(e.cover&&(e.state==='cover'||e.state==='move')){if(hasLOS(new V3(e.cover.x,1.2,e.cover.z),pEye())&&Math.random()<.5){e.cover=null;e.state='move'}}}
  if(e.wasHit){e.wasHit=false;if(e.state!=='fire'&&Math.random()<.3){e.cover=null;e.state='move'}}
  if(e.state==='move'){if(!e.cover){e.cover=findCover(e);if(!e.cover){e.state='strafe';e.cd=rand(.8,1.6)}}
   if(e.cover){const d=steer(e,e.cover.x,e.cover.z,e.T.speed,dt);faceTo(e,e.cover.x,e.cover.z,dt);if(d<.6){e.state='cover';e.cd=rand(1,2.2)}}}
  else if(e.state==='cover'){steer(e,p.x,p.z,0,dt);faceTo(e,pp.x,pp.z,dt);if(!e.cover)e.state='move';else if(e.cd<=0){const c=e.cover,lx=-c.az,lz=c.ax,s=Math.random()<.5?-1:1,o=c.half+1.1;let px=c.x+lx*o*s,pz=c.z+lz*o*s;if(inSolid(px,pz,.5)){px=c.x-lx*o*s;pz=c.z-lz*o*s}e.peek={x:px,z:pz};e.state='peek';e.cd=2.5}}
  else if(e.state==='peek'){const d=steer(e,e.peek.x,e.peek.z,4,dt);faceTo(e,pp.x,pp.z,dt);if(e.los&&dist<38){e.state='aim';e.cd=.55;SFX.charge()}else if(d<.5||e.cd<=0){e.cover=null;e.state='move'}}
  else if(e.state==='strafe'){faceTo(e,pp.x,pp.z,dt);const want=dist>20?1:dist<10?-1:0,px=-dz/(dist||1),pz=dx/(dist||1);steer(e,p.x+dx/dist*want*3+px*e.side*3,p.z+dz/dist*want*3+pz*e.side*3,3.5,dt);
   if(e.cd<=0&&e.los&&dist<38){e.state='aim';e.cd=.55;SFX.charge()}else if(e.cd<=0){e.cd=1;e.cover=null;e.state='move'}}
  else if(e.state==='aim'){steer(e,p.x,p.z,0,dt);faceTo(e,pp.x,pp.z,dt,10);e.visor.scale.set(.3,.14+Math.sin(e.t*40)*.04,.05);if(e.cd<=0){e.state='fire';e.burst=3;e.cd=0}}
  else if(e.state==='fire'){faceTo(e,pp.x,pp.z,dt,10);if(e.cd<=0){if(e.burst>0&&e.los){const m=new V3(0,0,.7).applyMatrix4(e.gun.matrixWorld);const sp=rand(22,26);eShot(m,aimAt(m,.03,0,sp),sp,8,0xff8a20,{size:.16,trail:1.6});SFX.eshot();e.burst--;e.cd=.24}
   else{e.visor.scale.set(.3,.08,.05);e.state=Math.random()<.4?'move':'cover';if(e.state==='move')e.cover=null;e.cd=rand(1.4,2.6)}}}
 },
 spammer(e,dt,pp,dist,dx,dz){
  const p=e.g.position;e.leapCd=(e.leapCd??rand(1.5,3))-dt;
  if(e.think<=0){e.think=.2;const eye=p.clone();eye.y+=1.7;e.los=hasLOS(eye,pEye())}
  if(e.air){e.vy-=20*dt;p.y+=e.vy*dt;const nx=p.x+e.vel.x*dt,nz=p.z+e.vel.z*dt;if(!inSolid(nx,p.z,e.radius,99,p.y)&&Math.abs(nx)<MAP.bx-1)p.x=nx;if(!inSolid(p.x,nz,e.radius,99,p.y)&&Math.abs(nz)<MAP.bz-1)p.z=nz;
   e.legs[0].rotation.x=-.8;e.legs[1].rotation.x=.5;faceTo(e,pp.x,pp.z,dt,10);
   if(p.y<=0&&e.vy<0){p.y=0;e.air=false;e.vel.set(0,0,0);e.state='spray';e.burst=5;e.cd=.25}return}
  animateLegs(e,dt);
  if(e.state==='spray'){steer(e,p.x,p.z,0,dt);faceTo(e,pp.x,pp.z,dt,12);if(e.cd<=0){if(e.burst>0&&e.los){const m=new V3(0,0,.55).applyMatrix4(e.gun.matrixWorld);eShot(m,aimAt(m,.034,.9,48),48,3,0xffe03a,{size:.09,trail:2.2});SFX.spray();e.burst--;e.cd=.11}else{e.state='move';e.cd=rand(2,2.8);e.side*=-1}}return}
  const px=-dz/(dist||1),pz=dx/(dist||1),want=12;
  steer(e,pp.x-dx/dist*want+px*e.side*8,pp.z-dz/dist*want+pz*e.side*8,e.T.speed,dt);faceTo(e,pp.x,pp.z,dt);
  if(e.leapCd<=0&&dist>6&&dist<18&&e.los){const tx=pp.x+px*e.side*3,tz=pp.z+pz*e.side*3;if(!inSolid(tx,tz,.6)){const T=.85;e.air=true;e.vy=8.5;e.vel.set((tx-p.x)/T,0,(tz-p.z)/T);e.leapCd=rand(5,7);SFX.jump();return}}
  if(e.cd<=0&&e.los&&dist<26){e.state='spray';e.burst=4;e.cd=.35}
 },
 jugg(e,dt,pp,dist,dx,dz){
  const p=e.g.position,rage=e.hp<e.max*.5,sw=animateLegs(e,dt);
  e.chargeCd=(e.chargeCd??rand(3,5))-dt;e.slamCd=(e.slamCd??rand(2,4))-dt;
  if(rage&&!e.raged){e.raged=true;e.visor.material=mat(0xff2a10,1);bigMsg(e.T.name+' is enraged','Faster and angrier');SFX.siren()}
  const spd=e.T.speed*(rage?1.3:1),cdm=rage?.7:1;
  if(e.think<=0){e.think=.25;const eye=p.clone();eye.y+=3.3;e.los=hasLOS(eye,pEye())}
  /* new: shoulder charge. wind-up, then a fast straight dash at where you were standing */
  if(e.state==='windup'){steer(e,p.x,p.z,0,dt);faceTo(e,pp.x,pp.z,dt,6);e.arms[0].rotation.x=e.arms[1].rotation.x=-.9;if(e.cd<=0){e.state='charge';e.cd=1.1;e.ct=new V3(pp.x,0,pp.z);const d=Math.hypot(e.ct.x-p.x,e.ct.z-p.z)||1;e.ct.x+=(e.ct.x-p.x)/d*4;e.ct.z+=(e.ct.z-p.z)/d*4;e.chit=false}return}
  if(e.state==='charge'){steer(e,e.ct.x,e.ct.z,15,dt);if(Math.random()<dt*20)spark(p.clone().setY(.3),0xd8a020,1);
   if(!e.chit&&dist<e.radius*2+1.2&&Math.abs(pp.y-p.y)<3){e.chit=true;hurtPlayer(rage?28:22,p);const d=dist||1;P.vel.x+=dx/d*-14;P.vel.z+=dz/d*-14;P.vel.y=Math.max(P.vel.y,6);P.shake=Math.max(P.shake,.6);SFX.boom()}
   if(e.cd<=0||Math.hypot(e.ct.x-p.x,e.ct.z-p.z)<1.2){e.state='move';e.cd=1.2;e.chargeCd=rand(7,9)*cdm;e.arms[0].rotation.x=e.arms[1].rotation.x=0}return}
  /* new: ground slam. red ring warns you; jump to dodge it */
  if(e.state==='slam'){steer(e,p.x,p.z,0,dt);e.arms[0].rotation.x=e.arms[1].rotation.x=-2.8;if(e.cd<=0){e.arms[0].rotation.x=e.arms[1].rotation.x=0;P.shake=Math.max(P.shake,.6);SFX.boom();ringMark(p.x,p.z,8,0xffa040,.35);
    if(dist<8&&P.pos.y-p.y<1.2)hurtPlayer(rage?24:18,p);e.state='move';e.cd=1.4;e.slamCd=rand(6,8)*cdm}return}
  faceTo(e,pp.x,pp.z,dt,3);
  if(e.state==='punch'){e.arms[0].rotation.x=-2.6;steer(e,p.x,p.z,0,dt);if(e.cd<=0){if(dist<4.6)hurtPlayer(18,p);P.shake=Math.max(P.shake,.3);e.state='move';e.cd=1.8*cdm;e.arms[0].rotation.x=0}return}
  if(e.state==='burst'){steer(e,p.x,p.z,0,dt);if(e.cd<=0){if(e.burst>0&&e.los){const m=new V3(0,0,1).applyMatrix4(e.gun.matrixWorld);eShot(m,aimAt(m,.05,0,22),22,7,0xff8a20,{size:.2,trail:1.8});SFX.eshot();e.burst--;e.cd=.28}else{e.state='move';e.cd=rand(2.2,3)*cdm}}return}
  e.arms[0].rotation.x=sw*.6;
  if(e.slamCd<=0&&dist<7.5&&e.state==='move'){e.state='slam';e.cd=.75;SFX.charge();ringMark(p.x,p.z,8,0xff2a10,.75);return}
  if(dist<4){if(e.cd<=0){e.state='punch';e.cd=.55;SFX.charge()}steer(e,p.x,p.z,0,dt);return}
  if(e.chargeCd<=0&&e.los&&dist>8&&dist<24){e.state='windup';e.cd=.6;SFX.charge();return}
  if(dist>22){steer(e,pp.x,pp.z,spd,dt);if(e.cd<=0&&e.los){lobGrenade(e,new V3(p.x,3.6,p.z));e.cd=rand(4,5.5)*cdm}return}
  const px=-dz/(dist||1),pz=dx/(dist||1);steer(e,pp.x+px*e.side*4,pp.z+pz*e.side*4,dist>10?spd:spd*.6,dt);
  if(e.cd<=0&&e.los){if(Math.random()<.3){lobGrenade(e,new V3(p.x,3.6,p.z));e.cd=rand(2,3)*cdm}else{e.state='burst';e.burst=rage?5:4;e.cd=.5;SFX.charge()}}
 },
 titan(e,dt,pp,dist){
  const p=e.g.position,rage=e.hp<e.max*.4;e.flyCd-=dt;
  if(rage&&!e.raged){e.raged=true;bigMsg('Titan is enraged','More rockets, faster bombs');SFX.siren()}
  for(const j of e.jets)j.visible=e.fly>0;
  if(e.fly>0){ // airborne: strictly time-limited
   e.fly-=dt;const up=e.state==='takeoff',down=e.state==='landing';
   if(up){p.y=Math.min(13,p.y+dt*9);if(p.y>=13){e.state='air';e.cd=.6;if(!e.summoned){e.summoned=true;MATCH.reinforce(p.x,p.z)}}}
   else if(e.state==='air'){e.vel.x+=(clamp(pp.x-p.x,-5,5)-e.vel.x)*dt;e.vel.z+=(clamp(pp.z-p.z,-5,5)-e.vel.z)*dt;p.x=clamp(p.x+e.vel.x*dt,-MAP.bx+2,MAP.bx-2);p.z=clamp(p.z+e.vel.z*dt,-MAP.bz+2,MAP.bz-2);p.y=13+Math.sin(e.t*2)*.4;
    if(e.cd<=0){dropBomb(pp.x+rand(-3,3)+P.vel.x*.8,pp.z+rand(-3,3)+P.vel.z*.8);e.cd=rage?.65:.8}if(e.fly<=1.6)e.state='landing'}
   else if(down){p.y=Math.max(0,p.y-dt*10);if(p.y<=0){p.y=0;e.fly=0;e.state='move';e.flyCd=rage?18:22;e.summoned=false;P.shake=Math.max(P.shake,.7);SFX.boom();ringMark(p.x,p.z,9,0xffa040,.4);const ld=Math.hypot(pp.x-p.x,pp.z-p.z);if(ld<9&&P.pos.y<1.2){hurtPlayer(20,p);P.vel.y=Math.max(P.vel.y,5)}}}
   if(e.fly<=0&&p.y>0){e.state='landing';e.fly=.01;p.y=Math.max(0,p.y-dt*10)}
   faceTo(e,pp.x,pp.z,dt,2);e.legs[0].rotation.x=.3;e.legs[1].rotation.x=-.2;return}
  animateLegs(e,dt);faceTo(e,pp.x,pp.z,dt,1.6);
  if(e.think<=0){e.think=.3;const eye=p.clone();eye.y+=5;e.los=hasLOS(eye,pEye())}
  if(e.flyCd<=0&&e.state==='move'){e.state='takeoff';e.fly=7.5;SFX.siren();bigMsg('Titan takes flight','Watch for red rings');return}
  if(e.state==='slash'){const k=1-e.cd/.8;e.arms[1].rotation.x=lerp(-2.8,-2.8,k);e.edge.material=mat(0xff3a2a,1);steer(e,p.x,p.z,0,dt);
   if(e.cd<=0){e.arms[1].rotation.x=.6;if(dist<7.5&&Math.abs(pp.y-p.y)<3)hurtPlayer(rage?42:35,p);P.shake=Math.max(P.shake,.5);ringMark(p.x,p.z,6,0xff3a2a,.3);e.state='move';e.cd=1.6}return}
  if(e.state==='volley'){steer(e,p.x,p.z,0,dt);e.arms[1].rotation.x=-1.4;if(e.cd<=0){if(e.burst>0){const m=new V3(0,-.65,.6).applyMatrix4(e.arms[1].matrixWorld);for(const a of(rage?[-.24,-.12,0,.12,.24]:[-.15,0,.15])){const d=aimAt(m,0,0,20);d.applyAxisAngle(new V3(0,1,0),a);eShot(m,d,20,12,0xff3a2a,{size:.24,trail:1.4})}SFX.eshot();e.burst--;e.cd=.32}else{e.state='move';e.cd=rand(1.8,2.6)*(rage?.75:1)}}return}
  e.arms[1].rotation.x=-.3;
  if(dist<6.5&&e.cd<=0){e.state='slash';e.cd=.8;SFX.charge();return}
  steer(e,pp.x,pp.z,dist>5?e.T.speed*(rage?1.35:1.1):0,dt);
  if(dist>9&&e.cd<=0&&e.los){e.state='volley';e.burst=rage?5:4;e.cd=.6;SFX.charge()}
 }
};
function updateEnemies(dt){
 const pp=P.pos;
 for(let i=ENEMIES.length-1;i>=0;i--){const e=ENEMIES[i];if(!e.alive)continue;
  const p=e.g.position,dx=pp.x-p.x,dz=pp.z-p.z,dist=Math.hypot(dx,dz)||.01;
  e.t+=dt;e.think-=dt;e.cd-=dt;e.hurt-=dt;if(e.shMax){e.shT=(e.shT||0)+dt;e.shHit=(e.shHit||0)-dt;if(e.shT>5&&e.shield<e.shMax)e.shield=Math.min(e.shMax,e.shield+30*dt)}e.detour-=dt;
  AI[e.type](e,dt,pp,dist,dx,dz);
 }
}
function updatePicks(dt){
 for(let i=PICKS.length-1;i>=0;i--){const k=PICKS[i];k.t-=dt;k.g.rotation.y+=dt*2;k.g.position.y=.5+Math.sin(performance.now()/300)*.12;
  if(Math.hypot(k.g.position.x-P.pos.x,k.g.position.z-P.pos.z)<1.4&&P.pos.y<2){
   if(k.med){P.hp=Math.min(P.maxHp,P.hp+40);feed('Medkit +40 health');hudHp()}else{for(const id in P.ammo){const w=W(id);P.ammo[id].res=Math.min(resMax(w)+w.mag,P.ammo[id].res+w.mag)}feed('+ammo');hudAmmo()}
   SFX.pick();k.t=0}
  if(k.t<=0){scene.remove(k.g);PICKS.splice(i,1)}}
}
function clearActors(){for(const e of ENEMIES)scene.remove(e.g);ENEMIES.length=0;for(const s of SHOTS)scene.remove(s.g);SHOTS.length=0;for(const b of BOMBS)scene.remove(b.m);BOMBS.length=0;for(const k of PICKS)scene.remove(k.g);PICKS.length=0;for(const p of PPROJ)scene.remove(p.g);PPROJ.length=0;for(const f of FIRES)scene.remove(f.g);FIRES.length=0;clearDmgNums();rebuildTargets()}

/* new types reuse the Brawler and Juggernaut behaviour */
AI.bluebot=AI.brawler;AI.jayboss=AI.jugg;
