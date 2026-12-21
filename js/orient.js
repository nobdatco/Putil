/* Jay Bohol · landscape only. Locks the screen to landscape where the browser allows it (needs fullscreen on most phones),
   and on touch devices held upright shows a "rotate your phone" screen and pauses a running match. Desktops are never blocked. */
(()=>{
 const touch=()=>matchMedia('(pointer:coarse)').matches||('ontouchstart' in window&&navigator.maxTouchPoints>0);
 const portrait=()=>matchMedia('(orientation:portrait)').matches;
 let paused=false;
 function lock(){try{const o=screen.orientation;if(o&&o.lock)o.lock('landscape').catch(()=>{})}catch(e){}}
 function check(){
  const on=touch()&&portrait()&&innerHeight>innerWidth;
  document.body.classList.toggle('needrot',on);
  const r=document.getElementById('rot');if(r)r.setAttribute('aria-hidden',on?'false':'true');
  if(on){if(typeof MODE!=='undefined'&&MODE.cur==='play'&&typeof pauseGame==='function'){try{pauseGame();paused=true}catch(e){}}}
  else paused=false;
 }
 addEventListener('resize',check);addEventListener('orientationchange',()=>setTimeout(check,150));
 document.addEventListener('fullscreenchange',lock);document.addEventListener('webkitfullscreenchange',lock);
 ['pointerdown','touchend','click','keydown'].forEach(ev=>addEventListener(ev,()=>{lock()},{passive:true}));
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check);else check();
 lock();
})();
