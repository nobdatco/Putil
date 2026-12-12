/* Jay Bohol · Account screen: pick the face your robot wears in 1v1 duels. Made by Jay Bohol. */
'use strict';
const FACES=[{id:'',name:'Default',note:'Your first letter'},{id:'blue',name:'Blue',img:'img/face-blue.jpg',note:'Bangs'},{id:'jay',name:'Jay',img:'img/face-jay.png',note:'Shades'}];
const faceKey=()=>String((typeof AUTH!=='undefined'&&(AUTH.uid||AUTH.name))||'guest');
function myFace(){const f=(SETTINGS.faces||{})[faceKey()]||'';return FACES.some(x=>x.id===f)?f:''}
function faceUrl(id){const f=FACES.find(x=>x.id&&x.id===id);return f?f.img:''}
function cleanFace(id){return FACES.some(x=>x.id&&x.id===id)?id:''}
function renderAccount(){
 $('aWho').innerHTML='Signed in as <b>'+esc(AUTH.name)+'</b>';
 const cur=myFace();
 $('faceGrid').innerHTML=FACES.map(f=>'<button class="faceB'+(f.id===cur?' on':'')+'" data-f="'+f.id+'" type="button"><span class="faceP">'+(f.img?'<img src="'+f.img+'" alt="">':'<b>'+esc(String(AUTH.name||'?').trim().charAt(0).toUpperCase()||'?')+'</b>')+'</span><span class="faceN">'+f.name+'</span><small>'+f.note+'</small></button>').join('');
}
$('faceGrid').addEventListener('click',e=>{const b=e.target.closest('.faceB');if(!b)return;
 SETTINGS.faces=Object.assign({},SETTINGS.faces||{});SETTINGS.faces[faceKey()]=b.dataset.f;saveSettings();renderAccount();
 $('aMsg').textContent=b.dataset.f?'Face saved. Your robot wears it in 1v1 duels.':'Face removed. You use your first letter.';try{SFX.click()}catch(_){}});
$('bAcct').onclick=()=>{renderAccount();$('aMsg').textContent='';show('acct')};
$('aBack').onclick=()=>toMenu();
