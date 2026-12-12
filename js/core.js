/* Sarhad Siege · core: helpers, settings, audio, renderer, shared materials and textures */
'use strict';
const $=id=>document.getElementById(id);
const V3=THREE.Vector3,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const COARSE=matchMedia('(pointer:coarse)').matches;

/* settings live on the device; progress lives in the player's account (see auth.js) */
const SETTINGS=Object.assign({sens:1,fov:80,vol:.7,q:1,shadow:!COARSE,touch:COARSE,sprintToggle:true,aimAssist:true},(()=>{try{return JSON.parse(localStorage.getItem('ss_settings')||'{}')}catch(e){return{}}})());
/* keyboard controls: one key per action, changeable in Settings > Controls */
const BIND_DEFAULTS={fwd:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',crouch:'KeyC',sprint:'ShiftLeft',sprintToggle:'ControlLeft',reload:'KeyR',inspect:'KeyV',strike:'KeyF',ammo:'KeyB',pri:'Digit1',sec:'Digit2',swap:'KeyQ',pause:'KeyP'};
const BINDS=Object.assign({},BIND_DEFAULTS,(()=>{try{return JSON.parse(localStorage.getItem('ss_binds')||'{}')}catch(e){return{}}})());
const saveBinds=()=>{try{localStorage.setItem('ss_binds',JSON.stringify(BINDS))}catch(e){}};
const keyName=c=>!c?'None':c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):c.startsWith('Numpad')?'Num '+c.slice(6):({Space:'Space',ShiftLeft:'Shift',ShiftRight:'Right Shift',ControlLeft:'Ctrl',ControlRight:'Right Ctrl',AltLeft:'Alt',AltRight:'Right Alt',Tab:'Tab',CapsLock:'Caps Lock',Enter:'Enter',Backspace:'Backspace',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Backslash:'\\'}[c]||c);
const saveSettings=()=>{try{localStorage.setItem('ss_settings',JSON.stringify(SETTINGS))}catch(e){}};
const ALL_WEAPONS=['ar','carbine','shotgun','crossbow','sniper','gl','pistol','revolver','smg','spray','flare','daggers'];
const NEW_SAVE=()=>({cash:0,owned:['ar','pistol'],pri:'ar',sec:'pistol',cleared:[],best:0,kills:0,games:0,maps:0,dmg:0,earned:0});

/* ---------- audio (synth, no files) ---------- */
let AC=null,MG=null;
function initAudio(){try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.connect(AC.destination)}MG.gain.value=SETTINGS.vol;AC.resume()}catch(e){}}
function tone(f,d,type='square',v=.08,f2){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2||f*.3),t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(MG);o.start(t);o.stop(t+d+.02)}
function noise(d,v=.15,hp=400){if(!AC)return;const t=AC.currentTime,n=Math.floor(AC.sampleRate*d),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();f.type='highpass';f.frequency.value=hp;s.buffer=b;g.gain.value=v;s.connect(f);f.connect(g);g.connect(MG);s.start(t)}
const SFX={
 gun(k){const p={light:[.06,.18,1300,300],mid:[.09,.22,900,180],heavy:[.14,.3,500,110],shotgun:[.25,.35,250,90],sniper:[.35,.35,300,140],launcher:[.2,.2,200,80],bow:[.08,.12,3000,700],flare:[.15,.2,600,220],throw:[.06,.1,3500,900]}[k]||[.09,.22,900,180];noise(p[0],p[1],p[2]);tone(p[3],p[0]*1.2,'square',.05)},
 empty(){tone(900,.03,'square',.03)},reload(){tone(400,.06,'triangle',.05);setTimeout(()=>tone(600,.06,'triangle',.05),250)},
 hit(){tone(1300,.05,'sine',.06)},head(){tone(1800,.08,'sine',.08)},kill(){tone(500,.15,'triangle',.08,1200)},
 hurt(){tone(110,.18,'sawtooth',.1)},charge(){tone(300,.4,'sine',.05,900)},eshot(){tone(700,.18,'sawtooth',.03,200)},spray(){noise(.05,.08,2500)},
 slide(){noise(.35,.06,2000)},jump(){tone(220,.1,'sine',.04,420)},pick(){tone(700,.12,'sine',.07,1400)},
 boom(){noise(.7,.4,60);tone(70,.7,'sine',.25,28)},wave(){tone(330,.3,'triangle',.08,330);setTimeout(()=>tone(495,.4,'triangle',.08,495),180)},
 boss(){tone(55,1.4,'sawtooth',.12,45);setTimeout(()=>tone(82,1,'sawtooth',.1,60),400)},siren(){tone(600,.5,'triangle',.06,900);setTimeout(()=>tone(900,.5,'triangle',.06,600),500)},
 intro(){tone(60,1.2,'sine',.25,40);noise(.7,.12,3000)},click(){tone(500,.04,'square',.03)}
};

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(80,1,.03,400);
const rig=new THREE.Object3D(),pitchO=new THREE.Object3D();rig.add(pitchO);pitchO.add(camera);scene.add(rig);
const hemi=new THREE.HemisphereLight(0xffffff,0x444444,.8);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:160});sun.shadow.bias=-.0008;scene.add(sun,sun.target);
/* graphics level (Low to Ultra) is applied by graphics.js */
function applyQuality(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(typeof applyGfx==='function')applyGfx();else{renderer.setPixelRatio(Math.min(devicePixelRatio,1));renderer.setSize(innerWidth,innerHeight)}}
addEventListener('resize',()=>applyQuality());

/* ---------- textures made in code ---------- */
function canvasTex(size,draw,rep){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep)}t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());return t}
function grain(ctx,s,base,amt,blot){ctx.fillStyle=base;ctx.fillRect(0,0,s,s);const im=ctx.getImageData(0,0,s,s),d=im.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*amt;d[i]+=n;d[i+1]+=n;d[i+2]+=n}ctx.putImageData(im,0,0);
 if(blot)for(let i=0;i<blot;i++){ctx.fillStyle='rgba(0,0,0,'+rand(.03,.08)+')';ctx.beginPath();ctx.arc(rand(0,s),rand(0,s),rand(4,s/6),0,7);ctx.fill()}}
const TEX={
 ground:canvasTex(256,(c,s)=>grain(c,s,'#ffffff',26,0),40),
 metal:canvasTex(128,(c,s)=>{grain(c,s,'#ffffff',22);c.strokeStyle='rgba(255,255,255,.25)';for(let y=0;y<s;y+=3){c.beginPath();c.moveTo(0,y+Math.random());c.lineTo(s,y);c.stroke()}}),
 polymer:canvasTex(128,(c,s)=>{grain(c,s,'#ffffff',30);c.fillStyle='rgba(0,0,0,.12)';for(let y=0;y<s;y+=8)for(let x=(y/8%2)*4;x<s;x+=8)c.fillRect(x,y,3,3)}),
 wood:canvasTex(128,(c,s)=>{grain(c,s,'#ffffff',18);c.strokeStyle='rgba(60,30,10,.25)';for(let i=0;i<26;i++){c.beginPath();const y=rand(0,s);c.moveTo(0,y);c.bezierCurveTo(s/3,y+rand(-6,6),s*2/3,y+rand(-6,6),s,y+rand(-4,4));c.stroke()}}),
 glow:canvasTex(64,(c,s)=>{const g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.75)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,s,s)}),
 wall:canvasTex(128,(c,s)=>grain(c,s,'#ffffff',16,0)),
};


/* ---------- shared materials/geometry ---------- */
const MC={};
function mat(c,e){const k=c+'|'+(e||0);return MC[k]||(MC[k]=e?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshLambertMaterial({color:c,map:TEX.wall}))}
function gmat(c,kind){const k='g'+c+kind;return MC[k]||(MC[k]=new THREE.MeshPhongMaterial({color:c,map:kind==='wood'?TEX.wood:kind==='poly'?TEX.polymer:TEX.metal,shininess:kind==='metal'?70:kind==='poly'?18:8,specular:kind==='metal'?0x666666:0x222222}))}
const BOXG=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(1,1,1,14),SPH=new THREE.SphereGeometry(1,14,10),ICO=new THREE.IcosahedronGeometry(1,0),RING=new THREE.RingGeometry(.85,1,40);
function mesh(geo,c,sx,sy,sz,shadow=true){const m=new THREE.Mesh(geo,typeof c==='number'?mat(c):c);if(sx)m.scale.set(sx,sy,sz);m.castShadow=m.receiveShadow=shadow;return m}
function glowSprite(color,size){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX.glow,color,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.setScalar(size);return s}

/* ---------- short-lived effects ---------- */
const FX=[];
function tracer(a,b,c=0xfff0b0){const g=new THREE.BufferGeometry().setFromPoints([a,b]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.9}));scene.add(l);FX.push({o:l,t:.06,kill(){scene.remove(l);g.dispose();l.material.dispose()}})}
function spark(p,c=0xffe08a,n=1){for(let i=0;i<n;i++){const m=new THREE.Mesh(BOXG,mat(c,1));m.scale.setScalar(.1);m.position.copy(p);scene.add(m);FX.push({o:m,t:.2,v:new V3(rand(-3,3),rand(1,4),rand(-3,3)),kill(){scene.remove(m)}})}}
function debris(p,c,n){for(let i=0;i<n;i++){const m=new THREE.Mesh(BOXG,mat(c));m.scale.setScalar(rand(.12,.28));m.position.copy(p);scene.add(m);FX.push({o:m,t:1.1,v:new V3(rand(-5,5),rand(2,8),rand(-5,5)),g:1,kill(){scene.remove(m)}})}}
function ringMark(x,z,r,color,t){const m=new THREE.Mesh(RING,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.06,z);m.scale.setScalar(r);scene.add(m);
 const f={o:m,t,pulse:1,kill(){scene.remove(m);m.material.dispose()}};FX.push(f);return f}
function updateFX(dt){for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t-=dt;
 if(f.v){f.o.position.addScaledVector(f.v,dt);if(f.g){f.v.y-=18*dt;if(f.o.position.y<.1){f.o.position.y=.1;f.v.multiplyScalar(.5);f.v.y=Math.abs(f.v.y)*.3}}}
 if(f.pulse)f.o.material.opacity=.45+Math.sin(performance.now()/60)*.35;
 if(f.grow){const k=1-f.t/f.T;f.o.scale.setScalar(f.r*(.2+k));f.o.material.opacity=.8*(1-k)}
 if(f.t<=0){f.kill();FX.splice(i,1)}}}
