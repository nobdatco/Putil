/* Combat Arena · ranks. Nine rank tiers by rank points, a hidden MMR for matchmaking, the performance score,
   the rank-point and MMR formulas, human-looking names for filler players, and AI difficulty by lobby MMR.
   Made by Jay Bohol. */
'use strict';
const RANKS=[
 {n:'Bronze',min:0,c:'#cd7f32'},{n:'Silver',min:100,c:'#c3cbd4'},{n:'Gold',min:250,c:'#ffc933'},
 {n:'Platinum',min:450,c:'#52d6c6'},{n:'Diamond',min:700,c:'#5db7ff'},{n:'Master',min:1000,c:'#b06bff'},
 {n:'Grandmaster',min:1500,c:'#ff5a6a'},{n:'Legend',min:2000,c:'#ff9a2e'},{n:'Mythic',min:2500,c:'#ff3df0'}];
function rankFor(p){p=Math.max(0,Math.floor(+p||0));let i=0;for(let k=0;k<RANKS.length;k++)if(p>=RANKS[k].min)i=k;
 const r=RANKS[i],nx=RANKS[i+1]||null;return{i,name:r.n,c:r.c,min:r.min,next:nx,toNext:nx?nx.min-p:0,prog:nx?(p-r.min)/(nx.min-r.min):1}}
/* a small round badge: coloured shield with the tier's first letter */
function rankBadge(p,big){const r=rankFor(p);return '<span class="rkb'+(big?' big':'')+'" style="--rc:'+r.c+'" title="'+esc(r.name)+'"><i>'+r.name.charAt(0)+'</i></span>'}

/* ---- matchmaking numbers ---- */
const MMR_START=800;
const mmrQuality=d=>d<=100?'Excellent':d<=200?'Good':d<=300?'Acceptable':'Avoid';
const RANK_POINTS={win:15,loss:-10,draw:0};
/* AI difficulty comes from the average MMR of the lobby */
function diffFromMmr(avg){return avg<700?1:avg<1100?2:3}
const DIFF={
 1:{n:'Beginner',acc:.6,cd:1.45,dmg:.8,react:.5,spd:.9},
 2:{n:'Normal',acc:1,cd:1,dmg:1,react:.3,spd:1},
 3:{n:'Hard',acc:1.4,cd:.78,dmg:1.12,react:.18,spd:1.08},
 4:{n:'Pro',acc:1.7,cd:.66,dmg:1.2,react:.13,spd:1.13},
 5:{n:'Extreme',acc:2.0,cd:.55,dmg:1.28,react:.09,spd:1.18}};
/* chance (in %) of each AI player being Beginner, Normal, Hard, Pro or Extreme, by the rank of the human players */
const DIFF_DIST=[[35,35,20,8,2],[25,32,25,13,5],[18,27,27,18,10],[12,23,28,23,14],[8,17,27,28,20],[5,13,24,30,28],[3,9,20,32,36],[2,6,17,33,42],[1,4,10,30,55]];
function rollDiff(pts){const w=DIFF_DIST[rankFor(pts).i]||DIFF_DIST[0];let x=Math.random()*100;for(let i=0;i<5;i++){x-=w[i];if(x<0)return i+1}return 5}

/* ---- performance: never kills alone ----
   eliminations 30%, assists 15%, objective participation 25%, damage 20%, team contribution 10%
   Objective participation here = how much of the match you stayed in the fight (rounds you survived in Elimination,
   time alive in Team Deathmatch). Every other number is compared with the lobby average so it works for any mode. */
const PERF_W={elim:.30,assist:.15,obj:.25,dmg:.20,team:.10};
function perfScore(me,all,teamKills,objective){
 const n=Math.max(1,all.length),avg=f=>all.reduce((s,m)=>s+(f(m)||0),0)/n;
 const norm=(x,a)=>a<=0?(x>0?1:.4):Math.max(0,Math.min(1,x/(a*1.8)));
 const e=norm(me.k,avg(m=>m.k)),a=norm(me.a,avg(m=>m.a)),d=norm(me.dmg,avg(m=>m.dmg));
 const t=teamKills>0?Math.max(0,Math.min(1,((me.k+me.a)/teamKills)/(1.8/Math.max(1,all.length/2)))):.4;
 const o=Math.max(0,Math.min(1,objective));
 return PERF_W.elim*e+PERF_W.assist*a+PERF_W.obj*o+PERF_W.dmg*d+PERF_W.team*t}
function perfLabel(s){return s>=.75?{n:'Excellent',b:5}:s>=.55?{n:'Good',b:3}:s>=.35?{n:'Average',b:0}:{n:'Poor',b:-2}}
/* rank points: result points plus the performance adjustment, never below 0 */
function rankDelta(res,perf){return RANK_POINTS[res]+perfLabel(perf).b}
/* hidden MMR: Elo style, K=24 */
function mmrDelta(res,teamMmr,oppMmr,perf){const E=1/(1+Math.pow(10,(oppMmr-teamMmr)/400)),S=res==='win'?1:res==='draw'?.5:0;return Math.round(24*(S-E)+(perf-.5)*8)}

/* ---- names and faces for filler players (they look like any other player) ---- */
const NAME_A=['Kenzo','Mika','Renz','Dark','Shadow','Pixel','Nova','Ghost','Viper','Blaze','Echo','Storm','Frost','Ace','Drift','Lunar','Toxic','Hex','Zero','Rogue','Cobra','Falcon','Jinx','Kai','Rin','Sora','Yuki','Rafa','Luna','Tala','Bato','Migs','Dex','Axel','Nico','Ryu','Zane','Cyrus','Ivan','Leo','Mara','Sage','Troy','Vex','Wren','Onyx','Pogi','Ching','Jiro','Kuya'];
const NAME_B=['FPS','Playz','Gaming','Striker','YT','PH','X','TV','Pro','Main','Sniper','Kills','Clutch','Wolf','Exe','Gamer','HD','Bolt','Zone','Rush'];
function humanName(used){
 const r=a=>a[Math.floor(Math.random()*a.length)];
 for(let t=0;t<40;t++){
  const a=r(NAME_A),b=r(NAME_B),n=Math.floor(Math.random()*99)+1,p=Math.random();
  let s=p<.28?a+b:p<.5?a+n:p<.66?a+'_'+b:p<.8?(a+b).toLowerCase():p<.9?a+b+n:a.toUpperCase()+n;
  s=s.slice(0,16);if(!used||!used.has(s.toLowerCase())){if(used)used.add(s.toLowerCase());return s}}
 return 'Player'+Math.floor(Math.random()*9000+1000)}
function botFace(){const f=(typeof FACES!=='undefined'?FACES:[]);return f.length&&Math.random()<.6?f[Math.floor(Math.random()*f.length)].id:''}

/* ---- my rank, kept in Supabase (supabase/ranked.sql) with a local copy so the screen never waits ---- */
const RK={pts:0,mmr:MMR_START,w:0,l:0,d:0,peak:0,k:0,de:0,a:0,dmg:0,best:0,leaves:0,ok:false,err:'',
 key(){return 'ca_rank_'+(AUTH.uid||AUTH.name||'guest')},
 loadLocal(){try{const j=JSON.parse(localStorage.getItem(this.key())||'{}');this.pts=+j.pts||0;this.mmr=+j.mmr||MMR_START;this.w=+j.w||0;this.l=+j.l||0;this.d=+j.d||0;this.peak=+j.peak||0;this.k=+j.k||0;this.de=+j.de||0;this.a=+j.a||0;this.dmg=+j.dmg||0;this.best=+j.best||0}catch(e){}},
 saveLocal(){try{localStorage.setItem(this.key(),JSON.stringify({pts:this.pts,mmr:this.mmr,w:this.w,l:this.l,d:this.d,peak:this.peak,k:this.k,de:this.de,a:this.a,dmg:this.dmg,best:this.best}))}catch(e){}},
 /* the server copy is the truth: it follows your account to any browser. This browser's copy only fills the screen until it answers. */
 async load(){
  this.ok=false;this.err='';this.loadLocal();this.paint();
  if(AUTH.kind!=='online'||!AUTH.sb||!AUTH.uid){this.err='offline';return}
  try{
   try{await AUTH.sb.rpc('ranked_settle')}catch(e){} /* a ranked match you closed without finishing counts as left */
   try{const c=await AUTH.sb.rpc('queue_settle');if(!c.error)this.credit=c.data;
    if(localStorage.getItem('ca-q'))setTimeout(()=>{localStorage.removeItem('ca-q');NM.search()},500)}catch(e){} /* reopened in time: resume */
   const r=await AUTH.sb.from('ranked_stats').select('*').eq('id',AUTH.uid).maybeSingle();
   if(r.error)throw r.error;
   if(r.data){const x=r.data;this.pts=x.points;this.mmr=x.mmr;this.w=x.wins;this.l=x.losses;this.d=x.draws;this.peak=x.peak;this.k=x.kills||0;this.de=x.deaths||0;this.a=x.assists||0;this.dmg=+x.damage||0;this.best=x.best_streak||0;this.leaves=x.leaves||0}
   else{this.pts=0;this.mmr=MMR_START;this.w=this.l=this.d=this.peak=this.k=this.de=this.a=this.dmg=this.best=0} /* no row yet: a brand new account on the server */
   this.ok=true;this.saveLocal();this.paint()}
  catch(e){this.err=(e&&e.message)||'error';console.warn('ranked_stats',this.err);this.paint()}},
 paint(){const r=rankFor(this.pts),el=document.getElementById('hRank');if(el)el.innerHTML=rankBadge(this.pts)+'<span><b>'+esc(r.name)+'</b><small>'+this.pts+' RP'+(r.next?' · '+r.toNext+' to '+esc(r.next.n):' · top rank')+'</small></span>';
  const rl=document.getElementById('rkLine');if(rl)rl.innerHTML=rankBadge(this.pts,1)+'<div><b>'+esc(r.name)+'</b> · '+this.pts+' rank points<div class="rkbar"><i style="width:'+Math.round(r.prog*100)+'%"></i></div><small>'+(r.next?r.toNext+' points to '+esc(r.next.n):'You are at the top')+' · '+this.w+'W '+this.l+'L '+this.d+'D</small></div>'},
 /* apply a finished ranked match; the server answer wins if it arrives */
 apply(res,perf,teamMmr,oppMmr){const d=rankDelta(res,perf),dm=mmrDelta(res,teamMmr,oppMmr,perf),old=this.pts;
  this.pts=Math.max(0,this.pts+d);this.mmr=Math.max(100,this.mmr+dm);if(res==='win')this.w++;else if(res==='loss')this.l++;else this.d++;this.peak=Math.max(this.peak,this.pts);this.saveLocal();this.paint();
  return{delta:this.pts-old,raw:d,mmr:dm,from:old,to:this.pts,perf:perfLabel(perf).n}}
};
