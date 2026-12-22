/* Combat Arena · home screen and the four game modes (Ranked 5v5, Classic, Training, Custom Match).
   The home screen shows the map carousel (the 3D map behind it follows the one you pick), your rank and coins,
   who is online, and the shortcuts Create lobby / Find match / Join room. Made by Jay Bohol. */
'use strict';
SCREENS.push('ranked','classic','custom','nvote');
const MODES=[
 {id:'ranked',n:'Ranked 5v5',d:'Competitive matches with rank points. Real players first.',i:'★'},
 {id:'classic',n:'Classic',d:'Casual matches without rank consequences.',i:'⚔'},
 {id:'training',n:'Training',d:'Practice against AI opponents.',i:'◎'},
 {id:'custom',n:'Custom Match',d:'Create private matches with a room code.',i:'✉'}];
const DIFF_IDS=[1,2,3,4,5];

const HOME={
 mode:'ranked',lastMap:null,rkLoaded:null,
 sel:{classic:{n:3,m:'elim',map:'any'},training:{n:3,m:'elim',map:'any',d:2}},
 pref(){try{const j=JSON.parse(localStorage.getItem('ca_modes')||'{}');for(const k of['classic','training'])if(j[k])Object.assign(this.sel[k],j[k]);if(MODES.some(x=>x.id===j.mode))this.mode=j.mode}catch(e){}},
 save(){try{localStorage.setItem('ca_modes',JSON.stringify({classic:this.sel.classic,training:this.sel.training,mode:this.mode}))}catch(e){}},
 back(){renderMenu();show('menu')},
 onlineOk(){return AUTH.kind==='online'&&AUTH.sb&&AUTH.uid&&!AUTH.banned},

 /* ---------- the home screen ---------- */
 render(){
  const s=AUTH.save,f=typeof myFace==='function'?myFace():'',u=f&&typeof faceUrl==='function'?faceUrl(f):'';
  $('mWho').innerHTML='<b>'+esc(AUTH.name)+'</b>';
  $('hAv').innerHTML=u?'<img src="'+esc(u)+'" alt="">':'<b>'+esc(String(AUTH.name||'?').trim().charAt(0).toUpperCase()||'?')+'</b>';
  $('mCash').textContent='$'+s.cash;
  if(this.rkLoaded!==(AUTH.uid||AUTH.name)){this.rkLoaded=AUTH.uid||AUTH.name;RK.load()}else RK.paint();
  this.buildCarousel();this.paintModes();this.paintOnline();this.paintParty();this.paintSearch();
  const nm=MAPS[MAPS.length-1];$('hNew').innerHTML='<small>NEW MAP</small><b>'+esc(nm.name)+'</b><span>'+esc(nm.side)+'</span>';$('hNew').dataset.m=nm.id;
 },
 /* ---------- map carousel (the 3D map behind follows the selected card) ---------- */
 buildCarousel(){
  const el=$('hMaps');if(el.dataset.n==MAPS.length)return;el.dataset.n=MAPS.length;
  el.innerHTML=MAPS.map((m,i)=>{const big=4*m.bx*m.bz>=BIG_MIN_AREA,c=x=>'#'+('000000'+x.toString(16)).slice(-6);
   return '<button class="hMap" type="button" data-i="'+i+'" style="--a:'+c(m.sky)+';--b:'+c(m.ground)+'"><span class="hmTag">'+(big?'5v5 map':'Small map')+'</span><b>'+esc(m.name)+'</b><small>'+esc(m.side)+'</small></button>'}).join('');
  this.sync(true);
 },
 sync(force){
  if(typeof MAP==='undefined'||!MAP)return;if(!force&&this.lastMap===MAP.id)return;this.lastMap=MAP.id;
  const el=$('hMaps'),i=MAPS.findIndex(m=>m.id===MAP.id);
  el.querySelectorAll('.hMap').forEach(b=>b.classList.toggle('on',+b.dataset.i===i));
  const b=el.querySelector('.hMap.on');if(b&&el.offsetParent)el.scrollTo({left:b.offsetLeft-el.clientWidth/2+b.clientWidth/2,behavior:'smooth'});
 },
 pickMap(i){
  if(!MAPS[i]||(typeof MAP!=='undefined'&&MAP&&MAP.id===MAPS[i].id))return;
  const f=$('fade');f.style.opacity=1;menuCycleT=-25;
  setTimeout(()=>{if(MODE.cur==='play'||MODE.cur==='load')return;menuIdx=i;buildMap(MAPS[i]);applyQuality();showMapName();f.style.opacity=0},320);
 },
 paintModes(){
  $('hModes').innerHTML=MODES.map(m=>'<button type="button" class="hMode'+(m.id===this.mode?' on':'')+'" data-m="'+m.id+'"><i>'+m.i+'</i><b>'+m.n+'</b></button>').join('');
  const m=MODES.find(x=>x.id===this.mode);$('hModeInfo').textContent=m.d;
 },
 /* ---------- online players (duo invites) ---------- */
 paintOnline(){
  const L=ONLINE.list||[],n=L.length;$('hOnN').textContent='Online ('+n+')';
  const ok=this.onlineOk();
  $('hOnline').innerHTML=(ok?'':'<p class="note">Sign in with an online account to see who is online.</p>')+L.map(p=>{const me=p.uid===ONLINE.uid,lab=ONLINE.label[p.st]||'Online',inv=!me&&ok&&p.st==='menu'&&!NM.party&&!NM.searching;
   return '<div class="hOn"><span class="hOnAv">'+esc(String(p.name).charAt(0).toUpperCase())+'</span><div><b>'+esc(p.name)+(me?' (you)':'')+'</b><small class="st-'+p.st+'">● '+esc(lab)+'</small></div>'+(inv?'<button class="hInv" type="button" data-u="'+esc(p.uid)+'" title="Invite to play as a duo">+</button>':'')+'</div>'}).join('');
 },
 partyNote(t){const e=$('hPartyNote');if(e){e.textContent=t||'';e.hidden=!t}},
 paintParty(){
  const p=NM.party;['hParty','rParty'].forEach(id=>{const e=$(id);if(!e)return;e.hidden=!p;e.innerHTML=p?'<span>Duo with <b>'+esc(p.name)+'</b>'+(NM.partyLead?'':' (they start the search)')+'</span><button class="btn sm" type="button" data-leave="1">Leave duo</button>':''});
  this.paintOnline();
 },
 showPinv(m){$('pinvT').textContent=String(m.name||'A player').slice(0,16)+' invites you to play ranked as a duo.';$('pinv').hidden=false;SFX.siren();clearTimeout(this.pinvT);this.pinvT=setTimeout(()=>NM.declineInv(),25000)},
 hidePinv(){$('pinv').hidden=true;clearTimeout(this.pinvT)},

 /* ---------- Play ---------- */
 play(){initAudio();SFX.click();this.open(this.mode)},
 open(m){
  if(m==='ranked'){this.openRanked();return}
  if(m==='custom'){this.openCustom();return}
  this.openSetup(m)},
 openRanked(){
  if(!this.onlineOk()){$('rMsg').textContent='Ranked needs an online account. Sign in with your username and password while connected to the game server to play ranked.'}else $('rMsg').textContent='';
  RK.paint();this.paintSearch();this.paintParty();show('ranked');
 },
 paintSearch(){
  const s=NM.searching,sec=Math.floor((Date.now()-NM.t0)/1000),mm=Math.floor(sec/60),ss=String(sec%60).padStart(2,'0');
  const memberOnly=NM.party&&!NM.partyLead;
  if($('rFind')){$('rFind').hidden=s||!!memberOnly;$('rCancel').hidden=!s||!!memberOnly;$('rBack').disabled=false;$('rFind').disabled=!this.onlineOk();
   $('rSearch').hidden=!s;$('rSearch').innerHTML=s?'<div class="spin"></div><div><b>Searching for players… '+mm+':'+ss+'</b><small>'+Math.max(1,NM.qn)+' searching right now · players with a similar rank are matched first</small></div>':'';
   if(memberOnly&&!s)$('rMsg').textContent='Your duo partner '+NM.party.name+' starts the search.'}
  const pill=$('qPill');pill.hidden=!s;if(s)pill.textContent='Searching '+mm+':'+ss+' · tap to cancel';
 },
 matchFound(p){
  SFX.siren();const pill=$('qPill');pill.hidden=true;
  if(MODE.cur==='menu'||MODE.cur==='lb')$('mfound').hidden=false;$('mfoundT').textContent=KIND_NAME[p.kind]+' found. Loading…';
  setTimeout(()=>{$('mfound').hidden=true},3500);
 },
 /* ---------- map vote ---------- */
 showVote(){
  const p=NM.mp;if(!p)return;if(MODE.cur==='play')return;
  $('nvMaps').innerHTML=p.mapIds.map(id=>{const m=MAPS.find(x=>x.id===id);if(!m)return '';const c=x=>'#'+('000000'+x.toString(16)).slice(-6);
   return '<button class="vmap2" type="button" data-m="'+id+'" style="--a:'+c(m.sky)+';--b:'+c(m.ground)+'"><b>'+esc(m.name)+'</b><small>'+esc(m.side)+'</small><span class="vc">0</span></button>'}).join('');
  show('nvote');this.paintVote();clearInterval(this.voteIv);this.voteIv=setInterval(()=>this.paintVote(),250);
 },
 paintVote(){
  if(!NM.mp||!$('nvote').classList.contains('on'))return;
  const c={};for(const u in NM.votes)c[NM.votes[u]]=(c[NM.votes[u]]||0)+1;
  $('nvMaps').querySelectorAll('.vmap2').forEach(b=>{b.querySelector('.vc').textContent=c[b.dataset.m]||0;b.classList.toggle('on',NM.votes[AUTH.uid]===b.dataset.m)});
  const left=Math.max(0,Math.ceil((NM.voteEnd-Date.now())/1000));$('nvT').textContent=left?'Vote for the map · '+left+'s':'Starting…';
  $('nvTeams').innerHTML=this.teamsHtml();
 },
 /* both teams as they will be listed in the match */
 teamsHtml(){
  const p=NM.mp;if(!p)return '';const me=AUTH.uid,col=abs=>p.roster.filter(r=>r.abs===abs);
  const mine=col('R').some(r=>r.uid===me)?'R':'B',row=r=>'<div class="nvp'+(r.uid===me?' me':'')+'"><span>'+esc(r.name)+'</span>'+(p.kind==='ranked'?rankBadge(r.uid===me?RK.pts:(r.pts||0)):'')+'</div>';
  return '<div class="nvt me"><h4>Your team</h4>'+col(mine).map(row).join('')+'</div><div class="nvt op"><h4>Enemy team</h4>'+col(mine==='R'?'B':'R').map(row).join('')+'</div>';
 },
 hideVote(){clearInterval(this.voteIv)},

 /* ---------- Classic and Training setup ---------- */
 openSetup(m){
  this.setupMode=m;const s=this.sel[m];$('suTitle').textContent=m==='classic'?'Classic':'Training';
  $('suDiffBox').hidden=m!=='training';$('suNote').textContent=m==='classic'?'Casual matches without rank consequences. Your team against another team.'+(this.onlineOk()?' Wins and losses count on the Duels leaderboard.':''):'Practice against AI opponents. Nothing is saved.';
  this.paintSetup();show('classic');
 },
 mapsFor(n){return n>=5?bigMaps():MAPS},
 paintSetup(){
  const m=this.setupMode,s=this.sel[m];
  document.querySelectorAll('#suSize button').forEach(b=>b.classList.toggle('on',+b.dataset.n===s.n));
  document.querySelectorAll('#suMode button').forEach(b=>b.classList.toggle('on',b.dataset.m===s.m));
  document.querySelectorAll('#suDiff button').forEach(b=>b.classList.toggle('on',+b.dataset.d===(s.d||2)));
  const list=this.mapsFor(s.n);if(s.map!=='any'&&!list.some(x=>x.id===s.map))s.map='any';
  $('suMap').innerHTML='<option value="any">Random map</option>'+list.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');$('suMap').value=s.map;
  const ai=m==='training'?'AI ':'';$('suRule').textContent=(s.n>1?'You and '+(s.n-1)+' '+ai+'teammate'+(s.n>2?'s':''):'You')+' vs '+s.n+' '+ai+'player'+(s.n>1?'s':'')+'. '+(s.m==='elim'?'Elimination: no respawns, first team to '+TEAM_ROUNDS+' rounds wins.':'Team Deathmatch: respawn after '+TEAM_RESPAWN+' seconds, first team to '+TEAM.killTarget(s.n)+' kills wins.')+(s.n>=5?' 5v5 uses big maps only.':'');
  $('suGo').textContent='Start '+s.n+'v'+s.n;
 },
 startSetup(){
  const m=this.setupMode,s=this.sel[m];this.save();initAudio();
  const list=this.mapsFor(s.n),map=s.map==='any'?pick(list).id:s.map;
  TEAM.start({kind:m,mode:s.m,size:s.n,mapId:map,diff:m==='training'?(s.d||2):2});
 },

 /* ---------- Custom Match ---------- */
 openCustom(){this.roomNote(this.onlineOk()?'':'Custom rooms need an online account.');this.paintRoom();show('custom')},
 roomNote(t){const e=$('cNote');if(e)e.textContent=t||''},
 paintRoom(){
  const r=NM.room,inRoom=!!r;$('cStart0').hidden=inRoom;$('cRoom').hidden=!inRoom;
  $('cCreate').disabled=$('cJoin').disabled=!this.onlineOk();
  if(!inRoom)return;
  $('cCode').textContent=r.code;
  $('cPlayers').innerHTML=r.players.map((p,i)=>'<div class="nvp'+(p.uid===AUTH.uid?' me':'')+'"><span>'+esc(p.name)+(p.host?' · host':'')+'</span><small>Team '+(i%2?'2':'1')+'</small></div>').join('')||'<p class="note">Waiting…</p>';
  const c=r.cfg,h=r.host;
  const seg=(id,vals,cur,att,lab)=>$(id).querySelectorAll('button').forEach(b=>{b.classList.toggle('on',String(b.dataset[att])===String(cur));b.disabled=!h});
  seg('cSize',0,c.size,'n');seg('cMode',0,c.mode,'m');seg('cDiff',0,c.diff,'d');
  $('cMap').innerHTML='<option value="any">Random map</option>'+(c.size>=5?bigMaps():MAPS).map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('');$('cMap').value=c.map;$('cMap').disabled=!h;
  $('cFill').checked=!!c.fill;$('cFill').disabled=!h;$('cGo').hidden=!h;$('cWait').hidden=h;
 },
};

/* ---------- wiring ---------- */
HOME.pref();
{const _rm=renderMenu;renderMenu=function(){_rm();HOME.render()}}
{const _r=ONLINE.render.bind(ONLINE);ONLINE.render=function(){_r();HOME.paintOnline()}}
setInterval(()=>{if($('menu').classList.contains('on'))HOME.sync()},700);
setInterval(()=>{if(NM.searching)HOME.paintSearch()},1000);

$('hModes').addEventListener('click',e=>{const b=e.target.closest('.hMode');if(!b)return;HOME.mode=b.dataset.m;HOME.save();HOME.paintModes();SFX.click()});
$('hMaps').addEventListener('click',e=>{const b=e.target.closest('.hMap');if(b)HOME.pickMap(+b.dataset.i)});
$('hMapL').onclick=()=>$('hMaps').scrollBy({left:-260,behavior:'smooth'});$('hMapR').onclick=()=>$('hMaps').scrollBy({left:260,behavior:'smooth'});
$('hNew').onclick=()=>{const i=MAPS.findIndex(m=>m.id===$('hNew').dataset.m);if(i>=0)HOME.pickMap(i)};
$('hPlay').onclick=()=>HOME.play();
$('hCreate').onclick=()=>{initAudio();SFX.click();HOME.openCustom();if(HOME.onlineOk())NM.createRoom()};
$('hFind').onclick=()=>{initAudio();SFX.click();HOME.openRanked();if(HOME.onlineOk()&&!NM.searching&&!(NM.party&&!NM.partyLead))NM.search()};
$('hJoin').onclick=()=>{initAudio();SFX.click();HOME.openCustom();setTimeout(()=>$('cCodeIn').focus(),50)};
$('hOnline').addEventListener('click',e=>{const b=e.target.closest('.hInv');if(b){SFX.click();NM.invite(b.dataset.u)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-leave]');if(b){SFX.click();NM.leaveParty()}});
$('hOnToggle').onclick=()=>$('hOnBox').classList.toggle('open');
$('pinvYes').onclick=()=>NM.acceptInv();$('pinvNo').onclick=()=>NM.declineInv();
$('qPill').onclick=()=>NM.cancel();

/* ranked screen */
$('rFind').onclick=()=>{initAudio();SFX.click();if(HOME.onlineOk()&&NM.search())$('rMsg').textContent=''};
$('rCancel').onclick=()=>{SFX.click();NM.cancel()};
$('rBack').onclick=()=>{SFX.click();HOME.back()};

/* classic / training */
$('suSize').addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(!b)return;HOME.sel[HOME.setupMode].n=+b.dataset.n;HOME.paintSetup();SFX.click()});
$('suMode').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(!b)return;HOME.sel[HOME.setupMode].m=b.dataset.m;HOME.paintSetup();SFX.click()});
$('suDiff').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(!b)return;HOME.sel[HOME.setupMode].d=+b.dataset.d;HOME.paintSetup();SFX.click()});
$('suMap').addEventListener('change',()=>{HOME.sel[HOME.setupMode].map=$('suMap').value});
$('suGo').onclick=()=>HOME.startSetup();
$('suBack').onclick=()=>{HOME.save();SFX.click();HOME.back()};

/* custom */
$('cCreate').onclick=()=>{SFX.click();NM.createRoom()};
$('cJoin').onclick=()=>{SFX.click();NM.joinRoom($('cCodeIn').value)};
$('cCodeIn').addEventListener('keydown',e=>{if(e.key==='Enter')NM.joinRoom($('cCodeIn').value)});
$('cSize').addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(b)NM.roomSet({size:+b.dataset.n})});
$('cMode').addEventListener('click',e=>{const b=e.target.closest('button[data-m]');if(b)NM.roomSet({mode:b.dataset.m})});
$('cDiff').addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(b)NM.roomSet({diff:+b.dataset.d})});
$('cMap').addEventListener('change',()=>NM.roomSet({map:$('cMap').value}));
$('cFill').addEventListener('change',()=>NM.roomSet({fill:$('cFill').checked}));
$('cGo').onclick=()=>{SFX.click();NM.roomStart()};
$('cLeave').onclick=()=>{SFX.click();NM.closeRoom();HOME.paintRoom()};
$('cBack').onclick=()=>{SFX.click();NM.closeRoom(true);HOME.back()};

/* map vote */
$('nvMaps').addEventListener('click',e=>{const b=e.target.closest('.vmap2');if(b){SFX.click();NM.vote(b.dataset.m)}});
$('nvLeave').onclick=()=>{NM.abort();HOME.hideVote();HOME.back()};

/* the plain menu buttons that stay */
$('bHome').onclick=()=>{SFX.click();HOME.pickMap(Math.floor(Math.random()*MAPS.length))};
