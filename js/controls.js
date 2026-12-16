/* Jay Bohol · Controls screen (change keys) and HUD layout editor (move and resize the HUD and touch buttons). */
const BIND_LABELS=[['fwd','Move forward'],['back','Move back'],['left','Move left'],['right','Move right'],['jump','Jump'],['crouch','Slide / crouch'],['sprint','Sprint (hold)'],['sprintToggle','Sprint on/off'],['reload','Reload'],['inspect','Inspect weapon'],['pri','Primary weapon'],['sec','Secondary weapon'],['swap','Swap weapon'],['strike','Drone strike'],['ammo','Buy spare ammo'],['pause','Pause']];
const CTL={wait:null,
 open(){this.wait=null;this.render();$('ctlMsg').textContent='';show('ctl')},
 render(){$('ctlList').innerHTML=BIND_LABELS.map(([a,n])=>'<div class="w"><b>'+n+'</b><div class="act"><button class="btn sm'+(this.wait===a?' wait':'')+'" data-bind="'+a+'">'+(this.wait===a?'Press a key…':esc(keyName(BINDS[a])))+'</button></div></div>').join('')},
 set(a,code){const other=Object.keys(BINDS).find(k=>k!==a&&BINDS[k]===code);const was=BINDS[a];BINDS[a]=code;
  if(other){BINDS[other]=was;$('ctlMsg').textContent=keyName(code)+' was used for '+BIND_LABELS.find(x=>x[0]===other)[1]+', so that is now '+keyName(was)+'.'}else $('ctlMsg').textContent='';
  saveBinds();this.wait=null;this.render()}
};
$('ctlList').addEventListener('click',e=>{const b=e.target.closest('button[data-bind]');if(!b)return;CTL.wait=CTL.wait===b.dataset.bind?null:b.dataset.bind;CTL.render()});
addEventListener('keydown',e=>{if(!CTL.wait)return;e.preventDefault();e.stopImmediatePropagation();
 if(e.code==='Escape'){CTL.wait=null;CTL.render();return}CTL.set(CTL.wait,e.code)},true);
$('ctlReset').onclick=()=>{Object.assign(BINDS,BIND_DEFAULTS);saveBinds();CTL.wait=null;CTL.render();$('ctlMsg').textContent='Keys are back to default.'};
$('ctlBack').onclick=()=>{CTL.wait=null;renderSettings();show('set')};
$('sCtl').onclick=()=>CTL.open();

/* ---------- HUD layout ---------- */
const LAYOUT_IDS=['hHp','hAm','hCash','hTop','boss','dbar','tbar','tFire','tJump','tSlide','tAim','tRel','tSwap','tStrike','tPause'];
const LAYOUT_NAMES={hHp:'Health',hAm:'Ammo',hCash:'Score',hTop:'Wave banner',boss:'Boss health',dbar:'Duel scoreboard',tbar:'Team scoreboard',tFire:'FIRE',tJump:'JUMP',tSlide:'SLIDE',tAim:'AIM',tRel:'R',tSwap:'SWAP',tStrike:'DRONE',tPause:'II'};
const okLay=v=>v&&isFinite(v.x)&&isFinite(v.y)&&isFinite(v.s)&&v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1&&v.s>=.3&&v.s<=2.5;
function applyLayout(L){L=L||SETTINGS.layout||{};
 for(const id of LAYOUT_IDS){const el=$(id),v=L[id];if(!el)continue;
  if(okLay(v)){Object.assign(el.style,{left:(v.x*100)+'%',top:(v.y*100)+'%',right:'auto',bottom:'auto',marginTop:'0',transform:'translate(-50%,-50%) scale('+v.s+')'})}
  else for(const k of['left','top','right','bottom','marginTop','transform'])el.style[k]=''}}
/* The editor draws its own boxes on a dark stage, so you can always see and move every part, even when the real HUD is hidden. */
const HED={work:null,sel:null,drag:null,def:{},
 open(){this.work={};const cur=SETTINGS.layout||{};for(const id of LAYOUT_IDS)if(okLay(cur[id]))this.work[id]=Object.assign({},cur[id]);this.sel=null;
  for(const s of SCREENS)if(s!=='hud')$(s).classList.remove('on');$('hud').classList.add('on');
  if(!$('hHpN').textContent)$('hHpN').textContent='150';if(!$('hAmmo').textContent||$('hAmmo').textContent==='0'){$('hAmmo').textContent='24';$('hRes').textContent='/ 96';$('hWep').textContent='Assault Rifle'}
  if(!$('hScore').textContent)$('hScore').textContent='0';if(!$('hMap').textContent){$('hMap').textContent='Map name';$('hWave').textContent='Wave 1 of 4 · 8 hostiles'}
  this.samples=[];
  if(!$('boss').innerHTML){this.samples.push('boss');$('boss').innerHTML='<div class="bb"><div class="bh"><span>Juggernaut</span><b class="bhp">Shield 100 · 300 / 300</b></div><div class="bar sh"><i style="width:100%"></i></div><div class="bar"><i style="width:100%"></i></div></div>'}
  if(!$('dbar').innerHTML){this.samples.push('dbar');$('dbar').innerHTML='<div class="dmid"><div class="tm">1:30</div><div class="rd">Duel scoreboard</div></div>'}
  if(!$('tbar').innerHTML){this.samples.push('tbar');$('tbar').innerHTML='<div class="tside me"><b>3</b><small>Your team</small></div><div class="tmid"><div class="tm">1:30</div><div class="rd">Team match</div></div><div class="tside op"><b>2</b><small>Enemy team</small></div>'}
  document.body.classList.add('hudedit');applyLayout({});
  /* measure where every part sits by default */
  this.def={};for(const id of LAYOUT_IDS){const el=$(id),r=el.getBoundingClientRect();this.def[id]={x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight,w:Math.max(r.width,36),h:Math.max(r.height,36),c:el.classList.contains('tb')}}
  this.build();this.syncSize()},
 build(){const st=$('hedStage');st.innerHTML='';
  for(const id of LAYOUT_IDS){const d=this.def[id],h=document.createElement('div');h.className='hedH'+(d.c?' circ':'');h.id='hed_'+id;h.textContent=LAYOUT_NAMES[id];h.style.width=d.w+'px';h.style.height=d.h+'px';st.appendChild(h);this.place(id);this.wire(h,id)}},
 val(id){return this.work[id]||{x:this.def[id].x,y:this.def[id].y,s:1}},
 place(id){const v=this.val(id),h=$('hed_'+id);h.style.left=(v.x*100)+'%';h.style.top=(v.y*100)+'%';h.style.transform='translate(-50%,-50%) scale('+v.s+')'},
 wire(h,id){
  h.addEventListener('pointerdown',e=>{e.preventDefault();const v=this.val(id);this.work[id]=Object.assign({},v);this.select(id);this.drag={id,dx:e.clientX-v.x*innerWidth,dy:e.clientY-v.y*innerHeight};try{h.setPointerCapture(e.pointerId)}catch(_){}});
  h.addEventListener('pointermove',e=>{const d=this.drag;if(!d||d.id!==id)return;const v=this.work[id];v.x=clamp((e.clientX-d.dx)/innerWidth,.03,.97);v.y=clamp((e.clientY-d.dy)/innerHeight,.03,.97);this.place(id)});
  const up=()=>{this.drag=null};h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)},
 select(id){this.sel=id;for(const i of LAYOUT_IDS)$('hed_'+i).classList.toggle('sel',i===id);this.syncSize()},
 size(s){if(!this.sel)return;const v=this.work[this.sel]=Object.assign({},this.val(this.sel));v.s=clamp(Math.round(s*20)/20,.4,2.2);this.place(this.sel);this.syncSize()},
 syncSize(){const v=this.sel?this.val(this.sel):null;$('edSize').value=v?v.s:1;$('edSize').disabled=!this.sel;$('edMinus').disabled=!this.sel;$('edPlus').disabled=!this.sel;$('edName').textContent=this.sel?LAYOUT_NAMES[this.sel]+' · '+Math.round(v.s*100)+'%':'Tap a box'},
 close(save){if(save){const L={};for(const id of LAYOUT_IDS)if(okLay(this.work[id]))L[id]=this.work[id];SETTINGS.layout=L;saveSettings()}
  $('hedStage').innerHTML='';for(const id of this.samples||[])$(id).innerHTML='';this.samples=[];bossSig='x';applyLayout();document.body.classList.remove('hudedit');
  $('hud').classList.remove('on');CTL.open();$('ctlMsg').textContent=save?'HUD layout saved.':''}
};
$('edSize').addEventListener('input',()=>HED.size(+$('edSize').value));
$('edMinus').onclick=()=>{if(HED.sel)HED.size(HED.val(HED.sel).s-.1)};
$('edPlus').onclick=()=>{if(HED.sel)HED.size(HED.val(HED.sel).s+.1)};
$('edSave').onclick=()=>HED.close(true);$('edCancel').onclick=()=>HED.close(false);
$('edReset').onclick=()=>{HED.work={};HED.sel=null;for(const id of LAYOUT_IDS){$('hed_'+id).classList.remove('sel');HED.place(id)}HED.syncSize()};
$('ctlEdit').onclick=()=>HED.open();
$('ctlLayReset').onclick=()=>{SETTINGS.layout={};saveSettings();applyLayout();$('ctlMsg').textContent='HUD layout is back to default.'};
applyLayout();
