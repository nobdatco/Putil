/* Sarhad Siege · Controls screen (change keys) and HUD layout editor (move and resize the HUD and touch buttons). */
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
const LAYOUT_IDS=['hHp','hAm','hCash','hTop','tFire','tJump','tSlide','tAim','tRel','tSwap','tStrike','tPause'];
function applyLayout(L){L=L||SETTINGS.layout||{};
 for(const id of LAYOUT_IDS){const el=$(id),v=L[id];if(!el)continue;
  if(v){Object.assign(el.style,{left:(v.x*100)+'%',top:(v.y*100)+'%',right:'auto',bottom:'auto',marginTop:'0',transform:'translate(-50%,-50%) scale('+v.s+')'})}
  else for(const k of['left','top','right','bottom','marginTop','transform'])el.style[k]=''}}
const HED={work:null,sel:null,drag:null,back:null,
 open(){this.back=document.querySelector('.scr.on:not(#hud)');this.work=JSON.parse(JSON.stringify(SETTINGS.layout||{}));this.sel=null;
  for(const s of SCREENS)if(s!=='hud')$(s).classList.remove('on');$('hud').classList.add('on');
  if(!$('hHpN').textContent)$('hHpN').textContent='150';if(!$('hAmmo').textContent||$('hAmmo').textContent==='0'){$('hAmmo').textContent='24';$('hRes').textContent='/ 96';$('hWep').textContent='Assault Rifle'}
  if(!$('hScore').textContent||$('hScore').textContent==='0')$('hScore').textContent='0';if(!$('hMap').textContent){$('hMap').textContent='Map name';$('hWave').textContent='Wave 1'}
  document.body.classList.add('hudedit');for(const id of LAYOUT_IDS)$(id).classList.add('edt');this.syncSize()},
 close(save){if(save){SETTINGS.layout=this.work;saveSettings()}applyLayout();document.body.classList.remove('hudedit');for(const id of LAYOUT_IDS)$(id).classList.remove('edt','sel');
  $('hud').classList.remove('on');CTL.open();$('ctlMsg').textContent=save?'HUD layout saved.':''},
 entry(id){if(!this.work[id]){const r=$(id).getBoundingClientRect();this.work[id]={x:(r.left+r.width/2)/innerWidth,y:(r.top+r.height/2)/innerHeight,s:1}}return this.work[id]},
 select(id){this.sel=id;for(const i of LAYOUT_IDS)$(i).classList.toggle('sel',i===id);this.syncSize()},
 syncSize(){$('edSize').value=this.sel&&this.work[this.sel]?this.work[this.sel].s:1;$('edSize').disabled=!this.sel}
};
for(const id of LAYOUT_IDS){const el=$(id);
 el.addEventListener('pointerdown',e=>{if(!document.body.classList.contains('hudedit'))return;e.preventDefault();e.stopPropagation();
  const v=HED.entry(id);HED.select(id);HED.drag={id,dx:e.clientX-v.x*innerWidth,dy:e.clientY-v.y*innerHeight};try{el.setPointerCapture(e.pointerId)}catch(_){}applyLayout(HED.work)});
 el.addEventListener('pointermove',e=>{const d=HED.drag;if(!d||d.id!==id)return;const v=HED.work[id];
  v.x=clamp((e.clientX-d.dx)/innerWidth,.02,.98);v.y=clamp((e.clientY-d.dy)/innerHeight,.02,.98);applyLayout(HED.work)});
 const up=()=>{HED.drag=null};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
$('edSize').addEventListener('input',()=>{if(!HED.sel)return;HED.entry(HED.sel).s=+$('edSize').value;applyLayout(HED.work)});
$('edSave').onclick=()=>HED.close(true);$('edCancel').onclick=()=>HED.close(false);
$('edReset').onclick=()=>{HED.work={};HED.select(null);applyLayout(HED.work)};
$('ctlEdit').onclick=()=>HED.open();
$('ctlLayReset').onclick=()=>{SETTINGS.layout={};saveSettings();applyLayout();$('ctlMsg').textContent='HUD layout is back to default.'};
applyLayout();
