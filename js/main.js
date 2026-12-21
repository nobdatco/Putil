/* Jay Bohol · boot: intro (Jay Bohol → Combat Arena), menu scene that changes every 5 s, main loop */
const clock=new THREE.Clock();let menuA=0,menuCycleT=0,menuIdx=0;
function cycleMenuMap(){const f=$('fade');f.style.opacity=1;setTimeout(()=>{if(MODE.cur==='intro'||MODE.cur==='play'||MODE.cur==='load'){f.style.opacity=0;return}menuIdx=(menuIdx+1)%MAPS.length;buildMap(MAPS[menuIdx]);applyQuality();showMapName();menuA=Math.random()*6;f.style.opacity=0},460)}
function showMapName(){if(!MAP)return;$('mapName').innerHTML=esc(MAP.name)+'<small>'+esc(MAP.side.toUpperCase())+'</small>'}
function loop(){
 requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.05);
 try{
  /* team matches (ranked, classic, custom) never freeze: pause/settings opens on top while the match keeps running */
  const live=MODE.cur==='pause'&&typeof teamLive==='function'&&teamLive();
  if(live){for(const k in K)K[k]=false;spaceHeld=false;mouseL=mouseR=false;TOUCH.mx=TOUCH.my=0;TOUCH.fire=false;TOUCH.aim=false;TOUCH.crouch=false;TOUCH.sprint=false}
  if(MODE.cur==='play'||live){
   updatePlayer(dt);updateEnemies(dt);updateShots(dt);updatePlayerProjectiles(dt);updatePicks(dt);updateStrike(dt);updateDmgNums(dt);MATCH.tick(dt);
   if(hmT>0){hmT-=dt;if(hmT<=0)$('hm').style.opacity=0}
   if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').style.opacity=0}
   if(Math.random()<.06)hudTop();hudBoss();$('hSpr').textContent=P.sprintOn?'Sprint on':'';
  }else if(MODE.cur!=='pause'&&MODE.cur!=='over'&&MAP){
   menuA+=dt*.07;const R=Math.min(MAP.bx,MAP.bz)*.9,x=Math.cos(menuA)*R,z=Math.sin(menuA)*R;
   rig.position.set(x,9,z);rig.rotation.set(0,Math.atan2(x,z),0);pitchO.rotation.x=-.28;
   if(MODE.cur==='menu'||MODE.cur==='login'||MODE.cur==='lb'||MODE.cur==='arm'||MODE.cur==='set'){menuCycleT+=dt;if(menuCycleT>=5){menuCycleT=0;cycleMenuMap()}}
  }
  updateFX(dt);
 }catch(err){console.error(err)}
 if(MAP&&MODE.cur!=='intro')renderer.render(scene,camera);
}
/* intro */
applyQuality();
let introSkip=false,initDone=false,animDone=false,progress=0;
function setLoad(k,t){progress=Math.max(progress,k);$('ibar').style.width=(progress*100)+'%';if(t)$('istat').textContent=t}
function maybeFinishIntro(){if(!(initDone&&(animDone||introSkip))||MODE.cur!=='intro')return;
 MODE.cur='boot';$('intro').classList.remove('on');showMapName();
 if(AUTH.key){afterLogin()}else toLogin();
}
async function boot(){
 setLoad(.1,'Loading the frontier');
 menuIdx=Math.floor(Math.random()*MAPS.length);buildMap(MAPS[menuIdx]);applyQuality();setLoad(.35,'Connecting to the database');
 await AUTH.init();setLoad(.75,AUTH.online?'Database connected':'Ready');
 await AUTH.restore();setLoad(1,'Ready');initDone=true;setTimeout(maybeFinishIntro,250);
}
$('intro').addEventListener('click',()=>{initAudio();introSkip=true;$('studio').classList.remove('on');$('logo').classList.add('show','open');$('iload').classList.add('show');maybeFinishIntro()});
setTimeout(()=>$('studio').classList.add('on'),150);
setTimeout(()=>{if(introSkip)return;$('studio').classList.remove('on')},1500);
setTimeout(()=>{if(introSkip)return;$('logo').classList.add('show');$('iload').classList.add('show')},2000);
setTimeout(()=>{if(introSkip)return;$('logo').classList.add('open');$('intro').classList.add('shake');SFX.intro()},2800);
setTimeout(()=>$('logo').classList.add('glint'),3700);
setTimeout(()=>{animDone=true;maybeFinishIntro()},5200);
boot();loop();
/* installable app: register the service worker (only on the real website, not inside other pages) */
if('serviceWorker' in navigator&&location.protocol==='https:'&&window.top===window)navigator.serviceWorker.register('/sw.js').catch(()=>{});
