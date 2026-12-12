/* Sarhad Siege · weapon system: 10 weapons, viewmodels, hitscan, explosives */
const WEAPONS=[
 {id:'ar',name:'Assault Rifle',type:'Assault rifle',slot:'pri',price:0,snd:'mid',dmg:12,head:1.25,cd:.1,mag:24,res:96,auto:1,spread:.014,reload:1.6,speed:1,kick:.012,drop:[50,150,.5],sight:{y:0.2,z:0.02},zoom:.75,info:'Full-auto all-rounder'},
 {id:'carbine',name:'Burst Carbine',type:'Burst rifle',slot:'pri',price:800,snd:'mid',dmg:15,head:1.4,cd:.38,burst:3,burstGap:.07,mag:24,res:96,spread:.009,reload:1.7,speed:1,kick:.014,drop:[60,150,.6],sight:{y:0.205,z:0},zoom:.75,info:'3-round bursts, very accurate'},
 {id:'shotgun',name:'Shotgun',type:'Shotgun',slot:'pri',price:1000,snd:'shotgun',dmg:8,pellets:10,head:1.5,cd:.75,mag:6,res:30,spread:.07,reload:2.1,speed:1,kick:.05,drop:[10,25,.35],sight:{y:0.135,z:0.05},zoom:.75,info:'10 pellets, brutal up close'},
 {id:'crossbow',name:'Crossbow',type:'Precision bow',slot:'pri',price:2000,snd:'bow',dmg:37.5,head:2,cd:.25,mag:1,res:29,spread:.02,adsSpread:0,reload:.42,scopeSens:.8,speed:1,kick:.02,scope:1,scopeZoom:.5,adsRate:22,drop:[999,999,1],info:'Instant bolt, fast scope, big headshot zone'},
 {id:'sniper',name:'Sniper',type:'Sniper',slot:'pri',price:3000,snd:'sniper',dmg:50,head:3,cd:1.08,scopeSens:.667,mag:4,res:20,spread:.05,adsSpread:0,reload:3,speed:.8,kick:.06,scope:1,scopeZoom:.33,adsRate:11,drop:[999,999,1],info:'Quick scope, big headshot zone, 150 headshot, -20% speed'},
 {id:'gl',name:'Grenade Launcher',type:'Heavy explosive',slot:'pri',price:3600,snd:'launcher',dmg:90,radius:4.5,proj:'grenade',cd:.9,mag:4,res:12,spread:0,reload:2.6,speed:.9,kick:.05,drop:[999,999,1],sight:{y:0.195,z:0.02},zoom:.75,info:'Lobbed grenades, splash damage'},
 {id:'pistol',name:'Pistol',type:'Pistol',slot:'sec',price:0,snd:'light',dmg:16,head:1.5,cd:.2,mag:13,res:52,spread:.01,reload:1.2,speed:1,kick:.015,equip:.4,drop:[40,80,.6],sight:{y:0.1,z:-0.02,ay:.138},zoom:.75,info:'Quick to draw'},
 {id:'revolver',name:'Revolver',type:'Hand cannon',slot:'sec',price:2000,snd:'heavy',dmg:30,head:5/3,cd:.5,mag:6,res:30,spread:.012,reload:2,speed:1,kick:.05,equip:.5,drop:[40,90,.6],noAds:true,fan:{gap:.24,dmg:20,head:2,spread:.03,kick:.025},info:'Right click: fan the hammer, 6 fast shots'},
 {id:'smg',name:'SMG',type:'Machine pistol',slot:'sec',price:1600,snd:'light',dmg:8.5,head:1.41,cd:.065,mag:30,res:120,auto:1,spread:.035,reload:1.5,speed:1,kick:.007,equip:.45,drop:[20,50,.5],sight:{y:0.175,z:0,ay:.213},zoom:.75,info:'Very fast fire, wide spread'},
 {id:'spray',name:'Spray',type:'Burst sidearm',slot:'sec',price:900,snd:'light',dmg:8,head:1.5,cd:.5,burst:3,burstGap:.06,mag:18,res:72,spread:.018,reload:1.4,speed:1.05,kick:.01,equip:.45,pierce:1,drop:[15,35,.5],sight:{y:0.105,z:-0.04,ay:.143},zoom:.75,info:'Armor-piercing bursts · +5% speed · fast equip'},
 {id:'flare',name:'Flare Gun',type:'Fire projectile',slot:'sec',price:1200,snd:'flare',dmg:15,proj:'flare',cd:.4,mag:1,res:8,spread:0,reload:1.4,speed:1.1,kick:.03,equip:.45,drop:[999,999,1],info:'Fire zone 50/s + 3 s burn · +10% speed'},
 {id:'daggers',name:'Daggers',type:'Throwing knives',slot:'sec',price:2200,snd:'throw',dmg:20,head:1.5,proj:'dagger',burst:2,burstGap:.09,cd:.45,mag:12,res:48,spread:0,reload:1.1,speed:1.1,kick:.01,equip:.35,airJump:1,drop:[999,999,1],zoom:.8,info:'Throws 2 · +1 double jump · +10% speed'},
];
WEAPONS.forEach(w=>{w.pellets=w.pellets||1});
const W=id=>WEAPONS.find(w=>w.id===id)||WEAPONS[0];

/* ---------- viewmodels: original designs built from primitives ---------- */
const VM={};
function vp(g,geo,c,kind,sx,sy,sz,x,y,z,rx=0){const m=new THREE.Mesh(geo,c==='glow'?mat(0x3ddc84,1):c==='red'?mat(0xff4030,1):gmat(c,kind));m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m}
const B=BOXG,C=CYL;
function barrel(g,r,len,x,y,z,c=0x1b1e22){const m=vp(g,C,c,'metal',r,len,r,x,y,z-len/2);m.rotation.x=Math.PI/2;return m}
/* compact holo sight: open frame, tinted glass and a red dot you line up when aiming */
const SIGHT_GLASS=new THREE.MeshBasicMaterial({color:0x8fd8ff,transparent:true,opacity:.12,depthWrite:false,side:THREE.DoubleSide});
function holoSight(g,cy,z){const D=0x1a1d21,base=cy-.06;
 vp(g,B,D,'metal',.05,.022,.09,0,base+.011,z);vp(g,B,D,'metal',.07,.012,.05,0,base+.028,z);
 vp(g,B,D,'metal',.012,.07,.03,-.048,cy,z);vp(g,B,D,'metal',.012,.07,.03,.048,cy,z);vp(g,B,D,'metal',.108,.012,.03,0,cy+.035,z);vp(g,B,D,'metal',.108,.012,.03,0,cy-.035,z);
 const gl=new THREE.Mesh(new THREE.PlaneGeometry(.084,.058),SIGHT_GLASS);gl.position.set(0,cy,z-.005);g.add(gl);
 vp(g,B,'red','',.007,.007,.002,0,cy,z-.006)}
function buildVM(id){
 const g=new THREE.Group(),D=0x1d2024,M=0x3a4048,L=0x59626b,S=0x8a7a5a,T=0x6b4a2b,O=0x4f5640;let mz=-.7;
 if(id==='ar'){vp(g,B,M,'metal',.09,.12,.5,0,0,0);vp(g,B,D,'poly',.08,.09,.26,0,-.01,.34);vp(g,B,D,'poly',.06,.2,.08,0,-.15,-.08,.25);vp(g,B,D,'poly',.06,.14,.08,0,-.12,.14,-.3);
  vp(g,B,L,'metal',.1,.1,.26,0,.005,-.34);barrel(g,.018,.3,0,.02,-.47);vp(g,B,D,'metal',.03,.03,.5,0,.075,-.08);vp(g,B,D,'metal',.05,.06,.1,0,.11,0);vp(g,B,'glow','',.012,.012,.01,0,.12,-.05);mz=-.8}
 if(id==='carbine'){vp(g,B,O,'poly',.09,.13,.46,0,0,0);vp(g,B,D,'poly',.07,.1,.2,0,0,.32);vp(g,B,D,'poly',.06,.18,.09,0,-.15,-.06,.1);vp(g,B,D,'poly',.06,.13,.07,0,-.12,.13,-.3);
  vp(g,B,O,'poly',.1,.09,.24,0,0,-.33);barrel(g,.02,.22,0,.02,-.45);vp(g,B,D,'metal',.07,.07,.14,0,.11,-.02);vp(g,B,'red','',.012,.012,.01,0,.11,-.1);mz=-.68}
 if(id==='shotgun'){vp(g,B,T,'wood',.1,.13,.32,0,-.03,.3);vp(g,B,M,'metal',.1,.12,.3,0,0,0);barrel(g,.03,.62,0,.04,-.15);barrel(g,.026,.5,0,-.03,-.15,0x2a2e33);
  vp(g,B,T,'wood',.09,.08,.2,0,-.04,-.36);vp(g,B,D,'poly',.06,.16,.08,0,-.13,.12,-.3);vp(g,B,'glow','',.01,.01,.01,0,.08,-.75);mz=-.8}
 if(id==='sniper'){vp(g,B,M,'metal',.08,.12,.6,0,0,0);barrel(g,.02,.6,0,.02,-.3);vp(g,B,T,'wood',.07,.15,.28,0,-.04,.4);vp(g,B,D,'poly',.06,.16,.07,0,-.13,.06,-.2);
  barrel(g,.045,.36,0,.13,.17,D);vp(g,C,L,'metal',.055,.03,.055,0,.13,-.2,Math.PI/2);vp(g,C,L,'metal',.05,.03,.05,0,.13,.18,Math.PI/2);vp(g,B,D,'metal',.02,.16,.02,.05,-.08,-.5,.4);vp(g,B,D,'metal',.02,.16,.02,-.05,-.08,-.5,.4);mz=-.92}
 if(id==='crossbow'){vp(g,B,T,'wood',.07,.1,.6,0,-.01,.02);vp(g,B,D,'metal',.04,.03,.5,0,.05,-.05);vp(g,B,L,'metal',.62,.035,.05,0,.05,-.34);
  vp(g,B,D,'metal',.03,.03,.03,.3,.05,-.32);vp(g,B,D,'metal',.03,.03,.03,-.3,.05,-.32);vp(g,B,0xd8d2c0,'poly',.6,.006,.006,0,.06,-.22);vp(g,B,D,'poly',.06,.16,.07,0,-.12,.12,-.3);
  barrel(g,.035,.2,0,.12,.08,D);vp(g,B,0xb0b6bc,'metal',.012,.012,.3,0,.075,-.2);vp(g,B,'red','',.01,.01,.01,0,.12,-.03);mz=-.5}
 if(id==='gl'){vp(g,B,O,'poly',.12,.12,.36,0,0,.04);barrel(g,.06,.42,0,.03,-.12,0x2f3539);vp(g,C,M,'metal',.09,.16,.09,0,-.01,-.02,Math.PI/2);vp(g,B,D,'poly',.06,.17,.08,0,-.14,.12,-.3);
  vp(g,B,D,'poly',.06,.12,.06,0,-.1,-.26);vp(g,B,'red','',.02,.02,.01,.0,.1,-.1);vp(g,B,D,'metal',.04,.07,.08,0,.1,-.05);mz=-.58}
 if(id==='pistol'){vp(g,B,M,'metal',.07,.08,.26,0,0,-.03);vp(g,B,D,'poly',.06,.17,.09,0,-.12,.06,-.2);vp(g,B,D,'metal',.02,.02,.04,0,.055,-.14);vp(g,B,'glow','',.008,.008,.01,0,.05,.08);mz=-.2}
 if(id==='revolver'){vp(g,B,L,'metal',.07,.08,.2,0,0,0);barrel(g,.022,.22,0,.015,-.1);vp(g,C,M,'metal',.05,.09,.05,0,-.01,0,Math.PI/2);vp(g,B,T,'wood',.06,.18,.09,0,-.12,.08,-.3);mz=-.34}
 if(id==='smg'){vp(g,B,D,'poly',.08,.11,.3,0,0,-.02);barrel(g,.018,.14,0,.02,-.17);vp(g,B,M,'metal',.06,.24,.07,0,-.17,-.06);vp(g,B,D,'poly',.06,.15,.07,0,-.12,.1,-.2);
  vp(g,B,L,'metal',.04,.06,.1,0,.085,0);vp(g,B,'glow','',.008,.008,.01,0,.12,0);mz=-.32}
 if(id==='spray'){vp(g,B,0x5a4632,'poly',.075,.09,.26,0,0,-.03);vp(g,B,D,'metal',.05,.05,.12,0,.01,-.2);for(const z of[-.15,-.19,-.23])vp(g,B,0x111111,'metal',.052,.02,.012,0,.04,z);vp(g,B,D,'poly',.06,.26,.08,0,-.17,.05,-.15);vp(g,B,'glow','',.008,.008,.01,0,.05,.06);mz=-.3}
 if(id==='flare'){vp(g,B,0xe0661a,'poly',.09,.1,.24,0,0,-.02);barrel(g,.045,.18,0,.01,-.12,0xc2541a);vp(g,B,0xe0661a,'poly',.07,.18,.09,0,-.13,.07,-.2);vp(g,B,D,'metal',.03,.04,.05,0,.06,.06);mz=-.32}
 if(id==='daggers'){for(const sx of[-1,1]){const k=new THREE.Group();k.position.set(sx*.14,0,0);k.rotation.z=sx*.25;g.add(k);vp(k,B,0x2a2420,'poly',.045,.04,.14,0,0,.05);vp(k,B,0x8a7a5a,'metal',.09,.025,.02,0,0,-.03);vp(k,B,0xd5dbe0,'metal',.035,.012,.24,0,0,-.16);vp(k,B,0xaab2ba,'metal',.012,.014,.24,0,.008,-.16)}g.position.x=-.1;mz=-.3}
 {const w=WEAPONS.find(x=>x.id===id);if(w&&w.sight)holoSight(g,w.sight.y,w.sight.z)}
 const fl=glowSprite(0xffd27a,.25);fl.position.set(0,.02,mz);fl.visible=false;g.add(fl);g.userData.flash=fl;
 g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false}});
 g.scale.setScalar(.62);g.visible=false;camera.add(g);VM[id]=g;
}
WEAPONS.forEach(w=>buildVM(w.id));
const vmLight=new THREE.PointLight(0xffd890,0,8);vmLight.position.set(.2,-.1,-1);camera.add(vmLight);

/* ---------- firing ---------- */
const RC=new THREE.Raycaster();RC.far=250;
let hitTargets=[];
function rebuildTargets(){hitTargets=[];for(const e of ENEMIES)for(const h of e.hits)hitTargets.push(h);hitTargets.push(...solidMeshes);if(ground)hitTargets.push(ground)}
const PPROJ=[];
function camBasis(){camera.updateMatrixWorld();const q=camera.getWorldQuaternion(new THREE.Quaternion());return{o:new V3().setFromMatrixPosition(camera.matrixWorld),f:new V3(0,0,-1).applyQuaternion(q),r:new V3(1,0,0).applyQuaternion(q),u:new V3(0,1,0).applyQuaternion(q)}}
function shootOnce(w){
 const st=P.ammo[w.id];if(st.mag<=0)return false;st.mag--;
 P.recoil=Math.min(1.4,P.recoil+(w.kick*25));P.kick+=w.kick*(P.adsK>.5?.6:1);P.kickYaw+=rand(-1,1)*w.kick*.35;
 SFX.gun(w.snd);VM[w.id].userData.flash.visible=true;P.flashT=0;vmLight.intensity=2.5;
 const cb=camBasis(),muzzle=new V3().setFromMatrixPosition(VM[w.id].userData.flash.matrixWorld);
 if(w.proj){launchProj(w,cb,muzzle);return true}
 let spread=w.spread*(P.ground?1:1.4);if(P.adsK>.5)spread=w.adsSpread!==undefined?w.adsSpread:w.spread*.45;if(w.id==='shotgun')spread=w.spread*(P.adsK>.5?.75:1);
 let hitAny=false,head=false,killed=false;
 for(let i=0;i<w.pellets;i++){
  const d=cb.f.clone().addScaledVector(cb.r,rand(-1,1)*spread).addScaledVector(cb.u,rand(-1,1)*spread).normalize();
  RC.set(cb.o,d);let h=RC.intersectObjects(hitTargets,false)[0];h=headAssist(cb.o,d,h,w);const end=h?h.point:cb.o.clone().addScaledVector(d,120);
  if(i<3)tracer(muzzle,end);if(!h)continue;
  const e=h.object.userData.enemy;
  if(e&&e.alive){let dmg=w.dmg;const dist=h.distance;if(dist>w.drop[0])dmg*=lerp(1,w.drop[2],clamp((dist-w.drop[0])/(w.drop[1]-w.drop[0]),0,1));
   const isHead=!!h.object.userData.head;if(isHead)dmg*=w.head;if(e.boss&&!w.pierce&&!(isHead&&w.scope))dmg*=.75;hitAny=true;head=head||isHead;if(damageEnemy(e,dmg,isHead))killed=true;spark(h.point,0xff6a4a,2)}
  else spark(h.point,0xffe08a,1);
 }
 if(hitAny){hitmark(head,killed);head?SFX.head():SFX.hit()}
 return true;
}
const FIRES=[];
function launchProj(w,cb,muzzle){
 const d=cb.f.clone();const g=new THREE.Group();let speed=30,grav=14;
 if(w.proj==='grenade'){d.addScaledVector(cb.u,.06).normalize();g.add(mesh(SPH,0x2f3539,.09,.09,.13,false));g.add(glowSprite(0xff5a2a,.5))}
 if(w.proj==='dagger'){speed=48;grav=5;const b=new THREE.Mesh(BOXG,gmat(0xd5dbe0,'metal'));b.scale.set(.03,.012,.32);g.add(b);const h=new THREE.Mesh(BOXG,gmat(0x2a2420,'poly'));h.scale.set(.04,.04,.12);h.position.z=.2;g.add(h);g.add(glowSprite(0xcfe8ff,.25));
  if(P.burstLeft>0)d.applyAxisAngle(cb.u,.012)}
 if(w.proj==='flare'){speed=34;grav=9;g.add(mesh(SPH,mat(0xffd0a0,1),.07,.07,.07,false));g.add(glowSprite(0xff4a1a,1.4))}
 g.position.copy(w.proj==='dagger'?cb.o.clone().addScaledVector(cb.f,.4).addScaledVector(cb.u,-.12):muzzle);g.lookAt(g.position.clone().add(d));scene.add(g);
 PPROJ.push({g,v:d.multiplyScalar(speed),t:4,kind:w.proj,grav,w});
}
function projHit(p,q,e){
 if(p.kind==='grenade'){explode(q.clone(),p.w.radius,p.w.dmg,true);return}
 if(p.kind==='flare'){if(e){damageEnemy(e,p.w.dmg,false);e.burn=3;hitmark(false,!e.alive)}fireZone(q.x,q.z);return}
 if(p.kind==='dagger'){if(e){const head=q.y>e.g.position.y+e.height*.76;const killed=damageEnemy(e,p.w.dmg*(head?p.w.head:1),head);hitmark(head,killed);head?SFX.head():SFX.hit();spark(q,0xff6a4a,2)}else spark(q,0xe0e8f0,2)}
}
function fireZone(x,z){x=clamp(x,-MAP.bx+.5,MAP.bx-.5);z=clamp(z,-MAP.bz+.5,MAP.bz-.5);const r=3.2,g=new THREE.Group();g.position.set(x,0,z);
 for(let i=0;i<7;i++){const s=glowSprite(i%2?0xff7a1a:0xff3a0a,rand(1.6,2.6));s.position.set(rand(-r,r)*.7,rand(.3,1),rand(-r,r)*.7);g.add(s)}
 const ring=new THREE.Mesh(RING,new THREE.MeshBasicMaterial({color:0xff5a1a,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;ring.scale.setScalar(r);g.add(ring);
 scene.add(g);FIRES.push({g,x,z,r,t:4});SFX.boom();
}
function updatePlayerProjectiles(dt){
 for(let i=PPROJ.length-1;i>=0;i--){const p=PPROJ[i],q=p.g.position;p.v.y-=p.grav*dt;q.addScaledVector(p.v,dt);p.t-=dt;p.g.lookAt(q.clone().add(p.v));
  let hit=p.t<=0||q.y<=.05||pointInSolid(q)||Math.abs(q.x)>MAP.bx||Math.abs(q.z)>MAP.bz,he=null;
  if(!hit)for(const e of ENEMIES){const c=e.g.position,r=e.radius+.25;if(Math.hypot(q.x-c.x,q.z-c.z)<r&&q.y>c.y-.2&&q.y<c.y+e.height){hit=true;he=e;break}}
  if(hit){projHit(p,q.clone().setY(Math.max(q.y,.05)),he);scene.remove(p.g);PPROJ.splice(i,1)}}
 for(let i=FIRES.length-1;i>=0;i--){const f=FIRES[i];f.t-=dt;for(const s of f.g.children)if(s.isSprite){s.position.y+=dt*.8;if(s.position.y>1.6)s.position.y=.2;s.material.opacity=Math.min(1,f.t)}
  for(const e of ENEMIES.slice()){const c=e.g.position;if(c.y<2&&Math.hypot(c.x-f.x,c.z-f.z)<f.r+e.radius){e.burn=3;damageEnemy(e,50*dt,false)}}
  if(f.t<=0){scene.remove(f.g);FIRES.splice(i,1)}}
 for(const e of ENEMIES.slice())if(e.burn>0){e.burn-=dt;damageEnemy(e,10*dt,false);if(Math.random()<dt*8)spark(e.g.position.clone().setY(e.g.position.y+rand(.3,e.height)),0xff7a1a,1)}
}
function explode(p,r,dmg,fromPlayer){
 SFX.boom();const s=glowSprite(0xff8a3a,1);s.position.copy(p).setY(Math.max(p.y,.6));scene.add(s);FX.push({o:s,t:.45,T:.45,r:r*2.4,grow:1,kill(){scene.remove(s);s.material.dispose()}});
 debris(p.clone().setY(.3),0x6a5a48,8);
 const pd=Math.hypot(p.x-P.pos.x,p.y-(P.pos.y+.9),p.z-P.pos.z);P.shake=Math.max(P.shake,clamp(1-pd/25,0,1)*.6);
 if(fromPlayer){let k=0;for(const e of ENEMIES.slice()){const c=e.g.position,d=Math.hypot(p.x-c.x,p.z-c.z)-e.radius;if(d<r&&Math.abs(p.y-(c.y+e.height/2))<r+e.height/2){if(damageEnemy(e,dmg*(1-clamp(d,0,r)/r*.6),false))k++;hitmark(false,k>0)}}}
 else if(pd<r)hurtPlayer(dmg*(1-pd/r*.6),p);
}
/* generous headshot zone: a sphere around each head, bigger for Sniper and Crossbow */
const _hc=new V3();
function headAssist(o,d,h,w){
 let best=null,bt=h?h.distance+.3:1e9;const R=w.headR||(w.scope?.7:.55); /* Sniper and Crossbow share one head zone */
 for(const e of ENEMIES){if(!e.headBox||!e.alive)continue;e.headBox.getWorldPosition(_hc);const t=_hc.clone().sub(o).dot(d);if(t<=0||t>=bt)continue;
  const cp=o.clone().addScaledVector(d,t);const hx=_hc.x-o.x,hz=_hc.z-o.z,dh=d.x*d.x+d.z*d.z,yAt=o.y+d.y*((hx*d.x+hz*d.z)/(dh||1e-6));if(cp.distanceTo(_hc)<R*e.T.scale&&yAt>e.g.position.y+1.56*e.T.scale){ /* never down on the chest band */bt=t;best={object:e.headBox,point:cp,distance:t}}}
 return best||h;
}
/* spare ammo: upgrade levels raise the reserve cap; a refill can be bought mid-match */
const AMMO_REFILL=670,AMMO_UP=[2000,4000];
const resMax=w=>Math.round(w.res*(1+.5*((AUTH.save&&AUTH.save.ammoLvl)||0)));
function cashAvail(){return AUTH.save.cash+(MATCH.state!=='done'?MATCH.cash:0)}
function spend(n){if(cashAvail()<n)return false;const fromMatch=Math.min(MATCH.cash,n);MATCH.cash-=fromMatch;AUTH.save.cash-=n-fromMatch;AUTH.persist();return true}
function buyAmmo(){
 if(MODE.cur!=='play'&&MODE.cur!=='pause')return;
 const full=Object.keys(P.ammo).every(id=>P.ammo[id].res>=resMax(W(id)));if(full){feed('Spare ammo is already full');return}
 if(!spend(AMMO_REFILL)){feed('Need $'+AMMO_REFILL+' for spare ammo');SFX.empty();return}
 for(const id in P.ammo)P.ammo[id].res=resMax(W(id));SFX.pick();feed('Spare ammo refilled -$'+AMMO_REFILL);hudAmmo();hudTop();if(MODE.cur==='pause')renderPauseInfo();
}
/* Drone Strike ability: buy $2000, upgrade $4000 = 1.5x faster and 1.5x damage */
const STRIKE_PRICE=2000,STRIKE_UP=4000;
const STRIKE={cd:0,active:null};
const strikeLvl=()=>(AUTH.save&&AUTH.save.strike)||0;
const strikeStats=()=>strikeLvl()>=2?{cd:20,dmg:180,r:9,fly:.67}:{cd:30,dmg:120,r:6,fly:1};
function droneStrike(){
 if(MODE.cur!=='play'||!strikeLvl())return;
 if(STRIKE.cd>0||STRIKE.active){feed('Drone strike recharging');SFX.empty();return}
 const st=strikeStats(),cb=camBasis();RC.set(cb.o,cb.f);
 const h=RC.intersectObjects(hitTargets,false)[0];let p=h?h.point.clone():cb.o.clone().addScaledVector(cb.f,25);
 const e=h&&h.object.userData.enemy;if(e)p=e.g.position.clone();
 p.x=clamp(p.x,-MAP.bx+1,MAP.bx-1);p.z=clamp(p.z,-MAP.bz+1,MAP.bz-1);p.y=0;
 const ring=ringMark(p.x,p.z,st.r,0x3ddc84,st.fly+.3);
 const g=new THREE.Group();const body=mesh(BOXG,0x2b3a2e,.5,.25,1.2,false);g.add(body);const wing=mesh(BOXG,0x3a4a3c,1.8,.05,.35,false);g.add(wing);g.add(glowSprite(0x3dff8a,1));
 const from=new V3(p.x-18,30,p.z-18);g.position.copy(from);g.lookAt(p);scene.add(g);
 STRIKE.active={g,from,to:p,t:0,T:st.fly,st,ring,target:e||null};STRIKE.cd=st.cd;SFX.siren();feed('Drone strike inbound');
}
function updateStrike(dt){
 if(STRIKE.cd>0)STRIKE.cd-=dt;
 const a=STRIKE.active;
 if(a){a.t+=dt;if(a.target&&a.target.alive){a.to.x=a.target.g.position.x;a.to.z=a.target.g.position.z;a.ring.o.position.x=a.to.x;a.ring.o.position.z=a.to.z}
  const k=Math.min(1,a.t/a.T);a.g.position.lerpVectors(a.from,a.to,k);a.g.lookAt(a.to);
  if(k>=1){explode(a.to.clone().setY(.5),a.st.r,a.st.dmg,true);P.shake=Math.max(P.shake,.5);scene.remove(a.g);a.ring.t=0;STRIKE.active=null}}
 const el=$('hStrike');if(!el)return;const l=strikeLvl();el.style.display=l?'':'none';$('tStrike').style.display=l?'':'none';
 if(l){const r=STRIKE.cd>0?Math.ceil(STRIKE.cd)+'s':'ready';el.textContent='Drone strike'+(l>=2?' II':'')+' [F] · '+r;el.classList.toggle('ready',STRIKE.cd<=0&&!STRIKE.active);$('tStrike').classList.toggle('dn',STRIKE.cd>0)}
}
let hmT=0;
function hitmark(head,kill){const h=$('hm');h.style.color=kill?'#ff4d3d':head?'#ffd24a':'#fff';h.style.opacity=1;hmT=.12}
