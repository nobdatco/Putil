/* Jay Bohol · Team duels: 1v1, 2v2, 3v3, 4v4 and 5v5 against computer bots.
   You always play on the blue team. Every empty slot, on both teams, is filled by a computer bot.
   Two modes:
     Elimination      rounds, no respawns, last team standing takes the round, first team to 3 rounds wins.
     Team Deathmatch  everyone respawns after 3 seconds, first team to the kill target (or most kills after 5 minutes) wins.
   Everything runs in your own browser. The online 1v1 against a real player stays in duel.js and is not touched.
   When you are signed in online, a finished match is sent to the Duels leaderboard (see supabase/team_duel.sql). */
'use strict';
const TEAM_ROUNDS=3,TEAM_COUNT=3,TEAM_ROUND_TIME=90,TEAM_TDM_TIME=300,TEAM_RESPAWN=3,TEAM_BOT_HP=120,TEAM_PAUSE=3;
const TEAM_NAMES=['Rex','Nova','Ghost','Viper','Hawk','Raven','Blaze','Echo','Storm','Fang','Onyx','Lynx'];
ETYPE.tally={name:'Ally',hp:TEAM_BOT_HP,score:0,cash:0,body:0x2e4a66,trim:0x1b2c3d,visor:0x50e0ff,scale:1,speed:5.4,radius:.45};
ETYPE.tbot={name:'Bot',hp:TEAM_BOT_HP,score:0,cash:0,body:0x6a2a2a,trim:0x3d1717,visor:0xff6a4a,scale:1,speed:5.4,radius:.45};
const TEAM_ME={me:true};  /* stands for the human player when a bot picks a target */

const TEAM={
 active:false,size:3,mode:'elim',id:null,state:'idle',round:0,win:{A:0,B:0},kills:{A:0,B:0},target:0,me:{k:0,d:0},meDead:false,
 A:[],B:[],all:[],timers:[],lockAt:null,clock:0,cnt:0,pause:0,reported:false,hudT:0,lastHit:null,lastEnded:false,sel:{n:3,m:'elim',map:'any'},
 later(f,ms){const t=setTimeout(()=>{this.timers=this.timers.filter(x=>x!==t);f()},ms);this.timers.push(t);return t},

 /* ---------- lobby (the Team match panel on the Duels screen) ---------- */
 pref(){try{return JSON.parse(localStorage.getItem('ss_tduel')||'{}')}catch(e){return{}}},
 lobby(){
  const p=this.pref(),n=+p.n,ok=[1,2,3,4,5].includes(n)?n:3;
  this.sel={n:ok,m:p.m==='tdm'?'tdm':'elim',map:'any'};
  $('tMap').innerHTML='<option value="any">Random map</option>'+MAPS.map(m=>'<option value="'+m.id+'">'+esc(m.name)+'</option>').join('');
  $('tMap').value=MAPS.some(m=>m.id===p.map)?p.map:'any';this.sel.map=$('tMap').value;
  this.paint();
 },
 paint(){
  document.querySelectorAll('#tSize button').forEach(b=>b.classList.toggle('on',+b.dataset.n===this.sel.n));
  document.querySelectorAll('#tMode button').forEach(b=>b.classList.toggle('on',b.dataset.m===this.sel.m));
  const n=this.sel.n,t=n+'v'+n,you=n>1?'You and '+(n-1)+' bot'+(n>2?'s':'')+' vs '+n+' bots. ':'You vs 1 bot. ';
  const rule=this.sel.m==='elim'?'Elimination: no respawns, first team to '+TEAM_ROUNDS+' rounds wins.':'Team Deathmatch: respawn after '+TEAM_RESPAWN+' seconds, first team to '+this.killTarget(n)+' kills wins.';
  $('tNote').textContent=you+rule+(AUTH.kind==='online'?' Wins and losses count on the Duels leaderboard.':' Sign in with an online account to count wins and losses on the leaderboard.');
  $('tGo').textContent='Start '+t+' '+(this.sel.m==='elim'?'Elimination':'Team Deathmatch');
 },
 killTarget(n){return 10+5*n},
 savePref(){try{localStorage.setItem('ss_tduel',JSON.stringify({n:this.sel.n,m:this.sel.m,map:this.sel.map}))}catch(e){}},

 /* ---------- start ---------- */
 start(){
  if(this.active||DUEL.active||DUEL.voting)return;
  const s=AUTH.save,pri=$('dPri').value,sec=$('dSec').value;
  this.size=this.sel.n;this.mode=this.sel.m;this.savePref();
  const m=this.sel.map==='any'?pick(MAPS):(MAPS.find(x=>x.id===this.sel.map)||pick(MAPS));
  loadout={pri:s.owned.includes(pri)?pri:'ar',sec:s.owned.includes(sec)?sec:'pistol'};
  this.active=true;this.state='load';this.reported=false;this.lastEnded=false;this.id=(crypto.randomUUID?crypto.randomUUID():'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
  document.body.classList.add('inteam');
  const nm=this.mode==='elim'?'Elimination':'Team Deathmatch';
  loading(m.name,this.size+'v'+this.size+' · '+nm,[nm+(this.mode==='elim'?': one life per round.':': you respawn after a few seconds.'),'Your teammates and your enemies are computer bots.','Headshots count here too.'],1400,()=>{clearActors();buildMap(m);applyQuality()},()=>{
   MATCH.mode='team';MATCH.map=m;MATCH.state='duel';MATCH.score=0;MATCH.cash=0;MATCH.kills=0;MATCH.dmg=0;
   STRIKE.cd=0;if(STRIKE.active){scene.remove(STRIKE.active.g);STRIKE.active=null}bossSig='';$('boss').innerHTML='';
   this.setup();MODE.cur='play';show('hud');if(!SETTINGS.touch)tryLock();this.begin();
  });
  if(AUTH.kind==='online'&&AUTH.sb)AUTH.sb.rpc('team_duel_open',{p_match:this.id,p_size:this.size,p_mode:this.mode}).then(r=>{if(r&&r.error)console.warn('team_duel_open',r.error.message)},()=>{});
 },
 setup(){
  const names=TEAM_NAMES.slice().sort(()=>Math.random()-.5);this.A=[];this.B=[];this.me={k:0,d:0};this.win={A:0,B:0};this.kills={A:0,B:0};this.target=this.killTarget(this.size);
  this.meName=AUTH.name||'You';
  for(let i=0;i<this.size-1;i++)this.A.push(this.makeBot('A','Bot '+names.pop()));
  for(let i=0;i<this.size;i++)this.B.push(this.makeBot('B','Bot '+names.pop()));
  this.all=this.A.concat(this.B);
 },
 nameTag(text,col){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='600 34px Inter,sans-serif';x.textAlign='center';x.lineWidth=6;x.strokeStyle='rgba(0,0,0,.75)';x.strokeText(text,128,44);x.fillStyle=col;x.fillText(text,128,44);
  const t=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));t.scale.set(1.6,.4,1);t.position.y=2.45;t.renderOrder=5;return t},
 makeBot(team,name){
  const e=makeEnemy(team==='A'?'tally':'tbot',0,0);
  e.tbot=true;e.team=team;e.name=name;e.hp=e.max=TEAM_BOT_HP;e.k=0;e.d=0;e.los=false;e.tg=null;e.strafe=Math.random()<.5?-1:1;e.strT=rand(1,2.5);e.burst=0;
  e.gun=gunIn(e.arms[1],.8);e.arms[1].rotation.x=-1.45;e.arms[0].rotation.x=-1.2;e.arms[0].rotation.z=-.45;
  e.g.add(this.nameTag(name,team==='A'?'#9fdcff':'#ffb48a'));
  if(team==='A'){const i=ENEMIES.indexOf(e);if(i>=0)ENEMIES.splice(i,1);rebuildTargets()} /* teammates are never targets for my weapons */
  return e;
 },
 begin(){this.round=0;this.startRound()},
 spawnPos(team,slot,n){const z=(team==='A'?-1:1)*Math.min(MAP.bz-6,24),x=(slot-(n-1)/2)*3.2;return freeSpot(x,z,0,1.75)},
 putBot(e,slot){const[x,z]=this.spawnPos(e.team,slot,this.size);e.g.position.set(x,0,z);e.vel.set(0,0,0);e.alive=true;e.hp=e.max;e.g.visible=true;e.cd=rand(.8,1.6);e.think=0;e.detour=0;e.burn=0;e.tg=null;e.los=false;
  e.yaw=e.team==='A'?0:Math.PI;e.g.rotation.y=e.yaw;if(e.team==='B'&&!ENEMIES.includes(e)){ENEMIES.push(e);rebuildTargets()}},
 placeAll(){
  const n=this.size,mi=Math.floor((n-1)/2),[mx,mz]=this.spawnPos('A',mi,n);
  resetPlayer(mx,mz,true);this.lockAt=[mx,mz];mouseL=false;hudHp();hudAmmo();
  let slot=0;for(const e of this.A){if(slot===mi)slot++;this.putBot(e,slot++)}
  this.B.forEach((e,i)=>this.putBot(e,i));
 },
 startRound(){
  this.round++;this.state='count';this.cnt=TEAM_COUNT;this.meDead=false;this.lastHit=null;
  if(this.mode==='elim')this.clock=TEAM_ROUND_TIME;else if(this.round===1)this.clock=TEAM_TDM_TIME;
  this.placeAll();
  if(this.mode==='elim')bigMsg('Round '+this.round,'You '+this.win.A+' · Enemy '+this.win.B+' · first to '+TEAM_ROUNDS);
  else bigMsg('Team Deathmatch','First to '+this.target+' kills');
  SFX.wave();this.hud();
 },

 /* ---------- every frame (called from updateEnemies, so it only runs while playing) ---------- */
 tick(dt){
  if(!this.active)return;
  for(const e of this.A){if(e.alive){e.t+=dt;e.think-=dt;e.cd-=dt;e.hurt-=dt;e.detour-=dt}this.think(e,dt)} /* teammates; enemy bots are driven by updateEnemies */
  if(this.state==='count'){const was=Math.ceil(this.cnt);this.cnt-=dt;if(this.cnt<=0){this.state='fight';this.lockAt=null;feed('Fight!');SFX.siren()}else if(Math.ceil(this.cnt)!==was)SFX.click()}
  else if(this.state==='fight'){this.clock-=dt;if(this.clock<=0)this.timeUp()}
  else if(this.state==='round'){this.pause-=dt;if(this.pause<=0){if(this.win.A>=TEAM_ROUNDS)this.finish('A');else if(this.win.B>=TEAM_ROUNDS)this.finish('B');else this.startRound()}}
  this.hudT-=dt;if(this.hudT<=0){this.hudT=.25;this.hud()}
 },

 /* ---------- bot brain ---------- */
 think(e,dt){
  if(!e.alive)return;
  if(this.state!=='fight'){e.walk=0;e.vel.multiplyScalar(Math.max(0,1-dt*8));animateLegs(e,dt);return}
  const p=e.g.position;
  if(e.think<=0){e.think=.25+Math.random()*.15;e.tg=this.pickTarget(e);
   if(e.tg){const q=e.tg===TEAM_ME?P.pos:e.tg.g.position;e.los=hasLOS(new V3(p.x,p.y+1.6,p.z),new V3(q.x,q.y+1.4,q.z))}else e.los=false}
  const tg=e.tg;
  if(!tg||(tg!==TEAM_ME&&!tg.alive)||(tg===TEAM_ME&&this.meDead)){e.tg=null;e.walk=0;animateLegs(e,dt);return}
  const q=tg===TEAM_ME?P.pos:tg.g.position,dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz)||.01;
  e.strT-=dt;if(e.strT<=0){e.strT=rand(1,2.5);e.strafe=Math.random()<.5?-1:1}
  let mx=q.x,mz=q.z,sp=e.T.speed;
  if(e.los&&dist<13){mx=p.x-dx/dist*8;mz=p.z-dz/dist*8;sp*=.8}                 /* too close: back off */
  else if(e.los&&dist<26){mx=p.x+(-dz/dist)*e.strafe*8;mz=p.z+(dx/dist)*e.strafe*8;sp*=.7} /* good range: strafe */
  for(const o of this.all){if(o===e||!o.alive)continue;const ox=p.x-o.g.position.x,oz=p.z-o.g.position.z,od=Math.hypot(ox,oz);if(od<1.8&&od>.01){mx+=ox/od*3;mz+=oz/od*3}} /* do not stack on other bots */
  steer(e,mx,mz,sp,dt);faceTo(e,q.x,q.z,dt,9);animateLegs(e,dt);
  if(e.los&&dist<58&&e.cd<=0){e.burst++;e.cd=rand(.45,.8);if(e.burst>=4){e.burst=0;e.cd=rand(1,1.6)}this.botShoot(e,tg,dist)}
 },
 pickTarget(e){
  const p=e.g.position,list=[];
  if(e.team==='B'){if(!this.meDead)list.push(TEAM_ME);for(const a of this.A)if(a.alive)list.push(a)}else for(const b of this.B)if(b.alive)list.push(b);
  let best=null,bd=1e9;for(const c of list){const q=c===TEAM_ME?P.pos:c.g.position,d=Math.hypot(q.x-p.x,q.z-p.z);if(d<bd){bd=d;best=c}}
  return best;
 },
 botShoot(e,tg,dist){
  const p=e.g.position,from=new V3(p.x,p.y+1.45,p.z),me=tg===TEAM_ME,q=me?P.pos:tg.g.position;
  const head=Math.random()<.12,end=new V3(q.x,q.y+(head?1.65:1.0),q.z);
  const hit=Math.random()<clamp(.5-dist/90,.15,.4);
  if(!hit){end.x+=rand(-1.4,1.4);end.y+=rand(-.5,.6);end.z+=rand(-1.4,1.4)}
  tracer(from.clone().addScaledVector(end.clone().sub(from).normalize(),.7),end,e.team==='A'?0x7fe0ff:0xff9a5a);
  if(me||dist<40)SFX.eshot();
  if(!hit)return;
  const d=(9+Math.random()*3)*(head?1.8:1);
  if(me){this.lastHit=e;hurtPlayer(d,p)}else this.damageBot(tg,d,e);
 },
 damageBot(e,d,src){
  if(!e.alive||this.state!=='fight')return;e.hp-=d;e.hurt=.1;e.wasHit=true;if(e.hp<=0)this.botDied(e,src);
 },
 botDied(e,src){
  e.alive=false;e.g.visible=false;const p=e.g.position.clone();p.y+=1;debris(p,e.T.body,8);spark(p,0x50e0ff,5);
  const i=ENEMIES.indexOf(e);if(i>=0){ENEMIES.splice(i,1);rebuildTargets()}
  e.d++;const mine=src==='me';let killer=null;
  if(mine){this.me.k++;MATCH.kills++;killer=this.meName;this.kills.A++;SFX.kill()}
  else if(src&&src.tbot){src.k++;killer=src.name;this.kills[src.team]++}
  if(killer)feed(killer+' ▸ '+e.name);
  if(this.mode==='tdm')this.later(()=>this.respawnBot(e),TEAM_RESPAWN*1000);
  this.hud();this.checkEnd();
 },
 respawnBot(e){if(!this.active||this.state!=='fight'||e.alive)return;this.putBot(e,Math.floor(Math.random()*this.size))},
 /* the player went down (hooked into playerDown) */
 meDied(){
  if(!this.active)return;
  if(this.state!=='fight'||this.meDead){P.hp=Math.max(P.hp,1);hudHp();return}
  this.meDead=true;this.me.d++;const k=this.lastHit;
  if(k&&k.tbot){k.k++;this.kills.B++;feed(k.name+' ▸ '+this.meName)}
  this.lockAt=[P.pos.x,P.pos.z];mouseL=false;
  if(this.mode==='tdm'){bigMsg('You were eliminated','Respawning in '+TEAM_RESPAWN+' seconds');this.later(()=>this.respawnMe(),TEAM_RESPAWN*1000)}
  else bigMsg('You were eliminated','Your team plays on until the round ends');
  this.hud();this.checkEnd();
 },
 respawnMe(){
  if(!this.active||this.state!=='fight'||!this.meDead)return;
  const[x,z]=this.spawnPos('A',Math.floor(Math.random()*this.size),this.size);resetPlayer(x,z,true);this.meDead=false;this.lockAt=null;hudHp();hudAmmo();feed('Respawned');
 },

 /* ---------- rules ---------- */
 alive(t){return t==='A'?(this.meDead?0:1)+this.A.filter(e=>e.alive).length:this.B.filter(e=>e.alive).length},
 hpLeft(t){const f=e=>e.alive?Math.max(0,e.hp)/e.max:0;return t==='A'?(this.meDead?0:Math.max(0,P.hp)/P.maxHp)+this.A.reduce((s,e)=>s+f(e),0):this.B.reduce((s,e)=>s+f(e),0)},
 checkEnd(){
  if(this.state!=='fight')return;
  if(this.mode==='tdm'){if(this.kills.A>=this.target)this.finish('A');else if(this.kills.B>=this.target)this.finish('B');return}
  const a=this.alive('A'),b=this.alive('B');if(a>0&&b>0)return;
  this.roundEnd(a>0?'A':b>0?'B':null);
 },
 roundEnd(w,why){
  if(this.state!=='fight')return;this.state='round';this.pause=TEAM_PAUSE;this.lockAt=[P.pos.x,P.pos.z];if(w)this.win[w]++;
  const tm=why==='time'?'Time up · ':'';
  bigMsg(tm+(w==='A'?'Your team took the round':w==='B'?'The enemy team took the round':'Round drawn'),'You '+this.win.A+' · Enemy '+this.win.B);
  if(w==='A')SFX.wave();this.hud();
 },
 timeUp(){
  if(this.state!=='fight')return;
  if(this.mode==='tdm'){this.finish(this.kills.A>this.kills.B?'A':this.kills.B>this.kills.A?'B':null,'time');return}
  const a=this.alive('A'),b=this.alive('B');let w=a>b?'A':b>a?'B':null;
  if(!w){const ha=this.hpLeft('A'),hb=this.hpLeft('B');w=ha>hb+.01?'A':hb>ha+.01?'B':null}
  this.roundEnd(w,'time');
 },
 finish(w,why){
  if(this.state==='done')return;this.state='done';this.lockAt=[P.pos.x,P.pos.z];
  const won=w==='A';if(w)this.report(won?'win':'loss');
  const sc=this.mode==='elim'?this.win.A+' to '+this.win.B+' in rounds':this.kills.A+' to '+this.kills.B+' in kills';
  const msg=(w===null?'The match ended in a draw, '+sc+'.':won?'Your team won, '+sc+'.':'The enemy team won, '+sc+'.')+' You: '+this.me.k+' kills, '+this.me.d+' deaths.'+(w&&AUTH.kind==='online'?' Counted on the Duels leaderboard.':'');
  const board=this.board();
  bigMsg(w===null?'Draw':won?'Victory':'Defeat','');
  this.later(()=>{this.teardown();endScreen(w===null?'Draw':won?'Victory':'Defeat',msg,'Play again',false);
   $('oDuel').innerHTML=board;$('oDuel').hidden=false;$('over').classList.toggle('dwin',won);$('over').classList.toggle('dlose',w==='B');TEAM.lastEnded=true},1700);
 },
 board(){
  const row=(n,k,d,me)=>'<tr'+(me?' class="me"':'')+'><td>'+esc(n)+'</td><td>'+k+'</td><td>'+d+'</td></tr>';
  const A=[[this.meName,this.me.k,this.me.d,1],...this.A.map(e=>[e.name,e.k,e.d,0])].sort((a,b)=>b[1]-a[1]);
  const B=this.B.map(e=>[e.name,e.k,e.d,0]).sort((a,b)=>b[1]-a[1]);
  const tb=(t,cls,r)=>'<div class="tcol '+cls+'"><h4>'+t+'</h4><table><thead><tr><th>Player</th><th>K</th><th>D</th></tr></thead><tbody>'+r.map(x=>row(...x)).join('')+'</tbody></table></div>';
  return '<div class="tsb">'+tb('Your team','me',A)+tb('Enemy team','op',B)+'</div>';
 },
 report(res){
  if(this.reported)return;this.reported=true;
  if(AUTH.kind!=='online'||!AUTH.sb)return;
  AUTH.sb.rpc('record_team_duel',{p_match:this.id,p_result:res,p_kills:Math.min(this.me.k,60),p_deaths:Math.min(this.me.d,30)}).then(r=>{if(r&&r.error)console.warn('record_team_duel',r.error.message);LB_ROWS=null},e=>console.warn(e));
 },
 quit(){ /* leaving a match that is still being decided counts as a loss */
  if(!this.active)return;if(this.state!=='done'&&this.state!=='load'){this.state='done';this.report('loss')}this.teardown();
 },
 teardown(){
  this.active=false;this.state='idle';for(const t of this.timers)clearTimeout(t);this.timers=[];this.lockAt=null;
  for(const e of this.A.concat(this.B)){e.alive=false;scene.remove(e.g);const i=ENEMIES.indexOf(e);if(i>=0)ENEMIES.splice(i,1)}
  this.A=[];this.B=[];this.all=[];rebuildTargets();
  document.body.classList.remove('inteam');MATCH.mode='waves';if(MATCH.state==='duel')MATCH.state='done';$('boss').innerHTML='';bossSig='';$('tbar').innerHTML='';
 },

 /* ---------- HUD ---------- */
 hud(){
  if(!this.active||!MATCH.map)return;
  const nm=this.mode==='elim'?'Elimination':'Team Deathmatch';
  $('hMap').textContent=MATCH.map.name+' · '+this.size+'v'+this.size;
  $('hWave').textContent=this.state==='count'?'Starting in '+Math.ceil(this.cnt):this.mode==='elim'?'Round '+this.round+' · first to '+TEAM_ROUNDS:'First to '+this.target+' kills';
  $('hScore').textContent='K '+this.me.k+' · D '+this.me.d;$('hCashN').textContent=nm;
  const t=this.state==='count'?(this.mode==='elim'?TEAM_ROUND_TIME:Math.ceil(this.clock)):Math.max(0,Math.ceil(this.clock)),sa=this.mode==='elim'?this.win.A:this.kills.A,sb=this.mode==='elim'?this.win.B:this.kills.B;
  const subA=this.mode==='elim'?this.alive('A')+' alive':'kills',subB=this.mode==='elim'?this.alive('B')+' alive':'kills';
  $('tbar').innerHTML='<div class="tside me"><b>'+sa+'</b><small>'+subA+'</small></div><div class="tmid"><div class="tm'+(this.state==='fight'&&t<=10?' low':'')+'">'+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'</div><div class="rd">'+(this.mode==='elim'?'Round '+this.round:'Deathmatch')+'</div></div><div class="tside op"><b>'+sb+'</b><small>'+subB+'</small></div>';
 },
};

/* ---------- hooks into the existing game (they only change behaviour while a team match runs) ---------- */
AI.tbot=AI.tally=(e,dt)=>TEAM.think(e,dt);
{const _dmg=damageEnemy;damageEnemy=function(e,d,head){
  if(e&&e.tbot){if(!TEAM.active||e.team==='A'||!e.alive)return false;dmgNum(e,d,head);MATCH.dmg=(MATCH.dmg||0)+d;TEAM.damageBot(e,d,'me');return !e.alive}
  return _dmg(e,d,head)}}
{const _ue=updateEnemies;updateEnemies=function(dt){_ue(dt);if(TEAM.active)TEAM.tick(dt)}}
{const _so=shootOnce;shootOnce=function(w){if(TEAM.active&&(TEAM.meDead||TEAM.lockAt))return false;return _so(w)}}
{const _pd=playerDown;playerDown=function(){if(MATCH.mode==='team'){TEAM.meDied();return}_pd()}}
{const _ht=hudTop;hudTop=function(){if(MATCH.mode==='team'){TEAM.hud();return}_ht()}}
{const _ba=buyAmmo;buyAmmo=function(){if(MATCH.mode==='team'){feed('No shop in team duels: ammo refills when you respawn');return}_ba()}}
{const _ds=droneStrike;droneStrike=function(){if(MATCH.mode==='team'){feed('Drone Strike is off in team duels');return}_ds()}}
{const _us=updateStrike;updateStrike=function(dt){_us(dt);if(MATCH.mode==='team'){$('hStrike').style.display='none';$('tStrike').style.display='none'}}}
{const _ha=hudAmmo;hudAmmo=function(){_ha();if(MATCH.mode==='team'&&/buy|B /i.test($('hRl').textContent))$('hRl').textContent='Out of spare ammo until you respawn'}}
{const _rp=renderPauseInfo;renderPauseInfo=function(){if(MATCH.mode!=='team'){return _rp()}$('pInfo').textContent=TEAM.size+'v'+TEAM.size+' '+(TEAM.mode==='elim'?'Elimination · you '+TEAM.win.A+' - '+TEAM.win.B+' enemy rounds':'Team Deathmatch · you '+TEAM.kills.A+' - '+TEAM.kills.B+' enemy kills')+' · the match is paused';$('pAmmo').hidden=true}}
{const _q=MATCH.quit.bind(MATCH);MATCH.quit=function(){if(TEAM.active){TEAM.quit();return}_q()}}
/* stand still during the countdown and while down in Elimination */
{const _upd=updatePlayer;updatePlayer=function(dt){_upd(dt);const L=TEAM.lockAt;if(TEAM.active&&L){P.pos.x=L[0];P.pos.z=L[1];P.vel.set(0,0,0);rig.position.x=L[0];rig.position.z=L[1]}}}
/* end screen: "Play again" goes back to the Duels screen */
{const _n=$('oNext').onclick;$('oNext').onclick=function(){if(TEAM.lastEnded){TEAM.lastEnded=false;clearActors();DUEL.open();return}_n()}}
{const _m=$('oMenu').onclick;$('oMenu').onclick=function(){TEAM.lastEnded=false;_m()}}

/* ---------- lobby wiring ---------- */
{const _open=DUEL.open.bind(DUEL);DUEL.open=function(){_open();TEAM.lobby()}}
$('tSize').addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(!b)return;TEAM.sel.n=+b.dataset.n;TEAM.paint();SFX.click()});
$('tMode').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b)return;TEAM.sel.m=b.dataset.m;TEAM.paint();SFX.click()});
$('tMap').addEventListener('change',()=>{TEAM.sel.map=$('tMap').value});
$('tGo').onclick=()=>{initAudio();TEAM.start()};
addEventListener('pagehide',()=>{if(TEAM.active&&TEAM.state!=='done'&&TEAM.state!=='load')TEAM.report('loss')});
