/* Sarhad Siege · owner control panel. Only shows for accounts listed in the database's admins table (not a password).
   Bans, score removal and the menu announcement live in Supabase; its security rules only let admins change them. */
const ADMIN={timer:null,rows:[],bans:[],arm:null,
 open(){if(!AUTH.isOwner||!AUTH.online)return;show('admin');this.render();this.refresh();clearInterval(this.timer);this.timer=setInterval(()=>{if(!$('admin').classList.contains('on')){clearInterval(this.timer);return}this.refresh()},10000)},
 async refresh(){try{const d=await AUTH.adminData();this.rows=d.rows;this.bans=d.bans;this.render()}catch(e){console.warn(e);this.msg('Could not load players.')}},
 msg(t){$('adMsg').textContent=t},
 confirmFirst(key,btn){if(this.arm===key){this.arm=null;return true}this.arm=key;btn.textContent='Sure?';btn.classList.add('warn');setTimeout(()=>{if(this.arm===key){this.arm=null;this.render()}},3000);return false},
 async ban(id){const r=this.rows.find(x=>x.id===id)||{};try{await AUTH.adminBan(id,r);this.msg((r.name||'Player')+' is banned.')}catch(e){this.msg('Ban failed: '+(e.message||e))}this.refresh()},
 async unban(id){try{await AUTH.adminUnban(id);this.msg('Player unbanned.')}catch(e){this.msg('Unban failed.')}this.refresh()},
 async del(id){try{await AUTH.adminDelScore(id);this.msg('Score removed.')}catch(e){this.msg('Could not remove the score.')}this.refresh()},
 async saveMotd(clear){const text=clear?'':$('adMotd').value.trim().slice(0,200);const prev=AUTH.motd;AUTH.motd=text;try{await AUTH.adminMotd(text);if(clear)$('adMotd').value='';this.msg(text?'Announcement saved. Players see it on the main menu.':'Announcement cleared.')}catch(e){AUTH.motd=prev;this.msg('Could not save the announcement.')}},
 gp:null,
 async find(name){this.gp=null;this.renderGive();$('adGive').innerHTML='<p class="note">Looking…</p>';try{this.gp=await AUTH.adminFind(name);this.renderGive()}catch(e){$('adGive').innerHTML='<p class="note">'+esc(e.message||'Could not find that player.')+'</p>'}},
 async give(w,on){const p=this.gp;if(!p)return;try{if(on){await AUTH.adminGive(p.id,w);if(!p.gifts.includes(w))p.gifts.push(w);this.msg(W(w).name+' given to '+p.name+'. They get it next time they open the menu.')}else{await AUTH.adminTake(p.id,w);p.gifts=p.gifts.filter(x=>x!==w);this.msg(W(w).name+' taken back from '+p.name+'.')}}catch(e){this.msg('Could not change weapons: '+(e&&e.message||'try again'))}this.renderGive()},
 renderGive(){const p=this.gp;if(!p){$('adGive').innerHTML='';return}
  $('adGive').innerHTML='<p class="note">Weapons for <b>'+esc(p.name)+'</b>. Given weapons are free for them. Taking one back removes it only if you gave it.</p>'+
   WEAPONS.filter(w=>w.price>0).map(w=>{const has=p.gifts.includes(w.id);return '<div class="w"><b>'+esc(w.name)+'</b><div class="act"><button class="btn sm'+(has?'':' pri')+'" data-gw="'+w.id+'" data-on="'+(has?0:1)+'">'+(has?'Take back':'Give')+'</button></div><span class="st">'+(w.slot==='pri'?'Primary':'Secondary')+(has?' · given':'')+'</span></div>'}).join('')},
 render(){
  if(!$('admin').classList.contains('on'))return;
  const rows=this.rows,banned=new Set(this.bans.map(b=>b.id));
  $('adStats').innerHTML=[['Players on board',rows.length],['Banned',this.bans.length],['Total kills',rows.reduce((a,r)=>a+(+r.kills||0),0)],['Top score',rows[0]?+rows[0].best||0:0]].map(([k,v])=>'<div class="stat"><b>'+esc(v)+'</b><span>'+k+'</span></div>').join('');
  $('adBody').innerHTML=rows.length?rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(r.name||'Player')+(r.id===AUTH.uid?' (you)':'')+'</td><td>'+(+r.best||0)+'</td><td>'+Math.round(+r.dmg||0)+'</td><td>'+(+r.kills||0)+'</td><td>'+(+r.maps||0)+'</td><td>$'+(+r.cash||0)+'</td><td class="acts">'+
   (r.id===AUTH.uid?'':'<button class="btn sm" data-pick="'+esc(r.name||'')+'">Weapons</button><button class="btn sm" data-del="'+esc(r.id)+'">Remove score</button><button class="btn sm" data-ban="'+esc(r.id)+'"'+(banned.has(r.id)?' disabled':'')+'>Ban</button>')+'</td></tr>').join(''):'<tr><td colspan="8">No players on the leaderboard yet.</td></tr>';
  $('adBans').innerHTML=this.bans.length?this.bans.map(b=>'<div class="w"><b>'+esc(b.name||'Player')+'</b><div class="act"><button class="btn sm" data-unban="'+esc(b.id)+'">Unban</button></div><span class="st">Banned '+new Date(+b.t||0).toLocaleDateString()+'</span></div>').join(''):'<p class="note">Nobody is banned.</p>';
  if(document.activeElement!==$('adMotd'))$('adMotd').value=AUTH.motd||'';
 }
};
$('admin').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.ban){if(ADMIN.confirmFirst('ban'+b.dataset.ban,b))ADMIN.ban(b.dataset.ban)}
 else if(b.dataset.del){if(ADMIN.confirmFirst('del'+b.dataset.del,b))ADMIN.del(b.dataset.del)}
 else if(b.dataset.unban)ADMIN.unban(b.dataset.unban);
 else if(b.dataset.gw)ADMIN.give(b.dataset.gw,b.dataset.on==='1');
 else if(b.dataset.pick){$('adName').value=b.dataset.pick;ADMIN.find(b.dataset.pick)}
 else if(b.id==='adSave')ADMIN.saveMotd(false);else if(b.id==='adClear')ADMIN.saveMotd(true);
 else if(b.id==='adBack'){renderMenu();show('menu')}});

$('adFindF').addEventListener('submit',e=>{e.preventDefault();ADMIN.find($('adName').value)});
