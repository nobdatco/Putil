/* Combat Arena · online matches over Supabase Realtime.
   Ranked queue: collect players who search for 5v5, match them by hidden MMR (the window widens the longer they wait),
   balance two teams, and only when the wait passes 2 to 3 minutes fill the empty slots with AI players.
   Then the map vote (big maps only), then the match itself on its own channel.
   Also: duo invites, Custom Match rooms (room code), and AI takeover when someone leaves.
   Made by Jay Bohol. */
'use strict';
const BIG_MIN_AREA=7000;                      /* 5v5 only uses big maps (full arena area in square metres) */
const bigMaps=()=>MAPS.filter(m=>4*m.bx*m.bz>=BIG_MIN_AREA);
const VOTE_MS=10000;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const myFaceId=()=>typeof myFace==='function'?myFace():'';

const NM={
 q:null,qr:false,searching:false,tk:null,t0:0,iv:null,qn:0,matched:new Set(),party:null,partyLead:false,pinv:null,
 mp:null,mc:null,mReady:false,votes:{},voteT:null,voteT2:null,out:new Map(),outIv:null,launched:false,room:null,
 uuid(){return crypto.randomUUID?crypto.randomUUID():'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)},
 online(){return AUTH.kind==='online'&&AUTH.sb&&AUTH.uid&&!AUTH.banned},
 meta(){return{uid:AUTH.uid,name:AUTH.name,mmr:RK.mmr,pts:RK.pts,face:myFaceId()}},

 /* ================= ranked queue ================= */
 joinQ(){
  if(this.q||!this.online())return;
  const ch=AUTH.sb.channel('ca-ranked-q',{config:{presence:{key:AUTH.uid},broadcast:{self:false}}});this.q=ch;
  ch.on('presence',{event:'sync'},()=>this.mm());
  ch.on('broadcast',{event:'q'},({payload})=>this.onQ(payload));
  ch.subscribe(s=>{if(s==='SUBSCRIBED'){this.qr=true;if(this.searching)this.track()}});
 },
 leaveQ(){if(this.q){const c=this.q;this.q=null;this.qr=false;try{c.untrack()}catch(e){}try{AUTH.sb.removeChannel(c)}catch(e){}}},
 track(){
  if(!this.q||!this.qr||!this.searching||(this.party&&!this.partyLead))return;
  const mem=[this.meta()];if(this.party)mem.push(this.party);
  this.tk={mode:'ranked',uid:AUTH.uid,since:this.t0,thr:this.thr,mmr:Math.round(mem.reduce((s,m)=>s+(m.mmr||MMR_START),0)/mem.length),party:mem};
  try{this.q.track(this.tk)}catch(e){}
 },
 search(){
  if(!this.online()||this.searching||TEAM.active||this.mp)return false;
  if(this.party&&!this.partyLead){return false}
  this.searching=true;this.t0=Date.now();this.thr=Math.round((120+Math.random()*60)*1000);this.matched=new Set();
  this.joinQ();this.track();
  if(this.party)ONLINE.send({k:'pq',to:this.party.uid,on:1});
  clearInterval(this.iv);this.iv=setInterval(()=>{this.mm();HOME.paintSearch()},1000);
  HOME.paintSearch();return true;
 },
 cancel(silent){
  if(!this.searching)return;this.searching=false;clearInterval(this.iv);this.iv=null;
  try{this.q&&this.q.untrack()}catch(e){}this.tk=null;
  if(this.party&&this.partyLead&&!silent)ONLINE.send({k:'pq',to:this.party.uid,on:0});
  HOME.paintSearch();
 },
 /* look at everybody who is searching; only the oldest ticket forms matches */
 mm(){
  if(!this.q||!this.searching)return;
  const st=this.q.presenceState(),T=[];
  for(const k in st){const m=(st[k]||[])[0];if(m&&m.mode==='ranked'&&Array.isArray(m.party))T.push(m)}
  T.sort((a,b)=>a.since-b.since||(a.uid<b.uid?-1:1));
  this.qn=T.reduce((s,t)=>s+t.party.length,0);
  if(this.party&&!this.partyLead)return;
  const lead=T[0];if(!lead||lead.uid!==AUTH.uid)return;
  const waited=Date.now()-lead.since,win=waited<30000?100:waited<60000?200:waited<90000?300:1e9; /* 0-100 excellent, up to 300 acceptable, 301+ only after a long wait */
  const pool=T.slice(1).filter(t=>Math.abs(t.mmr-lead.mmr)<=win).sort((a,b)=>Math.abs(a.mmr-lead.mmr)-Math.abs(b.mmr-lead.mmr));
  const sel=[lead];let n=lead.party.length;for(const t of pool)if(n+t.party.length<=10){sel.push(t);n+=t.party.length}
  if(n<10&&waited<lead.thr)return;        /* enough real players, or the 2-3 minute wait is over */
  this.form(sel);
 },
 /* two balanced teams; AI players fill what is left over (they look like any other player) */
 form(sel){
  const humans=[],units=sel.map(t=>({mem:t.party,sum:t.party.reduce((s,m)=>s+(m.mmr||MMR_START),0),n:t.party.length}));
  units.sort((a,b)=>b.sum/b.n-a.sum/a.n);
  const team={R:{m:[],sum:0},B:{m:[],sum:0}};
  for(const u of units){const o=['R','B'].filter(k=>team[k].m.length+u.n<=5).sort((a,b)=>team[a].sum-team[b].sum);const k=o[0]||'R';team[k].m.push(...u.mem);team[k].sum+=u.sum}
  const all=[...team.R.m,...team.B.m],avg=all.length?all.reduce((s,m)=>s+(m.mmr||MMR_START),0)/all.length:MMR_START;
  const used=new Set(all.map(m=>String(m.name).toLowerCase())),roster=[],avgPts=all.length?all.reduce((t,m)=>t+(m.pts||0),0)/all.length:0;let bi=0;
  for(const abs of['R','B']){
   for(const m of team[abs].m)roster.push({rid:'u:'+m.uid,abs,name:m.name,face:m.face||'',human:true,uid:m.uid,mmr:m.mmr||MMR_START,pts:m.pts||0});
   while(roster.filter(r=>r.abs===abs).length<5){
    /* the AI player's hidden MMR leans toward whatever makes the two teams even */
    const want=Math.round(avg+(Math.random()*60-30));
    roster.push({rid:'b'+(++bi),abs,name:humanName(used),face:botFace(),human:false,mmr:want,pts:Math.max(0,Math.round(avgPts+Math.random()*120-60))})}}
  const p={k:'found',mid:this.uuid(),kind:'ranked',mode:'elim',size:5,diff:diffFromMmr(avg),roster,to:all.map(m=>m.uid),mapIds:bigMaps().map(m=>m.id)};
  for(const u of p.to)if(u!==AUTH.uid)this.matched.add(u);
  this.q.send({type:'broadcast',event:'q',payload:p});this.enterMatch(p);
 },
 onQ(p){if(!p||p.k!=='found'||!Array.isArray(p.to)||!p.to.includes(AUTH.uid)||this.mp)return;this.enterMatch(p)},

 /* ================= a match (ranked, custom) ================= */
 enterMatch(p){
  if(this.mp||TEAM.active)return;
  this.mp=p;this.launched=false;this.cancel(true);this.leaveQ();if(this.room)this.closeRoom(true);
  this.votes={};this.out.clear();
  const ch=AUTH.sb.channel('cm-'+p.mid,{config:{presence:{key:AUTH.uid},broadcast:{self:false}}});this.mc=ch;this.mReady=false;
  ch.on('broadcast',{event:'m'},({payload})=>this.onMsg(payload));
  ch.on('presence',{event:'sync'},()=>this.presSync());
  ch.on('presence',{event:'leave'},({key})=>this.onLeave(key));
  ch.subscribe(s=>{if(s==='SUBSCRIBED'){this.mReady=true;try{ch.track({uid:AUTH.uid,t:Date.now()})}catch(e){}
   if(p.noVote){this.later(()=>this.launch(p.mapId),1200)}else this.startVote()}});
  clearInterval(this.outIv);this.outIv=setInterval(()=>this.flush(),120);
  HOME.matchFound(p);
 },
 later(f,ms){return setTimeout(()=>{if(this.mp)f()},ms)},
 present(){const st=this.mc?this.mc.presenceState():{},s=new Set(Object.keys(st));s.add(AUTH.uid);return s},
 humans(){return this.mp?this.mp.roster.filter(r=>r.human):[]},
 /* the host is the lowest id among the real players who are still connected */
 isHost(){if(!this.mp)return true;const pr=this.present(),h=this.humans().filter(r=>pr.has(r.uid)||r.uid===AUTH.uid).map(r=>r.uid).sort();return !h.length||h[0]===AUTH.uid},
 presSync(){if(TEAM.active&&this.mp)TEAM.setHost(this.isHost())},
 onLeave(key){
  if(!this.mp||!TEAM.active||TEAM.state==='done')return;
  const r=this.mp.roster.find(x=>x.uid===key&&x.human);if(!r)return;
  TEAM.setHost(this.isHost());
  if(this.isHost()){TEAM.takeover(r.rid);this.sendM({k:'to',r:r.rid})}
 },
 /* ---- batching: at most ~8 broadcasts a second, newest state wins ---- */
 sendM(o){if(!this.mc)return;const key=(o.k==='s'||o.k==='b')?o.k+(o.r||''):null;if(key)this.out.set(key,o);else this.out.set('#'+this.out.size+'_'+Math.random(),o)},
 flush(){if(!this.mc||!this.mReady||!this.out.size)return;const L=[...this.out.values()].slice(0,60);this.out.clear();try{this.mc.send({type:'broadcast',event:'m',payload:{k:'B',L}})}catch(e){}},
 onMsg(m){
  if(!m)return;if(m.k==='B'){for(const x of m.L||[])this.onMsg(x);return}
  if(m.k==='vote'){this.votes[m.u]=m.m;HOME.paintVote();this.checkVote();return}
  if(m.k==='map'){if(!this.launched)this.launch(m.id);return}
  if(m.k==='to'){TEAM.takeover(m.r);return}
  TEAM.onNet(m);
 },
 /* ---- map vote: big maps only ---- */
 startVote(){
  this.voteEnd=Date.now()+VOTE_MS;HOME.showVote();
  this.voteT=setTimeout(()=>{if(this.mp)this.endVote()},VOTE_MS);
 },
 vote(id){if(!this.mp||this.launched||!this.mp.mapIds.includes(id))return;this.votes[AUTH.uid]=id;this.sendM({k:'vote',u:AUTH.uid,m:id});HOME.paintVote();this.checkVote()},
 checkVote(){if(!this.mp||this.launched)return;const pr=this.present(),hs=this.humans().filter(r=>pr.has(r.uid));if(hs.length&&hs.every(r=>this.votes[r.uid]))this.endVote()},
 tally(){
  const c={};for(const u in this.votes)if(this.mp.mapIds.includes(this.votes[u]))c[this.votes[u]]=(c[this.votes[u]]||0)+1;
  const ids=this.mp.mapIds.slice().sort(),top=Math.max(0,...Object.values(c)),ties=ids.filter(i=>(c[i]||0)===top);
  return ties[hash(this.mp.mid)%ties.length]; /* every player's game picks the same map from a tie */
 },
 endVote(){
  if(this.launched||this.ending)return;this.ending=true;clearTimeout(this.voteT);
  if(this.isHost()){const id=this.tally();this.sendM({k:'map',id});this.flush();this.launch(id)}
  else this.voteT2=setTimeout(()=>{if(this.mp&&!this.launched)this.launch(this.tally())},4000);
 },
 launch(mapId){
  if(!this.mp||this.launched)return;this.launched=true;this.ending=false;clearTimeout(this.voteT);clearTimeout(this.voteT2);
  const p=this.mp,id=MAPS.some(m=>m.id===mapId)?mapId:(bigMaps()[0]||MAPS[0]).id;
  HOME.hideVote();
  const self=this;
  const ok=TEAM.start({kind:p.kind,mode:p.mode,size:p.size,mapId:id,diff:p.diff,roster:p.roster,matchId:p.mid,net:{send:o=>self.sendM(o),isHost:()=>self.isHost(),close:()=>self.closeMatch()}});
  if(!ok)this.closeMatch();
  else this.later(()=>{ /* anybody who never connected is replaced by an AI player */
   if(!TEAM.active||!this.isHost())return;const pr=this.present();
   for(const r of this.humans())if(!pr.has(r.uid)&&r.uid!==AUTH.uid){TEAM.takeover(r.rid);this.sendM({k:'to',r:r.rid})}},9000);
 },
 closeMatch(){
  const ch=this.mc;this.mc=null;this.mp=null;this.mReady=false;clearInterval(this.outIv);this.outIv=null;this.out.clear();clearTimeout(this.voteT);clearTimeout(this.voteT2);this.ending=false;
  if(ch){try{ch.untrack()}catch(e){}try{AUTH.sb.removeChannel(ch)}catch(e){}}
  HOME.hideVote();
 },
 /* the vote was abandoned before the match started */
 abort(){if(TEAM.active)return;this.closeMatch()},

 /* ================= duo party (uses the online-players channel) ================= */
 invite(uid){const p=ONLINE.list.find(x=>x.uid===uid);if(!p||this.party||this.searching||TEAM.active)return;
  ONLINE.send({k:'pinv',to:uid,mmr:RK.mmr,pts:RK.pts,face:myFaceId()});HOME.partyNote('Duo invite sent to '+p.name+'…');this.pendingInv=uid;setTimeout(()=>{if(this.pendingInv===uid){this.pendingInv=null;HOME.partyNote('')}},20000)},
 onParty(m){
  if(m.k==='pinv'){if(this.party||this.searching||TEAM.active||this.mp){ONLINE.send({k:'pdec',to:m.from});return}this.pinv=m;HOME.showPinv(m)}
  else if(m.k==='pacc'&&this.pendingInv===m.from){this.pendingInv=null;this.party={uid:m.from,name:m.name,mmr:m.mmr||MMR_START,pts:m.pts||0,face:m.face||''};this.partyLead=true;HOME.paintParty()}
  else if(m.k==='pdec'&&this.pendingInv===m.from){this.pendingInv=null;HOME.partyNote(String(m.name||'The player')+' declined the duo invite.')}
  else if(m.k==='pleave'&&this.party&&this.party.uid===m.from){const n=this.party.name;this.party=null;this.partyLead=false;this.cancel(true);HOME.partyNote(n+' left the duo.');HOME.paintParty()}
  else if(m.k==='pq'&&this.party&&this.party.uid===m.from){this.searching=!!m.on;this.t0=Date.now();clearInterval(this.iv);if(m.on){this.joinQ();this.iv=setInterval(()=>{this.mm();HOME.paintSearch()},1000)}HOME.paintSearch()}
 },
 acceptInv(){const m=this.pinv;if(!m)return;this.pinv=null;HOME.hidePinv();
  this.party={uid:m.from,name:m.name,mmr:m.mmr||MMR_START,pts:m.pts||0,face:m.face||''};this.partyLead=false;
  ONLINE.send({k:'pacc',to:m.from,mmr:RK.mmr,pts:RK.pts,face:myFaceId()});HOME.paintParty()},
 declineInv(){const m=this.pinv;if(!m)return;this.pinv=null;HOME.hidePinv();ONLINE.send({k:'pdec',to:m.from})},
 leaveParty(){if(!this.party)return;ONLINE.send({k:'pleave',to:this.party.uid});this.party=null;this.partyLead=false;this.cancel(true);HOME.paintParty()},

 /* ================= Custom Match rooms (room code) ================= */
 codeGen(){const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';for(let i=0;i<6;i++)s+=A[Math.floor(Math.random()*A.length)];return s},
 createRoom(){if(!this.online())return;this.openRoom(this.codeGen(),true)},
 joinRoom(code){code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==6||!this.online())return HOME.roomNote('Type the 6 letter room code.');this.openRoom(code,false)},
 openRoom(code,host){
  if(this.room)this.closeRoom(true);
  const r={code,host,cfg:{size:5,mode:'elim',map:'any',fill:true,diff:2},players:[],ch:null,hostUid:host?AUTH.uid:null,seen:0};this.room=r;
  const ch=AUTH.sb.channel('cr-'+code,{config:{presence:{key:AUTH.uid},broadcast:{self:false}}});r.ch=ch;
  ch.on('presence',{event:'sync'},()=>this.roomSync());
  ch.on('broadcast',{event:'r'},({payload})=>this.roomMsg(payload));
  ch.subscribe(s=>{if(s==='SUBSCRIBED'){try{ch.track(Object.assign(this.meta(),{host:!!host,t:Date.now()}))}catch(e){}
   if(!host)setTimeout(()=>{if(this.room===r&&!r.hostUid){this.closeRoom(true);HOME.roomNote('No room with that code.')}},3500)}});
  HOME.paintRoom();
 },
 roomSync(){const r=this.room;if(!r)return;const st=r.ch.presenceState(),L=[];for(const k in st){const m=(st[k]||[])[0];if(m)L.push(m)}
  L.sort((a,b)=>(a.t||0)-(b.t||0));r.players=L;const h=L.find(x=>x.host);
  if(h)r.hostUid=h.uid;else if(r.hostUid&&!r.host){this.closeRoom(true);HOME.roomNote('The host closed the room.');return}
  if(r.host)this.roomCfgSend();HOME.paintRoom()},
 roomCfgSend(){const r=this.room;if(r&&r.host)r.ch.send({type:'broadcast',event:'r',payload:{k:'cfg',cfg:r.cfg}})},
 roomMsg(m){const r=this.room;if(!r||!m)return;if(m.k==='cfg'&&!r.host){r.cfg=m.cfg;HOME.paintRoom()}else if(m.k==='found'&&m.p&&m.p.to.includes(AUTH.uid))this.enterMatch(m.p)},
 roomSet(o){const r=this.room;if(!r||!r.host)return;Object.assign(r.cfg,o);this.roomCfgSend();HOME.paintRoom()},
 /* the host starts: humans are split between the teams, the rest is filled with AI players if allowed */
 roomStart(){
  const r=this.room;if(!r||!r.host)return;const c=r.cfg,n=c.size,P=r.players.slice();
  if(P.length>2*n){HOME.roomNote('Too many players for '+n+'v'+n+'. Pick a bigger size.');return}
  if(!c.fill&&P.length<2){HOME.roomNote('Wait for another player, or turn on Fill empty slots.');return}
  const used=new Set(P.map(x=>String(x.name).toLowerCase())),roster=[];let bi=0;
  P.forEach((m,i)=>roster.push({rid:'u:'+m.uid,abs:i%2?'B':'R',name:m.name,face:m.face||'',human:true,uid:m.uid,mmr:m.mmr||MMR_START}));
  if(c.fill)for(const abs of['R','B'])while(roster.filter(x=>x.abs===abs).length<n)roster.push({rid:'b'+(++bi),abs,name:humanName(used),face:botFace(),human:false,mmr:MMR_START});
  else{for(const abs of['R','B'])if(!roster.some(x=>x.abs===abs)){HOME.roomNote('Each team needs a player.');return}}
  const size=Math.max(roster.filter(x=>x.abs==='R').length,roster.filter(x=>x.abs==='B').length);
  const mapId=c.map==='any'?pick(MAPS).id:c.map;
  const p={k:'found',mid:this.uuid(),kind:'custom',mode:c.mode,size,diff:c.diff,roster,to:P.map(x=>x.uid),mapIds:[mapId],mapId,noVote:true};
  r.ch.send({type:'broadcast',event:'r',payload:{k:'found',p}});this.enterMatch(p);
 },
 closeRoom(silent){const r=this.room;if(!r)return;this.room=null;try{r.ch.untrack()}catch(e){}try{AUTH.sb.removeChannel(r.ch)}catch(e){}if(!silent)HOME.paintRoom()},
};

/* ---- plug into the online-players channel for duo invites, and report what I am doing ---- */
{const _om=ONLINE.onMsg.bind(ONLINE);ONLINE.onMsg=function(m){if(m&&m.to===this.uid&&typeof m.k==='string'&&m.k[0]==='p'){if(m.from!==this.uid)NM.onParty(m);return}_om(m)}}
{const _st=ONLINE.status.bind(ONLINE);ONLINE.status=function(){if(TEAM.active||NM.mp)return 'duel';if(NM.searching)return 'search';return _st()}}
ONLINE.label.duel='In a match';ONLINE.label.search='Looking for a match';
addEventListener('pagehide',()=>{if(NM.party)try{ONLINE.send({k:'pleave',to:NM.party.uid})}catch(e){}});
