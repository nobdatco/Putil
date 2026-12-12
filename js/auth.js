/* Sarhad Siege · accounts + database.
   Online: Supabase (js/config.js) keeps accounts, each player's save, the shared leaderboard, bans and the menu announcement.
   Offline (Supabase not reachable): everything is kept in this browser instead.
   The Admin test account is always kept in this browser only and never reaches the leaderboard. */
/* the test account's password is only kept as a hash, never as text */
const ADMIN_HASH='d7148979894cf2ceb51b201c3926a48518f42c9c949c3d423cc5754d9470b127';
async function sha256hex(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const withTimeout=(p,ms,msg)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error(msg||'The server is taking too long. Try again.')),ms))]);
const AUTH={isOwner:false,banned:false,motd:'',online:false,sb:null,uid:null,kind:null,name:'',key:null,rec:null,save:NEW_SAVE(),ready:false,_q:{},_session:null,
 async init(){
  try{
   if(window.supabase&&typeof SUPABASE_URL==='string'){
    this.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    const r=await withTimeout(this.sb.from('config').select('key,text'),9000);
    if(r.error)throw r.error;
    this.online=true;const m=(r.data||[]).find(x=>x.key==='motd');this.motd=m?String(m.text||''):'';
    const s=await withTimeout(this.sb.auth.getSession(),6000);this._session=s&&s.data&&s.data.session||null;
   }
  }catch(e){console.warn('Online database not reachable, using this browser instead.',e);this.online=false}
  if(!this.online)this.sb=null;
  this.ready=true;return this.online;
 },
 /* ---------- this-browser storage (offline mode and the Admin test account) ---------- */
 _local(){try{return JSON.parse(localStorage.getItem('ss_accounts')||'{}')}catch(e){return{}}},
 _localSet(o){try{localStorage.setItem('ss_accounts',JSON.stringify(o))}catch(e){}},
 _lget(key){return this._local()[key]||null},
 _lput(key,val){const o=this._local();o[key]=val;this._localSet(o)},
 async _hash(pass,salt){
  try{const enc=new TextEncoder(),k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
   const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:120000,hash:'SHA-256'},k,256);
   return Array.from(new Uint8Array(bits)).map(b=>b.toString(16).padStart(2,'0')).join('')}
  catch(e){let h=2166136261;const s=salt+':'+pass;for(let r=0;r<5000;r++)for(let i=0;i<s.length;i++){h^=s.charCodeAt(i)+r;h=Math.imul(h,16777619)>>>0}return 'f'+h.toString(16)}
 },
 validName(n){return /^[A-Za-z0-9_]{3,16}$/.test(n)},
 _email(name){return name.toLowerCase()+'@'+SUPABASE_EMAIL_DOMAIN},
 _authMsg(e,signup){const m=String(e&&e.message||e||'');
  if(/invalid login credentials/i.test(m))return 'Wrong username or password.';
  if(/already registered|already exists/i.test(m))return 'That username is already taken.';
  if(/email address .* is invalid|email_address_invalid/i.test(m))return 'The game server refused the sign-in address. Please tell the game owner.';
  if(/database error saving new user/i.test(m))return 'That username is already taken or not allowed.';
  if(/email not confirmed/i.test(m))return 'This account is waiting for email confirmation. The game owner needs to turn off "Confirm email" in Supabase.';
  if(/email rate limit|over_email_send_rate_limit/i.test(m))return 'Supabase tried to send a confirmation email. The game owner needs to turn off "Confirm email" in Supabase (Authentication > Sign In / Providers > Email).';
  if(/rate limit|too many/i.test(m))return 'Too many tries. Wait a minute and try again.';
  if(/password/i.test(m)&&/(least|short|weak|characters)/i.test(m))return 'That password is too weak. Use at least 6 characters.';
  if(/fetch|network|too long/i.test(m))return 'Could not reach the game server. Check your internet and try again.';
  return m||(signup?'Could not create the account.':'Could not sign in.');
 },
 /* ---------- accounts ---------- */
 async register(name,pass){
  name=name.trim();if(!this.validName(name))throw new Error('Use 3 to 16 letters, numbers or _ for the username.');
  if(name.toLowerCase()==='admin')throw new Error('That username is reserved.');
  if(this.online){
   if(pass.length<6)throw new Error('Password needs at least 6 characters.');
   let r;try{r=await withTimeout(this.sb.auth.signUp({email:this._email(name),password:pass,options:{data:{username:name}}}),15000)}catch(e){throw new Error(this._authMsg(e,true))}
   if(r.error)throw new Error(this._authMsg(r.error,true));
   if(!r.data.session){
    // an existing email comes back without a session too; try signing in with the same details
    const t=await this.sb.auth.signInWithPassword({email:this._email(name),password:pass});
    if(t.error)throw new Error(/not confirmed/i.test(t.error.message)?this._authMsg(t.error):'That username is already taken.');
    r=t;
   }
   return this._enterOnline(r.data.user);
  }
  if(pass.length<4)throw new Error('Password needs at least 4 characters.');
  const key='local_'+name.toLowerCase();if(this._lget(key))throw new Error('That username is already taken here.');
  const salt=Array.from(crypto.getRandomValues(new Uint8Array(12))).map(b=>b.toString(16).padStart(2,'0')).join('');
  const rec={name,salt,hash:await this._hash(pass,salt),save:NEW_SAVE(),created:Date.now()};this._lput(key,rec);this._enter('local',key,rec);
 },
 async login(name,pass){
  name=name.trim();
  if(name.toLowerCase()==='admin'){if(await sha256hex('sarhad-siege/admin:'+pass)!==ADMIN_HASH)throw new Error('Wrong username or password.');
   if(this.online)return this._adminOnline(pass);let rec=this._lget('local_admin');if(!rec){rec={name:'Admin',admin:true,save:NEW_SAVE(),created:Date.now()}}
   rec.admin=true;rec.save=Object.assign(NEW_SAVE(),rec.save||{});rec.save.owned=ALL_WEAPONS.slice();rec.save.cash=Math.max(rec.save.cash,999999);this._lput('local_admin',rec);this._enter('test','local_admin',rec);return}
  if(this.online){
   if(!this.validName(name))throw new Error('Wrong username or password.');
   let r;try{r=await withTimeout(this.sb.auth.signInWithPassword({email:this._email(name),password:pass}),15000)}catch(e){throw new Error(this._authMsg(e))}
   if(r.error)throw new Error(this._authMsg(r.error));
   return this._enterOnline(r.data.user);
  }
  const key='local_'+name.toLowerCase(),rec=this._lget(key);
  if(!rec||rec.hash!==await this._hash(pass,rec.salt))throw new Error('Wrong username or password.');
  this._enter('local',key,rec);
 },
 async _enterOnline(user){
  const uid=user.id;
  const[p,b,a]=await withTimeout(Promise.all([
   this.sb.from('profiles').select('username,save').eq('id',uid).maybeSingle(),
   this.sb.from('bans').select('user_id').eq('user_id',uid).maybeSingle(),
   this.sb.from('admins').select('user_id').eq('user_id',uid).maybeSingle()]),12000);
  if(p.error)throw new Error('Could not load your profile: '+p.error.message);
  if(!p.data)throw new Error('Your profile is missing. Ask the game owner to check the database setup.');
  this.banned=!!(b.data);this.isOwner=!!(a.data);this.uid=uid;
  if(this.banned){await this.sb.auth.signOut().catch(()=>{});this.uid=null;this.isOwner=false;throw new Error('This account is banned from Sarhad Siege.')}
  const isAdminAcct=p.data.username.toLowerCase()==='admin';let save=p.data.save||{};
  if(isAdminAcct){save=Object.assign(NEW_SAVE(),save);save.owned=ALL_WEAPONS.slice();save.cash=Math.max(+save.cash||0,999999)}
  this._enter('online',uid,{name:p.data.username,save,admin:isAdminAcct});this.loadMotd();await this.syncGifts(true);if(isAdminAcct)this.persist();
 },
 /* weapons the owner gave this player: add new ones, take back ones the owner removed */
 async syncGifts(quiet){if(this.kind!=='online'||!this.uid)return;
  try{const r=await this.sb.from('grants').select('weapon').eq('user_id',this.uid);if(r.error)return;
   const now=r.data.map(x=>x.weapon).filter(id=>ALL_WEAPONS.includes(id)),s=this.save,had=s.gifted||[];let changed=false;const got=[];
   for(const id of now)if(!s.owned.includes(id)){s.owned.push(id);got.push(id);changed=true}
   const gifted=had.filter(id=>s.owned.includes(id)).concat(got);
   for(const id of had)if(!now.includes(id)&&s.owned.includes(id)&&!(this.rec&&this.rec.admin)){s.owned=s.owned.filter(x=>x!==id);gifted.splice(gifted.indexOf(id),1);changed=true}
   s.gifted=[...new Set(gifted)];
   if(!WEAPONS.some(w=>w.id===s.pri&&w.slot==='pri'&&s.owned.includes(w.id)))s.pri='ar';if(!WEAPONS.some(w=>w.id===s.sec&&w.slot==='sec'&&s.owned.includes(w.id)))s.sec='pistol';
   if(got.length)this.giftNote='The owner gave you: '+got.map(id=>W(id).name).join(', ');
   if(changed){this.persist();if(got.length&&!quiet)feed('New weapon from the owner: '+got.map(id=>W(id).name).join(', '));if(MODE.cur==='menu')renderMenu()}
  }catch(e){console.warn(e)}},
 loadMotd(){if(!this.online)return Promise.resolve();return this.sb.from('config').select('text').eq('key','motd').maybeSingle().then(r=>{if(!r.error){this.motd=r.data?String(r.data.text||''):'';if(MODE.cur==='menu')renderMenu()}},()=>{})},
 async _adminOnline(pass){ // the owner's Admin login is a real online account, so the database can give it the control panel
  const email=this._email('Admin');let r;
  try{r=await withTimeout(this.sb.auth.signInWithPassword({email,password:pass}),15000)}catch(e){throw new Error(this._authMsg(e))}
  if(r.error&&/invalid login credentials/i.test(r.error.message)){
   try{r=await withTimeout(this.sb.auth.signUp({email,password:pass,options:{data:{username:'Admin'}}}),15000)}catch(e){throw new Error(this._authMsg(e,true))}
   if(r.error)throw new Error(/database error/i.test(r.error.message)?'The online Admin account could not be made. Run the Admin setup SQL in Supabase first.':this._authMsg(r.error,true));
   if(!r.data.session)throw new Error('The online Admin account needs "Confirm email" turned off in Supabase.');
  }else if(r.error)throw new Error(this._authMsg(r.error));
  return this._enterOnline(r.data.user);
 },
 claudeProfile(){return Promise.resolve(null)},
 loginClaude(){return Promise.reject(new Error('Claude sign-in is only in the Claude version of the game.'))},
 _enter(kind,key,rec){this.kind=kind;this.key=key;this.rec=rec;this.name=rec.name;this.save=Object.assign(NEW_SAVE(),rec.save||{});const s=this.save;s.owned=s.owned.filter(id=>ALL_WEAPONS.includes(id));for(const d of['ar','pistol'])if(!s.owned.includes(d))s.owned.push(d);
  if(!WEAPONS.some(w=>w.id===s.pri&&w.slot==='pri'&&s.owned.includes(w.id)))s.pri='ar';if(!WEAPONS.some(w=>w.id===s.sec&&w.slot==='sec'&&s.owned.includes(w.id)))s.sec='pistol';
  try{localStorage.setItem('ss_session',JSON.stringify(kind==='online'?{kind}:{kind,key}))}catch(e){}},
 async restore(){try{const s=JSON.parse(localStorage.getItem('ss_session')||'null');if(!s)return false;
   if(s.kind==='online'){if(!this.online||!this._session)return false;await this._enterOnline(this._session.user);return true}
   if(s.kind==='local'&&this.online)return false; // offline accounts are not used while the server is reachable
   const rec=this._lget(s.key);if(!rec)return false;this._enter(s.kind,s.key,rec);return true}catch(e){console.warn(e);return false}},
 logout(){this.giftNote='';if(this.kind==='online'&&this.sb)this.sb.auth.signOut().catch(()=>{});this.kind=null;this.key=null;this.rec=null;this.uid=null;this.isOwner=false;this.save=NEW_SAVE();try{localStorage.removeItem('ss_session')}catch(e){}},
 _put(key,fn){ // one write at a time per account
  const prev=this._q[key]||Promise.resolve();const p=prev.then(fn,fn);this._q[key]=p.catch(()=>{});return p;
 },
 persist(){if(!this.key)return Promise.resolve();this.rec=Object.assign({},this.rec,{save:this.save,name:this.name});
  const key=this.key,kind=this.kind,save=JSON.parse(JSON.stringify(this.save)),rec=this.rec;
  if(kind==='online')return this._put(key,async()=>{const r=await this.sb.from('profiles').update({save}).eq('id',key);if(r.error)throw r.error}).catch(e=>{feed('Could not save to the server');console.warn(e)});
  this._lput(key,rec);if(kind==='local')this.submitScore();return Promise.resolve();
 },
 startMatch(){if(this.kind==='online')this._matchP=this.sb.rpc('start_match').then(r=>{if(r.error)console.warn('start_match',r.error)},e=>console.warn(e))},
 recordMatch(m){
  const s=this.save;s.cash+=m.cash;s.earned=(s.earned||0)+m.cash;s.dmg=Math.round((s.dmg||0)+(m.dmg||0));s.kills+=m.kills;s.games++;let newBest=false;
  if(m.score>s.best){s.best=m.score;newBest=true}
  if(m.won){s.maps++;if(!s.cleared.includes(m.map))s.cleared.push(m.map)}
  this.persist();
  if(this.kind==='online'&&!(this.rec&&this.rec.admin)){const args={p_score:Math.round(m.score),p_kills:Math.round(m.kills),p_dmg:Math.round(m.dmg||0),p_cash:Math.round(m.cash),p_won:!!m.won};
   (this._matchP||Promise.resolve()).then(()=>this.sb.rpc('record_match',args)).then(r=>{if(r.error)console.warn('record_match',r.error.message);LB_ROWS=null},e=>console.warn(e))}
  else this.submitScore();
  return{newBest};
 },
 submitScore(){ // offline only: the online leaderboard is updated by the server when a match ends
  const s=this.save;if(this.kind!=='local'||this.banned)return;
  const row={name:this.name,best:s.best,kills:s.kills,maps:s.maps,dmg:s.dmg||0,earned:s.earned||0,cash:s.cash||0,t:Date.now()};
  try{const lb=JSON.parse(localStorage.getItem('ss_lb')||'{}');lb[this.key]=row;localStorage.setItem('ss_lb',JSON.stringify(lb))}catch(e){}
 },
 async topRows(by,n){const r=await withTimeout(this.sb.from('leaderboard').select('id,name,best,dmg,kills,maps,earned,cash').order(by,{ascending:false}).limit(n),10000,'The leaderboard is taking too long to load.');if(r.error)throw r.error;return r.data||[]},
 _lbTimer:null,
 watchLeaderboard(cb,by){by=by||'best';
  if(this.online){clearInterval(this._lbTimer);const load=()=>{if(!$('lb').classList.contains('on')){clearInterval(this._lbTimer);return}
    this.topRows(by,10).then(rows=>{if(by!==LB_BY)return;LB_ROWS=rows;cb(rows)},e=>{console.warn(e);if(!LB_ROWS)cb(null,'Could not load the leaderboard.')})};
   load();this._lbTimer=setInterval(load,15000)}
  else{let lb={};try{lb=JSON.parse(localStorage.getItem('ss_lb')||'{}')}catch(e){}LB_ROWS=Object.keys(lb).map(k=>Object.assign({id:k},lb[k])).sort((a,b)=>(+b[by]||0)-(+a[by]||0)).slice(0,10);cb(LB_ROWS)}
 },
 /* ---------- owner tools (the database only allows these for accounts in the admins table) ---------- */
 async adminData(){const[rows,b]=await Promise.all([this.topRows('best',100),this.sb.from('bans').select('user_id,name,best,created_at').order('created_at',{ascending:false})]);
  if(b.error)throw b.error;return{rows,bans:b.data.map(x=>({id:x.user_id,name:x.name,best:x.best,t:Date.parse(x.created_at)}))}},
 async adminBan(id,r){const a=await this.sb.from('bans').insert({user_id:id,name:r.name||'Player',best:+r.best||0});if(a.error&&a.error.code!=='23505')throw a.error;const d=await this.sb.from('leaderboard').delete().eq('id',id);if(d.error)throw d.error},
 async adminUnban(id){const r=await this.sb.from('bans').delete().eq('user_id',id);if(r.error)throw r.error},
 async adminDelScore(id){const r=await this.sb.from('leaderboard').delete().eq('id',id);if(r.error)throw r.error},
 async adminFind(name){name=String(name||'').trim();if(!this.validName(name))throw new Error('Type a username: 3 to 16 letters, numbers or _.');
  const r=await this.sb.from('profiles').select('id,username').ilike('username',name.replace(/_/g,'\\_'));if(r.error)throw r.error;
  const p=(r.data||[]).find(x=>x.username.toLowerCase()===name.toLowerCase());if(!p)throw new Error('No player called '+name+'.');
  const g=await this.sb.from('grants').select('weapon').eq('user_id',p.id);if(g.error)throw g.error;return{id:p.id,name:p.username,gifts:g.data.map(x=>x.weapon)}},
 async adminGive(id,w){const r=await this.sb.from('grants').insert({user_id:id,weapon:w});if(r.error&&r.error.code!=='23505')throw r.error},
 async adminTake(id,w){const r=await this.sb.from('grants').delete().eq('user_id',id).eq('weapon',w);if(r.error)throw r.error},
 async adminMotd(text){const r=await this.sb.from('config').upsert({key:'motd',text,updated_at:new Date().toISOString()});if(r.error)throw r.error}
};
let LB_ROWS=null;
