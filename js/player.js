/* Sarhad Siege · player: input, movement (sprint/toggle sprint, slide, slide-jump, fast fall), weapon handling.
   Kept as one entity object so a later 1v1 duel mode can create a second player. */
const P={pos:new V3(),vel:new V3(),vy:0,ground:true,hp:150,maxHp:150,regen:0,slide:0,slideCd:0,ff:false,eye:1.6,camY:1.6,ammo:{},cur:'pri',sw:0,cool:0,rl:0,adsK:0,recoil:0,kick:0,kickYaw:0,shake:0,fovKick:0,bob:0,flashT:0,sprintOn:false,burstLeft:0,burstT:0,_ch:false,wasGround:true,airJumps:0,airLeft:0,aaT:0,aaTarget:null};
const SPEED={walk:5.5,sprint:8.5,crouch:3},GRAV=21,JUMP=7.4,RAD=.4,SLIDE_DUR=.8;
let loadout={pri:'ar',sec:'pistol'};
const cw=()=>W(P.cur==='pri'?loadout.pri:loadout.sec);
function resetPlayer(x,z,faceAway){
 Object.assign(P,{vy:0,hp:P.maxHp,regen:rand(3,5),slide:0,cur:'pri',rl:0,sw:0,cool:0,camY:0,kick:0,kickYaw:0,shake:0,burstLeft:0,sprintOn:false,ff:false});
 if(MAP)[x,z]=freeSpot(x,z,0,1.75);P.pos.set(x,0,z);P.vel.set(0,0,0);rig.rotation.set(0,faceAway?Math.PI:0,0);pitchO.rotation.set(0,0,0);
 for(const id of[loadout.pri,loadout.sec]){const w=W(id);P.ammo[id]={mag:w.mag,res:resMax(w)}}
 P.airJumps=[loadout.pri,loadout.sec].filter(id=>W(id).airJump).length;P.airLeft=P.airJumps;
}
function pBlocked(x,z,feet,h){
 if(Math.abs(x)>MAP.bx-RAD||Math.abs(z)>MAP.bz-RAD)return true;
 for(const s of solids){if(s.y1<=feet+.55||s.y0>=feet+h)continue;if(overlap(s,x,z,RAD))return true}
 return false;
}
function groundAt(x,z,feet){let g=0;for(const s of solids)if(s.y1<=feet+.6&&s.y1>g&&overlap(s,x,z,RAD-.05))g=s.y1;return g}

/* ---------- input ---------- */
const K={};let spaceHeld=false;let mouseL=false,mouseR=false,locked=false;
const TOUCH={on:!!SETTINGS.touch,mx:0,my:0,fire:false,aim:false,crouch:false,sprint:false};
addEventListener('keydown',e=>{
 const B=BINDS,c=e.code;
 if(c===B.jump){if(MODE.cur==='play'||c==='Space')e.preventDefault();if(spaceHeld)return;spaceHeld=MODE.cur==='play'}
 if(e.repeat)return;K[c]=true;
 if(MODE.cur!=='play')return;
 if(c===B.jump)doJump();
 if(c===B.crouch)crouchPress();
 if(c===B.sprintToggle){e.preventDefault();P.sprintOn=!P.sprintOn;feed(P.sprintOn?'Sprint on':'Sprint off')}
 if(c===B.reload)startReload();if(c===B.ammo)buyAmmo();if(c===B.strike)droneStrike();
 if(c===B.pri)swapTo('pri');if(c===B.sec)swapTo('sec');if(c===B.swap)swapTo(P.cur==='pri'?'sec':'pri');
 if((c==='Escape'||c===B.pause)&&!locked)pauseGame();
});
addEventListener('keyup',e=>{K[e.code]=false;if(e.code===BINDS.jump)spaceHeld=false});
addEventListener('blur',()=>{for(const k in K)K[k]=false;spaceHeld=false;mouseL=mouseR=false});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousedown',e=>{if(MODE.cur!=='play'||TOUCH.on)return;if(!locked&&e.target===renderer.domElement)tryLock();if(e.button===0)mouseL=true;if(e.button===2)mouseR=true});
addEventListener('mouseup',e=>{if(e.button===0)mouseL=false;if(e.button===2)mouseR=false});
addEventListener('mousemove',e=>{if(MODE.cur!=='play'||TOUCH.on)return;if(locked||e.buttons)look(e.movementX,e.movementY)});
addEventListener('wheel',()=>{if(MODE.cur==='play')swapTo(P.cur==='pri'?'sec':'pri')},{passive:true});
function look(dx,dy){const w=cw(),k=.0022*SETTINGS.sens*(P.adsK>.5?(w.scope?w.scopeZoom*(w.scopeSens||.6):(w.zoom||.82)/1.1):1) /* zoom-matched, then slowed */;rig.rotation.y-=dx*k;pitchO.rotation.x=clamp(pitchO.rotation.x-dy*k,-1.5,1.5)}
function tryLock(){ // raw mouse input (no OS acceleration) where the browser supports it
 try{const el=renderer.domElement,p=el.requestPointerLock({unadjustedMovement:true});if(p&&p.catch)p.catch(()=>{try{const q=el.requestPointerLock();if(q&&q.catch)q.catch(()=>{})}catch(e){}})}catch(e){try{renderer.domElement.requestPointerLock()}catch(e2){}}}
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===renderer.domElement;if(!locked&&MODE.cur==='play'&&!TOUCH.on)pauseGame()});

function holdJump(){if(spaceHeld&&P.ground&&MODE.cur==='play')doJump()}
function doJump(){
 if(!P.ground){if(P.airLeft>0){P.airLeft--;P.vy=JUMP*.95;P.ff=false;SFX.jump();ringMark(P.pos.x,P.pos.z,.8,0xcfe8ff,.25).o.position.y=P.pos.y+.05;feed('Double jump')}return}
 let boost=1;if(P.slide>0){const f=1-P.slide/SLIDE_DUR;if(f>.45&&f<.9){boost=1.22;feed('Slide jump')}P.slide=0;P.slideCd=.25}
 P.vel.multiplyScalar(boost);const sp=P.vel.length();if(sp>17)P.vel.multiplyScalar(17/sp);
 P.vy=JUMP;P.ground=false;SFX.jump();
}
const slideMin=()=>P.adsK>.3?3.2:6; // aiming/scoped slows you, so the slide threshold drops too
function crouchPress(){if(!P.ground){P.ff=true;return}if(Math.hypot(P.vel.x,P.vel.z)>slideMin()&&P.slideCd<=0)startSlide()}
function startSlide(){const sp=Math.hypot(P.vel.x,P.vel.z);if(sp<.1)return;const n=Math.max(sp+4,12.5);P.vel.multiplyScalar(n/sp);P.slide=SLIDE_DUR;P.slideCd=.35;SFX.slide()}
function swapTo(slot){if(P.cur===slot||P.sw>0)return;P.cur=slot;P.rl=0;P.burstLeft=0;P.fanLeft=0;P.sw=cw().equip||.55;hudAmmo()}
function startReload(){const w=cw(),a=P.ammo[w.id];if(P.rl>0||a.mag>=w.mag||a.res<=0||P.sw>0)return;P.rl=w.reload;P.burstLeft=0;if(w.mag===1)tone(260,.14,'sine',.025,420);else SFX.reload();hudAmmo()}
let semiReady=true;
function tryFire(){
 const w=cw(),a=P.ammo[w.id];
 if(P.cool>0||P.rl>0||P.sw>0||P.burstLeft>0||P.fanLeft>0)return;
 if(!w.auto&&!semiReady)return;semiReady=false;
 if(a.mag<=0){SFX.empty();P.cool=.25;startReload();return}
 P.cool=w.cd;
 if(w.burst){P.burstLeft=w.burst-1;P.burstT=w.burstGap}
 shootOnce(w);hudAmmo();
}

/* ---------- per-frame update ---------- */
function updatePlayer(dt){
 const w=cw(),crouchHold=!!(K[BINDS.crouch]||TOUCH.crouch);
 let ix=(K[BINDS.right]?1:0)-(K[BINDS.left]?1:0)+TOUCH.mx,iz=(K[BINDS.fwd]?1:0)-(K[BINDS.back]?1:0)+TOUCH.my;const il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il}
 const y=rig.rotation.y,fx=-Math.sin(y),fz=-Math.cos(y),rx=-fz,rz=fx,wx=fx*iz+rx*ix,wz=fz*iz+rz*ix;
 const sprint=(K[BINDS.sprint]||TOUCH.sprint)&&iz>0||P.sprintOn&&il>.1;
 const speed=(crouchHold&&P.ground&&P.slide<=0?SPEED.crouch:sprint?SPEED.sprint:SPEED.walk)*w.speed*(P.adsK>.5?.7:1);
 P.slideCd-=dt;
 if(P.slide>0){P.slide-=dt;const k=Math.max(0,1-1.1*dt);P.vel.x*=k;P.vel.z*=k;P.vel.x+=wx*3*dt;P.vel.z+=wz*3*dt}
 else if(P.ground){const a=Math.min(1,dt*12);P.vel.x+=(wx*speed-P.vel.x)*a;P.vel.z+=(wz*speed-P.vel.z)*a}
 else{const sp0=Math.hypot(P.vel.x,P.vel.z);P.vel.x+=wx*22*dt;P.vel.z+=wz*22*dt;const sp1=Math.hypot(P.vel.x,P.vel.z),cap=Math.max(sp0,speed);if(sp1>cap){P.vel.x*=cap/sp1;P.vel.z*=cap/sp1}}
 if(!P.ground&&crouchHold)P.ff=true;
 const h=(P.slide>0||crouchHold)?1.1:1.75,p=P.pos,feet0=p.y;
 const nx=p.x+P.vel.x*dt;if(!pBlocked(nx,p.z,p.y,h))p.x=nx;else{P.vel.x*=.2;if(P.slide>0)P.slide=Math.min(P.slide,.1)}
 const nz=p.z+P.vel.z*dt;if(!pBlocked(p.x,nz,p.y,h))p.z=nz;else{P.vel.z*=.2;if(P.slide>0)P.slide=Math.min(P.slide,.1)}
 P.vy-=GRAV*(P.ff?3.2:1)*dt;p.y+=P.vy*dt;
 if(P.vy>0)for(const s of solids)if(s.y0>=feet0+h-.05&&s.y0<p.y+h&&overlap(s,p.x,p.z,RAD-.05)){p.y=s.y0-h;P.vy=0;break}
 const gh=groundAt(p.x,p.z,Math.max(p.y,feet0));
 if(p.y<=gh&&P.vy<=0){p.y=gh;P.vy=0;P.ground=true;P.ff=false;P.airLeft=P.airJumps}else P.ground=p.y-gh<.001&&P.vy<=0;
 if(P.ground&&!P.wasGround&&crouchHold&&Math.hypot(P.vel.x,P.vel.z)>slideMin()&&P.slideCd<=0)startSlide();
 P.wasGround=P.ground;
 if(P.slide<=0&&P.ground&&crouchHold&&sprint&&Math.hypot(P.vel.x,P.vel.z)>7&&P.slideCd<=0&&!P._ch)startSlide();
 P._ch=crouchHold;
 // camera
 const eyeT=P.slide>0?.85:crouchHold&&P.ground?1.05:1.6;P.eye=lerp(P.eye,eyeT,Math.min(1,dt*12));
 P.camY=P.ground?lerp(P.camY,p.y,Math.min(1,dt*22)):p.y;
 rig.position.set(p.x,P.camY+P.eye,p.z);
 P.kick*=Math.max(0,1-dt*9);P.kickYaw*=Math.max(0,1-dt*9);P.shake=Math.max(0,P.shake-dt*1.5);
 camera.rotation.x=P.kick;camera.rotation.y=P.kickYaw;
 camera.rotation.z=lerp(camera.rotation.z,(P.slide>0?.07:0)-ix*.012,Math.min(1,dt*10));
 camera.position.set(rand(-1,1)*P.shake*.12,rand(-1,1)*P.shake*.12,0);
 // aim + fov
 const adsWant=!w.noAds&&(mouseR||TOUCH.aim)&&P.rl<=0&&P.sw<=0;P.adsK=lerp(P.adsK,adsWant?1:0,Math.min(1,dt*(adsWant?(w.adsRate||14):14)));if(TOUCH.on)aimAssist(dt,w);
 P.fovKick=lerp(P.fovKick,P.slide>0?9:sprint&&P.ground?4:0,Math.min(1,dt*8));
 const scoped=w.scope&&P.adsK>.7;
 camera.fov=SETTINGS.fov*(scoped?w.scopeZoom:lerp(1,w.zoom||.82,P.adsK))+(scoped?0:P.fovKick);camera.updateProjectionMatrix();
 $('scope').classList.toggle('on',!!scoped);$('xh').style.opacity=scoped||P.adsK>.5?0:1;$('slideFx').style.opacity=P.slide>0?1:0;
 P.regen-=dt;if(P.regen<=0){P.regen=rand(3,5);if(P.hp<P.maxHp)healPlayer(Math.round(rand(2,3)),false)}
 // weapon timers
 P.cool-=dt;if(P.sw>0){P.sw-=dt;if(P.sw<=0)hudAmmo()}
 if(P.rl>0){P.rl-=dt;if(P.rl<=0){const a=P.ammo[w.id],n=Math.min(w.mag-a.mag,a.res);a.mag+=n;a.res-=n;hudAmmo()}}
 if(P.burstLeft>0){P.burstT-=dt;if(P.burstT<=0){if(shootOnce(w)){P.burstLeft--;P.burstT=w.burstGap}else P.burstLeft=0;hudAmmo()}}
 holdJump();const firing=mouseL||TOUCH.fire;if(!firing)semiReady=true;else tryFire();
 /* revolver right click: fan the hammer, up to 6 quick weaker shots */
 {const alt=mouseR||TOUCH.aim;if(w.fan){const a=P.ammo[w.id];
   if(alt&&!P.altHeld&&!(P.fanLeft>0)&&P.cool<=0&&P.rl<=0&&P.sw<=0&&a.mag>0){P.fanLeft=a.mag;P.fanT=0;P.fanW=P.fanW&&P.fanW.id===w.id?P.fanW:Object.assign({},w,{dmg:w.fan.dmg,head:w.fan.head,spread:w.fan.spread,adsSpread:w.fan.spread,kick:w.fan.kick})}
   if(P.fanLeft>0){P.fanT-=dt;if(P.fanT<=0){if(a.mag>0&&shootOnce(P.fanW)){hudAmmo();P.fanLeft--;P.fanT=w.fan.gap;P.cool=P.fanLeft>0?w.fan.gap:.35}else P.fanLeft=0}}
  }P.altHeld=alt}
 {const a=P.ammo[w.id];if(w.mag===1&&a&&a.mag===0&&a.res>0&&P.rl<=0&&P.cool<=0&&P.sw<=0)startReload()}
 // viewmodel
 for(const k in VM)VM[k].visible=k===w.id&&!scoped;
 const vm=VM[w.id];P.bob+=dt*Math.hypot(P.vel.x,P.vel.z)*(P.ground&&P.slide<=0?1.1:0);
 const bx=Math.sin(P.bob)*.012*(1-P.adsK),by=Math.abs(Math.cos(P.bob))*.012*(1-P.adsK);
 vm.position.set(lerp(.22,0,P.adsK)+bx,lerp(-.21,w.sight?-(w.sight.ay||w.sight.y)*.62:-.105,P.adsK)+by-P.sw*.5-(P.slide>0?.03:0),lerp(-.5,-.42,P.adsK)+P.recoil*.05);
 vm.rotation.set(P.recoil*.14-(P.rl>0?Math.sin(Math.PI*P.rl/w.reload)*(w.mag===1?.18:.7):0),0,P.slide>0?.25:0);
 P.recoil=Math.max(0,P.recoil-dt*7);
 const fl=vm.userData.flash;if(fl.visible){P.flashT+=dt;fl.material.rotation=Math.random()*6;if(P.flashT>.045)fl.visible=false}
 vmLight.intensity=Math.max(0,vmLight.intensity-dt*60);
 if(p.y<-20){p.set(0,0,0);P.vy=0}
 unstick(dt,h);
}
/* safety net: if the body ends up inside a wall or crate for a moment, move it to the nearest free spot */
function freeSpot(x,z,y,h){if(!pBlocked(x,z,y,h))return[x,z];
 for(let r=.3;r<=10;r+=.3)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(!pBlocked(nx,nz,y,h))return[nx,nz]}
 return[0,0]}
function unstick(dt,h){const p=P.pos;if(!pBlocked(p.x,p.z,p.y,Math.min(h,1.1))){P.stuckT=0;return}
 P.stuckT=(P.stuckT||0)+dt;if(P.stuckT<.2)return;P.stuckT=0;
 const[x,z]=freeSpot(p.x,p.z,p.y,1.75);p.x=x;p.z=z;p.y=groundAt(x,z,p.y);P.vel.set(0,0,0);rig.position.x=x;rig.position.z=z}
function hurtPlayer(d,src){
 if(MODE.cur!=='play'||d<=0)return;
 P.hp=Math.max(0,P.hp-d);SFX.hurt();P.shake=Math.max(P.shake,.15);
 $('dmg').style.opacity=1;setTimeout(()=>$('dmg').style.opacity=0,120);
 if(src){const a=Math.atan2(src.x-P.pos.x,src.z-P.pos.z),f=rig.rotation.y+Math.PI,dir=$('dir');dir.style.transition='none';dir.style.opacity=1;dir.style.transform='rotate('+(-(a-f))+'rad)';requestAnimationFrame(()=>{dir.style.transition='opacity .8s';dir.style.opacity=0})}
 hudHp();if(P.hp<=0)playerDown();
}
/* phones: gentle aim assist toward the closest enemy near the crosshair while aiming or firing */
function aimAssist(dt,w){
 if(!SETTINGS.aimAssist||!(TOUCH.fire||TOUCH.aim))return;
 P.aaT-=dt;const cb=camBasis();
 if(P.aaT<=0){P.aaT=.15;let best=null,bs=.2;
  for(const e of ENEMIES){const t=e.g.position.clone();t.y+=e.type==='drone'?0:e.height*.62;const d=t.clone().sub(cb.o),dist=d.length();if(dist>70)continue;d.normalize();const ang=Math.acos(clamp(d.dot(cb.f),-1,1));if(ang<bs&&hasLOS(cb.o,t)){bs=ang;best=e}}
  P.aaTarget=best}
 const e=P.aaTarget;if(!e||!e.alive)return;
 const t=e.g.position.clone();t.y+=e.type==='drone'?0:e.height*.62;const d=t.sub(cb.o);
 const yawT=Math.atan2(-d.x,-d.z),pitchT=Math.atan2(d.y,Math.hypot(d.x,d.z));
 let dy=yawT-rig.rotation.y;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const k=Math.min(1,dt*(P.adsK>.5?5:3));
 rig.rotation.y+=dy*k;pitchO.rotation.x+=(pitchT-pitchO.rotation.x)*k;
}
function healPlayer(n,show=true){if(P.hp<=0)return;const before=P.hp;P.hp=Math.min(P.maxHp,P.hp+n);const got=Math.round(P.hp-before);if(got>0){hudHp();if(show)feed('+'+got+' HP');const b=$('hHp');b.classList.remove('heal');void b.offsetWidth;b.classList.add('heal')}}
const pEye=()=>new V3(P.pos.x,P.pos.y+P.eye,P.pos.z);
