/* Sarhad Siege · looks only. Sky, light and enemy armour details.
   Nothing here touches gameplay: the extra enemy parts are never added to e.hits, so hitboxes, damage and AI stay exactly the same. */

/* ---------- renderer + light ---------- */
/* no tone mapping: it washed out the map colours */
const fill=new THREE.DirectionalLight(0x9fb8ff,.28);fill.position.set(-30,18,-25);scene.add(fill); // cool rim/fill from the far side

/* gradient sky dome + sun glow, tinted per map */
const SKY_MAT=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
 uniforms:{top:{value:new THREE.Color()},mid:{value:new THREE.Color()},bot:{value:new THREE.Color()},sunDir:{value:new THREE.Vector3(30,45,20).normalize()},sunCol:{value:new THREE.Color()}},
 vertexShader:'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform vec3 top,mid,bot,sunCol,sunDir;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.0?mix(mid,top,pow(clamp(h*1.6,0.0,1.0),0.7)):mix(mid,bot,clamp(-h*4.0,0.0,1.0));'+
  'float s=max(dot(vP,sunDir),0.0);c+=sunCol*(pow(s,350.0)*1.4+pow(s,18.0)*0.28);gl_FragColor=vec4(c,1.0);}'});
const SKY=new THREE.Mesh(new THREE.SphereGeometry(330,32,16),SKY_MAT);SKY.renderOrder=-1;SKY.frustumCulled=false;scene.add(SKY);

const _buildMap=buildMap;
buildMap=function(m){
 _buildMap(m);
 const sky=new THREE.Color(m.sky),fog=new THREE.Color(m.fog[0]);
 SKY_MAT.uniforms.mid.value.copy(fog);
 SKY_MAT.uniforms.top.value.copy(sky).lerp(new THREE.Color(0x3f6fb0),.55).multiplyScalar(.9);
 SKY_MAT.uniforms.bot.value.copy(fog).multiplyScalar(.75);
 SKY_MAT.uniforms.sunCol.value.setHex(m.sun[0]);
 SKY_MAT.uniforms.sunDir.value.copy(sun.position).normalize();
 scene.background=null;
 fill.intensity=m.id==='taftan'?.18:.28;
};
/* keep the sky centred on the camera so it never clips */
const _upd=updateFX;updateFX=function(dt){_upd(dt);SKY.position.copy(rig.position)};

/* ---------- enemy materials: slightly glossy armour, flashes white when hit ---------- */
function eMat(e,c,o={}){const k=c+'|'+(o.m||0)+'|'+(o.e||0);e._mc=e._mc||{};if(e._mc[k])return e._mc[k];
 const m=new THREE.MeshStandardMaterial({color:c,roughness:o.r??.62,metalness:o.m??.15,emissive:o.e?c:0x000000,emissiveIntensity:o.e?1:0});
 m.userData.baseEm=o.e?1:0;m.userData.glow=!!o.e;e._mc[k]=m;return m}
function part(e,parent,c,sx,sy,sz,x,y,z,o={}){const m=new THREE.Mesh(o.geo||BOXG,eMat(e,c,o));m.scale.set(sx,sy,sz);m.position.set(x,y,z);if(o.rx)m.rotation.x=o.rx;if(o.rz)m.rotation.z=o.rz;if(o.ry)m.rotation.y=o.ry;
 m.castShadow=o.shadow!==false;m.receiveShadow=true;if(e._gen)m.userData.gen=1;parent.add(m);return m}

/* swap the plain materials already on the model for the armour ones (same colours) */
function restyle(e){e.g.traverse(o=>{if(!o.isMesh||!o.material||o.material.visible===false||o.material.transparent)return;const old=o.material;
 if(old.isMeshBasicMaterial){o.material=eMat(e,old.color.getHex(),{e:1});return}
 if(old.isMeshLambertMaterial)o.material=eMat(e,old.color.getHex(),{m:.2})})}

const DARK=0x1d2126,STRAP=0x2b2f33,STEEL=0x8d969e;
function dressHumanoid(e){
 const T=e.T,b=e.body,[legL,legR]=e.legs,[armL,armR]=e.arms;
 e._gen=1; /* the plain kit below is the far-away look once detailed models are on */
 for(const L of[legL,legR]){part(e,L,DARK,.27,.2,.36,0,-.76,.05);part(e,L,T.trim,.25,.15,.07,0,-.4,.13);part(e,L,STRAP,.25,.06,.26,0,-.2,0)}
 part(e,b,STRAP,.67,.09,.41,0,.9,0);part(e,b,STEEL,.12,.08,.03,0,.9,.21,{m:.7,r:.35});
 for(const x of[-.22,.22])part(e,b,DARK,.13,.15,.1,x,.92,.22);
 part(e,b,DARK,.46,.48,.2,0,1.24,-.27);part(e,b,STRAP,.5,.08,.22,0,1.38,-.27);
 part(e,b,STRAP,.07,.7,.02,-.17,1.24,.2);part(e,b,STRAP,.07,.7,.02,.17,1.24,.2);
 part(e,b,DARK,.22,.08,.22,0,1.6,0);
 part(e,b,DARK,.44,.05,.46,0,1.915,.01);part(e,b,STRAP,.05,.17,.22,-.19,1.8,0);part(e,b,STRAP,.05,.17,.22,.19,1.8,0);
 part(e,b,0x101214,.34,.13,.03,0,1.8,.172);
 const glow=glowSprite(T.visor,.55);glow.position.set(0,1.8,.24);b.add(glow);e.visorGlow=glow;
 for(const A of[armL,armR]){part(e,A,T.trim,.27,.13,.27,0,.03,0);part(e,A,DARK,.2,.15,.21,0,-.6,0)}
 e._gen=0;
 if(e.type==='brawler'||e.type==='bluebot'){part(e,b,e.type==='bluebot'?0x1c4fa8:0xb0302a,.36,.07,.36,0,1.7,0);for(const A of[armL,armR])for(const x of[-.06,.06])part(e,A,STEEL,.04,.04,.1,x,-.72,.14,{m:.8,r:.3})}
 if(e.type==='shooter'){part(e,armR,DARK,.07,.08,.26,0,-.48,.44);part(e,armR,0x50e0ff,.05,.05,.02,0,-.48,.58,{e:1});
  part(e,b,DARK,.02,.55,.02,.15,1.7,-.32);const tip=part(e,b,0xff3a2a,.05,.05,.05,.15,1.98,-.32,{e:1,shadow:false})}
 if(e.type==='spammer'){part(e,armR,DARK,.2,.2,.14,0,-.75,.3,{geo:CYL,rx:0,rz:Math.PI/2});
  for(const y of[1.18,1.3,1.42])part(e,b,0xffe03a,.67,.03,.02,0,y,.205,{e:1,shadow:false});
  part(e,b,0x3a3a40,.16,.5,.16,0,1.25,-.42,{geo:CYL,m:.5})}
 if(e.type==='jugg'||e.type==='jayboss'){
  for(const s of[-1,1]){part(e,s<0?armL:armR,T.trim,.42,.2,.42,0,.08,0,{m:.45,r:.4});part(e,s<0?armL:armR,STEEL,.36,.05,.36,0,.2,0,{m:.6})}
  part(e,b,0x3a3f45,.5,.55,.28,0,1.28,-.36,{m:.5});for(const x of[-.14,.14]){part(e,b,0x2a2e33,.12,.6,.12,x,1.3,-.55,{geo:CYL,m:.6});part(e,b,0xff7a1a,.08,.06,.08,x,1.62,-.55,{e:1,geo:CYL,shadow:false})}
  for(const y of[1.08,1.18])part(e,b,0x101214,.5,.035,.02,0,y,.205);
  part(e,b,STEEL,.42,.06,.06,0,1.86,.2,{m:.7,r:.35})}
 if(e.type==='titan'){
  for(const s of[-1,1]){const A=s<0?armL:armR;part(e,A,T.trim,.36,.18,.36,0,.06,0,{m:.4});for(const z of[-.08,.08])part(e,A,STEEL,.05,.22,.05,s*.06,.22,z,{m:.8,r:.3,rz:-s*.3})}
  for(const s of[-1,1])part(e,b,0x2a2e33,.05,.26,.05,s*.14,2.1,0,{rz:-s*.5,m:.6});
  part(e,b,0xff2a2a,.16,.16,.08,0,1.32,.2,{e:1,geo:SPH,shadow:false});const core=glowSprite(0xff3a2a,.7);core.position.set(0,1.32,.28);b.add(core);e.coreGlow=core;
  for(const x of[-.2,0,.2])part(e,b,0x5a1414,.18,.7,.04,x,1.0,-.36,{rx:.12})}
}
function dressDrone(e){
 const g=e.g;
 for(const r of e.rotor)r.material=eMat(e,0x15181b,{m:.5});
 const blur=new THREE.MeshBasicMaterial({color:0xaab4bc,transparent:true,opacity:.12,depthWrite:false,side:THREE.DoubleSide});
 for(const [x,z] of[[.78,0],[-.78,0],[0,.78],[0,-.78]]){const d=new THREE.Mesh(CYL,blur);d.scale.set(.42,.01,.42);d.position.set(x,.42,z);g.add(d)}
 part(e,g,0x2c3238,.08,.35,.08,0,-.5,-.1,{m:.6});
 for(const s of[-1,1])part(e,g,s<0?0xff3a2a:0x3ddc84,.06,.06,.06,s*.45,0,.15,{e:1,shadow:false});
 part(e,g,0x15181b,.6,.08,.6,0,-.32,0,{geo:CYL,m:.5})}

const _makeEnemy=makeEnemy;
makeEnemy=function(type,x,z){
 const e=_makeEnemy(type,x,z);
 try{type==='drone'?dressDrone(e):dressHumanoid(e);restyle(e)}catch(err){console.warn('dress',err)}
 if(e.shMax){const m=new THREE.MeshBasicMaterial({color:0x6ad8ff,transparent:true,opacity:.12,blending:THREE.AdditiveBlending,depthWrite:false});
  const b=new THREE.Mesh(SPH,m);const r=e.height*.62;b.scale.set(r*.85,r,r*.85);b.position.y=e.height*.5;e.g.add(b);e.bubble=b}
 return e};

/* hit flash + glow pulse, purely visual */
const _updEn=updateEnemies;
updateEnemies=function(dt){_updEn(dt);
 for(const e of ENEMIES){if(!e._mc)continue;const f=e.hurt>0?1:0;
  if(f!==e._fl){e._fl=f;for(const k in e._mc){const m=e._mc[k];if(m.userData.glow)continue;m.emissive.setHex(f?0xffffff:0);m.emissiveIntensity=f?.55:0}}
  if(e.bubble){const on=e.shield>0;e.bubble.visible=on;if(on)e.bubble.material.opacity=(e.shHit>0?.38:.07+.04*Math.sin(e.t*3))*(.4+.6*e.shield/e.shMax)}
  const p=.85+Math.sin(e.t*6)*.15;if(e.visorGlow)e.visorGlow.material.opacity=p;if(e.coreGlow)e.coreGlow.scale.setScalar(.6+Math.sin(e.t*4)*.12)}};

/* a short flash when an enemy goes down */
const _kill=killEnemy;
killEnemy=function(e,head){const p=e.g.position.clone();p.y+=e.height*.5;_kill(e,head);
 const s=glowSprite(e.type==='drone'?0x50e0ff:(e.T.visor||0xffa040),e.boss?6:2.2);s.position.copy(p);scene.add(s);
 FX.push({o:s,t:.25,v:new V3(),kill(){scene.remove(s);s.material.dispose()}});
 if(e._mc)for(const k in e._mc)e._mc[k].dispose()};
