/* Jay Bohol · account tools: owner money gifts, shared faces, password change / recovery / reset.
   This file only adds to AUTH (it does not edit js/auth.js). The database side is supabase/account_tools.sql. */
'use strict';
const SQL_HINT='Run supabase/account_tools.sql in the Supabase SQL Editor first.';
function toolErr(e){const m=String(e&&e.message||e||'');return /schema cache|does not exist|could not find/i.test(m)?SQL_HINT:(m||'Try again.')}

Object.assign(AUTH,{
 /* ---- money the owner gave you: collected when you open the menu or sign in ---- */
 async claimMoney(quiet){
  if(this.kind!=='online'||!this.uid||!this.sb)return;
  try{const r=await this.sb.rpc('claim_money');
   if(r.error){console.warn('claim_money',r.error.message);return}
   const n=Math.floor(+r.data||0);if(n<=0)return;
   this.save.cash=Math.min((+this.save.cash||0)+n,999999999);
   this.giftNote=[this.giftNote,'The owner gave you $'+n.toLocaleString()].filter(Boolean).join(' · ');
   await this.persist();
   if(!quiet)feed('Money from the owner: $'+n.toLocaleString());
   if(MODE.cur==='menu')renderMenu();
  }catch(e){console.warn(e)}
 },
 /* ---- owner tools ---- */
 async adminGiveMoney(id,amount){const r=await this.sb.rpc('admin_give_money',{p_user:id,p_amount:amount});if(r.error)throw r.error},
 async adminResetPassword(id,pw){const r=await this.sb.rpc('admin_reset_password',{p_user:id,p_new:pw});if(r.error)throw r.error},
 async adminAddFace(f){const r=await this.sb.from('faces').insert(f);if(r.error)throw r.error},
 async adminDelFace(id){const r=await this.sb.from('faces').delete().eq('id',id);if(r.error)throw r.error},
 /* ---- passwords ---- */
 _randHex(){return Array.from(crypto.getRandomValues(new Uint8Array(12))).map(b=>b.toString(16).padStart(2,'0')).join('')},
 async _checkPassword(cur){
  if(this.rec&&this.rec.admin)throw new Error('The Admin password is set in the game files, so it cannot be changed here.');
  if(this.kind==='online'){
   const r=await withTimeout(this.sb.auth.signInWithPassword({email:this._email(this.name),password:cur}),15000);
   if(r.error)throw new Error(/invalid login/i.test(r.error.message)?'Your current password is wrong.':this._authMsg(r.error));
  }else if(this.kind==='local'){
   if(!this.rec||this.rec.hash!==await this._hash(cur,this.rec.salt))throw new Error('Your current password is wrong.');
  }else throw new Error('Sign in with a normal account first.');
 },
 async changePassword(cur,next){
  await this._checkPassword(cur);
  if(this.kind==='online'){
   if(next.length<6)throw new Error('The new password needs at least 6 characters.');
   const r=await withTimeout(this.sb.auth.updateUser({password:next}),15000);
   if(r.error)throw new Error(this._authMsg(r.error));
  }else{
   if(next.length<4)throw new Error('The new password needs at least 4 characters.');
   const salt=this._randHex();this.rec=Object.assign({},this.rec,{salt,hash:await this._hash(next,salt)});await this.persist();
  }
 },
 async setRecovery(cur,code){
  code=String(code||'').trim();
  if(code.length<6)throw new Error('The recovery code needs at least 6 characters.');
  await this._checkPassword(cur);
  if(this.kind==='online'){
   const r=await withTimeout(this.sb.rpc('set_recovery_code',{p_code:code}),15000);
   if(r.error)throw new Error(toolErr(r.error));
  }else{
   const recSalt=this._randHex();this.rec=Object.assign({},this.rec,{recSalt,recHash:await this._hash(code,recSalt)});await this.persist();
  }
 },
 async resetWithCode(user,code,next){
  user=String(user||'').trim();code=String(code||'').trim();next=String(next||'');
  if(!this.validName(user)||user.toLowerCase()==='admin')throw new Error('Wrong username or recovery code.');
  if(this.online){
   const r=await withTimeout(this.sb.rpc('reset_password_with_code',{p_username:user,p_code:code,p_new:next}),15000);
   if(r.error)throw new Error(toolErr(r.error));
   if(r.data)throw new Error(String(r.data));
   return;
  }
  const key='local_'+user.toLowerCase(),rec=this._lget(key);
  if(!rec||!rec.recHash||rec.recHash!==await this._hash(code,rec.recSalt))throw new Error('Wrong username or recovery code.');
  if(next.length<4)throw new Error('The new password needs at least 4 characters.');
  rec.salt=this._randHex();rec.hash=await this._hash(next,rec.salt);this._lput(key,rec);
 }
});

/* pick up owner money together with owner weapons (on sign-in and every time the menu opens) */
{const sg=AUTH.syncGifts;AUTH.syncGifts=async function(first){await sg.call(this,first);await this.claimMoney(first)}}
/* load the shared faces as soon as the game knows whether the database is reachable */
{const ini=AUTH.init;AUTH.init=async function(){const r=await ini.call(this);loadFaces();return r}}

/* ---------- Account screen: change password + recovery code ---------- */
function pwMsg(t,ok){const m=$('pwMsg');m.textContent=t;m.style.color=ok?'var(--go)':''}
async function pwRun(btn,fn,done){const all=[$('pwSave'),$('rcSave')];all.forEach(b=>b.disabled=true);pwMsg('Working…',true);
 try{await fn();pwMsg(done,true)}catch(e){pwMsg(e.message||'Something went wrong. Try again.')}finally{all.forEach(b=>b.disabled=false)}}
$('pwSave').onclick=()=>pwRun($('pwSave'),async()=>{await AUTH.changePassword($('pwCur').value,$('pwNew').value);$('pwCur').value=$('pwNew').value=''},'Password changed. Use the new one next time you sign in.');
$('rcSave').onclick=()=>pwRun($('rcSave'),async()=>{await AUTH.setRecovery($('pwCur').value,$('rcCode').value);$('pwCur').value=$('rcCode').value=''},'Recovery code saved. Keep it safe: it can reset your password.');

/* ---------- Sign-in screen: Forgot password? ---------- */
function fpMsg(t,ok){const m=$('fpMsg');m.textContent=t;m.style.color=ok?'var(--go)':''}
$('lForgot').onclick=()=>{const open=$('fp').hidden;$('fp').hidden=!open;$('lForgot').hidden=open;if(open){$('fpUser').value=$('lu').value.trim();fpMsg('');($('fpUser').value?$('fpCode'):$('fpUser')).focus()}};
$('fpCancel').onclick=()=>{$('fp').hidden=true;$('lForgot').hidden=false;['fpCode','fpPass'].forEach(i=>$(i).value='')};
$('fp').addEventListener('submit',async e=>{e.preventDefault();const go=$('fpGo');go.disabled=true;fpMsg('Working…',true);
 try{await AUTH.resetWithCode($('fpUser').value,$('fpCode').value,$('fpPass').value);
  $('lu').value=$('fpUser').value.trim();$('lp').value='';['fpCode','fpPass'].forEach(i=>$(i).value='');
  $('fp').hidden=true;$('lForgot').hidden=false;$('lMsg').textContent='Password changed. Sign in with your new password.';$('lMsg').style.color='var(--go)';setTimeout(()=>{$('lMsg').style.color=''},6000)}
 catch(err){fpMsg(err.message||'Could not reset the password.')}finally{go.disabled=false}});

/* refresh the shared faces when a duel is about to start, so both players know the same list */
$('bDuel').addEventListener('click',()=>{loadFaces()});
