/* Jay Bohol · Account screen: pick the face your robot wears in 1v1 duels, change your password. Made by Jay Bohol. */
'use strict';
/* the first three faces ship with the game; the owner can add more from the Control panel (they live in Supabase) */
const FACES=[{id:'',name:'Default',note:'Your first letter'},{id:'blue',name:'Blue',img:'img/face-blue.jpg',note:'Bangs'},{id:'jay',name:'Jay',img:'img/face-jay.png',note:'Shades'}];
const FACE_BASE=FACES.length;
const FACE_IMG=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
const faceKey=()=>String((typeof AUTH!=='undefined'&&(AUTH.uid||AUTH.name))||'guest');
function myFace(){const f=(SETTINGS.faces||{})[faceKey()]||'';return FACES.some(x=>x.id===f)?f:''}
function faceUrl(id){const f=FACES.find(x=>x.id&&x.id===id);return f?f.img:''}
function cleanFace(id){return FACES.some(x=>x.id&&x.id===id)?id:''}
/* fetch the owner's faces so every player sees the same list (keeps the three built-in faces first) */
async function loadFaces(){
 if(!AUTH.online||!AUTH.sb)return false;
 try{const r=await AUTH.sb.from('faces').select('id,name,note,img').order('created_at');
  if(r.error)throw r.error;
  FACES.length=FACE_BASE;
  for(const f of r.data||[])if(/^[a-z0-9_]{2,24}$/.test(f.id)&&FACE_IMG.test(f.img||'')&&!FACES.some(x=>x.id===f.id))FACES.push({id:f.id,name:String(f.name).slice(0,16),note:String(f.note||'').slice(0,24),img:f.img,shared:true});
  return true}catch(e){console.warn('faces',e);return false}
}
let facePick=null; /* the face highlighted on screen; it only becomes yours when you press Save */
function renderAccount(){
 $('aWho').innerHTML='Signed in as <b>'+esc(AUTH.name)+'</b>';
 const cur=myFace(),sel=facePick===null?cur:facePick;
 $('faceGrid').innerHTML=FACES.map(f=>'<button class="faceB'+(f.id===sel?' on':'')+'" data-f="'+esc(f.id)+'" type="button"><span class="faceP">'+(f.img?'<img src="'+esc(f.img)+'" alt="">':'<b>'+esc(String(AUTH.name||'?').trim().charAt(0).toUpperCase()||'?')+'</b>')+'</span><span class="faceN">'+esc(f.name)+'</span><small>'+esc(f.note)+'</small></button>').join('');
 $('faceSave').disabled=sel===cur;
 $('pwBox').hidden=!!(AUTH.rec&&AUTH.rec.admin); /* the Admin password lives in the game files, so it is not changed here */
}
function openAccount(){facePick=null;$('aMsg').textContent='';$('pwMsg').textContent='';['pwCur','pwNew','rcCode'].forEach(i=>$(i).value='');renderAccount();show('acct');
 loadFaces().then(ok=>{if(ok&&$('acct').classList.contains('on'))renderAccount()})}
$('faceGrid').addEventListener('click',e=>{const b=e.target.closest('.faceB');if(!b)return;
 facePick=b.dataset.f;renderAccount();$('aMsg').textContent=facePick===myFace()?'':'Press Save face to keep this one.';try{SFX.click()}catch(_){}});
$('faceSave').onclick=()=>{if(facePick===null)return;
 SETTINGS.faces=Object.assign({},SETTINGS.faces||{});SETTINGS.faces[faceKey()]=facePick;saveSettings();facePick=null;renderAccount();
 $('aMsg').textContent=myFace()?'Face saved. Your robot wears it in 1v1 duels.':'Face removed. You use your first letter.';try{SFX.pick()}catch(_){}};
$('bAcct').onclick=openAccount;
$('acBack').onclick=()=>{facePick=null;renderMenu();show('menu')};
