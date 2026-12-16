/* Jay Bohol · UI: screens, HUD, menus, armory, settings, login, leaderboard, touch controls */
const MODE={cur:'intro',setBack:'menu'};
const SCREENS=['intro','load','login','menu','arm','lb','set','pause','over','hud','admin','ctl','acct'];
/* on phones, go fullscreen when a match starts so the browser bars do not eat the screen */
function goFull(){try{if(document.fullscreenElement||document.webkitFullscreenElement)return;const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;if(!f)return;const r=f.call(d,{navigationUI:'hide'});if(r&&r.then)r.then(()=>{try{screen.orientation.lock('landscape').catch(()=>{})}catch(_){}} ).catch(()=>{})}catch(_){}}
function show(id){for(const s of SCREENS)$(s).classList.toggle('on',s===id);$('tc').classList.toggle('on',id==='hud'&&!!SETTINGS.touch);if(id==='hud'&&SETTINGS.touch&&!document.body.classList.contains('hudedit'))goFull()}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function feed(t){const d=document.createElement('div');d.textContent=t;$('feed').prepend(d);setTimeout(()=>d.remove(),1600)}
let msgT=0;function bigMsg(t,s){const m=$('msg');m.textContent=t;if(s){const sm=document.createElement('small');sm.textContent=s;m.appendChild(sm)}m.style.opacity=1;msgT=2.2}
function hudHp(){$('hHpN').textContent=Math.ceil(P.hp);$('hHpB').style.width=(P.hp/P.maxHp*100)+'%'}
function hudAmmo(){const w=cw(),a=P.ammo[w.id];if(!a)return;$('hWep').textContent=w.name;$('hAmmo').textContent=a.mag;$('hRes').textContent='/ '+a.res;$('tAim').textContent=w.fan?'FAN':w.scope?'SCOPE':'AIM';$('hRl').textContent=P.rl>0?'Reloading':a.mag===0?(a.res?'Press R':(SETTINGS.touch?'Out of ammo: pause to buy ($'+AMMO_REFILL+')':'Out of ammo: press B to buy ($'+AMMO_REFILL+')')):a.res===0?'Low ammo: B buys more':''}
function hudTop(){if(!MATCH.map)return;$('hMap').textContent=MATCH.map.name;$('hWave').textContent=MATCH.state==='done'?'Border secured':'Wave '+Math.max(1,MATCH.wave)+' of '+WAVES+' · '+(ENEMIES.length+MATCH.queue.length)+' hostiles';$('hScore').textContent=MATCH.score;$('hCashN').textContent='+$'+MATCH.cash}
let bossSig='';
function hudBoss(){const bs=ENEMIES.filter(e=>e.boss);const sig=bs.map(e=>e.type+Math.ceil(e.hp)+'/'+Math.ceil(e.shield||0)).join();if(sig===bossSig)return;bossSig=sig;
 $('boss').innerHTML=bs.map(e=>'<div class="bb"><div class="bh"><span>'+esc(e.T.name)+'</span><b class="bhp">'+(e.shMax?'Shield '+Math.ceil(e.shield)+' · ':'')+Math.max(0,Math.ceil(e.hp))+' / '+e.max+'</b></div>'+(e.shMax?'<div class="bar sh"><i style="width:'+Math.max(0,e.shield/e.shMax*100)+'%"></i></div>':'')+'<div class="bar"><i style="width:'+Math.max(0,e.hp/e.max*100)+'%"></i></div></div>').join('')}

/* ---------- flow ---------- */
function loading(title,sub,tips,dur,mid,done){
 MODE.cur='load';show('load');$('lmap').textContent=title;$('lsub').textContent=sub;$('ltip').textContent=pick(tips);
 const t0=performance.now();let midDone=false;
 (function step(){const k=Math.min(1,(performance.now()-t0)/dur),e=1-Math.pow(1-k,2);$('lbar').style.width=(e*100)+'%';$('lpct').textContent=Math.round(e*100)+'%';
  if(k>.45&&!midDone){midDone=true;mid&&mid()}if(k<1)setTimeout(step,40);else setTimeout(done,200)})();
}
function startRun(m){
 loadout={pri:AUTH.save.pri,sec:AUTH.save.sec};
 loading(m.name,m.side,m.tips.concat(GENERAL_TIPS),1700,()=>{clearActors();buildMap(m);applyQuality()},()=>{
  MATCH.start(m);STRIKE.cd=0;if(STRIKE.active){scene.remove(STRIKE.active.g);STRIKE.active=null}bossSig='';$('boss').innerHTML='';MODE.cur='play';show('hud');hudHp();hudAmmo();hudTop();bigMsg(m.name,m.side);
 });
}
let nextIsNew=false;
function endScreen(t,s,btn,won){MODE.cur='over';nextIsNew=won;try{document.exitPointerLock()}catch(e){}mouseL=mouseR=false;$('oT').textContent=t;$('oS').textContent=s;$('oNext').textContent=btn;show('over');for(const k in VM)VM[k].visible=false}
function pauseGame(){if(MODE.cur!=='play')return;MODE.cur='pause';mouseL=mouseR=false;try{document.exitPointerLock()}catch(e){}renderPauseInfo();show('pause')}
function renderPauseInfo(){$('pInfo').textContent=MATCH.map.name+' · Wave '+MATCH.wave+' · Score '+MATCH.score+' · Cash $'+cashAvail();$('pAmmo').textContent='Buy spare ammo · $'+AMMO_REFILL;$('pAmmo').disabled=cashAvail()<AMMO_REFILL}
function resume(){MODE.cur='play';show('hud');if(!SETTINGS.touch)tryLock();initAudio()}
function toMenu(){MATCH.quit();AUTH.loadMotd();AUTH.syncGifts();clearActors();MODE.cur='menu';show('menu');renderMenu();for(const k in VM)VM[k].visible=false;camera.fov=70;camera.updateProjectionMatrix();camera.rotation.set(0,0,0);camera.position.set(0,0,0);menuCycleT=0}
function toLogin(){MODE.cur='login';show('login');$('lMsg').textContent='';$('cs').hidden=true;$('fp').hidden=true;$('lForgot').hidden=false;
 $('gClaude').disabled=true;$('onlineBox').hidden=true;$('localTag').textContent=AUTH.online?'Online account':'Account';if(AUTH.banned){$('lMsg').textContent='This account is banned from Jay Bohol.';['gClaude','lIn','lNew','csGo'].forEach(i=>$(i).disabled=true)}
 $('dbNote').textContent=AUTH.online?'Connected to the game server. Your account, progress and scores are saved online, so you can sign in from any device. New here? Type a username and password, then press Create account.':'The game server could not be reached, so your account, progress and scores are saved in this browser only.'}

/* ---------- login ---------- */
async function busy(btn,fn){const all=[$('gClaude'),$('lIn'),$('lNew'),$('csGo')],was=all.map(b=>b.disabled);all.forEach(b=>b.disabled=true);$('lMsg').textContent='Working…';
 try{await fn();$('lMsg').textContent='';afterLogin()}catch(e){$('lMsg').textContent=e.message||'Something went wrong. Try again.'}finally{all.forEach((b,i)=>b.disabled=was[i])}}
function afterLogin(){if(AUTH.banned){AUTH.logout();toLogin();return}loadout={pri:AUTH.save.pri,sec:AUTH.save.sec};AUTH.submitScore();toMenu()}
$('lf').addEventListener('submit',e=>{e.preventDefault();busy($('lIn'),()=>AUTH.login($('lu').value,$('lp').value))});
$('lNew').onclick=()=>busy($('lNew'),()=>AUTH.register($('lu').value,$('lp').value));
$('gClaude').onclick=async()=>{initAudio();$('lMsg').textContent='Checking your profile…';let p=null;try{p=await AUTH.claudeProfile()}catch(e){}
 if(p){busy($('gClaude'),()=>AUTH.loginClaude())}else{$('lMsg').textContent='';$('cs').hidden=false;$('csName').focus()}};
$('csGo').onclick=()=>busy($('csGo'),()=>AUTH.loginClaude($('csName').value));

/* ---------- menus ---------- */
function showApk(){const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),app=matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||document.referrer.startsWith('android-app://');return location.protocol==='https:'&&!ios&&!app}
function renderMenu(){const s=AUTH.save;$('bApk').hidden=!showApk();$('bAdmin').hidden=!AUTH.isOwner;{const t=[AUTH.motd,AUTH.giftNote].filter(Boolean).join(' · ');$('motd').hidden=!t;$('motd').textContent=t}$('mWho').innerHTML='Signed in as <b>'+esc(AUTH.name)+'</b> · '+(AUTH.rec&&AUTH.rec.admin?(AUTH.kind==='online'?'owner account · online':'admin test account · this browser'):AUTH.kind==='online'?'online account':'local account · this browser');
 $('mCash').textContent='Cash $'+s.cash+' · Best '+s.best;$('mProg').textContent='Borders secured: '+s.cleared.length+' of '+MAPS.length+' · Kills: '+s.kills;
 const k=a=>keyName(BINDS[a]);$('mCtl').textContent=SETTINGS.touch?'Touch: left side moves, right side looks.':k('fwd')+k('left')+k('back')+k('right')+' move · '+k('sprintToggle')+' toggle sprint · '+k('sprint')+' sprint · '+k('crouch')+' slide · '+k('jump')+' jump · '+k('reload')+' reload · '+k('strike')+' drone strike · '+k('ammo')+' buy ammo · '+k('pri')+'/'+k('sec')+' swap · Right click aim'}
function renderArmory(){
 const s=AUTH.save;$('aCash').textContent='Cash $'+s.cash;
 for(const slot of['pri','sec'])$(slot==='pri'?'aPri':'aSec').innerHTML=WEAPONS.filter(w=>w.slot===slot).map(w=>{const own=s.owned.includes(w.id),eq=s[slot]===w.id;
  const b=eq?'<span class="cash" style="font-size:18px">Equipped</span>':own?'<button class="btn sm" data-eq="'+w.id+'">Equip</button>':'<button class="btn sm'+(s.cash>=w.price?' pri':'')+'" data-buy="'+w.id+'"'+(s.cash>=w.price?'':' disabled')+'>$'+w.price+'</button>';
  return '<div class="w'+(eq?' eq':'')+'"><b>'+w.name+'</b><div class="act">'+b+'</div><span class="st">'+w.type+' · '+w.info+' · Dmg '+w.dmg+(w.pellets>1?'×'+w.pellets:'')+(w.burst?'×'+w.burst:'')+' · Mag '+w.mag+'</span></div>'}).join('');
 {const l=AUTH.save.ammoLvl||0;$('aUpInfo').textContent='Level '+l+' of '+AMMO_UP.length+' · spare ammo +'+(l*50)+'%'+(l<AMMO_UP.length?' → +'+((l+1)*50)+'%':' (max)');$('aUp').textContent=l<AMMO_UP.length?'$'+AMMO_UP[l]:'Maxed';$('aUp').disabled=l>=AMMO_UP.length||AUTH.save.cash<AMMO_UP[l];$('aUp').classList.toggle('pri',!$('aUp').disabled)}
 {const l=AUTH.save.strike||0,cost=l===0?STRIKE_PRICE:l===1?STRIKE_UP:0;$('aStrikeInfo').textContent=l===0?'Calls a drone onto your crosshair: 120 damage, 30 s cooldown':l===1?'Owned · upgrade: 1.5x faster (20 s cooldown), 1.5x damage (180) and 1.5x blast size':'Upgraded · 180 damage, 20 s cooldown, big blast';$('aStrike').textContent=cost?'$'+cost:'Maxed';$('aStrike').disabled=!cost||AUTH.save.cash<cost;$('aStrike').classList.toggle('pri',!$('aStrike').disabled)}
 $('aNote').textContent=AUTH.rec&&AUTH.rec.admin?'Admin test account: everything is unlocked. Admin scores stay off the leaderboard.':'Bosses wear armor: they take 25% less from bullets, except Spray, explosives, fire and Sniper or Crossbow headshots.';
}
$('arm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.id==='aBack')return;const s=AUTH.save;
 if(b.dataset.buy){const w=W(b.dataset.buy);if(s.cash>=w.price&&!s.owned.includes(w.id)){s.cash-=w.price;s.owned.push(w.id);s[w.slot]=w.id;SFX.pick();AUTH.persist()}}
 if(b.dataset.eq){const w=W(b.dataset.eq);s[w.slot]=w.id;AUTH.persist()}renderArmory()});
function renderLB(rows,err){
 const body=$('lbBody');if(!rows){$('lbNote').textContent=err||'Loading…';if(err)body.innerHTML='';return}
 const by=LB_BY,names={best:'best score',dmg:'total damage',kills:'total kills',maps:'wins (maps cleared)',cash:'money in the bank right now'};
 $('lbNote').textContent=(AUTH.online?'Live: top 10 by ':'Players on this device: top 10 by ')+names[by]+'.';
 document.querySelectorAll('#lbTable th[data-c]').forEach(th=>th.classList.toggle('hl',th.dataset.c===by));
 if(!rows.length){body.innerHTML='<tr><td colspan="7">No players yet. Finish a match to get on the board.</td></tr>';return}
 const me=AUTH.kind==='online'?AUTH.uid:AUTH.key;
 body.innerHTML=rows.map((r,i)=>'<tr'+(r.id===me?' class="me"':'')+'><td>'+(i+1)+'</td><td>'+esc(r.name||'Player')+'</td>'+['best','dmg','kills','maps','cash'].map(k=>'<td'+(k===by?' class="hl"':'')+'>'+(k==='cash'?'$':'')+(Math.round(+r[k]||0)).toLocaleString()+'</td>').join('')+'</tr>').join('');
}
const SETS=[['sSens','oSens','sens',v=>v.toFixed(1)+'×'],['sFov','oFov','fov',v=>v+'°'],['sVol','oVol','vol',v=>Math.round(v*100)+'%']];
/* GUI size: scales every menu and the HUD (not the touch buttons, which have their own layout editor) */
function guiScale(){const g=SETTINGS.gui||'auto';if(g!=='auto')return +g;const m=Math.min(innerWidth,innerHeight);return m<420?.85:innerWidth>1700&&m>900?1.2:1}
function applyGui(){document.documentElement.style.setProperty('--gui',guiScale())}
addEventListener('resize',applyGui);applyGui();
$('sGui').onchange=()=>{SETTINGS.gui=$('sGui').value;saveSettings();applyGui()};
function renderSettings(){for(const[i,o,k,f]of SETS){$(i).value=SETTINGS[k];$(o).textContent=f(+SETTINGS[k])}$('sQ').value=SETTINGS.gfx;$('sGui').value=String(SETTINGS.gui||'auto');$('sTouch').checked=!!SETTINGS.touch;$('sAA').checked=!!SETTINGS.aimAssist}
for(const[i,o,k,f]of SETS)$(i).addEventListener('input',()=>{SETTINGS[k]=+$(i).value;$(o).textContent=f(SETTINGS[k]);if(MG)MG.gain.value=SETTINGS.vol;saveSettings()});
$('sQ').onchange=()=>setGfx($('sQ').value);
$('sAA').onchange=()=>{SETTINGS.aimAssist=$('sAA').checked;saveSettings()};
$('sTouch').onchange=()=>{SETTINGS.touch=$('sTouch').checked;TOUCH.on=SETTINGS.touch;saveSettings();renderMenu()};
$('bPlay').onclick=()=>{initAudio();SFX.click();if(!SETTINGS.touch)tryLock();startRun(pickMap())};
$('bArm').onclick=()=>{renderArmory();show('arm')};
let LB_BY='best';
$('bLb').onclick=()=>{renderLB(LB_ROWS);show('lb');AUTH.watchLeaderboard(renderLB,LB_BY)};
$('lbTabs').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.by===LB_BY)return;LB_BY=b.dataset.by;document.querySelectorAll('#lbTabs button').forEach(x=>x.classList.toggle('on',x===b));LB_ROWS=null;renderLB(null);AUTH.watchLeaderboard(renderLB,LB_BY)};
$('bSet').onclick=()=>{MODE.setBack='menu';renderSettings();show('set')};
$('bAdmin').onclick=()=>ADMIN.open();
$('bOut').onclick=()=>{AUTH.logout();toLogin()};
$('aBack').onclick=$('lbBack').onclick=()=>{renderMenu();show('menu')};
$('sBack').onclick=()=>{if(MODE.setBack==='pause')show('pause');else{renderMenu();show('menu')}};
$('pRes').onclick=resume;$('pAmmo').onclick=()=>{buyAmmo();renderPauseInfo()};
$('aStrike').onclick=()=>{const s=AUTH.save,l=s.strike||0;const cost=l===0?STRIKE_PRICE:l===1?STRIKE_UP:0;if(!cost||s.cash<cost)return;s.cash-=cost;s.strike=l+1;SFX.pick();AUTH.persist();renderArmory()};
$('aUp').onclick=()=>{const s=AUTH.save,l=s.ammoLvl||0;if(l>=AMMO_UP.length)return;if(s.cash<AMMO_UP[l])return;s.cash-=AMMO_UP[l];s.ammoLvl=l+1;SFX.pick();AUTH.persist();renderArmory()};$('pSet').onclick=()=>{MODE.setBack='pause';renderSettings();show('set')};
$('pQuit').onclick=toMenu;
$('oNext').onclick=()=>{initAudio();if(!SETTINGS.touch)tryLock();startRun(nextIsNew?pickMap():MATCH.map)};
$('oMenu').onclick=toMenu;
document.addEventListener('pointerdown',initAudio,{once:true});

/* ---------- touch controls ---------- */
const tc=$('tc'),stick=$('stick'),tIds={},tBtn={tFire:'fire',tSlide:'crouch'};
tc.addEventListener('touchstart',e=>{if(document.body.classList.contains('hudedit'))return;e.preventDefault();
 for(const t of e.changedTouches){const el=t.target.closest&&t.target.closest('.tb');
  if(el){el.classList.add('dn');tIds[t.identifier]={btn:el.id};if(tBtn[el.id])TOUCH[tBtn[el.id]]=true;
   if(el.id==='tJump')doJump();if(el.id==='tSlide')crouchPress();if(el.id==='tRel')startReload();if(el.id==='tStrike')droneStrike();if(el.id==='tSwap')swapTo(P.cur==='pri'?'sec':'pri');if(el.id==='tPause')pauseGame();if(el.id==='tAim')TOUCH.aim=!TOUCH.aim;continue}
  if(t.clientX<innerWidth*.45&&!Object.values(tIds).some(v=>v.stick)){tIds[t.identifier]={stick:1,x:t.clientX,y:t.clientY};stick.style.display='block';stick.style.left=(t.clientX-55)+'px';stick.style.top=(t.clientY-55)+'px'}
  else tIds[t.identifier]={look:1,x:t.clientX,y:t.clientY};
 }},{passive:false});
tc.addEventListener('touchmove',e=>{if(document.body.classList.contains('hudedit'))return;e.preventDefault();
 for(const t of e.changedTouches){const s=tIds[t.identifier];if(!s)continue;
  if(s.stick){let dx=t.clientX-s.x,dy=t.clientY-s.y;const l=Math.hypot(dx,dy),m=Math.min(l,55);if(l>0){dx=dx/l*m;dy=dy/l*m}stick.firstElementChild.style.transform='translate('+dx+'px,'+dy+'px)';TOUCH.mx=dx/55;TOUCH.my=-dy/55;TOUCH.sprint=m>50}
  if(s.look){look((t.clientX-s.x)*1.6,(t.clientY-s.y)*1.6);s.x=t.clientX;s.y=t.clientY}}},{passive:false});
function tEnd(e){for(const t of e.changedTouches){const s=tIds[t.identifier];if(!s)continue;
 if(s.stick){stick.style.display='none';stick.firstElementChild.style.transform='';TOUCH.mx=TOUCH.my=0;TOUCH.sprint=false}
 if(s.btn){$(s.btn).classList.remove('dn');if(tBtn[s.btn])TOUCH[tBtn[s.btn]]=false}delete tIds[t.identifier]}}
tc.addEventListener('touchend',tEnd);tc.addEventListener('touchcancel',tEnd);
