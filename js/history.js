/* Combat Arena · Ranked overview, Top 10, game history, win rate and player look-up. Made by Jay Bohol.
   Everything here is saved on the server (supabase/history_ranks.sql), so it follows your account to any browser. */
'use strict';
SCREENS.push('rkov','prof');
const KIND_LABEL={ranked:'Ranked',classic:'Classic',custom:'Custom',duel:'1v1 Duel'};
const fmt=n=>Math.round(+n||0).toLocaleString();
const pct=(a,b)=>b>0?Math.round(a/b*1000)/10:0;
const HIST={
 from:'menu',uid:null,tab:'stats',filter:'all',rows:null,prof:null,busy:0,
 online(){return AUTH.kind==='online'&&!!AUTH.sb&&!!AUTH.uid},
 /* ---- saving a finished game (Classic, Custom and 1v1 duels; Ranked is saved by record_ranked itself) ---- */
 record(kind,match,res,o){
  o=o||{};if(!this.online()||!match)return;
  AUTH.sb.rpc('record_history',{p_match:String(match).replace(/[^A-Za-z0-9-]/g,'-').slice(0,60),p_kind:kind,p_result:res,p_map:String(o.map||'').slice(0,40),p_mode:String(o.mode||'').slice(0,24),
   p_size:Math.max(1,Math.min(5,o.size||1)),p_kills:Math.max(0,Math.min(80,Math.round(o.k||0))),p_deaths:Math.max(0,Math.min(80,Math.round(o.d||0))),p_assists:Math.max(0,Math.min(80,Math.round(o.a||0))),
   p_damage:Math.max(0,Math.min(20000,Math.round(o.dmg||0))),p_perf:String(o.perf||'').slice(0,12),p_left:!!o.left}).then(r=>{if(r&&r.error)console.warn('record_history',r.error.message)},e=>console.warn(e))},
 /* ---- Ranked overview + Top 10 ---- */
 openRanked(){
  this.from='menu';$('rkQ').value='';$('rkRes').innerHTML='';this.paintMine();this.paintTiers();this.loadTop();show('rkov');
  if(this.online())RK.load().then(()=>this.paintMine())},
 paintMine(){
  const r=rankFor(RK.pts),el=$('rkLine2');if(!el)return;
  el.innerHTML=rankBadge(RK.pts,1)+'<div><b>'+esc(r.name)+'</b> · '+RK.pts+' rank points<div class="rkbar"><i style="width:'+Math.round(r.prog*100)+'%"></i></div><small>'+(r.next?r.toNext+' points to '+esc(r.next.n):'You are at the top')+' · '+RK.w+'W '+RK.l+'L '+RK.d+'D</small>'+this.errNote()+'</div>'},
 errNote(){return AUTH.kind==='online'&&RK.err&&RK.err!=='offline'?'<small class="rkerr">Your rank could not be loaded from the server, so it is only kept in this browser right now.</small>':''},
 paintTiers(){
  const me=rankFor(RK.pts).i;
  $('rkTiers').innerHTML=RANKS.map((t,i)=>{const nx=RANKS[i+1];return '<div class="rkT'+(i===me?' me':'')+'" style="--rc:'+t.c+'">'+rankBadge(t.min)+'<b>'+esc(t.n)+'</b><span>'+t.min+(nx?' – '+(nx.min-1):'+')+' RP</span>'+(i===me?'<em>You</em>':'')+'</div>'}).join('');
  $('rkRules').innerHTML='<div class="rkR"><b class="up">Victory</b><span>+'+RANK_POINTS.win+'</span></div><div class="rkR"><b class="dn">Defeat</b><span>'+RANK_POINTS.loss+'</span></div><div class="rkR"><b>Draw</b><span>0</span></div>'+
   '<p class="note">On top of that, your performance in the match adds or removes a few points: <b class="up">Excellent +5</b> · <b class="up">Good +3</b> · Average 0 · <b class="dn">Poor −2</b>. It is worked out from your eliminations, assists, how long you stayed in the fight, your damage and how much you helped the team, compared with everyone in the lobby.</p>'+
   '<p class="note">Best case is +20 for a win, worst case −12 for a loss. Points never go below 0.</p>'+
   '<p class="note"><b class="dn">Leaving a ranked match counts as a loss and costs the full −12, even if your team is winning.</b> Closing the game in the middle of a match counts as leaving too.</p>'+
   '<p class="note">You are matched with players of a similar hidden skill rating first. Ranked is played 5v5 on the big maps.</p>'},
 async loadTop(){
  const el=$('rkTop');el.innerHTML='<p class="note">Loading…</p>';
  if(!this.online()){el.innerHTML='<p class="note">Sign in with an online account to see the Top 10.</p>';return}
  try{const r=await AUTH.sb.from('ranked_board').select('id,name,points,wins,losses,draws').order('points',{ascending:false}).order('wins',{ascending:false}).limit(10);
   if(r.error)throw r.error;
   el.innerHTML=this.list(r.data||[],'No ranked games have been played yet. Be the first!')}
  catch(e){console.warn('ranked_board',e);el.innerHTML='<p class="note">The Top 10 could not be loaded. The owner needs to run supabase/history_ranks.sql in Supabase.</p>'}},
 list(rows,empty){
  if(!rows.length)return '<p class="note">'+esc(empty)+'</p>';
  return rows.map((p,i)=>{const g=(p.wins||0)+(p.losses||0)+(p.draws||0),me=p.id===AUTH.uid;
   return '<button class="rkP'+(me?' me':'')+'" data-u="'+esc(p.id)+'" type="button"><span class="no">'+(p.rank||i+1)+'</span>'+rankBadge(p.points)+'<span class="nm"><b>'+esc(p.name)+(me?' (you)':'')+'</b><small>'+esc(rankFor(p.points).name)+(g?' · '+pct(p.wins||0,g)+'% wins':'')+'</small></span><span class="pt">'+fmt(p.points)+' RP</span></button>'}).join('')},
 async search(){
  const q=$('rkQ').value.trim(),el=$('rkRes');
  if(q.length<2){el.innerHTML='<p class="note">Type at least 2 letters.</p>';return}
  if(!this.online()){el.innerHTML='<p class="note">Sign in with an online account to look up players.</p>';return}
  el.innerHTML='<p class="note">Searching…</p>';
  try{const r=await AUTH.sb.rpc('find_players',{p_q:q});if(r.error)throw r.error;
   el.innerHTML=this.list((r.data||[]).map(p=>({id:p.id,name:p.name,points:p.points,rank:'·'})),'No player with that name.')}
  catch(e){console.warn('find_players',e);el.innerHTML='<p class="note">Could not search right now.</p>'}},
 /* ---- one player's history and win rate (yours from Account, anyone's from the Top 10 or a search) ---- */
 open(uid,tab,from){
  this.uid=uid||AUTH.uid;this.tab=tab||'stats';this.from=from||'acct';this.filter='all';this.rows=null;this.prof=null;
  show('prof');this.load()},
 isMe(){return this.uid===AUTH.uid},
 async load(){
  const tok=++this.busy,body=$('pfBody');this.paintHead();body.innerHTML='<p class="note">Loading…</p>';
  if(!this.online()){body.innerHTML='<p class="note">Game history and win rate are saved on the server. Sign in with an online account to use them.</p>';$('pfFilter').innerHTML='';return}
  try{
   const [a,b]=await Promise.all([AUTH.sb.rpc('player_profile',{p_user:this.uid}),AUTH.sb.rpc('player_history',{p_user:this.uid,p_kind:null})]);
   if(tok!==this.busy)return;
   if(a.error)throw a.error;if(b.error)throw b.error;
   this.prof=(a.data&&a.data[0])||null;this.rows=b.data||[];
   if(this.isMe()&&this.prof){RK.pts=this.prof.points;RK.w=this.prof.wins;RK.l=this.prof.losses;RK.d=this.prof.draws;RK.paint()}
   this.paintHead();this.paint()}
  catch(e){if(tok!==this.busy)return;console.warn('profile',e);body.innerHTML='<p class="note">Could not load this. The owner needs to run supabase/history_ranks.sql in Supabase.</p>'}},
 paintHead(){
  const p=this.prof,name=p?p.name:this.isMe()?AUTH.name:'Player',pts=p?p.points:this.isMe()?RK.pts:0,r=rankFor(pts);
  $('pfHead').innerHTML=rankBadge(pts,1)+'<div><h2 class="tt">'+esc(name)+(this.isMe()?' <small>(you)</small>':'')+'</h2><div class="pfSub">'+esc(r.name)+' · '+fmt(pts)+' RP'+(p&&p.place?' · #'+p.place+' in the world':'')+'</div></div>';
  $('pfTabS').classList.toggle('pri',this.tab==='stats');$('pfTabH').classList.toggle('pri',this.tab==='hist')},
 paint(){
  const body=$('pfBody'),flt=$('pfFilter');
  if(this.tab==='stats'){flt.innerHTML='';body.innerHTML=this.statsHtml();return}
  const kinds=this.isMe()?['all','ranked','classic','custom','duel']:['ranked'];if(!kinds.includes(this.filter))this.filter=kinds[0];
  flt.innerHTML=kinds.length>1?kinds.map(k=>'<button type="button" data-f="'+k+'" class="'+(k===this.filter?'on':'')+'">'+(k==='all'?'All':KIND_LABEL[k])+'</button>').join(''):'';
  const rows=(this.rows||[]).filter(r=>this.filter==='all'||r.kind===this.filter);
  body.innerHTML=(this.isMe()?'':'<p class="note">Showing this player\'s Ranked games.</p>')+(rows.length?rows.map(r=>this.row(r)).join(''):'<p class="note">No games here yet.</p>')+(rows.length?'<p class="note">The last 100 games are kept.</p>':'')},
 row(r){
  const res=r.left_early?'Left match':r.result==='win'?'Victory':r.result==='loss'?'Defeat':'Draw',cls=r.left_early?'loss':r.result;
  const d=new Date(r.played_at),when=isNaN(d)?'':d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const pts=r.kind==='ranked'?'<span class="hpt '+(r.delta>0?'up':r.delta<0?'dn':'')+'">'+(r.delta>0?'+':'')+r.delta+' RP</span>':'<span class="hpt kd">'+esc(KIND_LABEL[r.kind]||r.kind)+'</span>';
  const mode=r.kind==='duel'?(r.mode||'1v1'):(KIND_LABEL[r.kind]+' '+r.size+'v'+r.size+(r.mode?' · '+r.mode:''));
  const kda=r.kind==='duel'?'<b>'+r.kills+' – '+r.deaths+'</b><small>rounds</small>':'<b>'+r.kills+' / '+r.deaths+' / '+r.assists+'</b><small>K / D / A</small>';
  const dmg=r.kind==='duel'?'<b>'+(r.perf?esc(r.perf):'—')+'</b><small>&nbsp;</small>':'<b>'+fmt(r.damage)+' dmg</b><small>'+(r.perf?esc(r.perf):'—')+'</small>';
  return '<div class="hrow '+cls+'"><div class="hres"><b>'+res+'</b>'+pts+'</div><div class="hmid"><b>'+esc(r.map||'Unknown map')+'</b><small>'+esc(mode)+' · '+esc(when)+'</small></div><div class="hkda">'+kda+'</div><div class="hdmg">'+dmg+'</div></div>'},
 statsHtml(){
  const p=this.prof;if(!p)return '<p class="note">No ranked games yet.</p>';
  const g=p.wins+p.losses+p.draws,kd=p.deaths?Math.round(p.kills/p.deaths*100)/100:p.kills,r=rankFor(p.points);
  const t=(l,v,s)=>'<div class="stT"><small>'+l+'</small><b>'+v+'</b>'+(s?'<em>'+s+'</em>':'')+'</div>';
  return '<div class="stBig"><div><small>Ranked win rate</small><b>'+(g?pct(p.wins,g)+'%':'—')+'</b></div><div class="stWL"><span class="up">'+p.wins+' W</span><span class="dn">'+p.losses+' L</span><span>'+p.draws+' D</span><em>'+g+' ranked games</em></div></div>'+
   '<div class="stGrid">'+t('Kills',fmt(p.kills))+t('Deaths',fmt(p.deaths))+t('K/D',kd)+t('Assists',fmt(p.assists))+t('Total damage',fmt(p.damage))+t('Damage per game',g?fmt(p.damage/g):'—')+t('Best win streak',p.best_streak)+t('Games left early',p.leaves)+'</div>'+
   '<div class="tag">Rank</div><div class="stGrid">'+t('Current rank',esc(r.name),fmt(p.points)+' RP')+t('Highest points',fmt(p.peak),esc(rankFor(p.peak).name))+t('World place',p.place?'#'+p.place:'—')+t('To next rank',r.next?r.toNext+' RP':'Top rank',r.next?esc(r.next.n):'')+'</div>'}
};
/* ---- wiring ---- */
$('bRanked').onclick=()=>{initAudio();SFX.click();HIST.openRanked()};
$('rkvBack').onclick=()=>{renderMenu();show('menu')};
$('rkPlay').onclick=()=>{initAudio();SFX.click();HOME.openRanked()};
$('rkGo').onclick=()=>HIST.search();
$('rkQ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();HIST.search()}});
const _pick=e=>{const b=e.target.closest('button[data-u]');if(!b)return;SFX.click();HIST.open(b.dataset.u,'stats','rkov')};
$('rkTop').addEventListener('click',_pick);$('rkRes').addEventListener('click',_pick);
$('pfTabS').onclick=()=>{HIST.tab='stats';HIST.paintHead();HIST.rows?HIST.paint():HIST.load()};
$('pfTabH').onclick=()=>{HIST.tab='hist';HIST.paintHead();HIST.rows?HIST.paint():HIST.load()};
$('pfFilter').addEventListener('click',e=>{const b=e.target.closest('button[data-f]');if(!b)return;HIST.filter=b.dataset.f;HIST.paint()});
$('pfBack').onclick=()=>{if(HIST.from==='rkov'){HIST.paintMine();show('rkov')}else if(HIST.from==='acct')openAccount();else{renderMenu();show('menu')}};
$('acHist').onclick=()=>HIST.open(AUTH.uid,'hist','acct');
$('acStats').onclick=()=>HIST.open(AUTH.uid,'stats','acct');
/* clicking your name and picture at the top-left opens your account (History and Win rate buttons are there) */
{const hp=$('hProf');hp.onclick=()=>{initAudio();SFX.click();openAccount()};hp.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hp.onclick()}})}
/* the rank card also tells you when the server could not be reached */
{const _p=RK.paint.bind(RK);RK.paint=function(){_p();const el=document.getElementById('rkLine');if(el&&HIST.errNote()){const d=el.querySelector('div');if(d)d.insertAdjacentHTML('beforeend',HIST.errNote())}}}
/* 1v1 duels write a history row too */
{const _r=DUEL.report.bind(DUEL);DUEL.report=function(res){const first=!this.reported&&!!this.id;_r(res);
  if(first){const mp=MAPS.find(m=>m.id===(this.map||(this.me&&this.me.map)));HIST.record('duel','duel-'+this.id,res,{map:mp?mp.name:'',mode:'vs '+(this.opp?this.opp.name:'Rival'),size:1,k:this.my,d:this.their,perf:this._left?'Left':'',left:!!this._left});this._left=false}}}
{const _q=DUEL.quit.bind(DUEL);DUEL.quit=function(){if(this.active&&this.state!=='done')this._left=true;_q()}}
