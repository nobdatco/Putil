/* Sarhad Siege · match + wave manager. MATCH.mode is 'waves' now; a future 'duel' mode can reuse start/end/record. */
const WAVES=4;
const MATCH={mode:'waves',map:null,wave:0,score:0,cash:0,kills:0,state:'idle',queue:[],spawnT:0,breakT:0,total:0,spawned:0,mid:false,finale:false,
 start(m){Object.assign(this,{map:m,wave:0,score:0,cash:0,kills:0,dmg:0,state:'break',breakT:1.2,queue:[],mid:false,finale:false});
  const back=m.id==='wagah'||m.id==='torkham';resetPlayer(0,back?-m.bz+5:-12,true);AUTH.startMatch();},
 nextWave(){
  this.wave++;const t=Math.min(2,AUTH.save.cleared.length),w=this.wave,q=[],add=(type,n)=>{for(let i=0;i<n;i++)q.push(type)};
  if(w===1){add('brawler',3+t);add('bluebot',1);add('shooter',2+t);add('drone',2)}
  if(w===2){add('brawler',3+t);add('bluebot',2);add('shooter',3+t);add('drone',2);add('spammer',2)}
  if(w===3){add('brawler',3+t);add('bluebot',2);add('shooter',3+t);add('drone',3);add('spammer',2)}
  if(w===4){add('brawler',4+t);add('bluebot',3);add('shooter',4+t);add('drone',4);add('spammer',3)}
  q.sort(()=>Math.random()-.5);
  if(w>1){const d=q.splice(q.indexOf('drone'),1)[0];q.push(d)} // a drone shows up early in every wave
  this.queue=q;this.total=q.length;this.spawned=0;this.spawnT=.5;this.state='fight';this.mid=false;this.finale=false;
  SFX.wave();bigMsg('Wave '+w,['Easy','Medium','Hard','Final wave · everything they have'][w-1]);
  if(w===3)setTimeout(()=>{if(this.state==='fight'&&this.wave===3)this.spawnBoss('titan')},1500);
  if(w===4)setTimeout(()=>{if(this.state==='fight'&&this.wave===4)this.spawnBoss('jayboss')},1500);
  hudTop();
 },
 spawnPoint(type){for(let i=0;i<50;i++){const x=rand(-MAP.bx+3,MAP.bx-3),z=rand(-MAP.bz+3,MAP.bz-3);if(Math.hypot(x-P.pos.x,z-P.pos.z)<(type==='titan'?26:22))continue;if(type!=='drone'&&inSolid(x,z,ETYPE[type].radius+.6))continue;return[x,z]}return[MAP.bx-4,MAP.bz-4]},
 spawn(type){const[x,z]=this.spawnPoint(type);return makeEnemy(type,x,z)},
 spawnBoss(type){this.spawn(type);hudTop()},
 reinforce(x,z){for(const t of['brawler','drone']){let px=clamp(x+rand(-6,6),-MAP.bx+2,MAP.bx-2),pz=clamp(z+rand(-6,6),-MAP.bz+2,MAP.bz-2);if(t!=='drone'&&inSolid(px,pz,.8))[px,pz]=this.spawnPoint(t);makeEnemy(t,px,pz)}feed('Titan called reinforcements')},
 tick(dt){
  if(this.state==='break'){this.breakT-=dt;if(this.breakT<=0)this.nextWave();return}
  if(this.state!=='fight')return;
  this.spawnT-=dt;const regular=ENEMIES.filter(e=>!e.boss).length;
  if(this.queue.length&&this.spawnT<=0&&regular<8){this.spawn(this.queue.pop());this.spawned++;this.spawnT=rand(.7,1.3);hudTop()}
  if(this.wave===2&&!this.mid&&this.spawned>=Math.ceil(this.total/2)){this.mid=true;this.spawnBoss('jugg')}
  if(this.wave===WAVES&&!this.finale&&!this.queue.length&&!ENEMIES.some(e=>!e.boss)){this.finale=true;bigMsg('Final assault','Titan and Juggernaut incoming');setTimeout(()=>{if(this.state==='fight'){this.spawnBoss('titan');this.spawnBoss('jugg')}},1200)}
  const waveDone=!this.queue.length&&!ENEMIES.length&&(this.wave!==2||this.mid)&&(this.wave!==WAVES||this._finaleArrived);
  if(waveDone){
   if(this.wave<WAVES){this.state='break';this.breakT=4;this.score+=250;this.cash+=75;for(const id in P.ammo){const w=W(id);P.ammo[id].res=Math.max(P.ammo[id].res,resMax(w))}bigMsg('Wave cleared','+250 score · +$75 · ammo restocked');hudAmmo();hudTop()}
   else this.finish(true);
  }
 },
 onKill(e,head){this.kills++;healPlayer(['brawler','bluebot','shooter','drone'].includes(e.type)?5:Math.round(rand(20,50)));this.score+=e.T.score+(head?25:0);this.cash+=e.T.cash+(head?5:0);feed('+'+(e.T.score+(head?25:0))+(head?' headshot':'')+(e.boss?' · '+e.T.name+' down':''));hudTop()},
 finish(won){
  if(this.state==='done')return;this.state='done';
  if(won){this.score+=1000;this.cash+=300;SFX.wave()}
  const rec=AUTH.recordMatch({score:this.score,kills:this.kills,cash:this.cash,dmg:this.dmg,won,map:this.map.id});
  const msg=(won?this.map.name+' is secured. ':'Taken down on wave '+this.wave+' at '+this.map.name+'. ')+'Score '+this.score+' · '+this.kills+' kills · +$'+this.cash+(rec.newBest?' · New personal best!':'');
  setTimeout(()=>endScreen(won?'Border secured':'You were taken down',msg,won?'Next border':'Try again',won),won?1600:200);
 },
 quit(){if(this.state==='fight'||this.state==='break'){this.state='done';AUTH.recordMatch({score:this.score,kills:this.kills,cash:this.cash,dmg:this.dmg,won:false,map:this.map.id})}}
};
// the finale only counts once its bosses have actually spawned
const _spawnBoss=MATCH.spawnBoss.bind(MATCH);MATCH.spawnBoss=function(t){_spawnBoss(t);if(this.wave===WAVES&&this.finale)this._finaleArrived=true};
const _nw=MATCH.nextWave.bind(MATCH);MATCH.nextWave=function(){this._finaleArrived=false;_nw()};
function playerDown(){MATCH.finish(false)}
function pickMap(){let pool=MAPS.filter(m=>!AUTH.save.cleared.includes(m.id));if(!pool.length){AUTH.save.cleared=[];pool=MAPS.slice()}if(MATCH.map&&pool.length>1)pool=pool.filter(m=>m!==MATCH.map);return pick(pool)}
