/* Sarhad Siege · gun animation (looks only): hip and aim pose, draw, reload, inspect (V), recoil, sway, bob, sprint,
   moving parts (bolts, slides, pump, cylinder, drum, string), hands and sleeves, shell casings, muzzle flash and smoke.
   Runs after player.js each frame and only moves the viewmodel, so damage, timings and aim stay exactly as before. */
'use strict';
(function(){
const G=window.GUN;if(!G||!G.models)return;
const V=(x,y,z)=>new THREE.Vector3(x,y,z),cl=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
const ss=t=>{t=cl(t,0,1);return t*t*(3-2*t)},seg=(k,a,b)=>ss((k-a)/(b-a)),bump=(k,a,b)=>{const t=(k-a)/(b-a);return t<=0||t>=1?0:Math.sin(Math.PI*t)};
const oBack=t=>{t=cl(t,0,1)-1;return 1+2.7*t*t*t+1.7*t*t};
const P6=a=>({p:V(a[0],a[1],a[2]),q:new THREE.Quaternion().setFromEuler(new THREE.Euler(a[3],a[4],a[5]))});
const off=(a,dx,dy,du,rx=0,ry=0,rz=0)=>[a[0]+dx,a[1]+dy,a[2]-du,a[3]+rx,a[4]+ry,a[5]+rz];
const snd=(n,v)=>{try{if(G.sfx)G.sfx.play(n,v)}catch(e){}};
/* blend through key poses: keys = [[k,pose],...] */
function track(keys,k,out){let i=0;while(i<keys.length-1&&k>keys[i+1][0])i++;const a=keys[i],b=keys[Math.min(i+1,keys.length-1)];
 const t=a===b?0:ss((k-a[0])/(b[0]-a[0]));out.p.lerpVectors(a[1].p,b[1].p,t);out.q.slerpQuaternions(a[1].q,b[1].q,t);return out}
const pose=()=>({p:V(0,0,0),q:new THREE.Quaternion()});

/* hip spots for the narrower gun view (x right, y up, z forward is negative) */
const HIP={ar:[.15,-.165,-.56],carbine:[.15,-.165,-.56],shotgun:[.15,-.16,-.56],sniper:[.15,-.17,-.54],crossbow:[.15,-.16,-.54],gl:[.15,-.16,-.54],smg:[.14,-.15,-.5],
 pistol:[.12,-.13,-.44],spray:[.12,-.13,-.44],revolver:[.13,-.14,-.46],flare:[.13,-.14,-.46],daggers:[0,-.15,-.42]};
/* hip turn [pitch, yaw, roll] and sprint turn: the muzzle leans in toward the screen centre */
const TILT={ar:[.02,.075,-.03,.14,.32,.5],carbine:[.02,.075,-.03,.14,.32,.5],smg:[.02,.08,-.03,.14,.3,.5],shotgun:[.02,.075,-.03,.12,.2,-.55],sniper:[.02,.07,-.02,.12,.25,.45],crossbow:[.02,.07,-.02,-.05,.1,.15],gl:[.02,.075,-.03,.18,.25,.5],
 pistol:[.03,.12,-.05,.35,.25,.2],spray:[.03,.12,-.05,.35,.25,.2],revolver:[.04,.12,-.05,.35,.25,.2],flare:[.04,.12,-.05,.3,.25,.25],daggers:[0,0,0,.2,0,0]};
for(const id in HIP)if(G.models[id]){G.models[id].hip=HIP[id];G.models[id].tilt=TILT[id]}
/* ---------- prepare every model once ---------- */
const m4=new THREE.Matrix4(),m4b=new THREE.Matrix4(),one=V(1,1,1);
for(const id in G.models){const M=G.models[id],L=M.L,R=M.R;
 const lb=L.mag||L.home;if(!L.low)L.low=off(lb,-.1,-.4,-.05,-.6,0,.4);
 if(L.mag&&!L.magLow)L.magLow=off(L.mag,-.02,-.17,0,-.25,0,.1);
 M.RP={};for(const k in R)M.RP[k]=P6(R[k]);M.LP={};for(const k in L)M.LP[k]=P6(L[k]);
 M.T=M.tilt||[0,0,0,0,0,0];
 for(const k in M.parts){const o=M.parts[k];o.userData.hq=o.quaternion.clone()}
 /* the new magazine rides in the left hand with the same grip it has when seated */
 if(M.parts.mag&&M.LP.mag){const hp=M.LP.mag;m4.compose(hp.p,hp.q,one).invert();M.magRel=new THREE.Matrix4().multiplyMatrices(m4,M.parts.mag.matrix.compose(M.parts.mag.position,M.parts.mag.quaternion,one))}
 /* daggers: each hand holds its knife, so they move as one */
 if(id==='daggers'){for(const[h,pk,ps,sx]of[[M.rh,'kR',M.RP.home,1],[M.lh,'kL',M.LP.home,-1]]){const o=M.parts[pk];o.add(h);h.position.copy(ps.p).sub(o.position);h.quaternion.copy(ps.q);
  o.rotation.set(.6,sx*.28,-sx*.2);o.userData.hq.copy(o.quaternion)}}
}

/* ---------- state ---------- */
const S={};for(const k of['z','p','y','r','sx','sy','ly'])S[k]={x:0,v:0};
const K={z:[220,20],p:[170,15],y:[150,16],r:[150,14],sx:[90,13],sy:[90,13],ly:[120,12]};
function stepS(dt){for(const k in S){const s=S[k],[kk,c]=K[k];let n=dt>.02?2:1;const h=dt/n;while(n--){s.v+=(-kk*s.x-c*s.v)*h;s.x+=s.v*h}}}
const A={id:null,shotT:9,shotN:0,drawT:9,drawD:.5,rl:0,rlK:0,lastK:0,rlN:0,rlEmpty:false,insp:-1,spr:0,sl:0,lastYaw:0,lastPitch:0,wasG:true,airVy:0,cyc:false,knife:0,kT:[9,9],fan:false,fanT:9,drumN:0,cylN:0,breath:0,flT:9,pumpCas:false,boltCas:false};
const tmpL=pose(),tmpR=pose(),tP=V(0,0,0),tQ=new THREE.Quaternion(),tE=new THREE.Euler(),wv=V(0,0,0),ev=V(0,0,0),UP=V(0,1,0);

/* ---------- recoil feel per gun sound: back, flip up, yaw wobble, roll wobble ---------- */
const REC={mid:[.03,.06,.02,.03],light:[.032,.16,.03,.05],shotgun:[.075,.22,.04,.06],sniper:[.085,.2,.03,.05],launcher:[.055,.16,.03,.04],heavy:[.055,.34,.04,.08],flare:[.035,.22,.03,.05],bow:[.012,.03,.01,.01],throw:[0,0,0,0]};
const RECW={smg:[.016,.035,.03,.04],carbine:[.026,.055,.015,.02]};

/* ---------- shell casings (one instanced mesh per kind: few draws) ---------- */
const CAS={};
(function(){const brass=new THREE.Color(0xd2a54c),red=new THREE.Color(0xa8261c),steel=new THREE.Color(0x9aa3ab);
 const mk=(r,l,body,cap)=>{const g1=new THREE.CylinderGeometry(r,r,l,10,1),g2=new THREE.CylinderGeometry(r*1.04,r*1.04,l*.22,10,1);g2.translate(0,-l*.39,0);
  const gs=[g1.toNonIndexed(),g2.toNonIndexed()],cols=[body,cap];let n=0;for(const g of gs)n+=g.attributes.position.count;
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let k=0;
  gs.forEach((g,i)=>{const c=g.attributes.position.count;pos.set(g.attributes.position.array,k*3);nor.set(g.attributes.normal.array,k*3);for(let j=0;j<c;j++)cols[i].toArray(col,(k+j)*3);k+=c});
  const G2=new THREE.BufferGeometry();G2.setAttribute('position',new THREE.BufferAttribute(pos,3));G2.setAttribute('normal',new THREE.BufferAttribute(nor,3));G2.setAttribute('color',new THREE.BufferAttribute(col,3));return G2};
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.75,roughness:.32,envMap:G.ENV,envMapIntensity:1.3});G.casMat=mat;
 const def={rifle:[.0052,.044,brass,brass],pistol:[.0055,.021,brass,brass],sniper:[.0072,.07,brass,brass],rev:[.0057,.03,brass,brass],shell:[.0116,.062,red,brass],flare:[.017,.06,red,steel]};
 for(const k in def){const d=def[k],im=new THREE.InstancedMesh(mk(d[0],d[1],d[2],d[3]),mat,16);im.frustumCulled=false;im.count=0;im.castShadow=false;im.receiveShadow=false;
  CAS[k]={im,r:d[0],l:d[1],list:[],next:0};for(let i=0;i<16;i++)CAS[k].list.push({t:9,p:V(0,0,0),v:V(0,0,0),q:new THREE.Quaternion(),w:V(0,0,0),floor:0,b:0})}
})();
let casInScene=false;
function casing(kind,from,dir,n=1){const C=CAS[kind];if(!C)return;if(!casInScene){for(const k in CAS)scene.add(CAS[k].im);casInScene=true}
 camera.updateMatrixWorld();const q=camera.getWorldQuaternion(tQ),r=V(1,0,0).applyQuaternion(q),u=V(0,1,0).applyQuaternion(q),f=V(0,0,-1).applyQuaternion(q);
 for(let i=0;i<n;i++){const c=C.list[C.next];C.next=(C.next+1)%C.list.length;c.t=0;c.b=0;c.p.copy(from);
  if(dir==='down'){c.v.set(0,0,0).addScaledVector(u,-.6-Math.random()*.5).addScaledVector(r,(Math.random()-.5)*.8).addScaledVector(f,(Math.random()-.5)*.6)}
  else c.v.copy(r).multiplyScalar(1.6+Math.random()*.9).addScaledVector(u,1.3+Math.random()*.8).addScaledVector(f,-.25+Math.random()*.3);
  c.v.x+=P.vel.x;c.v.z+=P.vel.z;c.q.setFromEuler(tE.set(Math.random()*6,Math.random()*6,Math.random()*6));c.w.set(rand(-25,25),rand(-25,25),rand(-25,25));
  let fl=P.pos.y;try{fl=groundAt(from.x,from.z,P.pos.y+.2)}catch(e){}c.floor=Math.min(fl,from.y-.05)}}
const cs=V(1,1,1),dq=new THREE.Quaternion(),cm=new THREE.Matrix4();
function tickCasings(dt){for(const k in CAS){const C=CAS[k];let n=0;
 for(const c of C.list){if(c.t>2.2)continue;c.t+=dt;c.v.y-=9.8*dt;c.p.addScaledVector(c.v,dt);
  if(c.b<3||c.w.lengthSq()>.01){dq.setFromEuler(tE.set(c.w.x*dt,c.w.y*dt,c.w.z*dt));c.q.multiply(dq)}
  if(c.p.y<c.floor+C.r){c.p.y=c.floor+C.r;if(c.v.y<-.4){c.v.y*=-.32;c.v.x*=.55;c.v.z*=.55;c.w.multiplyScalar(.5);c.b++;if(c.b<3)snd(k==='shell'||k==='flare'?'shellDrop':'tink',.6/c.b)}else{c.v.set(0,0,0);c.w.multiplyScalar(.9);if(c.b<3){c.b=3}}}
  const sc=c.t>1.9?Math.max(.001,1-(c.t-1.9)/.3):1;cs.setScalar(sc);cm.compose(c.p,c.q,cs);C.im.setMatrixAt(n++,cm)}
 C.im.count=n;if(n)C.im.instanceMatrix.needsUpdate=true}}

/* ---------- smoke puffs (Medium and up) ---------- */
const SMOKE_T=canvasTex(64,(c,s)=>{const g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(220,220,220,.55)');g.addColorStop(.5,'rgba(200,200,200,.25)');g.addColorStop(1,'rgba(200,200,200,0)');c.fillStyle=g;c.fillRect(0,0,s,s)});
const SMK=[];let smkNext=0;
function smoke(at,n,size){if(SETTINGS.gfx==='low')return;
 if(!SMK.length)for(let i=0;i<14;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:SMOKE_T,transparent:true,depthWrite:false,opacity:0,color:0xcfcac2}));sp.visible=false;sp.renderOrder=3;scene.add(sp);SMK.push({sp,t:9,v:V(0,0,0),s:1,life:1})}
 for(let i=0;i<n;i++){const k=SMK[smkNext];smkNext=(smkNext+1)%SMK.length;k.t=0;k.life=.8+Math.random()*.6;k.s=size*(.7+Math.random()*.5);k.sp.position.copy(at);k.v.set(rand(-.15,.15),.35+Math.random()*.3,rand(-.15,.15));k.sp.visible=true;k.sp.material.rotation=Math.random()*6}}
function tickSmoke(dt){for(const k of SMK){if(!k.sp.visible)continue;k.t+=dt;if(k.t>k.life){k.sp.visible=false;continue}const f=k.t/k.life;
 k.sp.position.addScaledVector(k.v,dt);k.v.multiplyScalar(1-dt*.8);k.sp.scale.setScalar(k.s*(.4+f*1.6));k.sp.material.opacity=.42*(1-f)*Math.min(1,k.t*12)}}

/* ---------- muzzle flash: random size and spin, plus flame cards ---------- */
const FL={mid:[.3,.9],light:[.24,.7],shotgun:[.46,1.3],sniper:[.5,1.4],launcher:[.36,.8],heavy:[.4,1.1],flare:[.3,.6],bow:[0,0],throw:[0,0]};
function flash(M,w){const fl=M.root.userData.flash,f=FL[w.snd]||FL.mid;
 fl.material.opacity=f[0]?1:0;fl.scale.setScalar(f[0]*(.8+Math.random()*.4));
 if(M.flameG){M.flameG.visible=f[1]>0;M.flameG.scale.setScalar(f[1]*(.75+Math.random()*.5));M.flameG.rotation.z=Math.random()*6.28;A.flT=0}}

/* ---------- hooks ---------- */
const _so=shootOnce;
shootOnce=function(w){const r=_so(w);if(r)try{onShot(w)}catch(e){console.error(e)}return r};
function onShot(w){const M=G.models[w.id];if(!M)return;A.shotT=0;A.shotN++;A.insp=-1;
 const R=RECW[w.id]||REC[w.snd]||REC.mid,ad=1-P.adsK*.5,mag=P.ammo[w.id]?P.ammo[w.id].mag:0;
 S.z.x+=R[0]*.5*ad;S.z.v+=R[0]*16*ad;S.p.v+=R[1]*15*ad;S.y.v+=(Math.random()*2-1)*R[2]*14;S.r.v+=(Math.random()*2-1)*R[3]*14;
 A.cyc=mag>0;A.pumpCas=false;A.boltCas=false;
 if(w.id==='daggers'){A.kT[A.knife]=0;A.knife^=1}
 if(w.id==='revolver'){A.fan=P.fanLeft>0;A.cylN++}
 if(w.id==='gl')A.drumN++;
 flash(M,w);
 M.root.updateMatrixWorld(true);
 if(M.portO&&(M.casing==='rifle'||M.casing==='pistol'))casing(M.casing,M.portO.getWorldPosition(V(0,0,0)));
 smoke(M.root.userData.flash.getWorldPosition(V(0,0,0)),w.snd==='shotgun'||w.snd==='sniper'||w.snd==='launcher'?2:1,w.snd==='light'?.18:w.snd==='bow'||w.snd==='throw'?0:.26);
}
addEventListener('keydown',e=>{if(MODE.cur!=='play'||e.repeat||e.code!==BINDS.inspect)return;const w=cw();
 if(P.rl>0||A.drawT<A.drawD||P.adsK>.2||P.burstLeft>0||P.fanLeft>0||A.shotT<.3)return;A.insp=A.insp>=0?-1:0;if(A.insp===0)snd('inspect')});

/* ---------- reload timelines (k = 0..1 through the game's own reload time) ---------- */
const RL_KEYS={ /* left-hand path for magazine guns */
 rifle:[[0,'home'],[.13,'mag'],[.2,'mag'],[.36,'low'],[.5,'magLow'],[.62,'mag'],[.7,'mag'],[.86,'home']],
 bolt:[[0,'home'],[.09,'mag'],[.14,'mag'],[.27,'low'],[.38,'magLow'],[.46,'mag'],[.52,'mag'],[.64,'home']]};
const RL_SND={rifle:[[.02,'rattle'],[.17,'magOut'],[.64,'magIn']],bolt:[[.02,'rattle'],[.12,'magOut'],[.47,'magIn']],pistol:[[.02,'rattle'],[.15,'magOutP'],[.63,'magInP']],
 revolver:[[.1,'cylOpen'],[.27,'eject'],[.6,'loaderIn'],[.84,'cylClose']],flare:[[.1,'breakOpen'],[.26,'flareOut'],[.55,'flareIn'],[.78,'breakClose']],knives:[[.05,'rattle'],[.7,'knifeDraw']]};
function reloadPose(M,w,k,o){const id=w.id,type=M.reload,L=M.LP,dur=w.reload;let B=0;
 const gun=(px,py,pz,rx,ry,rz,b)=>{o.gp.x+=px*b;o.gp.y+=py*b;o.gp.z+=pz*b;o.gr.x+=rx*b;o.gr.y+=ry*b;o.gr.z+=rz*b};
 const mag=M.parts.mag;
 const magCycle=(keys,tOut,tIn,tEnd)=>{track(keys.map(([t,n])=>[t,L[n]||L.home]),k,tmpL);o.L=tmpL;
  if(mag){if(k>=tOut&&k<tOut+.2){const t=(k-tOut)*dur;mag.position.y-=3.4*t*t+.2*t;mag.rotation.x+=t*2.2;mag.rotation.z+=t*1.1;mag.visible=t<.55}
   else if(k>=tOut+.2&&k<tIn){mag.visible=k>tOut+.22;if(M.magRel){m4b.compose(tmpL.p,tmpL.q,one).multiply(M.magRel);m4b.decompose(mag.position,mag.quaternion,tP)}}}};
 if(type==='rifle'||type==='bolt'){
  B=seg(k,0,.14)*(1-seg(k,.84,1));
  if(type==='rifle'){gun(-.08,.075,.02,.1,.13,-.5,B);magCycle(RL_KEYS.rifle,.2,.7,.86);gun(0,-.012,.01,-.06,0,.04,bump(k,.6,.7))}
  else{gun(-.07,.07,.02,.08,.12,-.45,B);magCycle(RL_KEYS.bolt,.14,.52,.64);gun(0,-.01,.01,-.05,0,.03,bump(k,.44,.54))}
  if(A.rlEmpty&&M.parts.bolt){if(type==='rifle'){const b=bump(k,.76,.86);M.parts.bolt.position.z+=.05*Math.min(1,b*1.6);gun(0,0,.01,-.04,0,0,bump(k,.84,.9));sndAt(k,.77,'boltBack');sndAt(k,.84,'boltFwd')}
   else{boltCycle(M,.18+cl((k-.68)/.3,0,1)*.74,o);}}}
 else if(type==='pistol'){
  B=seg(k,0,.14)*(1-seg(k,.84,1));gun(-.05,.07,.02,.22,.18,-.5,B);magCycle(RL_KEYS.rifle,.2,.7,.86);gun(0,-.01,.01,-.08,0,.03,bump(k,.6,.7));
  if(A.rlEmpty&&M.parts.slide){M.parts.slide.position.z+=k<.78?.05:.05*(1-seg(k,.78,.82));sndAt(k,.78,'slideFwd');gun(0,.01,0,.1,0,0,bump(k,.78,.86))}}
 else if(type==='shells'){const n=Math.max(1,A.rlN),w0=.12,w1=A.rlEmpty?.8:.9,d=(w1-w0)/n;
  B=seg(k,0,.12)*(1-seg(k,w1+.02,1));gun(-.08,.07,.02,.1,.2,-1.0,B);
  const keys=[[0,L.home],[w0,L.low]];for(let i=0;i<n;i++){const a=w0+i*d;keys.push([a+.5*d,L.port],[a+.72*d,L.port],[a+d,L.low]);
   if(k>=a&&k<a+.72*d){M.held.shell.visible=true}sndAt(k,a+.62*d,'shellIn');gun(0,0,.006,0,0,.04,bump(k,a+.58*d,a+.8*d))}
  if(A.rlEmpty){keys.push([.88,L.home]);track(keys,k,tmpL);const pd=.1*bump(k,.88,.98);if(M.parts.pump)M.parts.pump.position.z+=pd;tmpL.p.z+=pd;sndAt(k,.885,'pumpBack');sndAt(k,.935,'pumpFwd');gun(0,0,.01,.03,0,-.05,bump(k,.88,.98))}
  else{keys.push([.97,L.home]);track(keys,k,tmpL)}o.L=tmpL}
 else if(type==='drum'){const n=Math.max(1,A.rlN),w0=.14,w1=.84,d=(w1-w0)/n;B=seg(k,0,.12)*(1-seg(k,.86,1));gun(-.08,.07,.02,.16,.22,-.7,B);
  const keys=[[0,L.home],[.1,L.drum]];for(let i=0;i<n;i++){const a=w0+i*d;keys.push([a+.35*d,L.low],[a+.7*d,L.drum],[a+d,L.drum]);if(k>=a+.25*d&&k<a+.72*d)M.held.gren.visible=true;sndAt(k,a+.7*d,'grenIn');
   if(k>=a+.78*d&&A.dIns<=i){A.dIns=i+1;A.drumN++}}
  keys.push([.95,L.home]);track(keys,k,tmpL);o.L=tmpL;sndAt(k,.9,'drumClose')}
 else if(type==='revolver'){B=seg(k,0,.12)*(1-seg(k,.86,1));gun(-.07,.08,.02,.2+.6*bump(k,.18,.4),.15,-.6,B);
  const cr=M.parts.crane;if(cr)cr.rotation.z+=1.25*seg(k,.08,.18)*(1-seg(k,.8,.86));
  if(k>=.27&&!A.ej){A.ej=1;M.root.updateMatrixWorld(true);const c=M.parts.cyl?M.parts.cyl.getWorldPosition(V(0,0,0)):M.root.getWorldPosition(V(0,0,0));casing('rev',c,'down',6)}
  track([[0,L.home],[.12,L.home],[.3,L.low],[.45,L.low],[.6,L.load],[.7,L.load],[.8,L.low],[.95,L.home]],k,tmpL);o.L=tmpL;M.held.loader.visible=k>.38&&k<.74}
 else if(type==='flare'){B=seg(k,0,.12)*(1-seg(k,.86,1));gun(-.05,.07,.02,.12,.15,-.4,B);gun(0,.02,0,.22,0,0,bump(k,.76,.86));
  const br=M.parts.brl;if(br)br.rotation.x-=.75*seg(k,.08,.18)*(1-seg(k,.72,.78));
  if(k>=.25&&!A.ej){A.ej=1;M.root.updateMatrixWorld(true);casing('flare',br.getWorldPosition(V(0,0,0)).add(V(0,.02,0)),'down',1)}
  track([[0,L.home],[.14,L.home],[.3,L.low],[.48,L.breech],[.62,L.breech],[.74,L.low],[.92,L.home]],k,tmpL);o.L=tmpL;M.held.flare.visible=k>.32&&k<.62;
  if(M.parts.hammer)A.hamTarget=k>.84?1:0}
 else if(type==='knives'){const d=seg(k,0,.3)*(1-seg(k,.55,.95));gun(0,-.32,.05,-.7,0,0,d);if(k>.45)A.kT=[9,9]}
 for(const[t,n]of(RL_SND[type]||[]))sndAt(k,t,n);
}
function sndAt(k,t,n){if(A.lastK<t&&k>=t)snd(n)}
/* sniper bolt cycle; s runs .18 .. .92 */
function boltCycle(M,s,o){const b=M.parts.bolt;if(!b)return;
 const lift=seg(s,.3,.4)*(1-seg(s,.68,.76)),back=seg(s,.4,.52)*(1-seg(s,.58,.68));b.rotation.z+=1.1*lift;b.position.z+=.12*back;
 const hb=M.RP.bolt||M.RP.home;if(s>.17&&s<.95){track([[.18,M.RP.home],[.32,hb],[.78,hb],[.92,M.RP.home]],s,tmpR);if(s>.3&&s<.8){tmpR.p.z+=.12*back;tmpR.p.y+=.02*lift}o.R=tmpR}
 o.gr.z+=.12*bump(s,.25,.85);o.gp.x-=.02*bump(s,.25,.85);o.gr.x+=.03*bump(s,.38,.5);
 if(!A.boltCas&&s>=.5){A.boltCas=true;M.root.updateMatrixWorld(true);if(M.portO)casing('sniper',M.portO.getWorldPosition(V(0,0,0)))}
 if(A.lastS<.32&&s>=.32)snd('boltUp');if(A.lastS<.42&&s>=.42)snd('boltBack');if(A.lastS<.6&&s>=.6)snd('boltFwd');if(A.lastS<.7&&s>=.7)snd('boltDown');A.lastS=s}

/* ---------- crossbow: pull the string back to the latch, take a bolt from the side quiver, lay it in the groove,
   slide it back onto the string, let go. One timeline T = 0..1: the first part (to XB.split) plays in the wait after a shot,
   the rest in the game's own reload time, so the shot-to-shot time stays the same. ---------- */
const XB={split:.36,pre:[.04,.25]};
const qY=new THREE.Quaternion(),qX=new THREE.Quaternion(),qR=new THREE.Quaternion(),qB=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2),AX=V(1,0,0);
/* a fist pose: bar (the thing held) along -z, turned by yaw (round up), pitch (nose up) and roll (round the bar) */
function FP(x,y,u,yaw=0,pitch=0,roll=0,o=pose()){o.p.set(x,y,-u);qY.setFromAxisAngle(UP,yaw);qX.setFromAxisAngle(AX,pitch);qR.setFromAxisAngle(UP,roll);o.q.copy(qY).multiply(qX).multiply(qB).multiply(qR);return o}
(function(){const M=G.models.crossbow;if(!M||!M.lh2)return;const H=M.HB,q=M.quiver,R=XB.roll=-.5;
 XB.seat=FP(0,.062,.06+H,0,0,R);XB.lay=FP(0,.066,.2+H,-.04,-.07,R);XB.show=FP(-.13,.15,.31,-.85,-.12,R+.5);
 XB.out=FP(q.x-.07,q.y+.08,q.u+H+.04,-.35,.05,R+.3);XB.grab=FP(q.x,q.y,q.u+H,0,0,R);XB.mid=FP(-.15,.08,.2,.2,.1,R+.4);
 XB.rel=FP(-.03,.125,.08+H,.1,.15,R+.2);XB.cupA=P6(off(M.L.home,-.04,.05,.08,.35,0,.5));XB.cupB=P6(off(M.L.home,-.05,.06,.04,.3,0,.6));
 /* the bolt in the fist sits exactly where the loaded bolt is when the fist is at the seat pose */
 m4.compose(XB.seat.p,XB.seat.q,one).invert();m4.decompose(M.fistBolt.position,M.fistBolt.quaternion,tP)})();
const xs=pose(),xs2=pose(),xt=pose(),tipL=V(0,0,0);
/* fist on the left half of the string, x = SX, for a string drawn back by c (0..1) */
function stringFist(M,c,o,lift=0){const nU=mix(.33,.065,c),l=M.parts.limbL;l.userData.inner.updateMatrix();l.updateMatrix();
 tipL.set(-.31,.04,-.32).applyMatrix4(l.userData.inner.matrix).applyMatrix4(l.matrix);
 const SX=-.09,t=(SX-tipL.x)/(0-tipL.x),px=tipL.x+t*(0-tipL.x),pz=tipL.z+t*(-nU-tipL.z),dx=-tipL.x,dz=-nU-tipL.z;
 return FP(px,.05+lift,-pz+lift*.3,Math.atan2(-dx,-dz),.1,XB.rollS,o)}
XB.rollS=.9;const ELB=[-.3,-.27,-.1],elb=[0,0,0];
function xbow(M,w,a,O){
 const rl=P.rl>0,sp=XB.split;let T=-1;
 if(rl){const k=1-P.rl/w.reload;T=A.xbFull?k:sp+(1-sp)*k}
 else if(a.mag===0&&a.res>0&&A.shotN>0&&P.sw<=0&&M.lh2)T=sp*cl((A.shotT-XB.pre[0])/(XB.pre[1]-XB.pre[0]),0,1);
 const last=A.xbLast===undefined?-1:A.xbLast;A.xbT=T;A.xbLast=T;const at=t=>last<t&&T>=t;
 const ar=M.parts.arrow,qb=M.parts.qb0,ql=M.parts.qlow;
 let cock=a.mag>0?1:0;if(T>=0)cock=seg(T,.1,.34);A.cock=cock;
 for(const[nm,sx]of[['limbR',1],['limbL',-1]]){const l=M.parts[nm];if(l)l.rotation.y+=-sx*.14*cock}
 if(ar)ar.visible=T>=0?T>=.87:a.mag>0;
 if(qb)qb.visible=a.res>=1&&!(T>=.48);if(ql)ql.visible=a.res>=2;
 if(M.fistBolt)M.fistBolt.visible=T>=.48&&T<.87;
 if(T<0||!M.lh2)return;
 /* the gun comes up and rolls so the rail faces you, and is pulled in while the string comes back */
 const B=seg(T,0,.14)*(1-seg(T,.9,1))*(1-P.adsK*.8),pull=bump(T,.1,.36);
 O.gp.x+=-.1*B;O.gp.y+=.06*B;O.gp.z+=.05*B+.015*pull;O.gr.x+=.16*B-.05*pull;O.gr.y+=.1*B;O.gr.z+=.32*B;
 if(at(.1))snd('xbPull');if(at(.34)){snd('xbLatch');S.z.v+=.35;S.p.v+=.6;S.r.v+=.3}
 if(at(.48))snd('boltOut');if(at(.77))snd('boltSlide');if(at(.87)){snd('boltSeat');S.z.v-=.2;S.p.v-=.3}
 /* left hand; the elbow lifts out to the left while the hand works over the top */
 const eW=seg(T,.03,.12)*(1-seg(T,.9,.99)),e0=M.arms[1].el;for(let i=0;i<3;i++)elb[i]=mix(e0[i],ELB[i],eW);O.elL=elb;
 if(T<.08){track([[0,M.LP.home],[.08,XB.cupA]],T,xt);O.L=xt;return}
 O.fist=true;
 if(T<.1){stringFist(M,0,xs,.04);stringFist(M,0,xs2);track([[.08,xs],[.1,xs2]],T,xt)}
 else if(T<.36){stringFist(M,cock,xt,.012*seg(T,.34,.36))}
 else if(T<.48){stringFist(M,1,xs,.03);track([[.36,xs],[.42,XB.mid],[.48,XB.grab]],T,xt)}
 else if(T<.93)track([[.48,XB.grab],[.54,XB.out],[.64,XB.show],[.76,XB.lay],[.87,XB.seat],[.93,XB.rel]],T,xt);
 else{O.fist=false;track([[.93,XB.cupB],[1,M.LP.home]],T,xt)}
 O.L=xt}

/* ---------- per frame ---------- */
const O={gp:V(0,0,0),gr:V(0,0,0),L:null,R:null};
const _up=updatePlayer;
updatePlayer=function(dt){_up(dt);try{tick(dt)}catch(e){console.error('gun anim',e)}};
function tick(dt){
 const w=cw(),M=G.models[w.id];tickCasings(dt);tickSmoke(dt);if(!M)return;const root=M.root,a=P.ammo[w.id]||{mag:0,res:0};
 if(A.id!==w.id){A.id=w.id;A.shotT=9;A.insp=-1;A.drawT=0;A.drawD=w.equip||.55;A.rl=0;A.kT=[9,9];A.cylN=0;A.drumN=0;A.lastS=0;A.hamTarget=1;A.xbT=-1;A.xbLast=-1;snd('draw')}
 if(P.sw>0&&A.lastSw<=0&&A.drawT>.1){A.drawT=0;A.drawD=w.equip||.55;snd('draw')}A.lastSw=P.sw;
 /* reload started? remember what it needs */
 if(P.rl>0&&(A.rl<=0||P.rl>A.rl+.001)){A.rlEmpty=a.mag===0;A.rlN=Math.min(w.mag-a.mag,a.res);A.lastK=0;A.ej=0;A.dIns=0;A.insp=-1;A.lastS=.18;A.xbFull=!(A.xbT>=XB.split*.8)}
 A.rl=P.rl;A.shotT+=dt;A.drawT+=dt;A.kT[0]+=dt;A.kT[1]+=dt;A.flT+=dt;A.breath+=dt;
 if(A.insp>=0){A.insp+=dt;if(A.insp>2.6||P.adsK>.25||P.rl>0||mouseL||TOUCH.fire)A.insp=-1}
 /* reset moving parts */
 for(const k in M.parts){const o=M.parts[k];o.position.copy(o.userData.home.p);o.quaternion.copy(o.userData.hq);o.visible=true;o.userData.inner.visible=true}
 for(const k in M.held)M.held[k].visible=false;
 O.gp.set(0,0,0);O.gr.set(0,0,0);O.L=null;O.R=null;O.fist=false;O.elL=null;
 const ads=P.adsK,hip=M.hip,T=M.T;
 /* look sway, bob, breathing, sprint, slide, landing */
 let dy=rig.rotation.y-A.lastYaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const dp=pitchO.rotation.x-A.lastPitch;A.lastYaw=rig.rotation.y;A.lastPitch=pitchO.rotation.x;
 if(dt>0){S.sx.v+=cl(dy/dt,-12,12)*.05*dt*60*.12;S.sy.v+=cl(dp/dt,-12,12)*.05*dt*60*.12}
 if(!P.ground&&P.vy<0)A.airVy=P.vy;if(P.ground&&!A.wasG){S.ly.v+=cl(-A.airVy*.09,.2,1.6)}if(!P.ground&&A.wasG&&P.vy>0)S.ly.v-=.5;A.wasG=P.ground;
 stepS(dt);
 const hs=Math.hypot(P.vel.x,P.vel.z),sprW=P.ground&&P.slide<=0&&hs>7&&ads<.2&&P.rl<=0&&A.shotT>.35&&A.insp<0&&A.drawT>A.drawD?1:0;
 A.spr+=(sprW-A.spr)*Math.min(1,dt*(sprW?7:11));A.sl+=((P.slide>0?1:0)-A.sl)*Math.min(1,dt*10);
 const free=1-ads*.88,bob=P.bob,bk=Math.min(1,hs/5.5)*(P.ground?1:0)*free,sk=A.spr;
 O.gp.x+=Math.sin(bob)*.011*bk*(1+sk*.8);O.gp.y+=-Math.abs(Math.cos(bob))*.012*bk*(1+sk*1.2);O.gr.z+=Math.sin(bob)*.016*bk*(1+sk);O.gr.x+=Math.cos(bob*2)*.01*bk*sk;
 O.gp.y+=Math.sin(A.breath*1.7)*.0022*free;O.gr.x+=Math.sin(A.breath*1.3)*.004*free;
 O.gp.x+=S.sx.x*free;O.gr.y+=S.sx.x*1.6*free;O.gp.y-=S.sy.x*free;O.gr.x-=S.sy.x*.8*free;O.gr.z+=S.sx.x*1.2*free;
 O.gp.y-=S.ly.x*.035*free;O.gr.x-=S.ly.x*.05*free;
 O.gp.x+=-.04*sk;O.gp.y+=-.05*sk;O.gp.z+=.04*sk;O.gr.x+=T[3]*sk;O.gr.y+=T[4]*sk;O.gr.z+=T[5]*sk;
 O.gp.y-=.03*A.sl;O.gr.z+=.28*A.sl;O.gp.x-=.02*A.sl;
 /* draw */
 if(A.drawT<A.drawD){const k=A.drawT/A.drawD,e=1-oBack(k),e2=1-ss(k);O.gp.y-=.32*e;O.gr.x-=.9*e2;O.gr.z+=.3*e2;O.gp.x+=.04*e2}
 /* inspect */
 if(A.insp>=0){const k=A.insp/2.6,pist=w.slot==='sec',a1=seg(k,0,.14)*(1-seg(k,.42,.56)),a2=seg(k,.42,.56)*(1-seg(k,.84,1));
  if(w.id==='daggers'){for(const[nm,sx,b]of[['kR',1,a1],['kL',-1,a2]]){const o=M.parts[nm];if(o){o.rotation.z+=-sx*1.3*b;o.rotation.x-=.35*b;o.position.y+=.06*b;o.position.x-=sx*.05*b}}}
  else{O.gp.x+=-.12*a1-.08*a2;O.gp.y+=.05*a1+.06*a2;O.gp.z+=.06*a1+.03*a2;
  O.gr.x+=.14*a1+.22*a2;O.gr.y+=.7*a1+.22*a2;O.gr.z+=(pist?1.1:.55)*a1-(pist?1.1:.95)*a2;O.gr.z+=.08*bump(k,.4,.58)}
  if(A.lastI<.42&&k>=.42)snd('inspect2');A.lastI=k}else A.lastI=0;
 /* shot cycles */
 const s=A.shotT,id=w.id;
 const quick=s<.025?s/.025:Math.max(0,1-(s-.025)/.06);
 if(M.parts.bolt&&(id==='ar'||id==='carbine'||id==='smg'))M.parts.bolt.position.z+=.05*quick;
 if(M.parts.slide&&(id==='pistol'||id==='spray')){M.parts.slide.position.z+=.052*quick;if(a.mag===0&&P.rl<=0&&s>.03)M.parts.slide.position.z=M.parts.slide.userData.home.p.z+.05}
 if(id==='shotgun'&&A.cyc&&s<.6){const pd=.1*bump(s,.14,.5);M.parts.pump.position.z+=pd;O.Lpump=pd;O.gr.z-=.06*bump(s,.12,.5);if(!A.pumpCas&&s>=.3){A.pumpCas=true;root.updateMatrixWorld(true);if(M.portO)casing('shell',M.portO.getWorldPosition(V(0,0,0)))}
  if(s-dt<.16&&s>=.16)snd('pumpBack');if(s-dt<.36&&s>=.36)snd('pumpFwd')}else O.Lpump=0;
 if(id==='sniper'&&A.cyc&&s<1&&P.rl<=0){if(s<.18)A.lastS=.18;boltCycle(M,Math.min(.92,Math.max(.18,s)),O)}
 if(id==='gl'&&M.parts.drum){A.drumA=A.drumA===undefined?0:A.drumA;A.drumA+=(A.drumN*Math.PI/2-A.drumA)*Math.min(1,dt*18);M.parts.drum.rotation.z+=A.drumA}
 if(id==='revolver'){const ham=M.parts.hammer,cy=M.parts.cyl;const cock=a.mag>0?(A.fan?(s<.02?0:seg(s,.02,.1)):(s<.02?0:seg(s,.05,.2))):(s<.02?0:0);
  if(ham)ham.rotation.x+=.5*(A.shotN?cock:1);if(cy){const tgt=-A.cylN*Math.PI/3,prev=tgt+Math.PI/3,c=A.fan?seg(s,.02,.1):seg(s,.05,.2);cy.rotation.z+=A.shotN?mix(prev,tgt,c):0}
  if(A.fan&&s<.3&&P.rl<=0){track([[0,M.LP.fan],[.12,M.LP.fan2],[.24,M.LP.fan]],s,tmpL);O.L=tmpL}
  if(P.fanLeft>0||(A.fan&&s<.3)){A.fanT=0}else A.fanT+=dt;
  if(A.fanT<.25&&!(A.fan&&s<.3)&&P.fanLeft>0){O.L=M.LP.fan}}
 if(id==='flare'&&M.parts.hammer){const want=a.mag>0&&P.rl<=0?1:A.hamTarget||0;M.parts.hammer.rotation.x+=.5*(s<.25&&P.rl<=0?0:want)}
 if(id==='crossbow')xbow(M,w,a,O);
 if(id==='daggers'){for(const[i,nm,sx]of[[0,'kR',1],[1,'kL',-1]]){const o=M.parts[nm],t=A.kT[i];if(!o)continue;
   if(t<.4){const wind=bump(t,0,.07),th=seg(t,.05,.12)*(1-seg(t,.14,.38));o.position.z+=.06*wind-.24*th;o.position.y+=.04*wind+.03*th;o.position.x-=sx*.05*th;o.rotation.x+=.5*wind-.55*th;o.rotation.z-=sx*.2*th;
    o.userData.inner.visible=t<.1||t>.3}
   if(a.mag<=0&&P.rl<=0)o.userData.inner.visible=false}}
 /* reload */
 if(P.rl>0){const k=1-P.rl/w.reload;reloadPose(M,w,k,O);A.lastK=k}
 /* hands */
 if(id!=='daggers'){
  const R=O.R||M.RP.home;M.rh.position.copy(R.p);M.rh.quaternion.copy(R.q);
  const L=O.L||M.LP.home,LH=O.fist&&M.lh2?M.lh2:M.lh;LH.position.copy(L.p);LH.quaternion.copy(L.q);if(O.Lpump&&!O.L)M.lh.position.z+=O.Lpump;
  if(M.lh2){M.lh.visible=LH===M.lh;M.lh2.visible=LH===M.lh2;M.arms[1].hand=LH}}
 /* gun pose in camera space */
 G.fitSpace();
 const sy=w.sight?-(w.sight.ay||w.sight.y)*.62:-.105,ak=1-ads*.82;
 root.position.set(mix(hip[0],0,ads)+O.gp.x,mix(hip[1],sy,ads)+O.gp.y,mix(hip[2],-.42,ads)+O.gp.z+S.z.x);
 root.rotation.set((T[0]*(1-ads))+O.gr.x+S.p.x*ak+S.p.x*.12,(T[1]*(1-ads))+O.gr.y+S.y.x*ak,(T[2]*(1-ads))+O.gr.z+S.r.x*ak);
 /* flame cards off quickly */
 if(M.flameG&&M.flameG.visible&&A.flT>.04)M.flameG.visible=false;
 /* crossbow string from limb tips to the nock */
 if(M.cords){root.updateMatrixWorld(true);const nock=V(0,.05,mix(-.33,-.065,A.cock||0));
  M.cords.forEach((c,i)=>{const l=M.parts[i?'limbL':'limbR'],tip=V((i?-1:1)*.31,.04,-.32);l.userData.inner.updateMatrix();l.updateMatrix();tip.applyMatrix4(l.userData.inner.matrix).applyMatrix4(l.matrix);
   const d=nock.clone().sub(tip),len=d.length();c.position.copy(tip);c.quaternion.setFromUnitVectors(UP,d.normalize());c.scale.set(1,len,1)})}
 /* sleeves: wrist to an elbow point below and behind the screen edge */
 root.updateMatrixWorld(true);m4.copy(root.matrix).invert();
 for(let i=0;i<M.arms.length;i++){const arm=M.arms[i],e=(i&&O.elL)||arm.el,adsE=i?[-.1,-.36,-.36]:[.12,-.34,-.06];
  ev.set(mix(e[0],adsE[0],ads),mix(e[1],adsE[1],ads),mix(e[2],adsE[2],ads)).applyMatrix4(m4);
  arm.hand.userData.wrist.getWorldPosition(wv);root.worldToLocal(wv);
  const d=ev.sub(wv),len=d.length();arm.fa.position.copy(wv);arm.fa.quaternion.setFromUnitVectors(UP,d.normalize());arm.fa.userData.sleeve.scale.y=len;arm.fa.visible=true}
}
const _sr=startReload;
startReload=function(){const w=cw();if(w.id!=='crossbow'||!G.sfx||!G.sfx.ready())return _sr();const a=P.ammo[w.id];
 if(P.rl>0||a.mag>=w.mag||a.res<=0||P.sw>0)return;P.rl=w.reload;P.burstLeft=0;hudAmmo()};
G.anim=A;G.casing=casing;G.tick=tick;G.XB=XB;
})();
