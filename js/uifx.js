/* UI feel: menu sounds, screen entrances, livelier HUD (health trail, magazine ticks, pops).
   Looks and sounds only; game rules are untouched. Loaded after rivalgun.js, before main.js. */
(()=>{
 const now=()=>performance.now();
 // ---------- sounds (synthesised, through the master gain) ----------
 function osc(type,f0,f1,d,v,t0=0){const t=AC.currentTime+t0,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0005,t+d);o.connect(g);g.connect(MG);o.start(t);o.stop(t+d+.03)}
 const NB={};function nbuf(d){const k=Math.round(d*100);if(NB[k])return NB[k];const n=Math.floor(AC.sampleRate*d),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);return NB[k]=b}
 function burst(d,v,type,f0,f1,q=1,t0=0){const t=AC.currentTime+t0,s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=nbuf(d);f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+d);g.gain.value=v;s.connect(f);f.connect(g);g.connect(MG);s.start(t)}
 const UI={
  hover(){burst(.03,.05,'bandpass',4200,0,3);osc('sine',2600,2400,.035,.012)},
  click(){burst(.05,.14,'bandpass',2800,1600,2);osc('square',190,90,.07,.035);osc('triangle',1100,700,.05,.03)},
  go(){burst(.08,.16,'bandpass',2400,1200,1.5);osc('square',150,60,.12,.04);osc('triangle',520,1040,.18,.05,.03);osc('triangle',780,1560,.22,.035,.09)},
  back(){burst(.04,.1,'bandpass',2000,1200,2);osc('triangle',700,420,.09,.04);osc('triangle',520,300,.1,.03,.05)},
  tab(){burst(.025,.08,'bandpass',3400,0,3);osc('sine',1500,1300,.04,.02)},
  toggle(on){burst(.03,.1,'bandpass',on?3600:2200,0,3);osc('triangle',on?900:600,on?1300:420,.06,.035)},
  slide(){osc('sine',1800,1700,.02,.012)},
  buy(){burst(.05,.1,'highpass',5000,0,.7);osc('sine',1320,1320,.09,.05);osc('sine',1760,1760,.22,.05,.07);osc('triangle',2640,2640,.2,.015,.07)},
  whoosh(){burst(.3,.05,'lowpass',300,2600,.8)}
 };
 let last=0,lastHover=0,lastSlide=0;
 function play(k,a){if(!AC||!MG)return;const t=now();if(k!=='hover'&&k!=='slide'){if(t-last<55)return;last=t}try{UI[k](a)}catch(e){}}
 window.UISFX={play};
 // existing code calls SFX.click() on some buttons: route it through the new click (no doubles)
 SFX.click=()=>play('click');

 const BACK=new Set(['aBack','lbBack','sBack','adBack','dBack','ctlBack','oMenu','pQuit','bOut','dCancel','invNo','edCancel']);
 const GO=new Set(['bPlay','pRes','oNext','dFind','invYes']);
 const isMenu=()=>MODE.cur!=='play';
 document.addEventListener('pointerover',e=>{if(e.pointerType==='touch'||!isMenu())return;const b=e.target.closest&&e.target.closest('.btn,#lbTabs button,.onl,select,label.chk');if(!b||b.disabled||(e.relatedTarget&&b.contains(e.relatedTarget)))return;const t=now();if(t-lastHover<45)return;lastHover=t;play('hover')},true);
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,a.btn');if(!b||b.disabled)return;if(!AC){try{initAudio()}catch(_){}}
  if(b.closest('#lbTabs'))return play('tab');if(b.closest('#tc'))return;play(BACK.has(b.id)||/^(back|cancel)$/i.test(b.textContent.trim())?'back':GO.has(b.id)?'go':'click')},true);
 document.addEventListener('change',e=>{const t=e.target;if(t.matches('label.chk input'))play('toggle',t.checked);else if(t.tagName==='SELECT')play('tab')},true);
 // slider fill + soft ticks
 function fill(r){const p=(r.value-r.min)/(r.max-r.min)*100;r.style.setProperty('--p',p+'%')}
 document.addEventListener('input',e=>{const r=e.target;if(r.type!=='range')return;fill(r);const t=now();if(t-lastSlide>40){lastSlide=t;play('slide')}},true);
 const fillAll=()=>document.querySelectorAll('input[type=range]').forEach(fill);

 // ---------- screen entrances ----------
 let cur='';const QUIET=new Set(['intro','load','hud']);
 const _show=show;show=function(id){_show(id);const el=$(id);const col=el&&el.querySelector(':scope>.col');
  if(col){let i=0;for(const c of col.children)c.style.setProperty('--i',Math.min(i++,14))}
  if(id==='set'||id==='ctl')requestAnimationFrame(fillAll);
  if(id!==cur&&!QUIET.has(id)&&cur&&!QUIET.has(cur))play('whoosh');cur=id};
 $('bPlay').classList.add('idle');

 // cash counters: bump, and a register sound when money is spent
 const cashN=el=>{const m=/\$(\d+)/.exec(el.textContent);return m?+m[1]:null};
 for(const id of['aCash','mCash']){const el=$(id);let prev=null;new MutationObserver(()=>{const v=cashN(el);if(v!==null&&prev!==null&&v!==prev){el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');if(v<prev&&id==='aCash')play('buy')}prev=v}).observe(el,{childList:true,characterData:true,subtree:true})}
 // map name on the menu slides in each time it changes
 {const m=$('mapName');new MutationObserver(()=>{m.classList.remove('swap');void m.offsetWidth;m.classList.add('swap')}).observe(m,{childList:true})}

 // ---------- HUD ----------
 const re=(el,c)=>{el.classList.remove(c);void el.offsetWidth;el.classList.add(c)};
 const hpBar=$('hHpB').parentNode,trail=document.createElement('b');trail.className='trail';hpBar.insertBefore(trail,hpBar.firstChild);
 let lastHp=null;const _hp=hudHp;hudHp=function(){_hp();const f=Math.max(0,P.hp/P.maxHp);trail.style.width=(f*100)+'%';if(lastHp!==null&&P.hp<lastHp-.5)re($('hHpN'),'hit');lastHp=P.hp;$('hHp').classList.toggle('low',f<.3&&P.hp>0)};
 const mag=document.createElement('div');mag.id='hMag';$('hAmmo').parentNode.insertBefore(mag,$('hRl'));
 let mKey='',ticks=[],lastMag=null,lastW='';
 const _am=hudAmmo;hudAmmo=function(){_am();const w=cw(),a=w&&P.ammo[w.id];if(!a)return;const cap=Math.max(w.mag||1,a.mag),k=w.id+':'+cap;
  if(k!==mKey){mKey=k;mag.innerHTML='';ticks=[];if(cap<=40){mag.className='';for(let i=0;i<cap;i++){const t=document.createElement('i');mag.appendChild(t);ticks.push(t)}}else{mag.className='bar2';mag.appendChild(document.createElement('b'))}}
  if(ticks.length)for(let i=0;i<ticks.length;i++)ticks[i].className=i<cap-a.mag?'e':'';else mag.firstChild.style.width=(a.mag/cap*100)+'%';
  $('hAm').classList.toggle('low',cap>2&&a.mag<=Math.max(1,Math.ceil(cap*.25)));
  if(w.id!==lastW){lastW=w.id;re($('hWep'),'swap');lastMag=null}
  if(lastMag!==null&&a.mag<lastMag)re($('hAmmo'),'tick');lastMag=a.mag};
 const _msg=bigMsg;bigMsg=function(t,s){_msg(t,s);re($('msg'),'pop')};
 const _hm=hitmark;hitmark=function(h,k){_hm(h,k);re($('hm'),'pop')};
 let lastWave='';const _top=hudTop;hudTop=function(){_top();const w=$('hWave').textContent.split(' · ')[0];if(w!==lastWave){if(lastWave)re($('hWave'),'pulse');lastWave=w}};
})();
/* scrollbars light up while a panel is being scrolled */
(()=>{const T=new WeakMap();document.addEventListener('scroll',e=>{const el=e.target;if(!el||!el.classList)return;el.classList.add('scrolling');clearTimeout(T.get(el));T.set(el,setTimeout(()=>el.classList.remove('scrolling'),500))},true)})();
