/* Jay Bohol · 1v1 Duel: online, first to 5 kills.
   Matchmaking and the handshake go through Supabase Realtime (a lobby and a room channel).
   Gameplay goes straight between the two browsers (WebRTC data channel), so it costs almost no
   Supabase messages. If the direct link cannot open, the match falls back to Realtime broadcast.
   The other player is an ENEMIES entry (type 'rival', remote:true), so every gun, headshot zone,
   projectile and damage number already works on them. Each player's own browser applies the damage
   it takes and says when it dies; the server only counts a result both sides agree on. */
'use strict';
const DUEL_TO=5,DUEL_ROUND_PAUSE=3,DUEL_COUNT=3,DUEL_ROUND_TIME=90,DUEL_VOTE_TIME=12;
const DUEL_FORMATS={1:'1v1',2:'2v2',3:'3v3',4:'4v4',5:'5v5'};
const DUEL_RULES={elimination:'Team elimination',tdm:'Team deathmatch'};
const MY_DEV=()=>(SETTINGS.touch||COARSE)?'mobile':'pc';
ETYPE.rival={name:'Rival',hp:150,score:0,cash:0,body:0x2e4a66,trim:0x1b2c3d,visor:0x50e0ff,scale:1,speed:0,radius:.45};
// duel and map-vote screens are registered in ui.js before any screen can be shown.

 const DUEL={
 active:false,state:'idle',role:null,id:null,map:null,opp:null,me:{},net:null,round:0,my:0,their:0,
 rival:null,rs:null,lastRx:0,acc:null,bucket:170,bucketT:0,timers:[],lobby:null,room:null,mode:'quick',code:'',teamSize:1,rule:'elimination',
 sendIv:null,reported:false,lockAt:null,
 /* ---------- lobby screen ---------- */
 pref(){try{return JSON.parse(localStorage.getItem('ss_duel')||'{}')}catch(e){return{}}},
 savePref(){try{localStorage.setItem('ss_duel',JSON.stringify({map:$('dMap').value,pri:$('dPri').value,sec:$('dSec').value,teamSize:+$('dFormat').value||1,rule:$('dRule').value||'elimination'}))}catch(e){}},
 formatLabel(){return DUEL_FORMATS[this.teamSize]||'1v1'},
 updateFormatUI(){const n=this.teamSize,rule=DUEL_RULES[this.rule]||DUEL_RULES.elimination;$('dFormatNote').textContent=this.formatLabel()+' · '+(n>1?'bots fill empty team slots · ':'real opponent · ')+rule;const text=n>1?'Looking for a '+this.formatLabel()+' opponent. Empty slots will be filled with computer bots.':'Looking for an opponent…';if(!$('dFind').disabled)this.status(text)},
 open(){
  const s=AUTH.save,p=this.pref();this.teamSize=DUEL_FORMATS[p.teamSize]?+p.teamSize:1;this.rule=DUEL_RULES[p.rule]?p.rule:'elimination';$('dFormat').value=String(this.teamSize);$('dRule').value=this.rule;this.updateFormatUI();const own=slot=>WEAPONS.filter(w=>w.slot===slot&&s.owned.includes(w.id));
  $('dMap').innerHTML='<option value="any">Any map</option>'+MAPS.map(m=>'<option value="'+m.id+'">'+esc(m.name)+'</option>').join('');
  $('dMap').value='any';
  for(const[sel,slot,def]of[['dPri','pri',s.pri],['dSec','sec',s.sec]]){const list=own(slot);$(sel).innerHTML=list.map(w=>'<option value="'+w.id+'">'+esc(w.name)+'</option>').join('');
   const want=p[slot];$(sel).value=list.some(w=>w.id===want)?want:list.some(w=>w.id===def)?def:list[0].id}
  const ok=AUTH.kind==='online';['dFind','dHost','dJoin','dCode'].forEach(i=>$(i).disabled=!ok);
  this.status(ok?'':AUTH.online?'Duels need an online account. Sign out, then sign in with a username and password.':'Duels need the game server, and it could not be reached. Check your internet and reopen the game.');
  $('dCancel').hidden=true;$('dRoom').textContent='';MODE.cur='duel';show('duel');this.updateFormatUI();
 },
 status(t){$('dMsg').textContent=t||''},
 searching(on){['dFind','dHost','dJoin','dCode','dMap','dPri','dSec','dBack'].forEach(i=>$(i).disabled=on);$('dCancel').hidden=!on;if(!on&&AUTH.kind!=='online')['dFind','dHost','dJoin','dCode'].forEach(i=>$(i).disabled=true)},
 myInfo(){const s=AUTH.save,pri=$('dPri').value,sec=$('dSec').value;
  return{uid:AUTH.uid,name:AUTH.name,dev:MY_DEV(),face:myFace(),map:$('dMap').value,pri:s.owned.includes(pri)?pri:'ar',sec:s.owned.includes(sec)?sec:'pistol',teamSize:this.teamSize,rule:this.rule,t:Date.now()}},

 /* quick match: everyone searching sits in one presence list; each browser pairs the list the same way */
 findMatch(){
  if(AUTH.kind!=='online')return;this.teamSize=+$('dFormat').value||1;this.rule=$('dRule').value||'elimination';this.savePref();this.cleanup();this.mode='quick';this.me=this.myInfo();this.searching(true);this.status('Looking for an opponent…');
  const ch=AUTH.sb.channel('ss-duel-lobby',{config:{presence:{key:AUTH.uid}}});this.lobby=ch;
  ch.on('presence',{event:'sync'},()=>this.pairUp());
  ch.subscribe(st=>{if(st==='SUBSCRIBED')ch.track(this.me);else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){this.status('Could not reach the duel server. Try again.');this.cancel(true)}});
 },
 pairUp(){
  if(!this.lobby||this.room)return;const st=this.lobby.presenceState(),list=[];
  for(const k in st){const m=st[k]&&st[k][0];if(m&&m.uid===k)list.push(m)}
  list.sort((a,b)=>a.t-b.t||(a.uid<b.uid?-1:1));
  const others=list.length-1;this.status(others>0?'Looking for an opponent… '+others+' other player'+(others>1?'s':'')+' searching':'Looking for an opponent… nobody else is searching yet');
  const fits=(a,b)=>(a.map==='any'||b.map==='any'||a.map===b.map)&&(a.teamSize||1)===(b.teamSize||1)&&(a.rule||'elimination')===(b.rule||'elimination'),used=new Set();
  for(let i=0;i<list.length;i++){if(used.has(i))continue;for(let j=i+1;j<list.length;j++){if(used.has(j)||!fits(list[i],list[j]))continue;used.add(i);used.add(j);
   const a=list[i],b=list[j];if(a.uid===AUTH.uid||b.uid===AUTH.uid){const o=a.uid===AUTH.uid?b:a;this.paired(o,Math.min(a.t,b.t));return}break}}
 },
 paired(o,t0){
  const lo=AUTH.uid<o.uid?AUTH.uid:o.uid,hi=AUTH.uid<o.uid?o.uid:AUTH.uid,nonce='q'+t0.toString(36);
  let map=this.me.map!=='any'?this.me.map:o.map;if(map==='any'){let h=0;for(const c of lo+hi+nonce)h=(h*31+c.charCodeAt(0))>>>0;map=MAPS[h%MAPS.length].id}
  this.leaveLobby();this.joinRoom(lo+':'+hi+':'+nonce,AUTH.uid===lo?'host':'guest',map,'ss-duel-r-'+lo.slice(0,8)+hi.slice(0,8)+nonce);
 },
 leaveLobby(){if(this.lobby){const c=this.lobby;this.lobby=null;try{c.untrack()}catch(e){}AUTH.sb.removeChannel(c)}},

 /* private room: one player makes a code, the other types it */
 host(){if(AUTH.kind!=='online')return;this.teamSize=+$('dFormat').value||1;this.rule=$('dRule').value||'elimination';this.savePref();this.cleanup();this.mode='code';this.me=this.myInfo();
  const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';this.code=Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>A[b%A.length]).join('');
  if(this.me.map==='any')this.me.map=pick(MAPS).id;this.me.host=1;
  this.searching(true);$('dRoom').textContent=this.code;this.status('Room made. Tell your friend this code: '+this.code+'. Waiting for them to join…');this.codeRoom()},
 join(){if(AUTH.kind!=='online')return;this.teamSize=+$('dFormat').value||1;this.rule=$('dRule').value||'elimination';const c=$('dCode').value.trim().toUpperCase();if(!/^[A-Z0-9]{5}$/.test(c)){this.status('Type the 5-letter room code your friend sees.');return}
  this.savePref();this.cleanup();this.mode='code';this.code=c;this.me=this.myInfo();this.searching(true);this.status('Joining room '+c+'…');this.codeRoom();
  this.later(()=>{if(!this.opp)this.status('Nobody is in room '+c+' yet. Check the code, or wait for your friend to make the room.')},6000)},
 codeRoom(){this.openRoom('ss-duel-c-'+this.code)},

 /* ---------- room: both players meet here, then open the direct link ---------- */
 joinRoom(id,role,map,name){this.id=id;this.role=role;this.map=map;this.openRoom(name);
  this.later(()=>{if(!this.opp&&this.room){this.status('That opponent did not show up. Looking again…');this.closeRoom();this.findMatchAgain()}},9000)},
 findMatchAgain(){const me=this.me;this.leaveLobby();this.mode='quick';this.me=Object.assign({},me,{t:Date.now()});
  const ch=AUTH.sb.channel('ss-duel-lobby',{config:{presence:{key:AUTH.uid}}});this.lobby=ch;ch.on('presence',{event:'sync'},()=>this.pairUp());ch.subscribe(st=>{if(st==='SUBSCRIBED')ch.track(this.me)})},
 openRoom(name){
  const ch=AUTH.sb.channel(name,{config:{presence:{key:AUTH.uid},broadcast:{self:false}}});this.room=ch;
  ch.on('presence',{event:'sync'},()=>this.roomSync());
  ch.on('presence',{event:'leave'},({key})=>{if(this.opp&&key===this.opp.uid&&this.active)this.later(()=>{if(this.active&&this.state!=='done'&&performance.now()-this.lastRx>3000)this.oppLeft()},3500)});
  ch.on('broadcast',{event:'sig'},({payload})=>this.onSig(payload));
  ch.on('broadcast',{event:'g'},({payload})=>{if(this.net&&this.net.kind==='relay')this.rx(payload)});
  ch.subscribe(st=>{if(st==='SUBSCRIBED')ch.track(this.me);else if((st==='CHANNEL_ERROR'||st==='TIMED_OUT')&&!this.active){this.status('Could not reach the duel server. Try again.');this.cancel(true)}});
 },
 roomSync(){
  if(!this.room||this.opp)return;const st=this.room.presenceState(),list=[];for(const k in st){const m=st[k]&&st[k][0];if(m&&m.uid===k)list.push(m)}
  const others=list.filter(m=>m.uid!==AUTH.uid);if(!others.length)return;
  if(this.mode==='code'){
   const host=list.filter(m=>m.host).sort((a,b)=>a.t-b.t)[0];if(!host){return}
   const guest=list.filter(m=>!m.host).sort((a,b)=>a.t-b.t)[0];if(!guest)return;
   if(host.uid!==AUTH.uid&&guest.uid!==AUTH.uid){this.status('Room '+this.code+' is already full.');this.cancel(true);return}
   if(host.uid===guest.uid){this.status('You cannot duel yourself. Use a second account.');this.cancel(true);return}
   const o=host.uid===AUTH.uid?guest:host,lo=AUTH.uid<o.uid?AUTH.uid:o.uid,hi=AUTH.uid<o.uid?o.uid:AUTH.uid;
   this.role=host.uid===AUTH.uid?'host':'guest';this.map=host.map;this.id=lo+':'+hi+':c'+this.code.toLowerCase()+host.t.toString(36);this.opp=o;
  }else{const o=others.find(m=>this.id.includes(m.uid));if(!o)return;this.opp=o}
  const o=this.opp;o.pri=W(o.pri).slot==='pri'?W(o.pri).id:'ar';o.sec=WEAPONS.some(w=>w.id===o.sec&&w.slot==='sec')?o.sec:'pistol';o.name=String(o.name||'Rival').slice(0,16);o.dev=o.dev==='mobile'?'mobile':'pc';o.face=cleanFace(o.face);
  if(!MAPS.some(m=>m.id===this.map))this.map=MAPS[0].id;
  this.status('Opponent found: '+o.name+'. Connecting…');this.connect();
 },

 /* ---------- direct link (WebRTC) with Realtime broadcast as the backup ---------- */
 connect(){
  this.net={kind:'p2p',pc:null,u:null,r:null,open:false,hiIn:false,hiOut:false};
  let pc;try{pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']},{urls:'stun:stun.cloudflare.com:3478'}]})}catch(e){this.useRelay();return}
  this.net.pc=pc;
  pc.onicecandidate=e=>{if(e.candidate)this.sig({k:'ice',c:e.candidate.toJSON()})};
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'&&this.net&&this.net.kind==='p2p'){if(this.active)this.oppLeftSoon();else this.useRelay()}};
  const wire=(dc)=>{dc.onopen=()=>{if(dc.label==='r'){this.net.open=true;this.hello()}};dc.onmessage=e=>{try{this.rx(JSON.parse(e.data))}catch(err){}};if(dc.label==='u')this.net.u=dc;else this.net.r=dc};
  if(this.role==='host'){wire(pc.createDataChannel('u',{ordered:false,maxRetransmits:0}));wire(pc.createDataChannel('r',{ordered:true}));
   pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>this.sig({k:'sdp',d:pc.localDescription.toJSON()})).catch(()=>this.useRelay())}
  else pc.ondatachannel=e=>wire(e.channel);
  this._pend=[];
  this.later(()=>{if(this.net&&!this.net.hiIn&&this.net.kind==='p2p'){this.sig({k:'relay'});this.useRelay()}},8000);
 },
 sig(o){if(this.room)this.room.send({type:'broadcast',event:'sig',payload:Object.assign({to:this.opp&&this.opp.uid,from:AUTH.uid},o)})},
 async onSig(p){if(!p||p.to!==AUTH.uid||!this.opp||p.from!==this.opp.uid)return;
  if(p.k==='relay'){this.useRelay();return}
  const n=this.net;if(!n||n.kind!=='p2p'||!n.pc)return;const pc=n.pc;
  try{
   if(p.k==='sdp'){await pc.setRemoteDescription(p.d);for(const c of this._pend.splice(0))await pc.addIceCandidate(c).catch(()=>{});
    if(p.d.type==='offer'){const a=await pc.createAnswer();await pc.setLocalDescription(a);this.sig({k:'sdp',d:pc.localDescription.toJSON()})}}
   if(p.k==='ice'){if(pc.remoteDescription)await pc.addIceCandidate(p.c).catch(()=>{});else this._pend.push(p.c)}
  }catch(e){console.warn('duel signalling',e)}},
 useRelay(){const n=this.net;if(n&&n.kind==='relay')return;if(n&&n.pc)try{n.pc.close()}catch(e){}
  this.net={kind:'relay',open:true,hiIn:n?n.hiIn:false,hiOut:false};console.info('Duel: direct link not possible, using the server relay');this.hello()},
 /* say hello until the other side answers (a message sent before they were listening is lost) */
 hello(){const n=this.net;if(!n||n.hiOut)return;n.hiOut=true;const go=()=>{if(this.net!==n||n.hiIn||this.active)return;this.tx({t:'hi',v:1},true);this.later(go,700)};go()},
 tx(m,rel){const n=this.net;if(!n||!n.open)return;
  if(n.kind==='p2p'){const dc=rel?n.r:(n.u&&n.u.readyState==='open'?n.u:n.r);if(dc&&dc.readyState==='open')try{dc.send(JSON.stringify(m))}catch(e){}}
  else if(this.room)this.room.send({type:'broadcast',event:'g',payload:m})},
 rx(m){if(!m||typeof m!=='object')return;this.lastRx=performance.now();
  switch(m.t){
   case'hi':if(!m.a)this.tx({t:'hi',v:1,a:1},true);if(!this.net.hiIn){this.net.hiIn=true;this.startVote()}break;
   case'v':if(this.voting&&MAPS.some(x=>x.id===m.m)){this.oppVote=m.m;this.renderVote();this.maybeResolve()}break;
   case'mp':if(this.voting&&this.role==='guest'&&MAPS.some(x=>x.id===m.m))this.reveal(m.m);break;
   case'to':if(this.role==='guest'&&m.r===this.round)this.timeUp(m.w==='draw'?'draw':m.w===this.role);break;
   case's':this.rs=m;if(this.state!=='round')this.syncHp();break;
   case'f':this.remoteShot(m);break;
   case'p':this.remoteProj(m);break;
   case'h':this.inHit(m);break;
   case'k':if(m.r===this.round&&this.state==='fight')this.roundOver(true,!!m.hd);break;
   case'q':this.oppLeft();break;
  }},

 /* ---------- match ---------- */
 /* ---------- map vote: 4 maps, both vote, different picks = 50/50 ---------- */
 startVote(){
  if(this.voting||this.active)return;this.voting=true;this.myVote=null;this.oppVote=null;this.resolved=false;this.lastRx=performance.now();
  this.searching(false);this.status('');$('dRoom').textContent='';
  clearInterval(this.sendIv);this.sendIv=setInterval(()=>this.netTick(),this.net.kind==='p2p'?50:125);
  try{document.exitPointerLock()}catch(e){}
  this.voteEnd=performance.now()+DUEL_VOTE_TIME*1000;MODE.cur='dvote';show('dvote');$('dvote').classList.remove('rolling');
  $('vMe').innerHTML=chip(AUTH.name,MY_DEV(),'me',myFace());$('vOp').innerHTML=chip(this.opp.name,this.opp.dev,'op',this.opp.face);
  $('vMaps').innerHTML=MAPS.map(m=>{const c=x=>'#'+x.toString(16).padStart(6,'0');return '<button class="vmap" data-m="'+m.id+'" style="--sky:'+c(m.sky)+';--gr:'+c(m.ground)+'"><span class="vart"></span><b>'+esc(m.name)+'</b><small>'+esc(m.side)+'</small><span class="vv"></span></button>'}).join('');
  this.renderVote();SFX.wave();
  const t=()=>{if(!this.voting||this.resolved)return;const left=Math.max(0,Math.ceil((this.voteEnd-performance.now())/1000));$('vTime').textContent=left;
   $('vBar').style.width=Math.max(0,(this.voteEnd-performance.now())/(DUEL_VOTE_TIME*10))+'%';
   if(left<=0){if(this.role==='host')this.resolveVote();else this.later(()=>{if(this.voting&&!this.resolved)this.voteAbort('Could not agree on a map. Try again.')},8000);return}this.later(t,200)};t();
 },
 vote(id){if(!this.voting||this.resolved||!MAPS.some(m=>m.id===id))return;this.myVote=id;this.tx({t:'v',m:id},true);this.renderVote();this.maybeResolve()},
 renderVote(){document.querySelectorAll('#vMaps .vmap').forEach(b=>{const id=b.dataset.m,me=this.myVote===id,op=this.oppVote===id;b.classList.toggle('mine',me);b.classList.toggle('theirs',op);
  b.querySelector('.vv').innerHTML=(me?'<i class="vme">'+esc(initial(AUTH.name))+'</i>':'')+(op?'<i class="vop">'+esc(initial(this.opp.name))+'</i>':'')});
  $('vHint').textContent=this.myVote?(this.oppVote?'Both voted':'Waiting for '+this.opp.name+'…'):'Tap a map to vote'},
 maybeResolve(){if(this.role==='host'&&this.myVote&&this.oppVote&&!this.resolved)this.later(()=>this.resolveVote(),600)},
 resolveVote(){if(this.resolved||!this.voting)return;const a=this.myVote,b=this.oppVote;
  const pick=a&&b?(a===b?a:(Math.random()<.5?a:b)):(a||b||pick0());function pick0(){return MAPS[Math.floor(Math.random()*MAPS.length)].id}
  this.tx({t:'mp',m:pick},true);this.reveal(pick)},
 reveal(pick){if(this.resolved)return;this.resolved=true;this.map=pick;const a=this.myVote,b=this.oppVote,cards=[...document.querySelectorAll('#vMaps .vmap')];
  const two=a&&b&&a!==b?[a,b]:null;$('vTime').textContent='';$('vBar').style.width='0%';
  const land=()=>{cards.forEach(c=>c.classList.toggle('won',c.dataset.m===pick));cards.forEach(c=>c.classList.remove('spin'));const m=MAPS.find(x=>x.id===pick);$('vHint').textContent=m.name+(two?' wins the coin flip':'');SFX.kill();
   this.later(()=>{this.voting=false;this.begin()},1500)};
  if(!two){land();return}
  $('dvote').classList.add('rolling');$('vHint').textContent='Different picks: 50/50 coin flip…';let i=0,steps=12+(two[1]===pick?1:0)+Math.floor(Math.random()*2)*2;
  const spin=()=>{const cur=two[i%2];cards.forEach(c=>c.classList.toggle('spin',c.dataset.m===cur));SFX.click();i++;if(i<steps)this.later(spin,80+i*14);else{const cur2=two[(i-1)%2];if(cur2!==pick)cards.forEach(c=>c.classList.toggle('spin',c.dataset.m===pick));land()}};spin()},
 voteAbort(msg){this.voting=false;this.tx({t:'q'},true);clearInterval(this.sendIv);this.sendIv=null;this.cleanup();this.searching(false);this.open();this.status(msg)},
 begin(){
  if(this.active)return;const m=MAPS.find(x=>x.id===this.map),o=this.opp;this.active=true;this.round=0;this.my=0;this.their=0;this.reported=false;this.lastRx=performance.now();
  this.searching(false);this.status('');$('dRoom').textContent='';
  loadout={pri:this.me.pri,sec:this.me.sec};
  AUTH.sb.rpc('duel_open',{p_duel:this.id,p_opp:o.uid}).then(r=>{if(r&&r.error)console.warn('duel_open',r.error.message)},()=>{});
  clearInterval(this.sendIv);this.sendIv=setInterval(()=>this.netTick(),this.net.kind==='p2p'?50:125);
  document.body.classList.add('induel');
  loading(m.name,this.formatLabel()+' vs '+o.name+' · '+(this.rule==='tdm'?'team deathmatch':'first to '+DUEL_TO),[this.formatLabel()+': '+(this.rule==='tdm'?'team deathmatch.':'team elimination, first to '+DUEL_TO+' rounds.'),'Your opponent uses '+W(o.pri).name+' and '+W(o.sec).name+'.','Headshots count here too.'],1400,()=>{clearActors();buildMap(m);applyQuality()},()=>{
   MATCH.mode='duel';MATCH.map=m;MATCH.state='duel';MATCH.duelFormat=this.teamSize;MATCH.duelRule=this.rule;MATCH.score=0;MATCH.cash=0;MATCH.kills=0;MATCH.dmg=0;
   STRIKE.cd=0;if(STRIKE.active){scene.remove(STRIKE.active.g);STRIKE.active=null}bossSig='';$('boss').innerHTML='';
   this.makeRival();MODE.cur='play';show('hud');if(!SETTINGS.touch)tryLock();this.startRound();
  });
 },
 spawnFor(role){const m=MAP,z=(role==='host'?-1:1)*Math.min(m.bz-5,22),[x,fz]=freeSpot(0,z,0,1.75);return pBlocked(x,fz,0,2.4)?freeSpot(x,fz,0,2.4):[x,fz]},
 startRound(){
  this.round++;const[x,z]=this.spawnFor(this.role);resetPlayer(x,z,this.role==='host');this.lockAt=[x,z];
  this.state='count';this.acc=null;this.bucket=170;mouseL=false;hudHp();hudAmmo();this.hud();
  const r=this.rival;if(r){r.alive=true;r.g.visible=true;r.burn=0;r.hp=150;const[ox,oz]=this.spawnFor(this.role==='host'?'guest':'host');r.g.position.set(ox,0,oz);r.tgt=null}
  bigMsg('Round '+this.round,'You '+this.my+' · '+this.opp.name+' '+this.their+' · first to '+DUEL_TO);SFX.wave();
  let n=DUEL_COUNT;const tick=()=>{if(!this.active||this.state!=='count')return;if(n>0){$('hWave').textContent='Starting in '+n;SFX.click();n--;this.later(tick,1000)}else{this.state='fight';this.lockAt=null;this.roundEnd=performance.now()+DUEL_ROUND_TIME*1000;this.toSent=false;feed('Fight!');SFX.siren();this.hud()}};tick();
 },
 roundOver(iWon,head,why){
  if(this.state!=='fight')return;this.state='round';const tm=why==='time'?'Time up · ':'';
  if(iWon){this.my++;if(!tm){MATCH.kills++;SFX.kill();hitmark(!!head,true);const r=this.rival;if(r){spark(r.g.position.clone().setY(1.2),0x50e0ff,8);r.alive=false;r.g.visible=false;r.hp=0}}else SFX.wave();
   bigMsg(tm+'You took the round'+(head?' · headshot':''),'You '+this.my+' · '+this.opp.name+' '+this.their)}
  else{this.their++;this.lockAt=[P.pos.x,P.pos.z];bigMsg(tm+this.opp.name+' took the round','You '+this.my+' · '+this.opp.name+' '+this.their)}
  this.hud();
  if(this.my>=DUEL_TO||this.their>=DUEL_TO){this.later(()=>this.finish(this.my>=DUEL_TO),1600);return}
  this.later(()=>{if(this.active&&this.state==='round')this.startRound()},DUEL_ROUND_PAUSE*1000);
 },
 /* round clock ran out: more health wins the round, equal health is a draw (the host decides) */
 timeUp(res){if(this.state!=='fight')return;
  if(res==='draw'){this.state='round';bigMsg('Time up · draw','No point this round');this.hud();this.later(()=>{if(this.active&&this.state==='round'){this.round--;this.startRound()}},DUEL_ROUND_PAUSE*1000);return}
  this.roundOver(res,false,'time')},
 checkClock(){if(this.state!=='fight'||this.role!=='host'||this.toSent||performance.now()<this.roundEnd)return;this.toSent=true;
  const mine=Math.ceil(P.hp),theirs=this.rival?Math.ceil(this.rival.hp):150,w=mine===theirs?'draw':mine>theirs?'host':'guest';
  this.tx({t:'to',r:this.round,w},true);this.timeUp(w==='draw'?'draw':w==='host')},
 iDied(head){if(this.state!=='fight')return;this.tx({t:'k',r:this.round,hd:head?1:0},true);this.roundOver(false)},
 finish(won,why){
  if(this.state==='done')return;this.state='done';clearInterval(this.sendIv);this.report(won?'win':'loss');
  this.tx({t:'q'},true);const o=this.opp?this.opp.name:'Rival',sc=this.my+' to '+this.their;
  const msg=why==='left'?o+' left the duel. You win '+sc+'.':(won?'You beat '+o+' '+sc+'.':o+' won '+this.their+' to '+this.my+'.')+' Duel results show on the Duels tab of the leaderboard.';
  const res='<div class="dres">'+chip(AUTH.name,MY_DEV(),'me',myFace())+'<b>'+this.my+'</b><span>-</span><b>'+this.their+'</b>'+chip(o,this.opp?this.opp.dev:'pc','op',this.opp?this.opp.face:'')+'</div>';
  this.later(()=>{this.teardown();endScreen(won?'Victory':'Defeat',msg,'Duel again',false);$('oDuel').innerHTML=res;$('oDuel').hidden=false;$('over').classList.toggle('dwin',won);$('over').classList.toggle('dlose',!won);DUEL.lastEnded=true},why==='left'?200:400);
 },
 oppLeftSoon(){this.later(()=>{if(this.active&&this.state!=='done'&&performance.now()-this.lastRx>4000)this.oppLeft()},4500)},
 oppLeft(){if(this.voting){this.voteAbort((this.opp?this.opp.name:'Your opponent')+' left before the match started.');return}if(!this.active||this.state==='done'||this.my>=DUEL_TO||this.their>=DUEL_TO)return;this.finish(true,'left')},
 quit(){ // leaving early counts as a loss
  if(!this.active)return;if(this.state!=='done'){this.state='done';this.tx({t:'q'},true);this.report('loss')}this.teardown()},
 report(res){if(this.reported||!this.id)return;this.reported=true;
  const args={p_duel:this.id,p_result:res,p_my:Math.min(this.my,DUEL_TO),p_their:Math.min(this.their,DUEL_TO)};
  AUTH.sb.rpc('record_duel',args).then(r=>{if(r&&r.error)console.warn('record_duel',r.error.message);LB_ROWS=null},e=>console.warn(e))},
 /* closing the tab mid-duel still tells the server you gave up */
 beacon(){if(!this.active||this.reported||!this.id||this.state==='done')return;this.reported=true;this.tx({t:'q'},true);
  try{const tok=AUTH._session&&AUTH._session.access_token||this._tok;if(!tok)return;
   fetch(SUPABASE_URL+'/rest/v1/rpc/record_duel',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+tok},body:JSON.stringify({p_duel:this.id,p_result:'loss',p_my:this.my,p_their:this.their})})}catch(e){}},
 teardown(){this.active=false;clearInterval(this.sendIv);this.sendIv=null;for(const t of this.timers)clearTimeout(t);this.timers=[];
  if(this.net&&this.net.pc)try{this.net.pc.close()}catch(e){}this.net=null;this.closeRoom();this.leaveLobby();
  if(this.rival){this.rival.alive=false;scene.remove(this.rival.g);const i=ENEMIES.indexOf(this.rival);if(i>=0)ENEMIES.splice(i,1);this.rival=null;rebuildTargets()}
  for(const p of RPROJ)scene.remove(p.g);RPROJ.length=0;
  document.body.classList.remove('induel');this.voting=false;MATCH.mode='waves';if(MATCH.state==='duel')MATCH.state='done';this.opp=null;this.rs=null;this.lockAt=null;$('boss').innerHTML='';bossSig=''},
 closeRoom(){if(this.room){const c=this.room;this.room=null;try{c.untrack()}catch(e){}AUTH.sb.removeChannel(c)}},
 cleanup(){for(const t of this.timers)clearTimeout(t);this.timers=[];this.closeRoom();this.leaveLobby();this.opp=null;this.net=null;this.id=null},
 cancel(keepMsg){this.cleanup();this.searching(false);$('dRoom').textContent='';if(!keepMsg)this.status('')},
 later(f,ms){const t=setTimeout(()=>{this.timers=this.timers.filter(x=>x!==t);f()},ms);this.timers.push(t);return t},

 /* ---------- the rival on my screen ---------- */
 makeRival(){
  const e=makeEnemy('rival',0,0);e.remote=true;e.hp=e.max=150;e.T=Object.assign({},ETYPE.rival,{name:this.opp.name});
  if(this.opp.face&&window.JB)JB.face(e,this.opp.face);e.gun=gunIn(e.arms[1],.7);e.arms[1].rotation.x=-1.45;e.arms[0].rotation.x=-1.2;e.arms[0].rotation.z=-.45;
  const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='600 34px Inter,sans-serif';x.textAlign='center';x.lineWidth=6;x.strokeStyle='rgba(0,0,0,.75)';x.strokeText(this.opp.name,128,44);x.fillStyle='#ffd27a';x.fillText(this.opp.name,128,44);
  const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));tag.scale.set(1.6,.4,1);tag.position.y=2.45;tag.renderOrder=5;e.g.add(tag);
  this.rival=e;return e},
 /* the rival's health comes from their own updates; an update from an older round never counts */
 syncHp(){const e=this.rival,s=this.rs;if(!e||!s||s.hp===undefined)return;if(s.r===this.round)e.hp=s.hp;else if(s.r<this.round&&this.state!=='round')e.hp=150},
 lerpYaw(a,b,k){let d=b-a;d=Math.atan2(Math.sin(d),Math.cos(d));return a+d*k},
 updRival(e,dt){
  const s=this.rs;if(!s)return;this.syncHp();const g=e.g.position,k=Math.min(1,dt*14);
  if(!e.tgt||Math.hypot(s.x-g.x,s.z-g.z)>8){g.set(s.x,s.y,s.z)}else{g.x+=(s.x-g.x)*k;g.y+=(s.y-g.y)*k;g.z+=(s.z-g.z)*k}
  e.tgt=1;const sp=Math.hypot(s.vx||0,s.vz||0);e.walk=sp;
  e.yaw=this.lerpYaw(e.yaw,s.yw+Math.PI,k);e.g.rotation.y=e.yaw;e.body.scale.y=lerp(e.body.scale.y,s.c?.66:1,k);
  e.arms[1].rotation.x=-1.45-(s.pt||0)*.8;
  animateLegs(e,dt);
  if(this.state==='fight'||this.state==='count'){const dead=s.r===this.round&&s.hp<=0;e.g.visible=!dead}
 },
 /* ---------- my side: send state, shots, hits ---------- */
 netTick(){
  if(!this.net)return;if(this.active)this.checkClock();const now=performance.now();
  if(!this.rival){if(now-(this._pg||0)>1000){this._pg=now;this.tx({t:'pg'})}}
  else if(this.state!=='done'){
   const w=cw();this.tx({t:'s',r:this.round,x:+P.pos.x.toFixed(2),y:+P.pos.y.toFixed(2),z:+P.pos.z.toFixed(2),vx:+P.vel.x.toFixed(1),vz:+P.vel.z.toFixed(1),yw:+rig.rotation.y.toFixed(3),pt:+pitchO.rotation.x.toFixed(2),w:w.id,c:(P.slide>0||K[BINDS.crouch]||TOUCH.crouch)&&P.ground?1:0,hp:Math.ceil(P.hp)});
   const a=this.acc;if(a&&a.d>0&&now-a.t0>=(this.net.kind==='p2p'?40:110)){this.tx({t:'h',r:this.round,d:Math.round(a.d*10)/10,hd:a.hd?1:0,w:a.w,x:+P.pos.x.toFixed(1),z:+P.pos.z.toFixed(1)},true);this.acc=null}
  }
  if(now-this.lastRx>15000&&this.state!=='done')this.oppLeft();
 },
 outHit(e,d,head){if(this.state!=='fight'||!(d>0))return;dmgNum(e,d,head);e.hurt=.1;
  const a=this.acc||(this.acc={d:0,hd:false,w:this._w||cw().id,t0:performance.now()});a.d+=d;a.hd=a.hd||!!head},
 inHit(m){
  if(this.state!=='fight'||m.r!==this.round||!(m.d>0))return;
  const o=this.opp,okW=!m.w||[o.pri,o.sec].includes(m.w);if(!okW)return;
  const now=performance.now()/1000;this.bucket=Math.min(170,this.bucket+(now-(this.bucketT||now))*220);this.bucketT=now;
  const d=Math.min(m.d,this.bucket,200);this.bucket-=d;if(d<=0)return;
  P.hp=Math.max(0,P.hp-d);SFX.hurt();P.shake=Math.max(P.shake,.15);$('dmg').style.opacity=1;setTimeout(()=>$('dmg').style.opacity=0,120);
  if(m.x!==undefined){const a=Math.atan2(m.x-P.pos.x,m.z-P.pos.z),f=rig.rotation.y+Math.PI,dir=$('dir');dir.style.transition='none';dir.style.opacity=1;dir.style.transform='rotate('+(-(a-f))+'rad)';requestAnimationFrame(()=>{dir.style.transition='opacity .8s';dir.style.opacity=0})}
  hudHp();if(P.hp<=0)this.iDied(!!m.hd);
 },
 remoteShot(m){const r=this.rival;if(!r||!r.g.visible)return;const w=W(m.w);
  const from=r.g.position.clone();from.y+=r.body.scale.y*1.45;const d=new V3(m.d[0],m.d[1],m.d[2]).normalize();
  LOS.set(from,d);LOS.far=120;const h=LOS.intersectObjects(solidMeshes,false)[0];const end=h?h.point:from.clone().addScaledVector(d,120);
  const mz=from.clone().addScaledVector(d,.8);tracer(mz,end,0xffb070);const fl=glowSprite(0xffd27a,.7);fl.position.copy(mz);scene.add(fl);FX.push({o:fl,t:.05,kill(){scene.remove(fl);fl.material.dispose()}});
  const dist=from.distanceTo(P.pos),v=MG?MG.gain.value:0;if(MG){MG.gain.value=v*clamp(1.2-dist/60,.25,1);SFX.gun(w.snd);MG.gain.value=v}},
 remoteProj(m){const g=new THREE.Group(),k=m.k;
  if(k==='grenade'){g.add(mesh(SPH,0x2f3539,.09,.09,.13,false));g.add(glowSprite(0xff5a2a,.5))}
  else if(k==='dagger'){const b=new THREE.Mesh(BOXG,gmat(0xd5dbe0,'metal'));b.scale.set(.03,.012,.32);g.add(b);g.add(glowSprite(0xcfe8ff,.25))}
  else{g.add(mesh(SPH,mat(0xffd0a0,1),.07,.07,.07,false));g.add(glowSprite(0xff4a1a,1.4))}
  g.position.set(m.o[0],m.o[1],m.o[2]);scene.add(g);RPROJ.push({g,v:new V3(m.v[0],m.v[1],m.v[2]),grav:m.g||14,t:4,k})},
 hud(){if(!this.active||!this.opp)return;this.bar();$('hMap').textContent=MATCH.map?MATCH.map.name+' · '+this.formatLabel():'Duel';
  if(this.state!=='count')$('hWave').textContent=this.rule==='tdm'?'Team deathmatch · Round '+this.round:'First to '+DUEL_TO+' · Round '+this.round;
  $('hScore').textContent=this.my+' - '+this.their;$('hCashN').textContent='vs '+this.opp.name;
  const r=this.rival,hp=r?Math.max(0,Math.ceil(r.hp)):150;
  $('boss').innerHTML='<div class="bb duelbar"><span>'+esc(this.opp.name)+'</span><div class="bar"><i style="width:'+(hp/150*100)+'%"></i></div><b class="bhp">'+hp+' / 150 HP</b></div>'},
 bar(){const b=$('dbar');if(!b||!this.opp)return;
  if(b.dataset.who!==this.id){b.dataset.who=this.id;b.innerHTML='<div class="dside me">'+chip(AUTH.name,MY_DEV(),'me',myFace())+'<b class="sc" id="dbMy">0</b><div class="dhp"><i id="dbMyHp"></i></div></div><div class="dmid"><div class="tm" id="dbT">1:30</div><div class="rd" id="dbR"></div></div><div class="dside op"><b class="sc" id="dbOp">0</b>'+chip(this.opp.name,this.opp.dev,'op',this.opp.face)+'<div class="dhp"><i id="dbOpHp"></i></div></div>'}
  $('dbMy').textContent=this.my;$('dbOp').textContent=this.their;$('dbR').textContent='Round '+this.round+' · first to '+DUEL_TO;
  const t=this.state==='fight'?Math.max(0,Math.ceil((this.roundEnd-performance.now())/1000)):this.state==='count'?DUEL_ROUND_TIME:0;$('dbT').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');$('dbT').classList.toggle('low',this.state==='fight'&&t<=10);
  $('dbMyHp').style.width=Math.max(0,P.hp/P.maxHp*100)+'%';const rh=this.rival?Math.max(0,this.rival.hp):150;$('dbOpHp').style.width=(rh/150*100)+'%'}
};
/* player badge: initial letter, colour by side, PC or phone icon */
const DEV_SVG={pc:'<svg viewBox="0 0 16 16" aria-label="PC"><rect x="1.5" y="2.5" width="13" height="8.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 14h5M8 11v3" stroke="currentColor" stroke-width="1.6"/></svg>',
 mobile:'<svg viewBox="0 0 16 16" aria-label="Mobile"><rect x="4.2" y="1.2" width="7.6" height="13.6" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="12.3" r=".9" fill="currentColor"/></svg>'};
const initial=n=>String(n||'?').trim().charAt(0).toUpperCase()||'?';
function chip(name,dev,side,face){const fu=faceUrl(face);return '<span class="dchip '+side+'"><span class="av'+(fu?' face':'')+'"'+(fu?' style="background-image:url('+fu+')"':'')+'>'+(fu?'':esc(initial(name)))+'<i class="dev" title="'+(dev==='mobile'?'Playing on mobile':'Playing on PC')+'">'+(DEV_SVG[dev]||DEV_SVG.pc)+'</i></span><span class="nm">'+esc(String(name).slice(0,16))+'</span></span>'}
setInterval(()=>{if(DUEL.active&&(MODE.cur==='play'||MODE.cur==='pause'))DUEL.bar()},250);
/* end screen: the duel scoreboard only shows after a duel */
{const _es=endScreen;endScreen=function(...a){$('oDuel').hidden=true;$('over').classList.remove('dwin','dlose');return _es(...a)}}
const RPROJ=[];
function updateRemoteProj(dt){for(let i=RPROJ.length-1;i>=0;i--){const p=RPROJ[i],q=p.g.position;p.v.y-=p.grav*dt;q.addScaledVector(p.v,dt);p.t-=dt;p.g.lookAt(q.clone().add(p.v));
 if(p.t<=0||q.y<=.05||pointInSolid(q)||Math.abs(q.x)>MAP.bx||Math.abs(q.z)>MAP.bz||q.distanceTo(new V3(P.pos.x,P.pos.y+.9,P.pos.z))<.7){
  if(p.k==='grenade'){SFX.boom();const s=glowSprite(0xff8a3a,1);s.position.copy(q).setY(Math.max(q.y,.6));scene.add(s);FX.push({o:s,t:.45,T:.45,r:10.8,grow:1,kill(){scene.remove(s);s.material.dispose()}});debris(q.clone().setY(.3),0x6a5a48,8);
   const pd=q.distanceTo(new V3(P.pos.x,P.pos.y+.9,P.pos.z));P.shake=Math.max(P.shake,clamp(1-pd/25,0,1)*.6)}
  else if(p.k==='flare'){for(let j=0;j<6;j++){const s=glowSprite(j%2?0xff7a1a:0xff3a0a,rand(1.6,2.6));s.position.set(q.x+rand(-2,2),rand(.3,1),q.z+rand(-2,2));scene.add(s);FX.push({o:s,t:4,kill(){scene.remove(s);s.material.dispose()}})}SFX.boom()}
  else spark(q,0xe0e8f0,2);
  scene.remove(p.g);RPROJ.splice(i,1)}}}

/* ---------- hooks into the existing game (only change behaviour while a duel runs) ---------- */
AI.rival=(e,dt)=>DUEL.updRival(e,dt);
{const _dmg=damageEnemy;damageEnemy=function(e,d,head){if(e&&e.remote){if(e.alive)DUEL.outHit(e,d,head);return false}return _dmg(e,d,head)}}
{const _so=shootOnce;shootOnce=function(w){DUEL._w=w.id;const ok=_so(w);DUEL._w=null;
  if(ok&&DUEL.active&&!w.proj){const cb=camBasis();DUEL.tx({t:'f',w:w.id,d:[+cb.f.x.toFixed(3),+cb.f.y.toFixed(3),+cb.f.z.toFixed(3)]})}return ok}}
{const _lp=launchProj;launchProj=function(w,cb,muzzle){_lp(w,cb,muzzle);if(DUEL.active){const p=PPROJ[PPROJ.length-1];if(p)DUEL.tx({t:'p',k:p.kind,o:[+p.g.position.x.toFixed(2),+p.g.position.y.toFixed(2),+p.g.position.z.toFixed(2)],v:[+p.v.x.toFixed(2),+p.v.y.toFixed(2),+p.v.z.toFixed(2)],g:p.grav},true)}}}
{const _ph=projHit;projHit=function(p,q,e){DUEL._w=p.w.id;const r=_ph(p,q,e);DUEL._w='flare';return r}}
{const _up=updatePlayerProjectiles;updatePlayerProjectiles=function(dt){DUEL._w='flare';_up(dt);DUEL._w=null;updateRemoteProj(dt)}}
{const _pd=playerDown;playerDown=function(){if(MATCH.mode==='duel'){DUEL.iDied(false);return}_pd()}}
{const _ht=hudTop;hudTop=function(){if(MATCH.mode==='duel'){DUEL.hud();return}_ht()}}
{const _ba=buyAmmo;buyAmmo=function(){if(MATCH.mode==='duel'){feed('No shop in duels: ammo refills every round');return}_ba()}}
{const _ds=droneStrike;droneStrike=function(){if(MATCH.mode==='duel'){feed('Drone Strike is off in duels');return}_ds()}}
{const _us=updateStrike;updateStrike=function(dt){_us(dt);if(MATCH.mode==='duel'){$('hStrike').style.display='none';$('tStrike').style.display='none'}}}
{const _ha=hudAmmo;hudAmmo=function(){_ha();if(MATCH.mode==='duel'&&/buy|B /i.test($('hRl').textContent))$('hRl').textContent='Out of spare ammo until next round'}}
{const _rp=renderPauseInfo;renderPauseInfo=function(){if(MATCH.mode!=='duel'){$('pAmmo').hidden=false;return _rp()}$('pInfo').textContent=DUEL.formatLabel()+' vs '+DUEL.opp.name+' · '+(DUEL.rule==='tdm'?'Team deathmatch':'Elimination')+' · '+DUEL.my+' - '+DUEL.their+' · the match keeps going while paused';$('pAmmo').hidden=true}}
{const _q=MATCH.quit.bind(MATCH);MATCH.quit=function(){if(this.mode==='duel'||DUEL.active){DUEL.quit();return}_q()}}
/* keep me in place during the countdown and while I am down */
{const _upd=updatePlayer;updatePlayer=function(dt){_upd(dt);const L=DUEL.lockAt;if(DUEL.active&&L){P.pos.x=L[0];P.pos.z=L[1];P.vel.set(0,0,0);rig.position.x=L[0];rig.position.z=L[1]}}}
/* while paused the rival keeps moving on my screen */
setInterval(()=>{if(DUEL.active&&MODE.cur==='pause'&&DUEL.rival)DUEL.updRival(DUEL.rival,.1)},100);
addEventListener('pagehide',()=>DUEL.beacon());

/* end screen: "Duel again" goes back to the duel lobby */
{const _n=$('oNext').onclick;$('oNext').onclick=function(){if(DUEL.lastEnded){DUEL.lastEnded=false;clearActors();DUEL.open();return}_n()}}
{const _m=$('oMenu').onclick;$('oMenu').onclick=function(){DUEL.lastEnded=false;_m()}}

/* lobby buttons */
$('bDuel').onclick=()=>{initAudio();SFX.click();DUEL.open()};
$('dFormat').onchange=()=>{DUEL.teamSize=+$('dFormat').value||1;DUEL.savePref();DUEL.updateFormatUI()};
$('dRule').onchange=()=>{DUEL.rule=$('dRule').value||'elimination';DUEL.savePref();DUEL.updateFormatUI()};
$('dFind').onclick=()=>{initAudio();DUEL.findMatch()};
$('dHost').onclick=()=>{initAudio();DUEL.host()};
$('dJoin').onclick=()=>{initAudio();DUEL.join()};
$('dCode').addEventListener('keydown',e=>{if(e.key==='Enter')DUEL.join()});
$('dCancel').onclick=()=>DUEL.cancel();
$('dBack').onclick=()=>{DUEL.cancel();toMenu()};

/* ---------- Duels tab on the leaderboard ---------- */
{const _top=AUTH.topRows.bind(AUTH);AUTH.topRows=async function(by,n){if(by!=='duel')return _top(by,n);
  const r=await withTimeout(this.sb.from('duel_stats').select('id,name,wins,losses,kills,deaths').order('wins',{ascending:false}).order('kills',{ascending:false}).limit(n),10000,'The leaderboard is taking too long to load.');if(r.error)throw r.error;return r.data||[]}}
{const _w=AUTH.watchLeaderboard.bind(AUTH);AUTH.watchLeaderboard=function(cb,by){if(by==='duel'&&!this.online){cb(null,'Duels need the online game server.');return}return _w(cb,by)}}
const LB_HEAD=$('lbTable').tHead.innerHTML;
{const _rl=renderLB;renderLB=function(rows,err){
  const duel=LB_BY==='duel',head=$('lbTable').tHead;
  if(duel&&!head.dataset.duel){head.dataset.duel=1;head.innerHTML='<tr><th>#</th><th>Player</th><th class="hl">Duel wins</th><th>Losses</th><th>Kills</th><th>Deaths</th></tr>'}
  if(!duel&&head.dataset.duel){delete head.dataset.duel;head.innerHTML=LB_HEAD}
  if(!duel)return _rl(rows,err);
  const body=$('lbBody');if(!rows){$('lbNote').textContent=err||'Loading…';if(err)body.innerHTML='';return}
  $('lbNote').textContent='Live: top 10 duelists by wins. A duel counts when both players finish it, or when one of them quits.';
  if(!rows.length){body.innerHTML='<tr><td colspan="6">No duels yet. Win one to get on the board.</td></tr>';return}
  body.innerHTML=rows.map((r,i)=>'<tr'+(r.id===AUTH.uid?' class="me"':'')+'><td>'+(i+1)+'</td><td>'+esc(r.name||'Player')+'</td><td class="hl">'+(+r.wins||0)+'</td><td>'+(+r.losses||0)+'</td><td>'+(+r.kills||0)+'</td><td>'+(+r.deaths||0)+'</td></tr>').join('')}}

/* ---------- who is online + challenges ----------
   Every signed-in online player joins one presence channel. Presence only sends when someone joins,
   leaves or changes what they are doing, so it stays far inside the free Supabase limits.
   A challenge makes a private room and sends its code to that one player, who can accept or decline. */
const ONLINE={ch:null,uid:null,st:'',list:[],inv:null,invT:null,out:null,
 status(){return DUEL.active||DUEL.voting?'duel':(DUEL.lobby||DUEL.room)?'search':(MODE.cur==='play'||MODE.cur==='pause')?'play':'menu'},
 tick(){
  const want=AUTH.kind==='online'&&AUTH.sb&&AUTH.uid&&!AUTH.banned?AUTH.uid:null;
  if(this.uid!==want){this.leave();if(want)this.join(want)}
  if(this.ch&&this.ready){const st=this.status();if(st!==this.st){this.st=st;this.ch.track({uid:this.uid,name:AUTH.name,st,dev:MY_DEV(),t:this.t0})}}
 },
 join(uid){this.uid=uid;this.t0=Date.now();this.st='';this.ready=false;
  const ch=AUTH.sb.channel('ss-online',{config:{presence:{key:uid},broadcast:{self:false}}});this.ch=ch;
  ch.on('presence',{event:'sync'},()=>this.sync());
  ch.on('broadcast',{event:'inv'},({payload})=>this.onMsg(payload));
  ch.subscribe(s=>{if(s==='SUBSCRIBED'){this.ready=true;this.tick()}})},
 leave(){if(this.ch){const c=this.ch;this.ch=null;try{c.untrack()}catch(e){}try{AUTH.sb&&AUTH.sb.removeChannel(c)}catch(e){}}this.uid=null;this.ready=false;this.list=[];this.hideInv();this.render()},
 sync(){if(!this.ch)return;const st=this.ch.presenceState(),L=[];
  for(const k in st){const m=(st[k]||[]).find(x=>x&&x.uid===k);if(!m)continue;
   const busy=st[k].some(x=>x.st==='duel')?'duel':st[k].some(x=>x.st==='play')?'play':st[k].some(x=>x.st==='search')?'search':'menu';
   L.push({uid:k,name:String(m.name||'Player').slice(0,16),st:busy,dev:m.dev==='mobile'?'mobile':'pc'})}
  L.sort((a,b)=>(a.uid===this.uid?-1:b.uid===this.uid?1:a.name.localeCompare(b.name)));this.list=L;this.render()},
 label:{menu:'In the menus',play:'Playing waves',duel:'In a duel',search:'Looking for a duel'},
 render(){
  const n=this.list.length,el=$('mOnline');el.hidden=!n;el.textContent=n===1?'Only you are online right now':n+' players online · see who and challenge them';
  $('dOnTag').textContent='Online now ('+n+')';
  const busy=!!(DUEL.lobby||DUEL.room||DUEL.active);
  const others=this.list.filter(p=>p.uid!==this.uid).length;
  $('dOnline').innerHTML=(AUTH.kind!=='online'?'<p class="note">Sign in with an online account to see who is online.</p>':'')+this.list.map(p=>{const me=p.uid===this.uid;
   return '<div class="w'+(me?' me':'')+'"><b class="pl-on">'+esc(p.name)+(me?' (you)':'')+' <i class="devi" title="'+(p.dev==='mobile'?'Mobile':'PC')+'">'+DEV_SVG[p.dev]+'</i></b><div class="act">'+(me?'':'<button class="btn sm'+(p.st==='duel'||busy?'':' pri')+'" data-ch="'+esc(p.uid)+'"'+(p.st==='duel'||busy||AUTH.kind!=='online'?' disabled':'')+'>Challenge</button>')+'</div><span class="st">'+this.label[p.st]+'</span></div>'}).join('')+(this.uid&&!others?'<p class="note">No one else is online right now. When someone signs in, they show up here with a Challenge button.</p>':'');
  if($('lb').classList.contains('on'))markOnline();
 },
 send(m){if(this.ch)this.ch.send({type:'broadcast',event:'inv',payload:Object.assign({from:this.uid,name:AUTH.name},m)})},
 challenge(uid){const p=this.list.find(x=>x.uid===uid);if(!p||DUEL.active)return;
  DUEL.host();this.out={to:uid,name:p.name,code:DUEL.code};this.send({k:'inv',to:uid,code:DUEL.code,map:DUEL.me.map});
  DUEL.status('Challenge sent to '+p.name+'. Waiting for them to accept…');this.render();
  DUEL.later(()=>{if(this.out&&this.out.code===DUEL.code&&!DUEL.opp){this.send({k:'cancel',to:uid,code:DUEL.code});this.out=null;DUEL.cancel(true);DUEL.status(p.name+' did not answer.');this.render()}},30000)},
 onMsg(m){if(!m||m.to!==this.uid||m.from===this.uid)return;
  if(m.k==='inv'){if(DUEL.active||DUEL.voting){this.send({k:'busy',to:m.from,code:m.code});return}this.showInv(m)}
  if(m.k==='cancel'&&this.inv&&this.inv.code===m.code)this.hideInv();
  if((m.k==='dec'||m.k==='busy')&&this.out&&this.out.code===m.code){const nm=this.out.name;this.out=null;DUEL.cancel(true);DUEL.status(nm+(m.k==='busy'?' is in a duel right now.':' declined your challenge.'));this.render()}},
 showInv(m){this.inv=m;const map=MAPS.find(x=>x.id===m.map),inGame=MODE.cur==='play'||MODE.cur==='pause';
  $('invT').textContent=String(m.name||'A player').slice(0,16)+' challenges you to a duel. First to 5.'+(inGame&&!SETTINGS.touch?' Press Y to accept or N to decline.':'');
  $('invYes').textContent=inGame&&!SETTINGS.touch?'Accept (Y)':'Accept';$('invNo').textContent=inGame&&!SETTINGS.touch?'Decline (N)':'Decline';
  $('inv').hidden=false;SFX.siren();
  clearTimeout(this.invT);this.invT=setTimeout(()=>this.hideInv(),30000)},
 hideInv(){this.inv=null;clearTimeout(this.invT);$('inv').hidden=true},
 accept(){const m=this.inv;if(!m)return;this.hideInv();initAudio();
  if(MODE.cur==='play'||MODE.cur==='pause'||MODE.cur==='over')toMenu();
  DUEL.open();if(AUTH.kind!=='online')return;$('dCode').value=m.code;DUEL.join()},
 decline(){const m=this.inv;if(!m)return;this.send({k:'dec',to:m.from,code:m.code});this.hideInv()}
};
setInterval(()=>{try{ONLINE.tick()}catch(e){console.warn(e)}},1500);
$('invYes').onclick=()=>ONLINE.accept();$('invNo').onclick=()=>ONLINE.decline();
$('mOnline').onclick=()=>{initAudio();SFX.click();DUEL.open()};
$('dOnline').addEventListener('click',e=>{const b=e.target.closest('button[data-ch]');if(b&&!b.disabled)ONLINE.challenge(b.dataset.ch)});
/* challenge buttons follow my own state */
{const _s=DUEL.searching.bind(DUEL);DUEL.searching=function(on){_s(on);if(!on)ONLINE.out=null;ONLINE.render()}}
addEventListener('keydown',e=>{if(!ONLINE.inv||e.repeat)return;if(e.code==='KeyY'){e.preventDefault();ONLINE.accept()}else if(e.code==='KeyN'){e.preventDefault();ONLINE.decline()}},true);
/* green dot next to online players on the leaderboard */
function markOnline(){const on=new Set(ONLINE.list.map(p=>p.uid));
 document.querySelectorAll('#lbBody tr').forEach((tr,i)=>{const r=(LB_ROWS||[])[i],td=tr.children[1];if(!td||!r)return;td.classList.toggle('pl-on',on.has(r.id))})}
{const _rl2=renderLB;renderLB=function(rows,err){_rl2(rows,err);markOnline()}}

$('vMaps').addEventListener('click',e=>{const b=e.target.closest('.vmap');if(b)DUEL.vote(b.dataset.m)});
$('vLeave').onclick=()=>{if(DUEL.voting)DUEL.voteAbort('You left the map vote.')};

/* ---------- auto-shoot (touch screens): fires when the crosshair is on an enemy ---------- */
if(SETTINGS.autoShoot===undefined)SETTINGS.autoShoot=!!COARSE;
const AUTO_RC=new THREE.Raycaster();AUTO_RC.far=200;let autoT=0,autoOn=false,autoChk=0;
function autoTarget(){const cb=camBasis(),w=cw();AUTO_RC.set(cb.o,cb.f);let h=AUTO_RC.intersectObjects(hitTargets,false)[0];h=headAssist(cb.o,cb.f,h,w);
 const e=h&&h.object.userData.enemy;return !!(e&&e.alive&&h.distance<Math.max(60,(w.drop&&w.drop[1])||60))}
{const _u=updatePlayer;updatePlayer=function(dt){
  const use=SETTINGS.touch&&SETTINGS.autoShoot&&MODE.cur==='play'&&!(DUEL.active&&DUEL.state!=='fight');
  if(!use){autoT=0;autoOn=false;return _u(dt)}
  autoChk-=dt;if(autoChk<=0){autoChk=.05;autoOn=autoTarget()}autoT=autoOn?autoT+dt:0;
  const prev=TOUCH.fire;if(autoT>=.12&&P.cool<=0&&P.rl<=0&&P.sw<=0)TOUCH.fire=true;
  try{return _u(dt)}finally{TOUCH.fire=prev}}}
document.getElementById('sAuto').checked=!!SETTINGS.autoShoot;
$('sAuto').onchange=()=>{SETTINGS.autoShoot=$('sAuto').checked;saveSettings()};
{const _rs=renderSettings;renderSettings=function(){_rs();$('sAuto').checked=!!SETTINGS.autoShoot}}
