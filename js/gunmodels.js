/* Sarhad Siege · first-person gun models with gloved hands. Original designs built in code (no downloaded art).
   Looks only: damage, fire rate, ammo and reload times stay in weapons.js. Each model keeps the old frame
   (barrel along -z, same sight height), so aiming down sights lines up exactly as before.
   Units: u = distance forward along the barrel (z = -u), y = up, x = right. */
'use strict';
(function(){
const G=window.GUN=window.GUN||{};
const D2R=Math.PI/180,V=(x,y,z)=>new THREE.Vector3(x,y,z);

/* ---------- reflections: a small soft "studio" so metal reads well on every map and level ---------- */
function studioEnv(){
 const s=new THREE.Scene(),geo=new THREE.SphereGeometry(20,32,16),p=geo.attributes.position,col=[];
 const top=new THREE.Color(0xdde4ec),hor=new THREE.Color(0xb3a28c),bot=new THREE.Color(0x26211d),c=new THREE.Color();
 for(let i=0;i<p.count;i++){const y=p.getY(i)/20;if(y>0)c.copy(hor).lerp(top,Math.pow(y,.6));else c.copy(hor).lerp(bot,Math.min(1,-y*3));col.push(c.r,c.g,c.b)}
 geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 s.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
 const L=(w,h,x,y,z,k)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(k,k,k*.96),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
 L(16,4,-5,14,5,2.4);L(4,12,15,5,-3,1.7);L(10,2.5,2,5,-16,1.4);L(6,2,-14,3,-8,1.1);
 const pm=new THREE.PMREMGenerator(renderer),rt=pm.fromScene(s,.015);pm.dispose();geo.dispose();return rt.texture}
const ENV=studioEnv();G.ENV=ENV;

/* ---------- small textures ---------- */
const nrm=(N,base,oct,seed,str,rep)=>{const t=normalTex(N,fbm(N,base,oct,seed),str);t.repeat.set(rep,rep);return t};
const polyN=nrm(128,48,2,301,1.2,16),gripN=nrm(128,48,2,302,3,13),fabN=nrm(128,40,3,303,2.2,6);
const woodT=(()=>{const N=256,f=fbm(N,4,4,304),g=fbm(N,32,2,305),a=new Float32Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,r=.5+.5*Math.sin((y/N*26+f[i]*7)*Math.PI);a[i]=.72+r*.2+(g[i]-.5)*.12}
 const t=albedoTex(N,a);t.repeat.set(3,3);return t})();
const camoT=canvasTex(256,(c,s)=>{c.fillStyle='#8b7d5e';c.fillRect(0,0,s,s);const r=gRand(77);
 for(const[col,n,sz]of[['#6c6247',26,30],['#5b5c40',22,26],['#a08f6b',18,20],['#3f3a2c',14,16]]){c.fillStyle=col;
  for(let i=0;i<n;i++){const x=r()*s,y=r()*s,w=sz*(.6+r()),h=sz*(.4+r()*.7);c.beginPath();for(let k=0;k<7;k++){const a=k/7*6.283,q=.7+r()*.5;const px=x+Math.cos(a)*w*q,py=y+Math.sin(a)*h*q;k?c.lineTo(px,py):c.moveTo(px,py)}c.fill();
   for(const dx of[-s,s])for(const dy of[-s,0,s]){c.save();c.translate(dx,dy);c.beginPath();for(let k=0;k<7;k++){const a=k/7*6.283;c.lineTo(x+Math.cos(a)*w*.8,y+Math.sin(a)*h*.8)}c.fill();c.restore()}}}},2);

/* ---------- materials ---------- */
const sm=(color,metal,rough,x={},ei=1)=>new THREE.MeshStandardMaterial(Object.assign({color,metalness:metal,roughness:rough,envMap:ENV,envMapIntensity:ei},x));
const MT=G.MT={
 blk:sm(0x2a2d31,.8,.38),alu:sm(0x33363b,.7,.44),poly:sm(0x222427,0,.66,{normalMap:polyN}),grip:sm(0x1e2022,0,.8,{normalMap:gripN}),
 tan:sm(0x8e7b5b,0,.66,{normalMap:polyN}),tanG:sm(0x86745a,0,.82,{normalMap:gripN}),od:sm(0x535a43,0,.64,{normalMap:polyN}),brown:sm(0x5d4834,0,.62,{normalMap:polyN}),orange:sm(0xe0661c,0,.48,{normalMap:polyN}),
 steel:sm(0xa3abb3,.95,.26),chrome:sm(0xc5ccd2,1,.17),dark:sm(0x0c0d0f,.2,.85),brass:sm(0xd2a54c,1,.28),red:sm(0xa8261c,0,.42),
 wood:sm(0x5a3520,0,.5,{map:woodT}),woodD:sm(0x3a1d10,0,.45,{map:woodT}),rubber:sm(0x18191a,0,.92),
 lens:sm(0x17394c,.3,.06,{},2.6),blade:sm(0xc9d0d6,1,.2,{},1.2),cord:sm(0x2c2a26,0,.9,{normalMap:fabN}),
 glove:sm(0x6d604b,0,.86,{normalMap:fabN}),pad:sm(0x2a2b2c,.1,.55),sleeve:sm(0xa39f8c,0,.9,{map:camoT,normalMap:fabN}),cuff:sm(0x3a382f,0,.85,{normalMap:fabN}),
 string:sm(0x1c1c1c,0,.6),fletch:sm(0xc83a2a,0,.55),boltP:sm(0xffffff,.15,.42,{vertexColors:true}),glow:new THREE.MeshBasicMaterial({color:0x5dff8a}),
 dot:new THREE.MeshBasicMaterial({color:0xff2414}),glass:new THREE.MeshStandardMaterial({color:0x9ad4ff,transparent:true,opacity:.16,roughness:.05,metalness:.2,envMap:ENV,depthWrite:false,side:THREE.DoubleSide}),
};

for(const k of['poly','tan','od','brown','orange'])MT[k].normalScale.set(.25,.25);MT.grip.normalScale.set(.6,.6);MT.tanG.normalScale.set(.6,.6);MT.glove.normalScale.set(.8,.8);
/* ---------- shape helpers ---------- */
function shape(pts,holes){
 const mk=(P,path)=>{const n=P.length;for(let i=0;i<n;i++){const[x,y,r=0]=P[i];if(!r){i?path.lineTo(x,y):path.moveTo(x,y);continue}
  const p=P[(i+n-1)%n],q=P[(i+1)%n],d1=Math.hypot(p[0]-x,p[1]-y),d2=Math.hypot(q[0]-x,q[1]-y),r1=Math.min(r,d1/2),r2=Math.min(r,d2/2);
  const ax=x+(p[0]-x)/d1*r1,ay=y+(p[1]-y)/d1*r1,bx=x+(q[0]-x)/d2*r2,by=y+(q[1]-y)/d2*r2;i?path.lineTo(ax,ay):path.moveTo(ax,ay);path.quadraticCurveTo(x,y,bx,by)}path.closePath();return path};
 const s=mk(pts,new THREE.Shape());if(holes)for(const h of holes)s.holes.push(mk(h,new THREE.Path()));return s}
/* side profile (u forward, y up) pushed out to thickness t, centred on x (or o.x) */
function ext(pts,t,o={}){const b=o.b!==undefined?o.b:Math.min(.005,t*.22),d=Math.max(.0004,t-2*b);
 const g=new THREE.ExtrudeGeometry(shape(pts,o.holes),{depth:d,bevelEnabled:b>0,bevelThickness:b,bevelSize:b*.8,bevelSegments:o.bs||2,curveSegments:o.cs||6});
 g.translate(0,0,-d/2);g.rotateY(Math.PI/2);if(o.x)g.translate(o.x,0,0);return g}
function tube(r0,r1,u0,u1,y=0,x=0,seg=18,open=false){const g=new THREE.CylinderGeometry(r1,r0,u1-u0,seg,1,open);g.rotateX(-Math.PI/2);g.translate(x,y,-(u0+u1)/2);return g}
function lathe(pts,seg=20,y=0,x=0){const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(Math.max(p[0],.0001),p[1])),seg);g.rotateX(-Math.PI/2);g.translate(x,y,0);return g}
function box(w,h,d,x,y,u,r=0){if(r>0)return ext([[u-d/2,y-h/2,r],[u+d/2,y-h/2,r],[u+d/2,y+h/2,r],[u-d/2,y+h/2,r]],w,{x,b:Math.min(r,w*.25)});const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,-u);return g}
function disc(r,x,y,u,back,seg=20){const g=new THREE.CircleGeometry(r,seg);if(!back)g.rotateY(Math.PI);g.translate(x,y,-u);return g} /* faces forward, or back toward the player */
function ring(r0,r1,x,y,u,seg=24){const g=new THREE.RingGeometry(r0,r1,seg);g.translate(x,y,-u);return g}
function A(p,g,m,o){const me=new THREE.Mesh(g,m);if(o)Object.assign(me.rotation,o);p.add(me);return me}
/* a rod between two points */
function rod(p,a,b,r,m,seg=8){const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,d.length(),seg);g.translate(0,d.length()/2,0);const me=new THREE.Mesh(g,m);me.position.copy(a);me.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());p.add(me);return me}

/* merge every mesh under a group into one mesh per material (fewer draws, same picture) */
function bake(grp){
 grp.updateMatrixWorld(true);const inv=new THREE.Matrix4().copy(grp.matrixWorld).invert(),by=new Map(),m4=new THREE.Matrix4();
 grp.traverse(o=>{if(o.isMesh){if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(o)}});
 const out=[];
 for(const[mat,list]of by){let n=0;const gs=list.map(o=>{const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(m4.multiplyMatrices(inv,o.matrixWorld));n+=g.attributes.position.count;return g});
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=mat.vertexColors?new Float32Array(n*3).fill(1):null;let k=0;
  for(const g of gs){const c=g.attributes.position.count;pos.set(g.attributes.position.array,k*3);nor.set(g.attributes.normal.array,k*3);if(g.attributes.uv)uv.set(g.attributes.uv.array,k*2);if(col&&g.attributes.color)col.set(g.attributes.color.array,k*3);k+=c;g.dispose()}
  const G2=new THREE.BufferGeometry();G2.setAttribute('position',new THREE.BufferAttribute(pos,3));G2.setAttribute('normal',new THREE.BufferAttribute(nor,3));G2.setAttribute('uv',new THREE.BufferAttribute(uv,2));if(col)G2.setAttribute('color',new THREE.BufferAttribute(col,3));
  G2.computeBoundingSphere();const me=new THREE.Mesh(G2,mat);me.renderOrder=mat.transparent?2:0;out.push(me)}
 for(const o of grp.children.slice())grp.remove(o);for(const me of out)grp.add(me);
 for(const list of by.values())for(const o of list)o.geometry.dispose();
 return grp}

/* ---------- common gun parts ---------- */
function rail(p,u0,u1,y,w=.05,m=MT.blk){A(p,box(w,.011,u1-u0,0,y+.0055,(u0+u1)/2),m);for(let u=u0+.01;u<u1-.008;u+=.021)A(p,box(w+.006,.007,.011,0,y+.0145,u),m)}
function pgrip(p,u,v,h,rake,w,m,fat=1){const t=Math.tan(rake),f=.032*fat,b=.036*fat;
 A(p,ext([[u+f,v],[u-b,v],[u-b-.012,v-.02],[u-b-h*t,v-h,.016],[u+f-h*t,v-h-.004,.014],[u+f-h*t*.55,v-h*.55,.02],[u+f-h*t*.3+.004,v-h*.3],[u+f,v-.012]],w),m)}
function vgrip(p,u,v,h,m){A(p,ext([[u-.028,v],[u+.028,v],[u+.024,v-h,.014],[u-.024,v-h,.014]],.046),m);A(p,box(.05,.012,.07,0,v-.002,u,.003),MT.blk)}
function tguard(p,u0,u1,v,dep,m,t=.016){A(p,ext([[u0,v],[u1,v],[u1+.004,v-dep,.012],[u0,v-dep,.01]],t,{holes:[[[u0+.008,v-.006],[u1-.008,v-.006],[u1-.006,v-dep+.008,.006],[u0+.008,v-dep+.008,.006]]]}),m)}
/* holo sight: the red dot sits exactly where the old sight's dot was (0, cy, z-.006), so aiming lines up */
function holo(p,cy,z,base){const u=-z,D=MT.alu,hb=cy-.044;
 /* hollow window with rounded corners, open front and back */
 const fr=new THREE.ExtrudeGeometry(shape([[-.05,hb,.012],[.05,hb,.012],[.05,cy+.046,.018],[-.05,cy+.046,.018]],[[[-.039,cy-.033,.006],[.039,cy-.033,.006],[.039,cy+.036,.012],[-.039,cy+.036,.012]]]),
  {depth:.058,bevelEnabled:true,bevelThickness:.004,bevelSize:.003,bevelSegments:2,curveSegments:5});fr.translate(0,0,-(u+.029));A(p,fr,D);
 A(p,ext([[u-.036,cy+.046],[u+.026,cy+.046],[u+.036,cy+.04,.004],[u+.036,cy+.03],[u-.036,cy+.03]],.104,{b:.003}),D); /* hood lip */
 A(p,box(.086,.02,.07,0,hb-.006,u,.005),D);A(p,box(.05,.004,.05,0,hb+.005,u-.004),MT.dark);
 for(const k of[-1,1])A(p,box(.006,.012,.016,-.052,hb-.004,u+k*.014,.002),MT.rubber); /* brightness buttons */
 A(p,new THREE.CylinderGeometry(.011,.011,.012,14).rotateZ(Math.PI/2).translate(.053,hb-.004,-u),MT.blk);A(p,new THREE.CylinderGeometry(.008,.008,.004,12).rotateZ(Math.PI/2).translate(.061,hb-.004,-u),MT.steel);
 /* skeleton riser down to the rail */
 const top=hb-.016,H=top-base;
 if(H>.012){const hh=H>.05?[[[u-.012,base+H*.3,.006],[u+.012,base+H*.3,.006],[u+.01,top-H*.25,.005],[u-.01,top-H*.25,.005]]]:undefined;
  A(p,ext([[u-.036,base],[u+.036,base],[u+.032,top,.004],[u-.032,top,.004]],.05,{b:.003,holes:hh}),D);A(p,box(.056,.008,.072,0,top-.004,u,.002),D)}
 A(p,box(.062,.012,.076,0,base+.004,u,.003),D);A(p,new THREE.CylinderGeometry(.009,.009,.014,12).rotateZ(Math.PI/2).translate(-.037,base+.006,-u),MT.blk);
 for(const k of[-1,1])A(p,new THREE.CylinderGeometry(.0045,.0045,.066,8).rotateZ(Math.PI/2).translate(0,base+.006,-(u+k*.022)),MT.steel);
 A(p,new THREE.PlaneGeometry(.078,.069).translate(0,cy+.0015,z-.026),MT.glass);
 A(p,ring(.0135,.0165,0,cy,-(z-.006),28),MT.dot);A(p,disc(.0034,0,cy,-(z-.006),true,12),MT.dot)}
function scopeOn(p,y,u0,u1,rb=.05,rt=.028){A(p,lathe([[0,u0],[.04,u0],[.043,u0+.02],[.043,u0+.07],[rt+.002,u0+.11],[rt,u0+.14],[rt,u1-.16],[rt+.004,u1-.13],[rb,u1-.06],[rb,u1],[rb-.006,u1+.004],[0,u1+.004]],24,y),MT.blk);
 A(p,disc(rb-.008,0,y,u1+.005,false,24),MT.lens);A(p,disc(.034,0,y,u0-.001,true,24),MT.lens);
 A(p,new THREE.CylinderGeometry(.017,.017,.034,16).translate(0,y+rt+.014,-(u0+u1)/2-.01),MT.blk);
 A(p,new THREE.CylinderGeometry(.016,.016,.03,16).rotateZ(Math.PI/2).translate(rt+.013,y,-(u0+u1)/2-.01),MT.blk)}

/* ---------- gloved hands ---------- */
/* hands are built round a bar along y (a grip); angles go round that bar: 0 = right, 90 = front, 180 = left, 270 = back */
const HAND={
 grip:{palm:[-138,18],pr:[.031,.057],ph:[-.078,.02],R:.047,fing:[[-.006,.0128],[-.031,.0125],[-.055,.0112]],arc:[[6,.053],[48,.05],[92,.049],[132,.048],[150,.043]],
  thumb:[[-.032,.0,.034],[-.05,.022,.018],[-.054,.036,-.012],[-.048,.043,-.04]],index:[[.05,.022,-.012],[.048,.025,-.044],[.032,.021,-.068]],pad:[-42,-.026],wrist:[.03,-.064,.092]},
 grip4:{palm:[-138,18],pr:[.031,.057],ph:[-.078,.03],R:.047,fing:[[.019,.0128],[-.006,.0128],[-.031,.0125],[-.055,.0112]],arc:[[6,.053],[48,.05],[92,.049],[132,.048],[150,.043]],
  thumb:[[-.032,.0,.034],[-.05,.026,.018],[-.054,.042,-.012],[-.048,.05,-.036]],pad:[-42,-.022],wrist:[.03,-.064,.092]},
 knife:{palm:[-138,18],pr:[.022,.048],ph:[-.06,.03],R:.036,fing:[[.017,.012],[-.006,.012],[-.029,.0118],[-.05,.0108]],arc:[[6,.043],[48,.04],[92,.039],[132,.038],[152,.033]],
  thumb:[[-.026,.008,.03],[-.04,.03,.014],[-.042,.046,-.01],[-.036,.055,-.032]],pad:[-42,-.02],wrist:[.026,-.06,.085]},
 cup:{palm:[68,212],pr:[.046,.07],ph:[-.052,.058],R:.062,fing:[[-.034,.0128],[-.009,.0128],[.016,.0125],[.04,.0115]],arc:[[64,.068],[30,.065],[-4,.064],[-34,.062],[-52,.056]],
  thumb:[[-.06,-.034,-.03],[-.068,.0,-.016],[-.066,.034,-.008],[-.06,.062,-.004]],pad:[138,.0],wrist:[-.06,-.1,-.045]},
 support:{palm:[-75,35],pr:[.05,.074],ph:[-.1,-.006],R:.077,fing:[[-.022,.013],[-.046,.0128],[-.07,.0125],[-.092,.0112]],arc:[[35,.08],[70,.079],[110,.078],[145,.074],[160,.068]],
  thumb:[[.055,-.03,.035],[.07,.0,.012],[.066,.02,-.025],[.058,.03,-.055]],pad:[-20,-.05],wrist:[.03,-.12,.07]},
};
function hand(kind,s,trig){
 const H=HAND[kind],g=new THREE.Group(),raw=new THREE.Group();g.add(raw);
 const P=(th,h,r)=>V(s*r*Math.cos(th*D2R),h,-r*Math.sin(th*D2R)),M=MT.glove;
 /* palm: a thick curved shell that wraps the bar */
 const[a0,a1]=H.palm,[ri,ro]=H.pr,[h0,h1]=H.ph,pts=[];
 for(let i=0;i<=10;i++){const t=(a0+(a1-a0)*i/10)*D2R;pts.push(new THREE.Vector2(s*ro*Math.cos(t),ro*Math.sin(t)))}
 for(let i=10;i>=0;i--){const t=(a0+(a1-a0)*i/10)*D2R;pts.push(new THREE.Vector2(s*ri*Math.cos(t),ri*Math.sin(t)))}
 const pg=new THREE.ExtrudeGeometry(new THREE.Shape(pts),{depth:h1-h0-.016,bevelEnabled:true,bevelThickness:.008,bevelSize:.007,bevelSegments:3,curveSegments:4});
 pg.translate(0,0,h0+.008);pg.rotateX(-Math.PI/2);A(raw,pg,M);
 /* fingers curl round the bar; the last one is a little shorter */
 const sph=r=>new THREE.SphereGeometry(r,10,8);
 H.fing.forEach(([h,r],i)=>{const k=i===H.fing.length-1?.86:1,pp=H.arc.map(([th,R],j)=>P(H.arc[0][0]+(th-H.arc[0][0])*(j?k:1),h,R));
  const c=new THREE.CatmullRomCurve3(pp);A(raw,new THREE.TubeGeometry(c,14,r,8),M);const e=pp[pp.length-1];A(raw,sph(r).translate(e.x,e.y,e.z),M);
  const kn=pp[1];A(raw,sph(r*1.08).translate(kn.x,kn.y,kn.z),M)});
 const chain=(list,r)=>{const pp=list.map(p=>V(s*p[0],p[1],p[2])),c=new THREE.CatmullRomCurve3(pp);A(raw,new THREE.TubeGeometry(c,12,r,8),M);const e=pp[pp.length-1];A(raw,sph(r).translate(e.x,e.y,e.z),M);return pp};
 chain(H.thumb,.0138);
 if(H.index){const pp=H.index.slice();if(trig)pp.push([trig.x*s,trig.y,trig.z]);chain(pp,.0125)}
 /* hard knuckle pad on the back of the hand, and the heel down to the wrist */
 const[pt,ph]=H.pad,pc=P(pt,ph,ro+.006),pad=new THREE.Mesh(new THREE.BoxGeometry(.046,.058,.012),MT.pad);pad.position.copy(pc);pad.lookAt(pc.clone().add(P(pt,0,1).setY(0)));raw.add(pad);
 const pc2=P(pt,ph-.006,ro+.012),pad2=new THREE.Mesh(new THREE.BoxGeometry(.03,.036,.008),MT.pad);pad2.position.copy(pc2);pad2.lookAt(pc2.clone().add(P(pt,0,1).setY(0)));raw.add(pad2);
 const w=V(s*H.wrist[0],H.wrist[1],H.wrist[2]),pb=P(pt,(h0+h1)/2,ro-.01),mid=pb.clone().lerp(w,.5),heel=new THREE.Mesh(sph(1),M);
 heel.scale.set(.036,.032,pb.distanceTo(w)*.62);heel.position.copy(mid);heel.lookAt(w);raw.add(heel);
 const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.036,.034,.05,14),MT.cuff);cuff.position.copy(w);cuff.quaternion.setFromUnitVectors(V(0,1,0),w.clone().sub(pb).normalize());raw.add(cuff);
 bake(raw);const wr=new THREE.Object3D();wr.position.copy(w);g.add(wr);g.userData.wrist=wr;g.userData.dir=w.clone().sub(pb).normalize();return g}
/* forearm in a camo sleeve: drawn each frame from the wrist back to an elbow point off screen */
const ARM_G=new THREE.CylinderGeometry(.068,.046,1,16,1,true).translate(0,.5,0),CUFF_G=new THREE.CylinderGeometry(.05,.05,.04,16).translate(0,.04,0);
function forearm(){const g=new THREE.Group(),sl=new THREE.Mesh(ARM_G,MT.sleeve),cf=new THREE.Mesh(CUFF_G,MT.cuff);sl.position.y=.03;g.add(sl,cf);g.userData.sleeve=sl;return g}

/* ---------- model scaffolding ---------- */
function newModel(id){
 const root=new THREE.Group(),S=new THREE.Group();root.add(S);
 const M={id,root,S,parts:{},L:{},R:{},hip:[.22,-.21,-.5],muz:[0,0,-.8],port:null,casing:null,held:{}};
 /* a moving part: pivot given as [x,y,u]; build its pieces in gun coordinates */
 M.part=(name,pv,parent)=>{const o=new THREE.Group(),inner=new THREE.Group();o.position.set(pv[0],pv[1],-pv[2]);inner.position.set(-pv[0],-pv[1],pv[2]);o.add(inner);(parent?parent.parent:root).add(o);
  o.userData.home={p:o.position.clone(),r:o.rotation.clone()};o.userData.inner=inner;M.parts[name]=o;return inner};
 M.pose=(x,y,u,rx=0,ry=0,rz=0)=>[x,y,-u,rx,ry,rz];
 return M}

/* ---------- crossbow bolt: orange nock, carbon shaft, white wrap, two red vanes and a white cock vane, steel three-blade head.
   Built along -z with the nock at u0 and the shaft centre at x,y. Two materials only (coloured plastic + steel), so each bolt is two draws. */
const tint=(g,c)=>{const col=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)col.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g};
function bolt(p,x,y,u0,spin=0){const P=[],S=[],put=(g,c)=>{P.push(tint(g,c))};
 put(lathe([[0,-.001],[.0056,-.001],[.0063,.003],[.0063,.013],[.0054,.017]],12),0xf08a1a);
 put(box(.0016,.004,.007,0,.0045,.0025),0x111214);
 put(tube(.0051,.0051,.016,.398,0,0,10),0x24272b);
 put(tube(.0055,.0055,.016,.112,0,0,10),0xe6e0d2);
 for(let i=0;i<3;i++){const v=ext([[.022,0],[.098,0],[.094,.005,.003],[.07,.0128,.006],[.04,.0152,.006],[.027,.009]],.0013,{b:0});v.translate(0,.0055,0);v.rotateZ(i*2.0944+spin);put(v,i?0xc0322a:0xeeeae0)}
 for(let i=0;i<3;i++){const c=tube(.0056,.0056,.112+i*.006,.114+i*.006,0,0,10);put(c,i===1?0xc0322a:0x24272b)}
 S.push(lathe([[.0051,.396],[.0062,.399],[.0062,.41],[.0057,.413],[.0054,.44],[.0034,.466],[0,.483]],12));
 for(let i=0;i<3;i++){const b=ext([[.412,0],[.47,0],[.467,.0014],[.436,.0158,.002],[.417,.0102]],.0011,{b:0});b.translate(0,.0048,0);b.rotateZ(i*2.0944+spin+1.0472);S.push(b)}
 for(const g of P){g.translate(x,y,-u0);A(p,g,MT.boltP)}for(const g of S){g.translate(x,y,-u0);A(p,g,MT.steel)}}

/* ---------- the twelve guns ---------- */
const B={};
B.ar=M=>{const S=M.S,m=MT;
 A(S,ext([[-.21,-.03],[.19,-.03],[.19,.048,.006],[-.205,.048,.006],[-.215,.034]],.07),m.alu);
 A(S,tube(.012,.012,-.17,-.115,.026,.042,12),m.alu);A(S,box(.004,.03,.085,.0362,.012,-.03),m.dark);A(S,box(.016,.024,.03,.035,.028,-.105,.004),m.alu);
 A(S,ext([[-.205,-.03],[.125,-.03],[.125,-.062,.008],[.118,-.1,.004],[.02,-.1,.004],[.014,-.072],[-.1,-.072],[-.17,-.068],[-.205,-.05]],.066),m.alu);
 A(S,ext([[.012,-.096],[.126,-.096],[.13,-.11,.003],[.008,-.11,.003]],.072),m.alu);
 tguard(S,-.098,.006,-.07,.044,m.alu);A(S,box(.006,.012,.026,-.035,-.045,-.095,.002),m.blk);A(S,tube(.006,.006,.06,.075,-.05,.036,10),m.blk);
 pgrip(S,-.13,-.07,.17,.28,.058,m.tanG);
 A(S,tube(.024,.024,-.43,-.2,.005,0,18),m.alu);A(S,ext([[-.29,.032,.01],[-.475,.038,.012],[-.48,-.105,.012],[-.44,-.11],[-.37,-.042],[-.29,-.022,.01]],.062),m.tan);
  /* left side: selector, bolt catch, pins, seam, sling cup */
  A(S,box(.004,.003,.39,-.0355,-.03,-.01),m.dark);A(S,ext([[-.112,-.012],[-.088,-.016,.003],[-.078,-.008,.004],[-.1,-.002,.003]],.006,{x:-.036,b:.001}),m.blk);A(S,disc(.007,-.0375,-.009,-.105,true,12).rotateY(-Math.PI/2).translate(0,0,0),m.steel);
  A(S,box(.006,.03,.014,-.036,-.058,-.012,.002),m.blk);for(const uu of[-.19,.1])A(S,new THREE.CylinderGeometry(.006,.006,.074,10).rotateZ(Math.PI/2).translate(0,-.05,-uu),m.steel);
  A(S,new THREE.CylinderGeometry(.012,.012,.008,14).rotateZ(Math.PI/2).translate(-.033,-.04,.4),m.blk);A(S,box(.012,.03,.1,-.0315,.012,.36,.004),m.dark);
 A(S,ext([[-.476,.04,.004],[-.5,.04,.004],[-.5,-.114,.004],[-.478,-.11,.004]],.066),m.rubber);A(S,box(.072,.012,.02,0,.036,-.216,.003),m.blk);
 A(S,ext([[.19,-.046,.014],[.56,-.046,.014],[.56,.046,.01],[.19,.046,.01]],.086),m.alu);
 for(const sx of[-1,1])for(let i=0;i<4;i++)A(S,box(.003,.014,.05,sx*.0435,-.012,.25+i*.075,.004),m.dark);
 rail(S,-.2,.555,.048,.05);A(S,tube(.0145,.0145,.555,.72,.008,0,14),m.blk);
 A(S,lathe([[0,.712],[.021,.712],[.022,.72],[.022,.795],[.017,.805],[0,.805]],16,.008),m.blk);for(const sx of[-1,1])A(S,box(.006,.009,.032,sx*.02,.008,.765),m.dark);
 A(S,disc(.009,0,.008,.806,false,12),m.dark);
 vgrip(S,.42,-.046,.12,m.tan);holo(S,.2,.02,.06);
 const bolt=M.part('bolt',[0,0,0]);A(bolt,box(.004,.02,.06,.0374,.012,-.03),m.steel);
 const mag=M.part('mag',[0,-.1,.07]);A(mag,ext([[.022,-.086],[.118,-.086],[.124,-.16],[.142,-.26],[.155,-.312,.008],[.07,-.32,.008],[.058,-.27],[.04,-.16]],.054),m.tan);
 A(mag,ext([[.062,-.316],[.16,-.31],[.164,-.33,.004],[.058,-.336,.004]],.06),m.poly);for(const v of[-.15,-.22])A(mag,box(.058,.006,.07,0,v,.09+(-.15-v)*-.12),m.tan);
 for(let i=0;i<5;i++)A(mag,box(.056,.003,.01,0,-.12-i*.032,.075+i*.0055),m.dark);A(mag,box(.002,.012,.03,-.0275,-.25,.11),m.dark);
 M.trig=[0,-.086,-.045];M.R.home=M.pose(0,-.11,-.142,-.28);M.L.home=M.pose(0,-.1,.42,0);M.L.mag=M.pose(.0,-.26,.1,.05,0,0);
 M.muz=[0,.008,-.81];M.port=[.045,.014,.03];M.casing='rifle';M.reload='rifle';M.grip='grip';M.lgrip='grip4';M.hip=[.22,-.21,-.5];M.tilt=[-.05,.03,0,.12,.25,.5];
};
B.carbine=M=>{const S=M.S,m=MT;
 A(S,ext([[-.2,-.03],[.34,-.03],[.4,-.02,.02],[.41,.04,.015],[.2,.055,.02],[-.18,.06,.02],[-.215,.04]],.08),m.od);
 for(let i=0;i<4;i++)A(S,box(.002,.012,.04,-.041,0,.18+i*.055,.004),m.dark),A(S,box(.002,.012,.04,.041,0,.18+i*.055,.004),m.dark);
 A(S,ext([[-.19,-.03],[.12,-.03],[.12,-.06,.01],[.112,-.098],[0,-.098],[-.005,-.07],[-.19,-.07,.02]],.07),m.poly);
 tguard(S,-.095,.0,-.068,.042,m.poly);pgrip(S,-.13,-.07,.16,.25,.058,m.grip);
 A(S,tube(.016,.016,.4,.55,.012,0,14),m.blk);A(S,lathe([[0,.548],[.02,.548],[.02,.62],[.016,.628],[0,.628]],14,.012),m.blk);for(let k=0;k<3;k++)A(S,box(.004,.006,.04,0,.012+.016*Math.cos(k*2.1),.59).rotateZ(k*2.1),m.dark);
 A(S,disc(.009,0,.012,.629,false,12),m.dark);rail(S,-.17,.22,.058,.048);holo(S,.205,0,.07);
 A(S,ext([[-.215,.04],[-.47,.03,.02],[-.49,-.122,.015],[-.42,-.128,.01],[-.3,-.062],[-.215,-.05]],.064,{holes:[[[-.43,-.012,.012],[-.3,-.012,.012],[-.32,-.046,.012],[-.43,-.08,.012]]]}),m.od);
 A(S,ext([[-.485,.032,.004],[-.505,.032,.004],[-.505,-.125,.004],[-.488,-.123,.004]],.068),m.rubber);A(S,box(.004,.026,.07,.0405,.022,-.02),m.dark);
 const bolt=M.part('bolt',[0,0,0]);A(bolt,box(.004,.018,.05,.042,.022,-.02),m.steel);A(bolt,box(.03,.012,.012,.055,.03,.08,.003),m.blk);
 const mag=M.part('mag',[0,-.098,.06]);A(mag,ext([[.012,-.09],[.108,-.09],[.126,-.29,.008],[.034,-.292,.008]],.052),m.poly);A(mag,ext([[.03,-.286],[.13,-.284],[.132,-.302,.004],[.028,-.304,.004]],.058),m.blk);
 M.trig=[0,-.084,-.04];M.R.home=M.pose(0,-.108,-.142,-.25);M.L.home=M.pose(0,.003,.3,-Math.PI/2);M.L.mag=M.pose(-.0,-.24,.08,-.1,0,0);
 M.muz=[0,.012,-.64];M.port=[.05,.022,.02];M.casing='rifle';M.reload='rifle';M.grip='grip';M.lgrip='cup';M.hip=[.22,-.21,-.5];M.tilt=[-.05,.03,0,.12,.25,.5];
};
B.smg=M=>{const S=M.S,m=MT;
 A(S,ext([[-.16,-.035],[.2,-.035],[.215,-.02,.01],[.215,.042,.012],[-.15,.05,.012],[-.168,.034]],.066),m.poly);
 const holes=[];for(let i=0;i<4;i++)holes.push([[.222+i*.027,-.014,.005],[.24+i*.027,-.014,.005],[.24+i*.027,.016,.005],[.222+i*.027,.016,.005]]);
 A(S,ext([[.2,-.03,.01],[.33,-.03,.01],[.33,.036,.01],[.2,.036,.01]],.052,{holes}),m.blk);A(S,tube(.012,.012,.2,.34,.003,0,12),m.blk);A(S,lathe([[0,.33],[.017,.33],[.017,.37],[0,.37]],14,.003),m.blk);A(S,disc(.007,0,.003,.371,false,10),m.dark);
 rail(S,-.14,.2,.05,.044);holo(S,.175,0,.061);
 A(S,ext([[.028,-.035],[.112,-.035],[.112,-.07,.005],[.028,-.07,.005]],.056),m.poly);tguard(S,-.07,.025,-.035,.042,m.poly);pgrip(S,-.1,-.035,.15,.24,.056,m.grip);
 for(const sx of[-1,1])A(S,tube(.007,.007,-.42,-.16,-.005+sx*.0,sx*.022,8),m.blk);A(S,ext([[-.45,.03,.006],[-.42,.03,.006],[-.42,-.09,.006],[-.45,-.09,.006]],.06),m.rubber);
 A(S,box(.004,.024,.05,.0335,.02,.02),m.dark);vgrip(S,.27,-.03,.09,m.poly);
 const bolt=M.part('bolt',[0,0,0]);A(bolt,tube(.006,.006,.1,.12,.02,-.045,8).rotateZ(0),m.blk);A(bolt,lathe([[0,-.008],[.009,-.008],[.009,.008],[0,.008]],10).rotateZ(Math.PI/2).translate(-.06,.02,-.11),m.steel);
 const mag=M.part('mag',[0,-.035,.07]);A(mag,ext([[.034,-.03],[.106,-.03],[.106,-.27,.006],[.034,-.27,.006]],.042),m.blk);A(mag,ext([[.03,-.268],[.11,-.268],[.112,-.285,.004],[.028,-.285,.004]],.048),m.poly);
 M.trig=[0,-.05,-.02];M.R.home=M.pose(0,-.075,-.112,-.24);M.L.home=M.pose(0,-.07,.27,0);M.L.mag=M.pose(0,-.2,.07,0,0,0);
 M.muz=[0,.003,-.38];M.port=[.04,.02,.02];M.casing='pistol';M.reload='rifle';M.grip='grip';M.lgrip='grip4';M.hip=[.2,-.2,-.46];M.tilt=[-.05,.03,0,.12,.25,.5];
};
B.shotgun=M=>{const S=M.S,m=MT;
 A(S,ext([[-.16,-.05],[.16,-.05],[.16,.042,.008],[-.13,.05,.012],[-.16,.03]],.088),m.blk);A(S,box(.04,.004,.08,0,-.051,.07),m.dark);A(S,box(.004,.034,.085,.0442,.005,.03),m.dark);
 A(S,tube(.026,.026,.16,.8,.025,0,20),m.blk);A(S,box(.012,.006,.62,0,.055,.48),m.blk);A(S,new THREE.SphereGeometry(.007,8,6).translate(0,.062,-.785),m.brass);
 A(S,lathe([[0,.795],[.028,.795],[.028,.805],[.02,.806],[0,.806]],20,.025),m.blk);A(S,disc(.018,0,.025,.807,false,16),m.dark);
 A(S,tube(.022,.022,.16,.72,-.03,0,16),m.blk);A(S,lathe([[0,.72],[.022,.72],[.018,.75],[0,.75]],16,-.03),m.blk);A(S,ext([[.685,-.058,.008],[.715,-.058,.008],[.715,.052,.008],[.685,.052,.008]],.062),m.blk);
 A(S,ext([[-.16,.036],[-.3,.022],[-.52,.012,.01],[-.53,-.15,.01],[-.48,-.16],[-.3,-.1],[-.255,-.215,.02],[-.2,-.22,.015],[-.17,-.12],[-.135,-.08],[-.16,-.05]],.074),m.wood);
 A(S,ext([[-.525,.016,.004],[-.55,.016,.004],[-.55,-.158,.004],[-.528,-.154,.004]],.078),m.rubber);
 tguard(S,-.11,-.02,-.05,.044,m.blk);
 A(S,box(.006,.05,.13,-.047,-.008,-.04,.004),m.blk);for(let i=0;i<4;i++){const u=-.085+i*.03;A(S,tube(.0115,.0115,-.006,.04,0,0,12).rotateX(Math.PI/2).translate(-.056,-.005,-u),m.red);A(S,tube(.012,.012,-.008,.006,0,0,12).rotateX(Math.PI/2).translate(-.056,-.03,-u),m.brass)}
 holo(S,.135,.05,.05);
 const pump=M.part('pump',[0,-.033,.37]);A(pump,ext([[.27,-.074,.016],[.47,-.074,.016],[.47,.006,.012],[.27,.006,.012]],.08),m.wood);for(let i=0;i<7;i++)for(const sx of[-1,1])A(pump,box(.003,.05,.008,sx*.0405,-.035,.295+i*.025),m.woodD);
 M.trig=[0,-.07,-.06];M.R.home=M.pose(0,-.105,-.18,-.32);M.L.home=M.pose(0,-.033,.37,-Math.PI/2);M.L.port=M.pose(-.01,-.1,.08,-1.2,0,.2);M.L.low=M.pose(-.1,-.42,.15,-1,0,.3);
 M.muz=[0,.025,-.81];M.port=[.05,.005,.03];M.casing='shell';M.reload='shells';M.grip='grip';M.lgrip='cup';M.hip=[.22,-.2,-.5];M.tilt=[-.04,.04,0,.12,.1,-.6];
 const sh=new THREE.Group();A(sh,tube(.0115,.0115,-.025,.02,0,0,12),m.red);A(sh,tube(.012,.012,-.03,-.022,0,0,12),m.brass);M.held.shell=sh;M.heldAt={shell:[.0,.0,-.07]};
};
B.sniper=M=>{const S=M.S,m=MT;
 A(S,tube(.032,.032,-.2,.18,.03,0,20),m.blk);A(S,lathe([[0,.17],[.034,.17],[.034,.2],[.026,.215],[0,.215]],20,.03),m.blk);A(S,box(.004,.024,.09,.028,.05,.02),m.dark);
 A(S,ext([[-.22,.0],[.2,.0],[.5,-.004,.01],[.52,-.035,.01],[.52,-.066,.012],[.12,-.066],[.07,-.1],[-.04,-.1],[-.055,-.066],[-.22,-.066]],.072),m.tan);
 for(let i=0;i<4;i++)for(const sx of[-1,1])A(S,box(.002,.014,.05,sx*.037,-.032,.24+i*.07,.004),m.dark);
 A(S,lathe([[0,.2],[.025,.2],[.025,.26],[.021,.31],[.019,.9],[0,.9]],18,.03),m.blk);for(let k=0;k<4;k++)A(S,box(.003,.006,.46,0,.0195,.57).rotateZ(k*Math.PI/2+.785).translate(0,.03,0),m.dark);
 A(S,lathe([[0,.895],[.028,.895],[.028,1.0],[.022,1.005],[0,1.005]],18,.03),m.blk);for(let k=0;k<3;k++)for(const sx of[-1,1])A(S,box(.008,.012,.014,sx*.025,.03,.915+k*.028),m.dark);A(S,disc(.01,0,.03,1.006,false,12),m.dark);
 rail(S,-.18,.17,.062,.04);for(const u of[-.07,.08]){A(S,box(.034,.05,.026,0,.098,u,.004),m.blk);A(S,lathe([[.03,-.013],[.036,-.013],[.036,.013],[.03,.013]],20).translate(0,.13,-u),m.blk)}
 scopeOn(S,.13,-.27,.25);
 A(S,tube(.026,.024,-.27,-.2,.03,0,16),m.blk);
 pgrip(S,-.12,-.066,.15,.22,.056,m.grip);tguard(S,-.09,.0,-.066,.04,m.blk);
 A(S,ext([[-.22,.0],[-.6,.04,.012],[-.62,-.14,.012],[-.55,-.15],[-.3,-.08],[-.22,-.066]],.064,{holes:[[[-.53,-.02,.012],[-.33,-.02,.012],[-.35,-.062,.012],[-.53,-.1,.012]]]}),m.tan);
 A(S,box(.05,.03,.16,0,.055,-.47,.01),m.tan);A(S,ext([[-.615,.044,.004],[-.64,.044,.004],[-.64,-.148,.004],[-.618,-.146,.004]],.07),m.rubber);
 for(const sx of[-1,1])A(S,tube(.006,.006,.28,.47,-.076,sx*.017,8),m.blk);A(S,box(.05,.018,.03,0,-.074,.49,.004),m.blk);
 const bolt=M.part('bolt',[0,.03,-.1]);A(bolt,tube(.02,.02,-.2,.1,.03,0,14),m.steel);A(bolt,lathe([[0,-.012],[.01,-.012],[.007,.012],[0,.012]],10).rotateZ(Math.PI/2).translate(.05,.012,.125),m.blk);
 const kn=new THREE.SphereGeometry(.019,14,10);kn.translate(.082,-.004,.135);A(bolt,kn,m.blk);rod(bolt,V(.026,.03,.125),V(.078,-.002,.133),.007,m.blk);
 const mag=M.part('mag',[0,-.1,.02]);A(mag,ext([[-.028,-.096],[.072,-.096],[.072,-.15,.006],[-.028,-.15,.006]],.05),m.blk);
 M.trig=[0,-.08,-.04];M.R.home=M.pose(0,-.105,-.132,-.22);M.R.bolt=M.pose(.1,-.01,-.15,.2,-.3,.9);
 M.L.home=M.pose(0,-.03,.32,-Math.PI/2);M.L.mag=M.pose(0,-.2,.02,0,0,0);
 M.muz=[0,.03,-1.01];M.port=[.04,.05,.02];M.casing='sniper';M.reload='bolt';M.grip='grip';M.lgrip='cup';M.hip=[.22,-.21,-.48];M.tilt=[-.05,.03,0,.12,.2,.45];
};
B.crossbow=M=>{const S=M.S,m=MT;
 A(S,ext([[-.46,.03,.015],[-.2,.036],[.06,.036],[.34,.032,.01],[.36,-.01,.01],[.08,-.03],[-.02,-.036],[-.08,-.036],[-.2,-.062],[-.3,-.112,.01],[-.46,-.12,.012]],.06,{holes:[[[-.38,-.004,.01],[-.25,.002,.01],[-.28,-.058,.01],[-.38,-.08,.01]]]}),m.wood);
 A(S,ext([[-.47,.032,.004],[-.49,.032,.004],[-.49,-.122,.004],[-.47,-.12,.004]],.064),m.rubber);
 pgrip(S,-.11,-.036,.15,.3,.054,m.grip);tguard(S,-.08,.01,-.036,.04,m.blk);
 A(S,box(.046,.018,.48,0,.045,.18,.003),m.alu);A(S,box(.01,.004,.46,0,.0545,.18),m.dark);
 A(S,ext([[.33,-.012,.008],[.45,-.012,.008],[.45,.072,.008],[.33,.072,.008]],.07),m.alu);A(S,box(.04,.032,.05,0,.062,.04,.004),m.blk);
 scopeOn(S,.12,-.08,.12,.038,.022);A(S,box(.022,.06,.02,0,.08,-.04,.003),m.blk);A(S,box(.022,.06,.02,0,.08,.08,.003),m.blk);
 for(const s of[-1,1]){const L=M.part(s>0?'limbR':'limbL',[s*.035,.04,.4]);
  const c=new THREE.CatmullRomCurve3([V(s*.03,.04,-.4),V(s*.13,.041,-.41),V(s*.23,.041,-.385),V(s*.31,.04,-.32)]);const lg=new THREE.TubeGeometry(c,16,.016,8);
  lg.translate(0,-.04,0);lg.scale(1,.55,1);lg.translate(0,.04,0);A(L,lg,m.blk);A(L,new THREE.CylinderGeometry(.022,.022,.02,16).translate(s*.31,.04,-.32),m.alu);}
 const arrow=M.part('arrow',[0,.062,.06]);bolt(arrow,0,.062,.06);
 /* side quiver on the left: two clamps on arms from the stock, three bolts nose forward with their vanes turned to nest */
 const QX=[-.098,-.104,-.098],QY=[.03,-.004,-.038],QU=-.1;
 for(const u of[.045,.27]){A(S,box(.07,.012,.018,-.064,-.004,u,.003),m.blk);A(S,box(.026,.1,.026,-.101,-.004,u,.006),m.rubber);
  for(let i=0;i<3;i++)A(S,box(.03,.004,.03,-.101,QY[i]+.0125,u),m.blk)}
 A(S,box(.006,.03,.05,-.033,-.004,.045,.002),m.blk);A(S,box(.006,.03,.05,-.033,-.004,.27,.002),m.blk);
 for(const k of[-1,1])A(S,new THREE.CylinderGeometry(.0042,.0042,.008,10).rotateZ(Math.PI/2).translate(-.037,-.004,-(.045+k*.016)),m.steel);
 bolt(M.part('qb0',[QX[0],QY[0],.15]),QX[0],QY[0],QU,0);const ql=M.part('qlow',[QX[1],QY[1],.15]);bolt(ql,QX[1],QY[1],QU,.5);bolt(ql,QX[2],QY[2],QU,1.05);
 M.quiver={x:QX[0],y:QY[0],u:QU};
 /* left hand closes into a fist round the string and the bolt while reloading; HB = where the fist holds the bolt (from the nock) */
 M.fist=true;const HB=.215;M.HB=HB;
 const hb=new THREE.Group();bolt(hb,0,.062,.06);M.fistBolt=hb;
 M.trig=[0,-.052,-.035];M.R.home=M.pose(0,-.072,-.122,-.3);M.L.home=M.pose(0,.0,.2,-Math.PI/2);
 M.muz=[0,.062,-.5];M.port=null;M.casing=null;M.reload='bow';M.grip='grip';M.lgrip='cup';M.hip=[.22,-.2,-.48];M.tilt=[0,-.02,0,-.08,0,.05];
 M.string=true;
};
B.gl=M=>{const S=M.S,m=MT;
 A(S,ext([[-.2,-.045],[-.065,-.045],[-.065,.078,.01],[-.18,.082,.015],[-.205,.05]],.076),m.od);A(S,box(.05,.022,.2,0,.074,.03,.004),m.blk);
 A(S,ext([[.1,-.07,.01],[.13,-.07,.01],[.13,.088,.01],[.1,.088,.01]],.08),m.blk);A(S,tube(.012,.012,-.065,.1,-.005,0,10),m.steel);
 A(S,tube(.042,.042,.13,.47,.04,0,22),m.od);A(S,lathe([[.033,.46],[.047,.47],[.05,.51],[.046,.52],[.033,.52]],22,.04),m.blk);A(S,disc(.033,0,.04,.515,false,20),m.dark);
 for(const u of[.2,.34])A(S,lathe([[.043,u-.012],[.046,u-.012],[.046,u+.012],[.043,u+.012]],22,.04),m.blk);
 rail(S,-.08,.13,.085,.046);holo(S,.195,.02,.096);rail(S,.24,.4,-.012,.04);A(S,box(.04,.01,.16,0,-.004,.32),m.blk);
 pgrip(S,-.14,-.045,.15,.28,.058,m.grip);tguard(S,-.11,-.02,-.045,.042,m.blk);
 for(const y of[.03,-.025])A(S,tube(.008,.008,-.43,-.2,y,0,8),m.blk);A(S,ext([[-.455,.05,.006],[-.43,.05,.006],[-.43,-.1,.006],[-.455,-.1,.006]],.066),m.rubber);
 vgrip(S,.32,-.012,.11,m.poly);
 const drum=M.part('drum',[0,-.005,.017]);A(drum,tube(.082,.082,-.06,.095,-.005,0,28),m.blk);
 for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;A(drum,box(.014,.008,.13,Math.cos(a)*.08,-.005+Math.sin(a)*.08,.017).rotateZ(0),m.dark);
  const b=k*Math.PI/2;A(drum,disc(.024,Math.sin(b)*.045,-.005+Math.cos(b)*.045,.0955,false,16),m.dark);A(drum,disc(.022,Math.sin(b)*.045,-.005+Math.cos(b)*.045,-.0605,true,16),m.brass)}
 M.trig=[0,-.068,-.065];M.R.home=M.pose(0,-.085,-.152,-.28);M.L.home=M.pose(0,-.05,.32,0);M.L.drum=M.pose(-.06,-.04,-.1,-1.3,0,.5);M.L.low=M.pose(-.12,-.42,.0,-1,0,.4);
 M.muz=[0,.04,-.53];M.port=null;M.casing=null;M.reload='drum';M.grip='grip';M.lgrip='grip4';M.hip=[.22,-.2,-.48];M.tilt=[-.06,.03,0,.18,.2,.55];
 const gr=new THREE.Group();A(gr,tube(.022,.022,-.02,.03,0,0,14),m.brass);A(gr,lathe([[.022,.03],[.02,.05],[.01,.065],[0,.068]],14),m.od);M.held.gren=gr;M.heldAt={gren:[0,0,-.07]};
};
B.pistol=M=>{const S=M.S,m=MT;
 A(S,ext([[-.1,-.03],[.17,-.03],[.17,.002],[-.1,.002]],.054),m.poly);for(let u=.06;u<.16;u+=.02)A(S,box(.058,.005,.008,0,-.032,u),m.poly);
 A(S,ext([[-.018,-.03],[-.1,-.03],[-.128,-.018],[-.158,-.208,.015],[-.076,-.214,.012],[-.04,-.09],[-.035,-.06]],.052),m.grip);
 tguard(S,-.03,.06,-.03,.046,m.poly,.015);
 A(S,tube(.0135,.0135,.15,.176,.023,0,14),m.steel);A(S,disc(.0075,0,.023,.177,false,10),m.dark);
 const sl=M.part('slide',[0,.025,0]);A(sl,ext([[-.105,.0],[.17,.0],[.172,.036,.006],[.16,.05,.008],[-.095,.05,.008],[-.105,.04]],.058),m.blk);
 for(let i=0;i<6;i++)for(const sx of[-1,1])A(sl,box(.003,.034,.006,sx*.029,.026,-.09+i*.009).rotateX(.15),m.dark);
 A(sl,box(.028,.004,.05,.006,.0505,.045),m.dark);A(sl,box(.008,.01,.008,0,.055,.158),m.blk);A(sl,disc(.0022,0,.057,.163,true,8),m.glow);
 A(sl,box(.046,.012,.05,0,.056,.02,.004),m.alu);for(const sx of[-1,1])A(sl,box(.008,.05,.03,sx*.024,.088,.02,.004),m.alu);A(sl,ext([[.0,.112,.008],[.04,.112,.008],[.034,.124,.006],[.006,.124,.006]],.056),m.alu);
 A(sl,new THREE.PlaneGeometry(.04,.046).translate(0,.1,-.0),m.glass);A(sl,ring(.0075,.0095,0,.1,-(-.02-.006)-.0,24).translate(0,0,0),m.dot);A(sl,disc(.0022,0,.1,.026,true,10),m.dot);
 const mag=M.part('mag',[0,-.03,-.06]);A(mag,ext([[-.03,-.04],[-.005,-.04],[-.05,-.2],[-.078,-.2]],.04),m.blk);A(mag,ext([[-.08,-.2],[-.042,-.198],[-.04,-.218,.005],[-.088,-.218,.005]],.054),m.poly);
 M.trig=[0,-.045,.005];M.R.home=M.pose(0,-.07,-.068,-.3);M.L.home=M.pose(-.006,-.07,-.068,-.3);M.L.mag=M.pose(-.03,-.28,-.09,-.2,0,0);M.L.low=M.pose(-.1,-.45,-.1,-.5,0,.4);M.L.slide=M.pose(-.01,.09,-.06,.6,0,-1.1);
 M.muz=[0,.023,-.19];M.port=[.03,.06,.04];M.casing='pistol';M.reload='pistol';M.grip='grip';M.lgrip='support';M.hip=[.17,-.165,-.42];M.tilt=[-.03,.03,0,.1,.3,.4];M.slideLock=true;
};
B.spray=M=>{const S=M.S,m=MT;
 A(S,ext([[-.1,-.03],[.17,-.03],[.17,.002],[-.1,.002]],.056),m.brown);A(S,box(.03,.02,.04,-.03,-.005,-.08,.004),m.blk);
 A(S,ext([[-.018,-.03],[-.1,-.03],[-.128,-.018],[-.158,-.208,.015],[-.076,-.214,.012],[-.04,-.09],[-.035,-.06]],.054),m.brown);
 tguard(S,-.03,.06,-.03,.046,m.brown,.015);A(S,box(.006,.012,.02,-.03,.0,-.06,.003),m.red);
 const sl=M.part('slide',[0,.025,0]);A(sl,ext([[-.105,.0],[.17,.0],[.172,.036,.006],[.16,.05,.008],[-.095,.05,.008],[-.105,.04]],.058),m.blk);
 for(let i=0;i<5;i++)for(const sx of[-1,1])A(sl,box(.003,.034,.006,sx*.029,.026,-.09+i*.01),m.dark);A(sl,box(.028,.004,.05,.006,.0505,.05),m.dark);
 A(S,ext([[.17,-.004,.008],[.25,-.004,.008],[.25,.054,.008],[.17,.054,.008]],.06),m.blk);for(const u of[.19,.21,.23])A(S,box(.03,.006,.009,0,.0545,u),m.dark);A(S,disc(.008,0,.023,.251,false,10),m.dark);
 A(S,box(.044,.012,.05,0,.059,.04,.004),m.alu);for(const sx of[-1,1])A(S,box(.008,.048,.03,sx*.024,.09,.04,.004),m.alu);A(S,ext([[.02,.116,.008],[.06,.116,.008],[.054,.128,.006],[.026,.128,.006]],.056),m.alu);
 A(S,new THREE.PlaneGeometry(.04,.046).translate(0,.105,.04),m.glass);A(S,ring(.0075,.0095,0,.105,.046,24),m.dot);A(S,disc(.0022,0,.105,.046,true,10),m.dot);
 const mag=M.part('mag',[0,-.03,-.06]);A(mag,ext([[-.03,-.04],[-.005,-.04],[-.075,-.3],[-.103,-.3]],.042),m.blk);A(mag,ext([[-.106,-.3],[-.068,-.298],[-.066,-.318,.005],[-.112,-.318,.005]],.054),m.brown);
 M.trig=[0,-.045,.005];M.R.home=M.pose(0,-.07,-.068,-.3);M.L.home=M.pose(-.006,-.07,-.068,-.3);M.L.mag=M.pose(-.03,-.33,-.12,-.2,0,0);M.L.low=M.pose(-.1,-.5,-.1,-.5,0,.4);M.L.slide=M.pose(-.01,.09,-.06,.6,0,-1.1);
 M.muz=[0,.023,-.26];M.port=[.03,.06,.05];M.casing='pistol';M.reload='pistol';M.grip='grip';M.lgrip='support';M.hip=[.17,-.165,-.42];M.tilt=[-.03,.03,0,.1,.3,.4];
};
B.revolver=M=>{const S=M.S,m=MT;
 A(S,ext([[-.085,-.04],[.11,-.04],[.11,.046,.006],[-.07,.05,.01],[-.092,.03]],.048),m.chrome);
 A(S,tube(.019,.019,.11,.33,.022,0,18),m.chrome);A(S,box(.032,.032,.22,0,-.006,.22,.008),m.chrome);A(S,box(.014,.01,.22,0,.045,.22,.003),m.chrome);
 A(S,ext([[.3,.05],[.322,.05],[.318,.066,.003],[.305,.066,.003]],.006),m.blk);A(S,disc(.011,0,.022,.331,false,14),m.dark);A(S,box(.012,.01,.02,0,.052,-.07),m.blk);
 A(S,ext([[-.055,-.035],[-.112,-.03],[-.135,-.08],[-.175,-.196,.03],[-.11,-.212,.02],[-.075,-.09]],.058),m.woodD);A(S,disc(.008,.0295,-.11,-.12,false,12).rotateY(Math.PI/2).translate(0,0,0),m.brass);
 tguard(S,-.05,.03,-.04,.044,m.chrome,.014);
 const crane=M.part('crane',[-.022,-.04,0]);A(crane,box(.012,.02,.1,-.022,-.035,.0),m.chrome);
 const cyl=M.part('cyl',[0,-.003,0],crane);A(cyl,tube(.047,.047,-.05,.05,-.003,0,28),m.chrome);
 for(let k=0;k<6;k++){const a=k*Math.PI/3+Math.PI/6,g=box(.012,.006,.07,0,0,0);g.translate(0,.0462,0);g.rotateZ(a);g.translate(0,-.003,0);A(cyl,g,m.dark);
  const b=k*Math.PI/3;A(cyl,disc(.0105,Math.sin(b)*.029,-.003+Math.cos(b)*.029,-.0505,true,14),m.brass);A(cyl,disc(.004,Math.sin(b)*.029,-.003+Math.cos(b)*.029,-.0506,true,8),m.steel);A(cyl,disc(.0095,Math.sin(b)*.029,-.003+Math.cos(b)*.029,.0505,false,14),m.dark)}
 const ham=M.part('hammer',[0,.02,-.075]);A(ham,ext([[-.07,.005],[-.082,.058,.005],[-.104,.07,.006],[-.112,.06],[-.088,.005]],.014),m.blk);
 M.trig=[0,-.055,-.01];M.R.home=M.pose(0,-.072,-.1,-.36);M.L.home=M.pose(-.006,-.072,-.1,-.36);M.L.fan=M.pose(-.03,.11,-.1,1.4,0,-1.4);M.L.fan2=M.pose(.02,.06,-.13,1.3,0,-1.5);
 M.L.low=M.pose(-.12,-.45,.0,-.5,0,.4);M.L.load=M.pose(-.12,-.06,-.14,-.2,.3,.6);
 M.muz=[0,.022,-.34];M.port=null;M.casing=null;M.reload='revolver';M.grip='grip';M.lgrip='support';M.hip=[.2,-.185,-.44];M.tilt=[0,0,0,0,0,0];
 const ld=new THREE.Group();A(ld,tube(.034,.034,-.04,-.015,0,0,20),m.blk);for(let k=0;k<6;k++){const b=k*Math.PI/3;A(ld,tube(.0105,.0105,-.015,.03,Math.cos(b)*.029,Math.sin(b)*.029,10),m.brass)}M.held.loader=ld;M.heldAt={loader:[.0,.0,-.06]};
};
B.flare=M=>{const S=M.S,m=MT;
 A(S,ext([[-.065,-.035],[.07,-.035],[.075,.04,.015],[-.04,.048,.015],[-.072,.022]],.064),m.orange);
 A(S,ext([[-.02,-.03],[-.078,-.03],[-.136,-.2,.03],[-.06,-.208,.02],[-.032,-.08]],.062),m.orange);
 A(S,ext([[-.04,-.035],[.07,-.035],[.07,-.095,.03],[-.03,-.095,.02]],.02,{holes:[[[-.03,-.043],[.058,-.043],[.058,-.085,.02],[-.022,-.085,.012]]]}),m.orange);
 A(S,box(.012,.02,.03,-.034,.025,.0,.004),m.blk);
 const br=M.part('brl',[0,-.02,.07]);A(br,tube(.045,.045,.07,.3,.012,0,22),m.orange);A(br,lathe([[.034,.29],[.05,.29],[.05,.31],[.034,.31]],22,.012),m.blk);A(br,disc(.034,0,.012,.305,false,20),m.dark);
 A(br,box(.03,.02,.03,0,-.03,.085,.004),m.blk);A(br,disc(.034,0,.012,.0695,true,20),m.dark);A(br,ring(.026,.034,0,.012,.071,22).rotateY(Math.PI),m.brass);A(br,disc(.026,0,.012,.0712,true,20),m.red);
 const ham=M.part('hammer',[0,.035,-.05]);A(ham,ext([[-.045,.03],[-.06,.07,.005],[-.08,.078,.006],[-.084,.066],[-.062,.03]],.016),m.blk);
 M.trig=[0,-.055,.02];M.R.home=M.pose(0,-.075,-.075,-.36);M.L.home=M.pose(-.006,-.075,-.075,-.36);M.L.low=M.pose(-.12,-.45,-.05,-.5,0,.4);M.L.breech=M.pose(-.04,-.03,.02,-1.3,.2,.5);
 M.muz=[0,.012,-.32];M.port=null;M.casing=null;M.reload='flare';M.grip='grip';M.lgrip='support';M.hip=[.19,-.18,-.44];M.tilt=[-.02,.05,0,.25,.2,.3];
 const c=new THREE.Group();A(c,tube(.026,.026,-.02,.05,0,0,16),m.red);A(c,tube(.031,.031,-.026,-.02,0,0,16),m.brass);M.held.flare=c;M.heldAt={flare:[0,0,-.07]};
};
B.daggers=M=>{const m=MT;
 for(const s of[1,-1]){const k=M.part(s>0?'kR':'kL',[s*.16,-.06,.05]);const x=s*.16,y=-.06;
  A(k,tube(.0125,.0125,-.02,.075,y,x,12),m.cord);for(let i=0;i<7;i++)A(k,lathe([[.0125,-.002],[.0145,0],[.0125,.002]],12).translate(x,y,-(-.012+i*.013)),m.cord);
  A(k,lathe([[0,.072],[.017,.074],[.017,.082],[0,.084]],14,y,x),m.blk);
  A(k,new THREE.TorusGeometry(.017,.0045,8,18).rotateY(Math.PI/2).translate(x,y,.045),m.blk);
  A(k,ext([[.08,-.012],[.15,-.02,.01],[.25,-.006],[.29,0],[.25,.006],[.15,.02,.01],[.08,.012]],.006,{x,b:.0022}).translate(0,y,0),m.blade);
  A(k,box(.008,.004,.18,x,y,.18),m.blk)}
 M.R.home=M.pose(.16,-.06,.0,-Math.PI/2,0,0);M.L.home=M.pose(-.16,-.06,.0,-Math.PI/2,0,0);
 M.muz=[0,0,-.3];M.port=null;M.casing=null;M.reload='knives';M.grip='knife';M.lgrip='knife';M.hip=[.0,-.2,-.44];M.tilt=[0,0,0,0,0,0];
};

/* ---------- build every viewmodel, replacing the old block ones ---------- */
const STAR=canvasTex(128,(c,s)=>{const g=c.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);g.addColorStop(0,'rgba(255,255,240,1)');g.addColorStop(.18,'rgba(255,220,140,.95)');g.addColorStop(.45,'rgba(255,150,50,.35)');g.addColorStop(1,'rgba(255,120,30,0)');
 c.fillStyle=g;c.fillRect(0,0,s,s);c.translate(s/2,s/2);for(let i=0;i<8;i++){c.rotate(Math.PI/4);const w=i%2?.05:.09;const gg=c.createLinearGradient(0,0,s/2,0);gg.addColorStop(0,'rgba(255,240,200,.95)');gg.addColorStop(1,'rgba(255,140,40,0)');c.fillStyle=gg;c.beginPath();c.moveTo(0,-s*w);c.lineTo(s/2*(i%2?.7:1),0);c.lineTo(0,s*w);c.fill()}});
const FLAME=canvasTex(128,(c,s)=>{const g=c.createLinearGradient(0,0,s,0);g.addColorStop(0,'rgba(255,250,220,1)');g.addColorStop(.35,'rgba(255,190,90,.85)');g.addColorStop(1,'rgba(255,110,20,0)');c.fillStyle=g;c.beginPath();c.moveTo(0,s*.3);c.quadraticCurveTo(s*.55,s*.12,s,s/2);c.quadraticCurveTo(s*.55,s*.88,0,s*.7);c.fill()});
G.FLAME=FLAME;
G.models={};
/* viewmodel space: the guns are drawn as if with a narrower field of view than the world (less stretching at wide FOV).
   Only x and y are scaled, so the sight stays exactly on the screen centre when aiming. */
const VSP=G.space=new THREE.Object3D();camera.add(VSP);G.vfov=56;
G.fitSpace=()=>{const k=Math.tan(camera.fov*D2R/2)/Math.tan(G.vfov*D2R/2);VSP.scale.set(k,k,1)};
function build(w){
 const M=newModel(w.id);B[w.id](M);
 bake(M.S);for(const k in M.parts)bake(M.parts[k].userData.inner);
 /* hands */
 const rTrig=M.trig?(()=>{const h=M.R.home,mx=new THREE.Matrix4().compose(V(h[0],h[1],h[2]),new THREE.Quaternion().setFromEuler(new THREE.Euler(h[3],h[4],h[5])),V(1,1,1)).invert();return V(M.trig[0],M.trig[1],M.trig[2]).applyMatrix4(mx)})():null;
 const rh=hand(M.grip,1,M.grip==='grip'?rTrig:null),lh=hand(M.lgrip,M.lgrip==='cup'?1:-1);
 M.root.add(rh,lh);M.rh=rh;M.lh=lh;
 for(const k in M.held){const h=M.held[k];bake(h);const a=M.heldAt[k];h.position.set(a[0],a[1],a[2]);h.visible=false;lh.add(h)}
 if(M.fist){const f=hand('knife',-1);f.visible=false;M.root.add(f);M.lh2=f;bake(M.fistBolt);f.add(M.fistBolt)}
 M.arms=[{hand:rh,fa:forearm(),el:[.26,-.36,-.1]},{hand:lh,fa:forearm(),el:[-.16,-.38,-.4]}];for(const a of M.arms)M.root.add(a.fa);
 /* crossbow string: two thin cords from the limb tips to the nock */
 if(M.string){M.cords=[0,1].map(()=>{const me=new THREE.Mesh(new THREE.CylinderGeometry(.0028,.0028,1,5).translate(0,.5,0),MT.string);M.root.add(me);return me})}
 /* muzzle flash: the old sprite stays (weapons.js reads its position), plus two flame cards along the barrel */
 const fl=new THREE.Sprite(new THREE.SpriteMaterial({map:STAR,color:0xffd9a0,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));fl.scale.setScalar(.3);fl.position.set(M.muz[0],M.muz[1],M.muz[2]-.02);fl.visible=false;M.root.add(fl);M.root.userData.flash=fl;
 const fg=new THREE.Group();fg.position.copy(fl.position);fg.visible=false;const fm=new THREE.MeshBasicMaterial({map:FLAME,color:0xffd090,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,side:THREE.DoubleSide});
 for(const r of[0,Math.PI/2]){const p=new THREE.Mesh(new THREE.PlaneGeometry(.26,.09).translate(.13,0,0),fm);p.rotation.set(r,Math.PI/2,0);fg.add(p)}M.root.add(fg);M.flameG=fg;
 if(M.port){M.portO=new THREE.Object3D();M.portO.position.set(M.port[0],M.port[1],-M.port[2]);M.root.add(M.portO)}
 M.root.traverse(o=>{o.castShadow=o.receiveShadow=false;o.frustumCulled=false});
 M.root.scale.setScalar(.62);M.root.visible=false;
 const old=VM[w.id];if(old){camera.remove(old);old.traverse(o=>{if(o.isMesh&&o.geometry&&o.geometry!==BOXG&&o.geometry!==CYL)o.geometry.dispose()})}
 VSP.add(M.root);VM[w.id]=M.root;G.models[w.id]=M;
}
for(const w of WEAPONS){try{build(w)}catch(e){console.error('gun model',w.id,e)}}
G.bake=bake;
/* Low graphics (phones): the same guns with cheaper per-vertex lighting */
const LOWM=new Map();
function lowMat(m){if(!m.isMeshStandardMaterial)return m;if(!LOWM.has(m)){const c=m.color.clone();if(m.metalness>.5)c.multiplyScalar(1.25);
 LOWM.set(m,new THREE.MeshLambertMaterial({color:c,map:m.map,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,vertexColors:m.vertexColors}))}return LOWM.get(m)}
G.setLow=low=>{if(G.low===low)return;G.low=low;for(const id in G.models)G.models[id].root.traverse(o=>{if(!o.isMesh)return;if(!o.userData.hiMat)o.userData.hiMat=o.material;o.material=low?lowMat(o.userData.hiMat):o.userData.hiMat})};
const _aqG=applyQuality;applyQuality=function(){_aqG();try{G.setLow(SETTINGS.gfx==='low')}catch(e){console.error(e)}};
G.setLow(SETTINGS.gfx==='low');
/* put both hands in their resting grip (the animation code moves them from here) */
G.home=M=>{const set=(h,p)=>{h.position.set(p[0],p[1],p[2]);h.rotation.set(p[3],p[4],p[5])};set(M.rh,M.R.home);set(M.lh,M.L.home)};
for(const k in G.models)G.home(G.models[k]);
})();
