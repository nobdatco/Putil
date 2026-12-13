/* Jay Bohol · owner control panel. Only shows for accounts listed in the database's admins table (not a password).
   Bans, score removal and the menu announcement live in Supabase; its security rules only let admins change them. */
const ADMIN={timer:null,rows:[],bans:[],arm:null,
 open(){if(!AUTH.isOwner||!AUTH.online)return;show('admin');this.render();this.renderFaces();loadFaces().then(()=>this.renderFaces());this.refresh();clearInterval(this.timer);this.timer=setInterval(()=>{if(!$('admin').classList.contains('on')){clearInterval(this.timer);return}this.refresh()},10000)},
 async refresh(){try{const d=await AUTH.adminData();this.rows=d.rows;this.bans=d.bans;this.render()}catch(e){console.warn(e);this.msg('Could not load players.')}},
 msg(t){$('adMsg').textContent=t},
 confirmFirst(key,btn){if(this.arm===key){this.arm=null;return true}this.arm=key;btn.textContent='Sure?';btn.classList.add('warn');setTimeout(()=>{if(this.arm===key){this.arm=null;this.render();this.renderGive();this.renderFaces()}},3000);return false},
 async ban(id){const r=this.rows.find(x=>x.id===id)||{};try{await AUTH.adminBan(id,r);this.msg((r.name||'Player')+' is banned.')}catch(e){this.msg('Ban failed: '+(e.message||e))}this.refresh()},
 async unban(id){try{await AUTH.adminUnban(id);this.msg('Player unbanned.')}catch(e){this.msg('Unban failed.')}this.refresh()},
 async del(id){try{await AUTH.adminDelScore(id);this.msg('Score removed.')}catch(e){this.msg('Could not remove the score.')}this.refresh()},
 async saveMotd(clear){const text=clear?'':$('adMotd').value.trim().slice(0,200);const prev=AUTH.motd;AUTH.motd=text;try{await AUTH.adminMotd(text);if(clear)$('adMotd').value='';this.msg(text?'Announcement saved. Players see it on the main menu.':'Announcement cleared.')}catch(e){AUTH.motd=prev;this.msg('Could not save the announcement.')}},
 gp:null,
 async find(name){this.gp=null;this.renderGive();$('adGive').innerHTML='<p class="note">Looking…</p>';try{this.gp=await AUTH.adminFind(name);this.renderGive()}catch(e){$('adGive').innerHTML='<p class="note">'+esc(e.message||'Could not find that player.')+'</p>'}},
 async give(w,on){const p=this.gp;if(!p)return;try{if(on){await AUTH.adminGive(p.id,w);if(!p.gifts.includes(w))p.gifts.push(w);this.msg(W(w).name+' given to '+p.name+'. They get it next time they open the menu.')}else{await AUTH.adminTake(p.id,w);p.gifts=p.gifts.filter(x=>x!==w);this.msg(W(w).name+' taken back from '+p.name+'.')}}catch(e){this.msg('Could not change weapons: '+(e&&e.message||'try again'))}this.renderGive()},
 async money(n){const p=this.gp;if(!p)return;n=Math.floor(+n);if(!(n>=1&&n<=10000000)){this.msg('Type an amount from 1 to 10,000,000.');return}
  try{await AUTH.adminGiveMoney(p.id,n);this.msg('$'+n.toLocaleString()+' sent to '+p.name+'. It lands in their bank the next time they open the menu or sign in.');const i=$('adMoney');if(i)i.value=''}catch(e){this.msg('Could not give money: '+toolErr(e))}},
 async resetPw(){const p=this.gp;if(!p)return;const pw=($('adPw')||{}).value||'';if(pw.length<6){this.msg('The new password needs at least 6 characters.');return}
  try{await AUTH.adminResetPassword(p.id,pw);$('adPw').value='';this.msg(p.name+"'s password is now: "+pw+" (tell them; they are signed out everywhere).")}catch(e){this.msg('Could not reset the password: '+toolErr(e))}},
 faceImg:'',
 renderFaces(){const l=FACES.slice(FACE_BASE);
  $('adFaces').innerHTML=l.length?l.map(f=>'<div class="w"><img class="thumb" src="'+esc(f.img)+'" alt=""><b>'+esc(f.name)+'</b><div class="act"><button class="btn sm" data-delface="'+esc(f.id)+'">Delete</button></div><span class="st">'+esc(f.note||'Shown to every player')+'</span></div>').join(''):'<p class="note">No extra faces yet. Add one above and every player can pick it.</p>'},
 async addFace(){const name=$('adFaceName').value.trim().slice(0,16),note=$('adFaceNote').value.trim().slice(0,24);
  if(!name){this.msg('Give the face a name.');return}
  if(!this.faceImg){this.msg('Choose a picture first.');return}
  const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,16)||'face',id=slug+'_'+Math.random().toString(36).slice(2,6);
  const b=$('adFaceAdd');b.disabled=true;
  try{await AUTH.adminAddFace({id,name,note,img:this.faceImg});this.faceImg='';$('adFaceF').reset();$('adFacePrev').innerHTML='';await loadFaces();this.renderFaces();this.msg('Face "'+name+'" added. Every player can pick it in Account.')}
  catch(e){this.msg('Could not add the face: '+toolErr(e))}finally{b.disabled=false}},
 async delFace(id){try{await AUTH.adminDelFace(id);await loadFaces();this.renderFaces();this.msg('Face deleted. Players who wore it go back to their first letter.')}catch(e){this.msg('Could not delete the face: '+toolErr(e))}},
 renderGive(){const p=this.gp;if(!p){$('adGive').innerHTML='';return}
  $('adGive').innerHTML='<div class="gtool"><div class="tag">Money for '+esc(p.name)+'</div><p class="note">It is added to their bank the next time they open the menu or sign in.</p>'+
   '<div class="chips">'+[1000,10000,100000,1000000].map(n=>'<button class="btn sm" data-money="'+n+'">+$'+n.toLocaleString()+'</button>').join('')+'</div>'+
   '<div class="two"><label class="fld"><input id="adMoney" type="number" inputmode="numeric" min="1" max="10000000" step="1" placeholder="Other amount"></label><button class="btn sm pri" id="adMoneyGo" type="button">Give money</button></div></div>'+
   '<div class="gtool"><div class="tag">New password for '+esc(p.name)+'</div><p class="note">Use this when a player forgot their password. Tell them the new one; they are signed out everywhere.</p>'+
   '<div class="two"><label class="fld"><input id="adPw" maxlength="72" placeholder="New password (6+)" autocomplete="off"></label><button class="btn sm" id="adPwGo" type="button">Reset password</button></div></div>'+
   '<p class="note">Weapons for <b>'+esc(p.name)+'</b>. Given weapons are free for them. Taking one back removes it only if you gave it.</p>'+
   WEAPONS.filter(w=>w.price>0).map(w=>{const has=p.gifts.includes(w.id);return '<div class="w"><b>'+esc(w.name)+'</b><div class="act"><button class="btn sm'+(has?'':' pri')+'" data-gw="'+w.id+'" data-on="'+(has?0:1)+'">'+(has?'Take back':'Give')+'</button></div><span class="st">'+(w.slot==='pri'?'Primary':'Secondary')+(has?' · given':'')+'</span></div>'}).join('')},
 render(){
  if(!$('admin').classList.contains('on'))return;
  const rows=this.rows,banned=new Set(this.bans.map(b=>b.id));
  $('adStats').innerHTML=[['Players on board',rows.length],['Banned',this.bans.length],['Total kills',rows.reduce((a,r)=>a+(+r.kills||0),0)],['Top score',rows[0]?+rows[0].best||0:0]].map(([k,v])=>'<div class="stat"><b>'+esc(v)+'</b><span>'+k+'</span></div>').join('');
  $('adBody').innerHTML=rows.length?rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(r.name||'Player')+(r.id===AUTH.uid?' (you)':'')+'</td><td>'+(+r.best||0)+'</td><td>'+Math.round(+r.dmg||0)+'</td><td>'+(+r.kills||0)+'</td><td>'+(+r.maps||0)+'</td><td>$'+(+r.cash||0)+'</td><td class="acts">'+
   (r.id===AUTH.uid?'':'<button class="btn sm" data-pick="'+esc(r.name||'')+'">Manage</button><button class="btn sm" data-del="'+esc(r.id)+'">Remove score</button><button class="btn sm" data-ban="'+esc(r.id)+'"'+(banned.has(r.id)?' disabled':'')+'>Ban</button>')+'</td></tr>').join(''):'<tr><td colspan="8">No players on the leaderboard yet.</td></tr>';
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
 else if(b.dataset.money)ADMIN.money(b.dataset.money);
 else if(b.id==='adMoneyGo')ADMIN.money(($('adMoney')||{}).value);
 else if(b.id==='adPwGo'){if(ADMIN.confirmFirst('pw',b))ADMIN.resetPw()}
 else if(b.dataset.delface){if(ADMIN.confirmFirst('face'+b.dataset.delface,b))ADMIN.delFace(b.dataset.delface)}
 else if(b.id==='adSave')ADMIN.saveMotd(false);else if(b.id==='adClear')ADMIN.saveMotd(true);
 else if(b.id==='adBack'){renderMenu();show('menu')}});

$('adFindF').addEventListener('submit',e=>{e.preventDefault();ADMIN.find($('adName').value)});

/* ---------- character faces: pick a picture, it is cropped square and shrunk before upload ---------- */
function faceFromFile(file){return new Promise((res,rej)=>{
 if(!file||!/^image\//.test(file.type))return rej(new Error('Choose a picture file.'));
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{URL.revokeObjectURL(url);const n=Math.min(img.naturalWidth,img.naturalHeight);if(!n)return rej(new Error('That picture could not be read.'));
  const c=document.createElement('canvas');c.width=c.height=160;const g=c.getContext('2d');g.fillStyle='#12171c';g.fillRect(0,0,160,160);
  g.drawImage(img,(img.naturalWidth-n)/2,(img.naturalHeight-n)/2,n,n,0,0,160,160);
  let q=.85,d=c.toDataURL('image/jpeg',q);while(d.length>60000&&q>.4){q-=.1;d=c.toDataURL('image/jpeg',q)}res(d)};
 img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('That picture could not be read.'))};img.src=url})}
$('adFaceFile').addEventListener('change',async()=>{ADMIN.faceImg='';$('adFacePrev').innerHTML='';const f=$('adFaceFile').files[0];if(!f)return;
 try{ADMIN.faceImg=await faceFromFile(f);$('adFacePrev').innerHTML='<img alt="" src="'+ADMIN.faceImg+'">'}catch(e){ADMIN.msg(e.message)}});
$('adFaceF').addEventListener('submit',e=>{e.preventDefault();ADMIN.addFace()});
