/* Jay Bohol · world: the border maps and their collision boxes */
/* ---------- maps ---------- */
const MAPS=[
 {id:'wagah',name:'Wagah Border',side:'Eastern frontier',sky:0xf0a46e,fog:[0xf0a46e,40,120],ground:0x6d6862,sun:[0xffc48a,1.05],hemi:[0xffe0c0,0x403028,.75],bx:22,bz:40,
  tips:['Stand on the grandstand tiers for height, but you are exposed up there.','Riflemen peek out from the concrete barriers. Watch both edges.']},
 {id:'stadium',name:'City Stadium',side:'Unfinished sports complex',sky:0xb9c4c9,fog:[0xb9c4c9,70,190],ground:0xa6a399,sun:[0xffffff,1.0],hemi:[0xe6ecf0,0x55504a,.8],bx:24,bz:58,
  tips:['The infield is wide open. Sprint and slide to cross it fast instead of walking through the open.','Climb the scaffolding on either side for a rooftop view down both straights.']},
  {id:'llcc',name:'LLCC Oval',side:'Construction-site athletics stadium',sky:0xc3cdd0,fog:[0xc3cdd0,58,175],ground:0x8d877c,sun:[0xfff1d2,1.05],hemi:[0xe7eceb,0x514941,.82],bx:36,bz:52,
  tips:['The oval has eight full lanes, but the unfinished grandstands wrap around every bend. Use the scaffolding for high ground.','Bare infield patches and construction materials break up the sightlines. Watch the crane side for ambushes.']},
 {id:'khokhrapar',name:'Khokhrapar Desert',side:'Thar rail depot',sky:0xf3d9a6,fog:[0xf3d9a6,45,130],ground:0xd8b47a,sun:[0xfff0d0,1.15],hemi:[0xfff2dc,0x7a5a36,.7],bx:36,bz:36,
  tips:['The train cars are long walls of cover. Slide through the gaps between them.','Walk under the old water tower to break line of sight.']},
 {id:'torkham',name:'Torkham Pass',side:'Mountain pass',sky:0xa9b9c6,fog:[0xa9b9c6,35,110],ground:0x8c775a,sun:[0xf2f4ff,1.0],hemi:[0xdce6f0,0x4a3c2c,.8],bx:16,bz:42,
  tips:['The pass is narrow. Use the cargo trucks to break up incoming fire.','Drones hover over the cliffs. Look up.']},
 {id:'taftan',name:'Taftan Highway',side:'Western customs post',sky:0xd9c49c,fog:[0xd9c49c,14,62],ground:0x7d7466,sun:[0xffe2b0,.9],hemi:[0xf4e4c4,0x5a4a38,.85],bx:34,bz:34,
  tips:['Sand haze hides enemies at range. Listen for the charge-up hum before they fire.','Stay away from the open highway. The canopy pillars are your friends.']},
];
const GENERAL_TIPS=['Slide: sprint, then press C or Ctrl. Jump late in a slide for a speed boost.','Press C in the air to fast-fall and chain straight into a slide.','Enemy shots are slow and glowing. Slide or jump sideways to dodge them.','Headshots deal bonus damage with every weapon.','You heal slowly after 4 seconds without taking damage.'];

/* ---------- world building ---------- */
let world=null,solids=[],solidMeshes=[],ground=null,MAP=null;
function solidBox(x,y0,z,w,h,d,c,opt={}){
 const m=mesh(BOXG,c,w,h,d);m.position.set(x,y0+h/2,z);world.add(m);
 if(opt.solid!==false){const s={x0:x-w/2,x1:x+w/2,y0,y1:y0+h,z0:z-d/2,z1:z+d/2,m,cover:h>=1&&!opt.wall,wall:!!opt.wall};solids.push(s);solidMeshes.push(m)}
 return m;
}
function deco(geo,c,x,y,z,sx,sy,sz,shadow=true){const m=mesh(geo,c,sx,sy,sz,shadow);m.position.set(x,y,z);world.add(m);return m}

function fence(bx,bz,post,wire,h=3.2){
 // perimeter border fence (also the arena edge)
 solidBox(0,0,-bz-.5,bx*2+2,h,1,wire,{wall:1});solidBox(0,0,bz+.5,bx*2+2,h,1,wire,{wall:1});
 solidBox(-bx-.5,0,0,1,h,bz*2,wire,{wall:1});solidBox(bx+.5,0,0,1,h,bz*2,wire,{wall:1});
 for(let x=-bx;x<=bx;x+=4){deco(BOXG,post,x,h/2+.3,-bz-.5,.25,h+.6,.25);deco(BOXG,post,x,h/2+.3,bz+.5,.25,h+.6,.25)}
 for(let z=-bz;z<=bz;z+=4){deco(BOXG,post,-bx-.5,h/2+.3,z,.25,h+.6,.25);deco(BOXG,post,bx+.5,h/2+.3,z,.25,h+.6,.25)}
}
function truck(x,z,rotZ,c){ // along z axis when rotZ true, else along x
 const L=rotZ?[2.6,8,2.6]:[8,2.6,2.6];
 if(rotZ){solidBox(x,0,z,2.6,3.3,8,c);solidBox(x,0,z+5.4,2.5,2.7,2.4,0x2e3a46);deco(BOXG,0x9fd0ff,x,2,z+6.62,2,.8,.05,false)}
 else{solidBox(x,0,z,8,3.3,2.6,c);solidBox(x+5.4,0,z,2.4,2.7,2.5,0x2e3a46);deco(BOXG,0x9fd0ff,x+6.62,2,z,.05,.8,2,false)}
 for(const o of[-2.6,2.6,5.4])for(const s of[-1.35,1.35]){const w=deco(CYL,0x15181b,rotZ?x+s:x+o,.45,rotZ?z+o:z+s,.45,.35,.45,false);w.rotation[rotZ?'z':'x']=Math.PI/2}
}
const BUILD={
 wagah(){
  const B=MAP;deco(BOXG,0xd9b13b,0,.02,0,.25,.02,B.bz*2,false); // road line
  for(const s of[-1,1]){ // grandstands
   for(let i=0;i<4;i++)solidBox(s*(15.5+i*1.3),0,-4,1.3,(i+1)*.5,44,i%2?0xe4e2da:0xcdd5cf);
   solidBox(s*20.9,0,-4,1.2,4.5,44,0xb8bcb6);
   for(let z=-24;z<=16;z+=5)deco(CYL,0x9aa0a6,s*20.4,6,z,.08,3,.08);
  }
  // ceremonial gates at the line
  for(const s of[-1,1]){solidBox(s*7.5,0,0,2.2,8,2.2,0xd8d2c4);deco(BOXG,0xb33a2e,s*7.5,8.3,0,2.6,.6,2.6);solidBox(s*4.2,0,0,4.2,2.4,.5,0x2b2f33);solidBox(s*11.5,0,0,5.5,1.2,.8,0xbfbab0)}
  solidBox(0,7.2,0,17,1.2,1.6,0xd8d2c4);deco(BOXG,0x3c8f4e,0,8.6,0,6,.8,.4);
  const bars=[[-6,-10],[5,-12],[-2,-20],[8,-22],[-9,-30],[3,-32],[-4,10],[6,12],[0,20],[-8,22],[8,30],[-3,32],[10,-4],[-11,6]];
  for(const[x,z]of bars)solidBox(x,0,z,3,1.1,.7,0xbfbab0);
  for(const[x,z]of[[-13,-16],[13,18],[-12,26],[12,-28]])solidBox(x,0,z,1.6,1.6,1.6,0x7b6a4e);
 },
 khokhrapar(){
  for(const z of[-4,4]){deco(BOXG,0x4a3b2c,0,.06,z-.7,72,.12,.12,false);deco(BOXG,0x4a3b2c,0,.06,z+.7,72,.12,.12,false);for(let x=-34;x<35;x+=1.6)deco(BOXG,0x5a4632,x,.03,z,.3,.06,2,false)}
  const cars=[[-4,-22,9,0x8e3b2a],[-4,-8,10,0x3f5a6b],[-4,8,9,0x7a6a4a],[4,-14,10,0x6b5b3a],[4,2,9,0x8e3b2a],[4,20,10,0x3f5a6b]];
  for(const[z,x,l,c]of cars){solidBox(x,.3,z,l,3.1,2.8,c);deco(BOXG,0x2a2420,x,3.5,z,l,.15,2.9)}
  solidBox(0,0,-22,16,4.2,6,0xc9a777);deco(BOXG,0x7a4a30,0,4.5,-22,17,.4,7);solidBox(-4,0,-18.6,3,1,.6,0xa8885e);
  for(const[x,z]of[[16,-16],[19,-16],[16,-13],[19,-13]])deco(CYL,0x5a4a3a,x,3,z,.2,6,.2);
  solidBox(17.5,6,-14.5,4.5,3.5,4.5,0x6d7a80);
  for(const[x,z,s]of[[-20,16,1.8],[-16,22,1.4],[12,18,2],[22,10,1.6],[-24,-6,1.8],[24,-28,1.5],[-12,28,1.6],[8,28,1.4],[-26,24,2]])solidBox(x,0,z,s,s,s,0x9c7a4e);
  for(const[x,z,r]of[[-30,30,9],[30,32,11],[-32,-30,10],[32,-6,8],[0,38,12]])deco(SPH,0xd2ab70,x,-r*.7,z,r,r,r);
 },
 torkham(){
  const B=MAP;let seed=3;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const s of[-1,1])for(let z=-B.bz;z<B.bz;z+=6){const w=3+r()*4,h=10+r()*10;solidBox(s*(B.bx-w/2+.5),0,z+3,w,h,6,[0x7d7368,0x8a7f70,0x6e655a][Math.floor(r()*3)])}
  for(const s of[-1,1])for(let z=-40;z<40;z+=14)deco(ICO,0x6a6158,s*(B.bx+14),6+r()*8,z,10,16,9);
  truck(-5,-24,1,0x9a4a2e);truck(5,-10,1,0x2f6b8a);truck(-6,8,1,0xc29a3a);truck(4,22,1,0x9a4a2e);
  for(const[x,z,s]of[[2,-30,1.8],[-2,-2,1.6],[7,6,1.4],[-8,30,1.8],[0,34,1.4],[8,-20,1.4],[-9,-10,1.4]])solidBox(x,0,z,s*1.2,s,s,0x7a6f60);
  solidBox(0,0,0,5,1.1,.7,0xbfbab0);solidBox(-9,0,18,.8,4,.8,0x8a7f70);deco(BOXG,0x8a7f70,-9,4.6,18,.6,1.2,6);
 },
 taftan(){
  deco(BOXG,0x55504a,0,.015,0,10,.03,68,false);for(let z=-32;z<34;z+=6)deco(BOXG,0xe8e0c8,0,.035,z,.25,.03,3,false);
  solidBox(0,0,-22,22,5,8,0xd2c2a2);deco(BOXG,0x2c5a7a,0,3.5,-17.95,14,1,.1,false);
  for(const x of[-11,-5,5,11])for(const z of[0,8])solidBox(x,0,z,.9,5.5,.9,0xbfb6a6);
  solidBox(0,5.5,4,26,.6,11,0xe9e2d2);
  for(const x of[-8,8])solidBox(x,0,4,2,2.6,2.4,0x3f6f8f);
  solidBox(-2,0,4,4,1.1,.7,0xbfbab0);solidBox(2.5,0,-6,3,1.1,.7,0xbfbab0);
  for(const[x,z]of[[22,-22],[26.5,-22],[22,-17.5],[26.5,-17.5]]){solidBox(x,0,z,4,6,4,0xd9d6cf);deco(CYL,0xd9d6cf,x,6,z,2.1,.5,2.1)}
  truck(-22,10,1,0xc8c2b4);truck(20,14,0,0x9a4a2e);truck(-24,-14,1,0x2f6b8a);
  for(const[x,z]of[[-14,22],[12,26],[-26,26],[16,-4],[-16,-4],[26,2]])solidBox(x,0,z,2.4,1.4,1.2,0x8f7f62);
  solidBox(14,0,22,6,2.6,2.4,0x6e7a5e);solidBox(-12,0,-8,.9,3,.9,0xbfb6a6);
 }
,
  llcc(){
   const B=MAP,PI=Math.PI;
   const path=(r)=>{
    const seg=(a,b,w,c)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),m=deco(BOXG,c,(a[0]+b[0])/2,.045,(a[1]+b[1])/2,w,.055,len,false);m.rotation.y=Math.atan2(dx,dz);return m};
    seg([r,-22],[r,22],1.35,0x9d3b30);seg([-r,22],[-r,-22],1.35,0x9d3b30);
    for(let a=0;a<PI;a+=PI/12)seg([r*Math.cos(a),22+r*Math.sin(a)],[r*Math.cos(a+PI/12),22+r*Math.sin(a+PI/12)],1.35,0x9d3b30);
    for(let a=PI;a<PI*2;a+=PI/12)seg([r*Math.cos(a),-22+r*Math.sin(a)],[r*Math.cos(a+PI/12),-22+r*Math.sin(a+PI/12)],1.35,0x9d3b30);
   };
   const line=(r)=>{
    const seg=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),m=deco(BOXG,0xe6dfd0,(a[0]+b[0])/2,.12,(a[1]+b[1])/2,.16,.045,len,false);m.rotation.y=Math.atan2(dx,dz)};
    seg([r,-22],[r,22]);seg([-r,22],[-r,-22]);
    for(let a=0;a<PI;a+=PI/12)seg([r*Math.cos(a),22+r*Math.sin(a)],[r*Math.cos(a+PI/12),22+r*Math.sin(a+PI/12)]);
    for(let a=PI;a<PI*2;a+=PI/12)seg([r*Math.cos(a),-22+r*Math.sin(a)],[r*Math.cos(a+PI/12),-22+r*Math.sin(a+PI/12)]);
   };
   for(let i=0;i<8;i++)path(14+i*1.45);
   for(let i=0;i<=8;i++)line(13.25+i*1.45);
   deco(BOXG,0x7e9555,0,.02,0,25,.04,45,false);deco(BOXG,0xa9aa78,0,.055,0,20,.025,39,false);
   for(const[x,z,w,d,c]of[[-5,2,8,9,0x9e957d],[5,-8,6,7,0xb3a889],[0,12,10,5,0x8c866f],[-8,-15,5,8,0xaaa07c]])deco(BOXG,c,x,.08,z,w,.04,d,false);
   for(const[x,z]of[[-9,-5],[-3,7],[8,4],[5,-17]])deco(SPH,0x73864d,x,.22,z,2.2,.3,1.5,false);
   for(const s of[-1,1]){
    for(let i=0;i<7;i++)solidBox(s*(20+i*1.15),0,0,1.25,(i+1)*.62,47,i%2?0xc8c1b2:0xb1aba0);
    solidBox(s*28,0,0,1.2,5.3,47,0x9c9990);
    for(let z=-21;z<=21;z+=7){deco(CYL,0x697078,s*27.2,6,z,.08,3.2,.08);deco(BOXG,0x7d8588,s*27.2,8.2,z,2.4,.18,.18,false)}
   }
   const standR=20.3;
   for(const end of[-1,1])for(let i=0;i<13;i++){
    const a=(i/12)*PI,x=standR*Math.cos(a),z=end*22+end*standR*Math.sin(a),yaw=end>0?a:PI+a;
    const post=deco(CYL,0x697078,x,3.1,z,.09,6.2,.09);post.rotation.z=Math.sin(yaw)*.08;
    const deck=deco(BOXG,i%2?0xc8c1b2:0xb1aba0,x,1.0,z,2.6,.9,1.7,false);deck.rotation.y=yaw;
    const roof=deco(BOXG,0x8f9696,x,5.9,z,2.8,.16,2.0,false);roof.rotation.y=yaw;
   }
   for(const end of[-1,1])for(let i=0;i<7;i++){
    const a=(i+.5)/7*PI,x=23*Math.cos(a),z=end*22+end*23*Math.sin(a);
    const beam=deco(BOXG,0xd0a33d,x,8.2,z,.18,.18,7,false);beam.rotation.y=end>0?a:PI+a;
   }
   deco(CYL,0xd2a43c,-31,10,-34,.22,19,.22);deco(BOXG,0xd2a43c,-27.5,19,-34,.28,.28,8,false);deco(BOXG,0x33383c,-31,1,-34,1.8,2,1.8,false);
   for(const[x,z,w,d,h]of[[-29,-28,4,3,2.5],[-24,-31,3,3,2],[-27,31,4,3,2.2],[27,31,3,4,2.5],[28,-30,3,3,1.8]])solidBox(x,0,z,w,h,d,0x90744f);
   for(const[x,z]of[[-15,-36],[16,-35],[-17,35],[16,36]]){solidBox(x,0,z,1.3,1.6,1.3,0x7b6a4e);deco(BOXG,0xb9b0a1,x,1.75,z,1.6,.18,1.6,false)}
   for(const[x,z]of[[-33,-10],[-33,15],[33,-12],[33,15]])deco(CYL,0x6b7071,x,3.4,z,.12,6.8,.12);
   for(const x of[-9,-3,3,9])solidBox(x,0,-27,1.6,1.1,.65,0xbeb8aa);
   deco(BOXG,0xf2eee2,0,.16,-22,2.2,.06,.3,false);
  },
 stadium(){
  const B=MAP;
  // infield: a big open plain of grass/sand, kept clear so you can slide the whole way across it
  deco(BOXG,0x8a9a5c,0,.02,0,18,.04,B.bz*1.7,false);
  deco(BOXG,0xb7c47e,0,.03,0,13,.02,B.bz*1.45,false);
  for(let z=-B.bz*.82;z<B.bz*.82;z+=5)deco(BOXG,0x7c8c52,0,.04,z,17,.05,.5,false); // mown-stripe texture
  // the running track: two painted lanes ringing the infield on both long sides
  for(const s of[-1,1]){
   deco(BOXG,0x9c3a2c,s*11,.025,0,4.5,.03,B.bz*1.85,false);
   deco(BOXG,0xe4ded0,s*13,.03,0,.25,.04,B.bz*1.85,false);
   deco(BOXG,0xe4ded0,s*9,.03,0,.2,.04,B.bz*1.85,false);
  }
  // scaffold terraces climbing from track-side up to a walkable rooftop, both long sides
  const N=7,H=1.0;
  for(const s of[-1,1]){
   for(let i=0;i<N;i++)solidBox(s*(15+i*1.1),0,0,1.4,(i+1)*H,B.bz*2-10,i%2?0xcfcab8:0xb7b2a2);
   deco(BOXG,0xcfcab8,s*(15+N*1.1),N*H+.6,0,.3,1,B.bz*2-10,false);          // rooftop parapet
   for(let z=-B.bz+12;z<B.bz-12;z+=9)deco(CYL,0x9aa0a6,s*(15+(N-1)*1.1-.6),N*H+1.3,z,.07,2,.07); // scaffold poles
  }
  // a crane and stacked material at one end, echoing a half-built stadium
  deco(CYL,0xd9b13b,-18,9.5,-B.bz+13,.2,17,.2);deco(BOXG,0xd9b13b,-18+3.4,18,-B.bz+13,.3,.3,7,false);
  deco(BOXG,0x2b2f33,-18,1,-B.bz+13,1.4,2,1.4,false);
  for(const[x,z,sz]of[[13.5,-B.bz+19,1.7],[-13.5,B.bz-17,1.9],[14,B.bz-27,1.4],[-14,-B.bz+25,1.5]])solidBox(x,0,z,sz,sz,sz,0x9c7a4e);
  solidBox(0,0,-B.bz+9,3,1.1,.7,0xbfbab0);solidBox(0,0,B.bz-9,3,1.1,.7,0xbfbab0); // start/finish markers at both ends
 }
};
function buildMap(m){
 if(world)scene.remove(world);
 MAP=m;world=new THREE.Group();scene.add(world);solids=[];solidMeshes=[];
 scene.background=new THREE.Color(m.sky);scene.fog=new THREE.Fog(m.fog[0],m.fog[1],m.fog[2]);
 hemi.color.setHex(m.hemi[0]);hemi.groundColor.setHex(m.hemi[1]);hemi.intensity=m.hemi[2];
 sun.color.setHex(m.sun[0]);sun.intensity=m.sun[1];sun.position.set(30,45,20);sun.target.position.set(0,0,0);
 ground=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshLambertMaterial({color:m.ground,map:TEX.ground}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;world.add(ground);
 fence(m.bx,m.bz,0x3a3f44,0x59616a);
 BUILD[m.id]();
}
/* collision helpers shared by player and enemies */
function overlap(s,x,z,r){return x>s.x0-r&&x<s.x1+r&&z>s.z0-r&&z<s.z1+r}
function inSolid(x,z,r,ymax=2.2,ymin=0){for(const s of solids)if(s.y0<ymax&&s.y1>ymin&&overlap(s,x,z,r))return s;return null}
function pointInSolid(q){for(const o of solids)if(q.x>o.x0&&q.x<o.x1&&q.z>o.z0&&q.z<o.z1&&q.y>o.y0&&q.y<o.y1)return true;return false}
const LOS=new THREE.Raycaster(),_rd=new V3();
function hasLOS(from,to){_rd.subVectors(to,from);const d=_rd.length();_rd.normalize();LOS.set(from,_rd);LOS.far=Math.max(.1,d-.3);return LOS.intersectObjects(solidMeshes,false).length===0}
