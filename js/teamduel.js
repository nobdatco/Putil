/* Combat Arena · team matches (1v1 to 5v5). One engine for Ranked 5v5, Classic, Training and Custom Match.
   A match has a roster: real players and AI players. Every AI player has a name, a face, a team and a difficulty.
   The host (always you when playing alone) runs the AI. When real players are in the match, the other players' games
   mirror the AI from the host's messages (see js/netmatch.js), and if a real player leaves the AI takes over their slot.
   Modes:  Elimination = rounds, no respawns, first team to 3 rounds.   Team Deathmatch = respawns, first to the kill target.
   Made by Jay Bohol. */
'use strict';
const TEAM_ROUNDS=3,TEAM_COUNT=3,TEAM_ROUND_TIME=90,TEAM_TDM_TIME=300,TEAM_RESPAWN=3,TEAM_BOT_HP=120,TEAM_PAUSE=3;
const TEAM_NAMES=['Rex','Nova','Ghost','Viper','Hawk','Raven','Blaze','Echo','Storm','Fang','Onyx','Lynx'];
ETYPE.tally={name:'Ally',hp:TEAM_BOT_HP,score:0,cash:0,body:0x2e4a66,trim:0x1b2c3d,visor:0x50e0ff,scale:1,speed:5.4,radius:.45};
ETYPE.tbot={name:'Enemy',hp:TEAM_BOT_HP,score:0,cash:0,body:0x6a2a2a,trim:0x3d1717,visor:0xff6a4a,scale:1,speed:5.4,radius:.45};
const TEAM_ME={me:true};  /* stands for the local player when an AI player picks a target */
const KIND_NAME={ranked:'Ranked 5v5',classic:'Classic',training:'Training',custom:'Custom Match'};
const RESULT_NAME={win:'Victory',loss:'Defeat',draw:'Draw'};

const TEAM={
 active:false,cfg:null,kind:'classic',size:3,mode:'elim',id:null,state:'idle',round:0,win:{R:0,B:0},kills:{R:0,B:0},target:0,
 members:[],me:null,myAbs:'R',A:[],B:[],all:[],meDead:false,host:true,net:null,diff:2,D:DIFF[2],
 timers:[],lockAt:null,clock:0,cnt:0,pause:0,reported:false,hudT:0,netT:0,stT:0,lastHit:null,lastEnded:false,rounds:0,fightT:0,
 later(f,ms){const t=setTimeout(()=>{this.timers=this.timers.filter(x=>x!==t);f()},ms);this.timers.push(t);return t},
 mem(r){return this.members.find(m=>m.rid===r)},
 killTarget(n){return 10+5*n},
 rel(m){return m.abs===this.myAbs?'A':'B'},
 other(abs){return abs==='R'?'B':'R'},
 send(k,o){if(this.net)this.net.send(Object.assign({k},o))},

 /* ---------- rosters ---------- */
 mk(o){return Object.assign({rid:'',abs:'R',name:'',face:'',human:false,me:false,uid:null,mmr:MMR_START,k:0,d:0,a:0,dmg:0,alive:true,surv:0,aliveT:0,ent:null,dmgFrom:{}},o)},
 /* you plus (size-1) AI players against size AI players; the names look like players when humanNames is on */
 offlineRoster(size,humanNames){
  const used=new Set([String(AUTH.name||'').toLowerCase()]),nm=()=>humanNames?humanName(used):'Bot '+pick(TEAM_NAMES),R=[];
  R.push({rid:'me',abs:'R',name:AUTH.name||'You',face:typeof myFace==='function'?myFace():'',human:true,me:true,uid:AUTH.uid||null,mmr:RK.mmr});
  for(let i=1;i<size;i++)R.push({rid:'a'+i,abs:'R',name:nm(),face:botFace(),human:false,mmr:RK.mmr});
  for(let i=0;i<size;i++)R.push({rid:'e'+i,abs:'B',name:nm(),face:botFace(),human:false,mmr:RK.mmr});
  return R},

 /* ---------- start ---------- */
 start(cfg){
  if(this.active||DUEL.active||DUEL.voting)return false;
  const m=cfg.mapId?MAPS.find(x=>x.id===cfg.mapId):null,map=m||pick(MAPS);
  this.cfg=cfg;this.kind=cfg.kind||'classic';this.mode=cfg.mode==='tdm'?'tdm':'elim';this.size=cfg.size||5;this.net=cfg.net||null;this.host=cfg.net?cfg.net.isHost():true;
  this.id=cfg.matchId||(crypto.randomUUID?crypto.randomUUID():'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
  this.diff=cfg.diff||2;this.D=DIFF[this.diff]||DIFF[2];
  const R=cfg.roster||this.offlineRoster(this.size,this.kind!=='training');
  this.members=R.map(r=>this.mk(Object.assign({},r,{me:!!r.me||(!!r.uid&&r.uid===AUTH.uid&&!!r.human)})));
  this.me=this.members.find(x=>x.me)||this.members[0];this.me.me=true;this.myAbs=this.me.abs;
  this.rollSkill();
  loadout={pri:AUTH.save.pri,sec:AUTH.save.sec};
  this.active=true;this.state='load';this.reported=false;this.histDone=false;this.lastEnded=false;
  document.body.classList.add('inteam');
  const nmode=this.mode==='elim'?'Elimination':'Team Deathmatch',sz=this.size+'v'+this.size;
  loading(map.name,KIND_NAME[this.kind]+' · '+sz+' · '+nmode,[nmode+(this.mode==='elim'?': one life per round.':': you respawn after a few seconds.'),'Aim for the head. Headshots do more damage.','Stick with your team.'],1400,()=>{clearActors();buildMap(map);applyQuality()},()=>{
   MATCH.mode='team';MATCH.map=map;MATCH.state='duel';MATCH.score=0;MATCH.cash=0;MATCH.kills=0;MATCH.dmg=0;
   STRIKE.cd=0;if(STRIKE.active){scene.remove(STRIKE.active.g);STRIKE.active=null}bossSig='';$('boss').innerHTML='';
   this.setup();MODE.cur='play';show('hud');if(!SETTINGS.touch)tryLock();this.begin();
  });
  if(AUTH.kind==='online'&&AUTH.sb&&(this.kind==='classic'||this.kind==='ranked'))AUTH.sb.rpc(this.kind==='ranked'?'ranked_open':'team_duel_open',this.kind==='ranked'?{p_match:this.id,p_size:this.size}:{p_match:this.id,p_size:this.size,p_mode:this.mode}).then(r=>{if(r&&r.error)console.warn('open',r.error.message)},()=>{});
  return true;
 },
 setup(){
  this.win={R:0,B:0};this.kills={R:0,B:0};this.target=this.killTarget(this.size);this.rounds=0;this.fightT=0;this.A=[];this.B=[];
  for(const m of this.members){if(m.me)continue;const e=this.makeEnt(m);(m.abs===this.myAbs?this.A:this.B).push(e)}
  this.all=this.A.concat(this.B);
 },
 nameTag(text,col){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='600 34px Inter,sans-serif';x.textAlign='center';x.lineWidth=6;x.strokeStyle='rgba(0,0,0,.75)';x.strokeText(text,128,44);x.fillStyle=col;x.fillText(text,128,44);
  const t=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));t.scale.set(1.6,.4,1);t.position.y=2.45;t.renderOrder=5;return t},
 makeEnt(m){
  const rel=this.rel(m),e=makeEnemy(rel==='A'?'tally':'tbot',0,0);
  e.tbot=true;e.team=rel;e.name=m.name;e.m=m;e.rid=m.rid;m.ent=e;e.hp=e.max=TEAM_BOT_HP;e.los=false;e.tg=null;e.strafe=Math.random()<.5?-1:1;e.strT=rand(1,2.5);e.burst=0;e.rt=0;e.net=null;
  e.puppet=!!m.human||!this.host;
  e.gun=gunIn(e.arms[1],.8);e.arms[1].rotation.x=-1.45;e.arms[0].rotation.x=-1.2;e.arms[0].rotation.z=-.45;
  e.g.add(this.nameTag(m.name,rel==='A'?'#9fdcff':'#ffb48a'));
  if(rel==='A'){const i=ENEMIES.indexOf(e);if(i>=0)ENEMIES.splice(i,1);rebuildTargets()} /* teammates are never targets for my weapons */
  return e;
 },
 begin(){this.round=0;
  if(this.host&&!this.net)this.startRound();
  else{this.state='wait';this.placeAll();this.hud();if(this.host)this.later(()=>{if(this.active&&this.state==='wait'&&this.host)this.startRound()},2500)} /* online: give everybody time to load the map */
 },
 slotOf(m){return this.members.filter(x=>x.abs===m.abs).indexOf(m)},
 spawnPos(abs,slot,n){const z=(abs==='R'?-1:1)*Math.min(MAP.bz-6,24),x=(slot-(n-1)/2)*3.2;return freeSpot(x,z,0,1.75)},
 setAlive(m,al){m.alive=al;const e=m.ent;if(!e)return;e.alive=al;e.g.visible=al;
  if(this.rel(m)==='B'){const i=ENEMIES.indexOf(e);if(al&&i<0){ENEMIES.push(e);rebuildTargets()}else if(!al&&i>=0){ENEMIES.splice(i,1);rebuildTargets()}}},
 putBot(m){const e=m.ent,n=this.members.filter(x=>x.abs===m.abs).length,[x,z]=this.spawnPos(m.abs,this.slotOf(m),n);
  e.g.position.set(x,0,z);e.vel.set(0,0,0);e.hp=e.max;e.cd=rand(.8,1.6);e.think=0;e.detour=0;e.burn=0;e.tg=null;e.los=false;e.net=null;
  e.yaw=m.abs==='R'?0:Math.PI;e.g.rotation.y=e.yaw;m.dmgFrom={};e.sl=0;e.slCd=rand(1,3);this.slidePose(e);this.setAlive(m,true)},
 placeAll(){
  const m=this.me,n=this.members.filter(x=>x.abs===m.abs).length,[mx,mz]=this.spawnPos(m.abs,this.slotOf(m),n);
  resetPlayer(mx,mz,m.abs==='R');this.lockAt=[mx,mz];mouseL=false;hudHp();hudAmmo();m.alive=true;m.dmgFrom={};this.meDead=false;
  for(const o of this.members)if(!o.me)this.putBot(o);
 },
 startRound(){
  this.round++;this.state='count';this.cnt=TEAM_COUNT;this.lastHit=null;
  if(this.mode==='elim')this.clock=TEAM_ROUND_TIME;else if(this.round===1)this.clock=TEAM_TDM_TIME;
  this.placeAll();
  if(this.host)this.send('rs',{n:this.round,clock:this.clock});
  this.announceRound();SFX.wave();this.hud();
 },
 announceRound(){
  if(this.mode==='elim')bigMsg('Round '+this.round,'Your team '+this.win[this.myAbs]+' · Enemy '+this.win[this.other(this.myAbs)]+' · first to '+TEAM_ROUNDS);
  else bigMsg('Team Deathmatch','First to '+this.target+' kills')},

 /* ---------- every frame (called from updateEnemies, so it only runs while playing) ---------- */
 tick(dt){
  if(!this.active)return;
  for(const e of this.A){if(e.alive&&!e.puppet){e.t+=dt;e.think-=dt;e.cd-=dt;e.hurt-=dt;e.detour-=dt}this.think(e,dt)} /* teammates; the other team is driven by updateEnemies */
  if(this.state==='count'){const was=Math.ceil(this.cnt);this.cnt-=dt;if(this.cnt<=0){this.state='fight';this.lockAt=null;feed('Fight!');SFX.siren()}else if(Math.ceil(this.cnt)!==was)SFX.click()}
  else if(this.state==='fight'){this.clock-=dt;this.fightT+=dt;if(this.me.alive)this.me.aliveT+=dt;if(this.host&&this.clock<=0)this.timeUp()}
  else if(this.state==='round'&&this.host){this.pause-=dt;if(this.pause<=0){if(this.win.R>=TEAM_ROUNDS)this.finish('R');else if(this.win.B>=TEAM_ROUNDS)this.finish('B');else this.startRound()}}
  if(this.net){this.netT-=dt;if(this.netT<=0){this.netT=.1;this.netOut()}this.stT-=dt;if(this.stT<=0){this.stT=1;if(this.host)this.send('st',{state:this.state,clock:Math.round(this.clock),win:this.win,kills:this.kills,round:this.round})}}
  this.hudT-=dt;if(this.hudT<=0){this.hudT=.25;this.hud()}
 },
 netOut(){
  this.send('s',{r:this.me.rid,x:+P.pos.x.toFixed(2),y:+P.pos.y.toFixed(2),z:+P.pos.z.toFixed(2),yaw:+rig.rotation.y.toFixed(2),hp:Math.round(P.hp),al:this.me.alive?1:0});
  if(this.host){const L=[];for(const m of this.members){if(m.me||m.human||!m.ent)continue;const e=m.ent,p=e.g.position;L.push([m.rid,+p.x.toFixed(2),+p.z.toFixed(2),+e.yaw.toFixed(2),Math.round(e.hp),e.alive?1:0,e.walk>.1?1:0,Math.round(m.dmg),e.sl>0?1:0])}
   if(L.length)this.send('b',{L})}
 },

 /* every AI player gets their own skill. Ranked and Classic: drawn from the table for the rank of the human players. Custom and Training: the level that was picked. */
 rollSkill(){
  const hum=this.members.filter(m=>m.human||m.me),pts=hum.length?hum.reduce((s,m)=>s+(m.me?RK.pts:(m.pts||0)),0)/hum.length:RK.pts;this.refPts=pts;
  for(const m of this.members)if(!m.human&&!m.me)this.skill(m)},
 skill(m){const r=((this.cfg&&this.cfg.roster)||[]).find(x=>x.rid===m.rid);m.lvl=(r&&r.lvl)||(this.kind==='ranked'||this.kind==='classic'?rollDiff(this.refPts||0):(this.diff||2));m.D=DIFF[m.lvl]||this.D},
 /* ---------- AI player brain ---------- */
 think(e,dt){
  if(e.puppet){this.puppetStep(e,dt);return}
  if(!e.alive)return;
  if(this.state!=='fight'){e.walk=0;e.vel.multiplyScalar(Math.max(0,1-dt*8));animateLegs(e,dt);return}
  const p=e.g.position,D=(e.m&&e.m.D)||this.D;
  if(e.think<=0){e.think=D.react*.6+Math.random()*.15;const old=e.tg;e.tg=this.pickTarget(e);if(e.tg&&e.tg!==old)e.rt=D.react+Math.random()*.25;
   if(e.tg){const q=e.tg===TEAM_ME?P.pos:e.tg.g.position;e.los=hasLOS(new V3(p.x,p.y+1.6,p.z),new V3(q.x,q.y+1.4,q.z))}else e.los=false}
  const tg=e.tg;e.rt-=dt;
  if(!tg||(tg!==TEAM_ME&&!tg.alive)||(tg===TEAM_ME&&this.meDead)){e.tg=null;e.walk=0;animateLegs(e,dt);return}
  const q=tg===TEAM_ME?P.pos:tg.g.position,dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz)||.01;
  e.strT-=dt;if(e.strT<=0){e.strT=rand(.8,2.4);e.strafe=Math.random()<.5?-1:1;if(Math.random()<.15)e.strT+=rand(.4,.9)}
  let mx=q.x,mz=q.z,sp=e.T.speed*D.spd;
  if(e.los&&dist<13){mx=p.x-dx/dist*8;mz=p.z-dz/dist*8;sp*=.8}
  else if(e.los&&dist<26){mx=p.x+(-dz/dist)*e.strafe*8;mz=p.z+(dx/dist)*e.strafe*8;sp*=.7}
  /* slide like a player: a short burst of speed in one direction, low to the ground. Better players slide more often. */
  e.slCd=(e.slCd||0)-dt;
  if(e.sl>0){e.sl-=dt;mx=e.slX;mz=e.slZ;sp=e.T.speed*D.spd*(1.3+Math.max(0,e.sl)*1.1)}
  else if(e.slCd<=0&&e.walk>2&&dist>7&&Math.random()<dt*(e.los?.45:.3)*(.5+D.acc*.35)){e.sl=.8;e.slCd=rand(3,6.5);e.slX=mx;e.slZ=mz;if(dist<22)SFX.slide()}
  for(const o of this.all){if(o===e||!o.alive)continue;const ox=p.x-o.g.position.x,oz=p.z-o.g.position.z,od=Math.hypot(ox,oz);if(od<1.8&&od>.01){mx+=ox/od*3;mz+=oz/od*3}}
  steer(e,mx,mz,sp,dt);faceTo(e,q.x,q.z,dt,9);animateLegs(e,dt);this.slidePose(e);
  if(e.los&&dist<58&&e.cd<=0&&e.rt<=0){e.burst++;e.cd=rand(.45,.8)*D.cd;if(e.burst>=4){e.burst=0;e.cd=rand(1,1.6)*D.cd}this.botShoot(e,tg,dist)}
 },
 slidePose(e){const on=e.sl>0,s=e.T.scale||1;e.g.scale.y=s*(on?.62:1);if(on){e.legs[0].rotation.x=-1.25;e.legs[1].rotation.x=-1.25}},
 pickTarget(e){
  const p=e.g.position,list=[];
  if(e.team==='B'){if(!this.meDead)list.push(TEAM_ME);for(const a of this.A)if(a.alive)list.push(a)}else for(const b of this.B)if(b.alive)list.push(b);
  let best=null,bd=1e9;for(const c of list){const q=c===TEAM_ME?P.pos:c.g.position,hum=c===TEAM_ME||(c.m&&c.m.human),crowd=hum?this.all.filter(o=>o!==e&&o.tg===c).length:0,d=Math.hypot(q.x-p.x,q.z-p.z)+Math.max(0,crowd-1)*12;if(d<bd){bd=d;best=c}}
  return best;
 },
 botShoot(e,tg,dist){
  const p=e.g.position,from=new V3(p.x,p.y+1.45,p.z),me=tg===TEAM_ME,q=me?P.pos:tg.g.position,D=(e.m&&e.m.D)||this.D;
  const head=Math.random()<.12,end=new V3(q.x,q.y+(head?1.65:1.0),q.z);
  const hit=Math.random()<clamp((.5-dist/90)*D.acc,.1,.62);
  if(!hit){end.x+=rand(-1.4,1.4);end.y+=rand(-.5,.6);end.z+=rand(-1.4,1.4)}
  tracer(from.clone().addScaledVector(end.clone().sub(from).normalize(),.7),end,e.team==='A'?0x7fe0ff:0xff9a5a);
  if(me||dist<40)SFX.eshot();
  this.send('sh',{r:e.rid,x:+end.x.toFixed(1),y:+end.y.toFixed(1),z:+end.z.toFixed(1)});
  if(!hit)return;
  const d=(9+Math.random()*3)*(head?1.8:1)*D.dmg;
  if(me){this.lastHit=e.m;e.m.dmg+=d;this.hurtMe(d,e.m,p)}
  else if(tg.m.human)this.send('dmg',{to:tg.rid,d,by:e.rid});
  else{e.m.dmg+=d;this.damageBot(tg,d,e.m)}
 },
 hurtMe(d,by,pos){if(by)this.me.dmgFrom[by.rid]=performance.now();hurtPlayer(d,pos)},
 damageBot(e,d,by){ /* host only */
  if(!e.alive||this.state!=='fight')return;e.hp-=d;e.hurt=.1;if(by)e.m.dmgFrom[by.rid]=performance.now();
  if(e.hp<=0)this.kill(e.m,by);
 },
 assists(v,by){const now=performance.now(),a=[];for(const r in v.dmgFrom)if(now-v.dmgFrom[r]<6000&&(!by||r!==by.rid)&&r!==v.rid)a.push(r);return a},
 kill(v,by){ /* the one who owns v (the host for AI players, the player themself for a human) decides it and tells everyone */
  const m={r:v.rid,n:(v.dn||0)+1,by:by?by.rid:null,as:this.assists(v,by)};this.send('dead',m);this.onDead(m);
 },
 onDead(m){
  const v=this.mem(m.r);if(!v)return;const by=m.by?this.mem(m.by):null;
  /* each death has a number, so it is counted exactly once on every phone, even if the 'alive' update of that player arrived first */
  const n=m.n||((v.dn||0)+1);if(n<=(v.dn||0))return;v.dn=n;
  v.d++;this.setAlive(v,false);
  if(v.ent){const p=v.ent.g.position.clone();p.y+=1;debris(p,v.ent.T.body,8);spark(p,0x50e0ff,5)}
  if(by&&by!==v){by.k++;this.kills[by.abs]++;if(by.me){MATCH.kills++;SFX.kill()}}
  for(const r of m.as||[]){const a=this.mem(r);if(a)a.a++}
  feed((by&&by!==v?by.name+' ▸ ':'')+v.name);
  if(this.mode==='tdm'&&this.host&&!v.human&&v.ent)this.later(()=>{if(this.active&&this.state==='fight'&&!v.alive&&!v.human)this.putBot(v)},TEAM_RESPAWN*1000);
  this.hud();if(this.host)this.checkEnd();
 },
 /* the local player went down (hooked into playerDown) */
 meDied(){
  if(!this.active)return;
  if(this.state!=='fight'||this.meDead){P.hp=Math.max(P.hp,1);hudHp();return}
  this.meDead=true;this.lockAt=[P.pos.x,P.pos.z];mouseL=false;
  this.kill(this.me,this.lastHit);
  if(this.mode==='tdm'){bigMsg('You were eliminated','Respawning in '+TEAM_RESPAWN+' seconds');this.later(()=>this.respawnMe(),TEAM_RESPAWN*1000)}
  else bigMsg('You were eliminated','Your team plays on until the round ends');
 },
 respawnMe(){
  if(!this.active||this.state!=='fight'||!this.meDead)return;
  const m=this.me,n=this.members.filter(x=>x.abs===m.abs).length,[x,z]=this.spawnPos(m.abs,Math.floor(Math.random()*n),n);resetPlayer(x,z,m.abs==='R');
  this.meDead=false;this.lockAt=null;m.alive=true;m.dmgFrom={};hudHp();hudAmmo();feed('Respawned');if(this.net)this.netOut();
 },

 /* ---------- rules (the host decides; everyone else follows the host's messages) ---------- */
 alive(abs){return this.members.filter(m=>m.abs===abs&&m.alive).length},
 hpLeft(abs){return this.members.filter(m=>m.abs===abs&&m.alive).reduce((s,m)=>s+(m.me?Math.max(0,P.hp)/P.maxHp:Math.max(0,m.ent.hp)/m.ent.max),0)},
 checkEnd(){
  if(this.state!=='fight')return;
  if(this.mode==='tdm'){if(this.kills.R>=this.target)this.finish('R');else if(this.kills.B>=this.target)this.finish('B');return}
  const a=this.alive('R'),b=this.alive('B');if(a>0&&b>0)return;
  this.roundEnd(a>0?'R':b>0?'B':null);
 },
 roundEnd(w,why){
  if(this.state!=='fight')return;if(w)this.win[w]++;this.rounds++;
  const surv=this.members.filter(m=>m.alive);for(const m of surv)m.surv++;
  this.send('re',{w,why,win:this.win,surv:surv.map(m=>m.rid)});this.applyRoundEnd(w,why);
 },
 applyRoundEnd(w,why){
  this.state='round';this.pause=TEAM_PAUSE;this.lockAt=[P.pos.x,P.pos.z];
  const mine=w===this.myAbs,tm=why==='time'?'Time up · ':'';
  bigMsg(tm+(w===null?'Round drawn':mine?'Your team took the round':'The enemy team took the round'),'Your team '+this.win[this.myAbs]+' · Enemy '+this.win[this.other(this.myAbs)]);
  if(mine)SFX.wave();this.hud();
 },
 timeUp(){
  if(this.state!=='fight')return;
  if(this.mode==='tdm'){this.finish(this.kills.R>this.kills.B?'R':this.kills.B>this.kills.R?'B':null,'time');return}
  const a=this.alive('R'),b=this.alive('B');let w=a>b?'R':b>a?'B':null;
  if(!w){const ha=this.hpLeft('R'),hb=this.hpLeft('B');w=ha>hb+.01?'R':hb>ha+.01?'B':null}
  this.roundEnd(w,'time');
 },
 finish(w,why){
  if(this.state==='done')return;
  const bd={};for(const m of this.members)if(!m.human&&!m.me)bd[m.rid]=Math.round(m.dmg);
  const sb={};for(const m of this.members)sb[m.rid]=[m.k,m.d,m.a];
  this.send('fin',{w,why,win:this.win,kills:this.kills,bd,sb});this.applyFinish(w,why);
 },
 applyFinish(w){
  if(this.state==='done')return;this.state='done';this.lockAt=[P.pos.x,P.pos.z];
  const mine=w===this.myAbs,res=w===null?'draw':mine?'win':'loss';
  this.send('stat',{r:this.me.rid,dmg:Math.round(this.me.dmg)});
  bigMsg(w===null?'Draw':mine?'Victory':'Defeat','');
  this.later(()=>{
   const out=this.results(res);this.teardown();
   endScreen(w===null?'Draw':mine?'Victory':'Defeat',out.msg,'Back to lobby',false);
   $('over').classList.add('tres');$('oDuel').innerHTML=out.html;$('oDuel').hidden=false;$('over').classList.toggle('dwin',mine);$('over').classList.toggle('dlose',w!==null&&!mine);TEAM.lastEnded=true;
  },1900);
 },
 /* the final scoreboard and, in ranked, the rank-point result */
 results(res){
  const my=this.myAbs,all=this.members,mineT=all.filter(m=>m.abs===my),oppT=all.filter(m=>m.abs!==my);
  const sc=this.mode==='elim'?this.win[my]+' to '+this.win[this.other(my)]+' in rounds':this.kills[my]+' to '+this.kills[this.other(my)]+' in kills';
  let msg=(res==='draw'?'The match ended in a draw, ':res==='win'?'Your team won, ':'The enemy team won, ')+sc+'. You: '+this.me.k+' kills, '+this.me.d+' deaths, '+this.me.a+' assists.';
  let extra='';
  const obj=this.mode==='elim'?this.me.surv/Math.max(1,this.rounds):this.me.aliveT/Math.max(1,this.fightT);
  const perf=perfScore(this.me,all,this.kills[my],obj),pl=perfLabel(perf);
  if(this.kind==='ranked'){
   const avg=a=>a.reduce((s,m)=>s+(m.mmr||MMR_START),0)/Math.max(1,a.length);
   const r=RK.apply(res,perf,avg(mineT),avg(oppT));
   msg+=' Rank points '+(r.delta>=0?'+':'')+r.delta+'.';
   const rr=rankFor(RK.pts);
   extra='<div class="rkres"><div>'+rankBadge(RK.pts,1)+'<b>'+esc(rr.name)+'</b></div><div class="rkd '+(r.delta>=0?'up':'dn')+'">'+(r.delta>=0?'+':'')+r.delta+' RP</div><small>'+esc(RESULT_NAME[res])+' '+(RANK_POINTS[res]>=0?'+':'')+RANK_POINTS[res]+' · performance '+pl.n+' '+(pl.b>=0?'+':'')+pl.b+'</small><div class="rkbar"><i style="width:'+Math.round(rr.prog*100)+'%"></i></div></div>';
   this.reportRanked(res,perf,avg(mineT),avg(oppT),false);
  }else{
   if(this.kind==='classic'&&res!=='draw')this.reportClassic(res);
   if(this.kind==='classic'||this.kind==='custom')this.reportHistory(res,false,pl.n);
  }
  return{msg,html:extra+this.board()};
 },
 board(){
  const my=this.myAbs,row=m=>'<tr'+(m.me?' class="me"':'')+'><td>'+esc(m.name)+'</td><td>'+m.k+'</td><td>'+m.d+'</td><td>'+m.a+'</td><td>'+Math.round(m.dmg)+'</td></tr>';
  const tb=(t,cls,list)=>'<div class="tcol '+cls+'"><h4>'+t+'</h4><table><thead><tr><th>Player</th><th>K</th><th>D</th><th>A</th><th>Dmg</th></tr></thead><tbody>'+list.sort((a,b)=>b.k-a.k||b.dmg-a.dmg).map(row).join('')+'</tbody></table></div>';
  return '<div class="tsb">'+tb('Your team','me',this.members.filter(m=>m.abs===my))+tb('Enemy team','op',this.members.filter(m=>m.abs!==my))+'</div>';
 },
 modeName(){return this.mode==='elim'?'Elimination':'Team Deathmatch'},
 reportHistory(res,left,perfName){
  if(this.histDone)return;this.histDone=true;
  if(typeof HIST!=='undefined')HIST.record(this.kind,this.id,res,{map:MATCH.map&&MATCH.map.name,mode:this.modeName(),size:this.size,k:this.me.k,d:this.me.d,a:this.me.a,dmg:this.me.dmg,perf:perfName,left})
 },
 reportRanked(res,perf,tm,om,left){
  if(this.reported)return;this.reported=true;if(AUTH.kind!=='online'||!AUTH.sb)return;
  AUTH.sb.rpc('record_ranked',{p_map:String(MATCH.map&&MATCH.map.name||'').slice(0,40),p_mode:this.modeName(),p_left:!!left,p_match:this.id,p_result:res,p_perf:+perf.toFixed(3),p_team_mmr:Math.round(tm),p_opp_mmr:Math.round(om),p_kills:Math.min(this.me.k,80),p_deaths:Math.min(this.me.d,80),p_assists:Math.min(this.me.a,80),p_damage:Math.min(Math.round(this.me.dmg),20000)})
   .then(r=>{if(r&&r.error){console.warn('record_ranked',r.error.message);return}const d=Array.isArray(r.data)?r.data[0]:r.data;if(d&&typeof d.points==='number'){RK.pts=d.points;RK.mmr=d.mmr;RK.saveLocal();RK.paint();RK.load()}},e=>console.warn(e));
 },
 reportClassic(res){
  if(this.reported)return;this.reported=true;if(AUTH.kind!=='online'||!AUTH.sb)return;
  AUTH.sb.rpc('record_team_duel',{p_match:this.id,p_result:res,p_kills:Math.min(this.me.k,60),p_deaths:Math.min(this.me.d,30)}).then(r=>{if(r&&r.error)console.warn('record_team_duel',r.error.message);LB_ROWS=null},e=>console.warn(e));
 },
 quit(){ /* leaving a team match that is still being decided is a loss and costs rank points, even if your team was winning */
  if(!this.active)return;
  if(this.state!=='done'&&this.state!=='load'){
   this.send('left',{r:this.me.rid});
   if(this.kind==='ranked'){RK.apply('loss',0,RK.mmr,RK.mmr);this.reportRanked('loss',0,RK.mmr,RK.mmr,true)}
   else if(this.kind==='classic'||this.kind==='custom'){if(this.kind==='classic')this.reportClassic('loss');this.reportHistory('loss',true,'Left')}
   this.state='done'}
  this.teardown();
 },
 teardown(){
  const net=this.net;this.active=false;this.state='idle';for(const t of this.timers)clearTimeout(t);this.timers=[];this.lockAt=null;
  for(const e of this.all){e.alive=false;scene.remove(e.g);const i=ENEMIES.indexOf(e);if(i>=0)ENEMIES.splice(i,1)}
  this.A=[];this.B=[];this.all=[];this.net=null;rebuildTargets();
  document.body.classList.remove('inteam');MATCH.mode='waves';if(MATCH.state==='duel')MATCH.state='done';$('boss').innerHTML='';bossSig='';$('tbar').innerHTML='';
  if(net&&net.close)net.close();
 },

 /* ---------- messages from other players (see js/netmatch.js) ---------- */
 onNet(m){
  if(!this.active||!m||this.state==='load')return;
  switch(m.k){
   case 's':{const v=this.mem(m.r);if(!v||v.me||!v.human||!v.ent)break;const e=v.ent;e.net={x:m.x,z:m.z,yaw:m.yaw};e.hp=m.hp;
     if(!!m.al!==v.alive&&this.state==='fight')this.setAlive(v,!!m.al);break}
   case 'b':{if(this.host)break;for(const a of m.L){const v=this.mem(a[0]);if(!v||!v.ent||v.me||v.human)continue;const e=v.ent;e.net={x:a[1],z:a[2],yaw:a[3]};e.hp=a[4];e.walk=a[6]?5:0;v.dmg=a[7];e.sl=a[8]?1:0;
     if(!!a[5]!==v.alive&&this.state==='fight')this.setAlive(v,!!a[5])}break}
   case 'dmg':{if(m.to!==this.me.rid||this.state!=='fight'||this.meDead)break;const by=this.mem(m.by);this.lastHit=by;if(by)by.dmg+=m.d;this.hurtMe(m.d,by,by&&by.ent?by.ent.g.position:P.pos);break}
   case 'hit':{if(!this.host)break;const v=this.mem(m.to);if(v&&v.ent&&v.ent.alive){const by=this.mem(m.by);if(by)by.dmg+=m.d;this.damageBot(v.ent,m.d,by)}break}
   case 'dead':this.onDead(m);break;
   case 'rs':{if(this.host)break;this.round=m.n;this.clock=m.clock;this.state='count';this.cnt=TEAM_COUNT;this.lastHit=null;this.placeAll();this.announceRound();SFX.wave();break}
   case 're':{if(this.host)break;this.win=m.win;this.rounds++;for(const r of m.surv||[]){const v=this.mem(r);if(v)v.surv++}if(this.state==='fight'||this.state==='count')this.applyRoundEnd(m.w,m.why);break}
   case 'fin':{if(this.host)break;this.win=m.win;this.kills=m.kills;for(const r in m.bd||{}){const v=this.mem(r);if(v)v.dmg=m.bd[r]}
    for(const r in m.sb||{}){const v=this.mem(r),x=m.sb[r];if(v&&x){v.k=x[0];v.d=x[1];v.a=x[2]}} /* the host's final scoreboard is what everybody sees */
    this.applyFinish(m.w);break}
   case 'st':{if(this.host)break;this.clock=m.clock;this.win=m.win;this.kills=m.kills;this.round=m.round;if(m.state==='fight'&&(this.state==='wait'||this.state==='count')){this.state='fight';this.lockAt=null}break}
   case 'stat':{const v=this.mem(m.r);if(v&&!v.me)v.dmg=m.dmg;break}
   case 'sh':{const v=this.mem(m.r);if(!v||v.me||!v.ent||!v.alive)break;const p=v.ent.g.position;tracer(new V3(p.x,p.y+1.45,p.z),new V3(m.x,m.y,m.z),this.rel(v)==='A'?0x7fe0ff:0xff9a5a);if(Math.hypot(p.x-P.pos.x,p.z-P.pos.z)<40)SFX.eshot();break}
  }
 },
 /* a real player left: an AI player takes over their slot, name and place */
 takeover(rid){
  const v=this.mem(rid);if(!v||!v.human||v.me)return;v.human=false;this.skill(v);if(v.ent){v.ent.puppet=!this.host;if(this.host){v.ent.cd=1;v.ent.think=0}}
 },
 setHost(b){if(this.host===b)return;this.host=b;for(const m of this.members)if(m.ent&&!m.human)m.ent.puppet=!b;
  if(b&&this.state==='wait')this.startRound()},
 puppetStep(e,dt){
  const n=e.net;if(!e.alive||!n){animateLegs(e,dt);return}
  const p=e.g.position,k=Math.min(1,dt*10),dx=n.x-p.x,dz=n.z-p.z;
  e.walk=Math.hypot(dx,dz)>.04?e.T.speed:0;p.x+=dx*k;p.z+=dz*k;
  let dy=n.yaw-e.yaw;while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;e.yaw+=dy*k;e.g.rotation.y=e.yaw;animateLegs(e,dt);this.slidePose(e);
 },

 /* ---------- HUD ---------- */
 hud(){
  if(!this.active||!MATCH.map||!this.me)return;
  const my=this.myAbs,op=this.other(my),nm=this.mode==='elim'?'Elimination':'Team Deathmatch';
  $('hMap').textContent=MATCH.map.name+' · '+this.size+'v'+this.size;
  $('hWave').textContent=this.state==='count'?'Starting in '+Math.ceil(this.cnt):this.state==='wait'?'Waiting for the host…':this.mode==='elim'?'Round '+this.round+' · first to '+TEAM_ROUNDS:'First to '+this.target+' kills';
  $('hScore').textContent='K '+this.me.k+' · D '+this.me.d+' · A '+this.me.a;$('hCashN').textContent=KIND_NAME[this.kind]+' · '+nm;
  const t=Math.max(0,Math.ceil(this.clock)),sa=this.mode==='elim'?this.win[my]:this.kills[my],sb=this.mode==='elim'?this.win[op]:this.kills[op];
  const subA=this.mode==='elim'?this.alive(my)+' alive':'kills',subB=this.mode==='elim'?this.alive(op)+' alive':'kills';
  $('tbar').innerHTML='<div class="tside me"><b>'+sa+'</b><small>'+subA+'</small></div><div class="tmid"><div class="tm'+(this.state==='fight'&&t<=10?' low':'')+'">'+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'</div><div class="rd">'+(this.mode==='elim'?'Round '+this.round:'Deathmatch')+'</div></div><div class="tside op"><b>'+sb+'</b><small>'+subB+'</small></div>';
 },
};

/* ---------- hooks into the existing game (they only change behaviour while a team match runs) ---------- */
AI.tbot=AI.tally=(e,dt)=>TEAM.think(e,dt);
{const _dmg=damageEnemy;damageEnemy=function(e,d,head){
  if(e&&e.tbot){if(!TEAM.active||e.team==='A'||!e.alive||TEAM.state!=='fight')return false;dmgNum(e,d,head);MATCH.dmg=(MATCH.dmg||0)+d;TEAM.me.dmg+=d;
   if(e.m.human)TEAM.send('dmg',{to:e.rid,d,by:TEAM.me.rid});
   else if(TEAM.host)TEAM.damageBot(e,d,TEAM.me);else TEAM.send('hit',{to:e.rid,d,by:TEAM.me.rid});
   return !e.alive}
  return _dmg(e,d,head)}}
{const _ue=updateEnemies;updateEnemies=function(dt){_ue(dt);if(TEAM.active)TEAM.tick(dt)}}
{const _so=shootOnce;shootOnce=function(w){if(TEAM.active&&(TEAM.meDead||TEAM.lockAt))return false;
  if(TEAM.active&&TEAM.net){try{const cb=camBasis();TEAM.send('sh',{r:TEAM.me.rid,x:+(cb.o.x+cb.f.x*60).toFixed(1),y:+(cb.o.y+cb.f.y*60).toFixed(1),z:+(cb.o.z+cb.f.z*60).toFixed(1)})}catch(e){}}
  return _so(w)}}
{const _pd=playerDown;playerDown=function(){if(MATCH.mode==='team'){TEAM.meDied();return}_pd()}}
{const _ht=hudTop;hudTop=function(){if(MATCH.mode==='team'){TEAM.hud();return}_ht()}}
{const _ba=buyAmmo;buyAmmo=function(){if(MATCH.mode==='team'){feed('No shop in team matches: ammo refills when you respawn');return}_ba()}}
{const _ds=droneStrike;droneStrike=function(){if(MATCH.mode==='team'){feed('Drone Strike is off in team matches');return}_ds()}}
{const _us=updateStrike;updateStrike=function(dt){_us(dt);if(MATCH.mode==='team'){$('hStrike').style.display='none';$('tStrike').style.display='none'}}}
{const _ha=hudAmmo;hudAmmo=function(){_ha();if(MATCH.mode==='team'&&/buy|B /i.test($('hRl').textContent))$('hRl').textContent='Out of spare ammo until you respawn'}}
/* ranked, classic and custom keep running while the pause or settings screen is open; training and waves still stop */
function teamLive(){return MATCH.mode==='team'&&TEAM.active&&TEAM.kind!=='training'&&TEAM.state!=='done'&&TEAM.state!=='load'}
{const _rp=renderPauseInfo;renderPauseInfo=function(){
 const live=teamLive();$('pause').classList.toggle('live',live);$('pQuit').textContent=live?'Leave match (counts as a loss)':'Quit to menu';
 if(MATCH.mode!=='team'){$('pQuit').textContent='Quit to menu';return _rp()}
 $('pInfo').textContent=KIND_NAME[TEAM.kind]+' · '+TEAM.size+'v'+TEAM.size+' '+TEAM.modeName()+(live?' · the match keeps going, you can be hit':' · the match is paused');$('pAmmo').hidden=true}}
/* leaving a live match asks first, because it costs points */
{const _pq=$('pQuit').onclick;$('pQuit').onclick=function(){
 if(teamLive()&&TEAM.kind!=='training'){const msg=TEAM.kind==='ranked'?'Leave this ranked match? It counts as a loss and you lose rank points, even if your team is winning.':'Leave this match? It counts as a loss.';if(!confirm(msg))return}
 _pq()}}
{const _q=MATCH.quit.bind(MATCH);MATCH.quit=function(){if(TEAM.active){TEAM.quit();return}_q()}}
/* stand still during the countdown and while down in Elimination */
{const _upd=updatePlayer;updatePlayer=function(dt){_upd(dt);const L=TEAM.lockAt;if(TEAM.active&&L){P.pos.x=L[0];P.pos.z=L[1];P.vel.set(0,0,0);rig.position.x=L[0];rig.position.z=L[1]}}}
/* end screen: the button goes back to the main menu */
{const _n=$('oNext').onclick;$('oNext').onclick=function(){if(TEAM.lastEnded){TEAM.lastEnded=false;clearActors();toMenu();return}_n()}}
{const _m=$('oMenu').onclick;$('oMenu').onclick=function(){TEAM.lastEnded=false;_m()}}
/* closing the tab or app in a live match is the same as leaving: send the loss with a request that survives the page closing */
addEventListener('pagehide',()=>{
 if(!(TEAM.active&&TEAM.state!=='done'&&TEAM.state!=='load'&&TEAM.id))return;
 const k=TEAM.kind;if(k!=='ranked'&&k!=='classic'&&k!=='custom')return;
 if(TEAM.reported&&k==='ranked')return;
 try{const tok=AUTH._session&&AUTH._session.access_token;if(!tok||AUTH.kind!=='online')return;
  const call=(fn,body)=>fetch(SUPABASE_URL+'/rest/v1/rpc/'+fn,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+tok},body:JSON.stringify(body)});
  const mp=String(MATCH.map&&MATCH.map.name||'').slice(0,40),md=TEAM.modeName();
  if(k==='ranked'){TEAM.reported=true;RK.apply('loss',0,RK.mmr,RK.mmr);call('record_ranked',{p_match:TEAM.id,p_result:'loss',p_perf:0,p_team_mmr:Math.round(RK.mmr),p_opp_mmr:Math.round(RK.mmr),p_kills:Math.min(TEAM.me.k,80),p_deaths:Math.min(TEAM.me.d,80),p_assists:Math.min(TEAM.me.a,80),p_damage:Math.min(Math.round(TEAM.me.dmg),20000),p_map:mp,p_mode:md,p_left:true})}
  else{if(k==='classic'&&!TEAM.reported){TEAM.reported=true;call('record_team_duel',{p_match:TEAM.id,p_result:'loss',p_kills:Math.min(TEAM.me.k,60),p_deaths:Math.min(TEAM.me.d,30)})}
   if(!TEAM.histDone){TEAM.histDone=true;call('record_history',{p_match:TEAM.id,p_kind:k,p_result:'loss',p_map:mp,p_mode:md,p_size:TEAM.size,p_kills:Math.min(TEAM.me.k,80),p_deaths:Math.min(TEAM.me.d,80),p_assists:Math.min(TEAM.me.a,80),p_damage:Math.min(Math.round(TEAM.me.dmg),20000),p_perf:'Left',p_left:true})}}
 }catch(e){}
});

/* any other end screen goes back to the normal narrow panel */
{const _es=endScreen;endScreen=function(){$('over').classList.remove('tres');return _es.apply(this,arguments)}}
