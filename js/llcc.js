/* Jay Bohol · LLCC Oval. An unfinished athletics oval: a curved 8-lane red track around a bare, weedy infield,
   concrete grandstand tiers that wrap round both curved ends, half-built steel truss roof, scaffolding, a crane,
   tarps, containers and school buildings behind the fence.
   The track, lane lines and infield are flat painted shapes (nothing blocks you there). The grandstand is built from
   stepped boxes so the old collision code works on the curves too: you can walk up the tiers (0.5 m steps). */
'use strict';
(function(){
const PI=Math.PI;
const S=15,R0=17,LANE=1.2,LANES=8,R1=R0+LANE*LANES;      /* straights run z -S..S; inner radius, lane width, lanes */
const TIERS=6,TH=.5,TD=1.4,T0=R1+.7,ROUT=T0+TIERS*TD;     /* grandstand tiers: 0.5 m high so you can walk up them */

MAPS.push({id:'llcc',name:'LLCC Oval',side:'Unfinished track and field',sky:0xc4cfd6,fog:[0xc4cfd6,60,170],ground:0x9c8f74,sun:[0xfff0d2,1.05],hemi:[0xe6edf1,0x5a5248,.8],bx:40,bz:56,
 tips:['The grandstand wraps all the way round the oval. Climb the tiers at the curved ends to look down on the infield.','The infield is open dirt and weeds. Sprint and slide across the track instead of walking in the open.','Scaffold decks sit behind the top tier on both straights. Step up from the last row to reach them.']});
if(typeof MAP_SURF!=='undefined'){MAP_SURF.llcc={ground:'dirt',walls:'concrete'};GRASS_COL.llcc=0x8a9455;GRASS_IN.llcc=.3;CLOUD_COVER.llcc=.35}

/* ---------- small helpers ---------- */
const LM={};
function lam(c,po){const k=c+'|'+po;return LM[k]||(LM[k]=new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-po,polygonOffsetUnits:-po}))}
/* the stadium-shaped path: distance d along the loop that sits r metres out from the middle line of the straights */
function pointAt(r,d){const L=4*S+2*PI*r;d=((d%L)+L)%L;
 if(d<2*S)return{x:r,z:-S+d,tx:0,tz:1};
 d-=2*S;if(d<PI*r){const a=d/r;return{x:r*Math.cos(a),z:S+r*Math.sin(a),tx:-Math.sin(a),tz:Math.cos(a)}}
 d-=PI*r;if(d<2*S)return{x:-r,z:S-d,tx:0,tz:-1};
 d-=2*S;const a=PI+d/r;return{x:r*Math.cos(a),z:-S+r*Math.sin(a),tx:-Math.sin(a),tz:Math.cos(a)}}
/* walk round the loop in even steps; fn(here, next, index, count) */
function around(r,step,fn){const L=4*S+2*PI*r,n=Math.max(8,Math.round(L/step));for(let i=0;i<n;i++)fn(pointAt(r,i*L/n),pointAt(r,(i+1)*L/n),i,n)}
function loopPts(r,seg){const p=[[r,-S],[r,S]];
 for(let i=1;i<seg;i++){const a=i/seg*PI;p.push([r*Math.cos(a),S+r*Math.sin(a)])}
 p.push([-r,S],[-r,-S]);
 for(let i=1;i<seg;i++){const a=PI+i/seg*PI;p.push([r*Math.cos(a),-S+r*Math.sin(a)])}
 return p}
/* a flat painted band between two radii, following the oval */
function ribbon(ra,rb,y,c,po,seg=30){
 const A=loopPts(ra,seg),B=loopPts(rb,seg),n=A.length,pos=[],nor=[],uv=[],idx=[];
 for(let i=0;i<n;i++){pos.push(A[i][0],y,A[i][1],B[i][0],y,B[i][1]);nor.push(0,1,0,0,1,0);uv.push(i,0,i,1)}
 for(let i=0;i<n;i++){const j=(i+1)%n,a=i*2,b=a+1,c2=j*2,d=c2+1;idx.push(a,c2,b,b,c2,d)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 const m=new THREE.Mesh(g,lam(c,po));m.receiveShadow=true;m.userData.gfxSkip=1;world.add(m);return m}
/* a flat filled shape (the infield) */
function flat(pts,y,c,po){const sh=new THREE.Shape();pts.forEach((p,i)=>i?sh.lineTo(p[0],-p[1]):sh.moveTo(p[0],-p[1]));
 const m=new THREE.Mesh(new THREE.ShapeGeometry(sh),lam(c,po));m.rotation.x=-PI/2;m.position.y=y;m.receiveShadow=true;m.userData.gfxSkip=1;world.add(m);return m}
/* a beam from a to b (both V3), w by h thick */
function beam(a,b,c,w,h,shadow=true){const L=a.distanceTo(b);if(L<.05)return null;const m=deco(BOXG,c,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,h,L,shadow);m.lookAt(b);return m}
function pole(x,z,h,r,c,y0=0){return deco(CYL,c,x,y0+h/2,z,r,h,r)}
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const inInfield=(x,z,m)=>Math.hypot(x,Math.max(Math.abs(z)-S,0))<R0-m;
function cont(x,z,alongZ,c,stack){const[w,d]=alongZ?[2.6,8]:[8,2.6];solidBox(x,0,z,w,2.7,d,c);if(stack)solidBox(x,2.7,z,w,2.7,d,stack)}
function barrier(x,z,alongZ){solidBox(x,0,z,alongZ?.7:3,1.1,alongZ?3:.7,0xbfbab0)}
function crates(x,z){solidBox(x,0,z,1.3,1.3,1.3,0x7b6a4e);solidBox(x+1.4,0,z+.2,1.2,1.2,1.2,0x8a7752);solidBox(x+.6,1.3,z+.1,1.1,1.1,1.1,0x7b6a4e)}

/* ---------- the map ---------- */
BUILD.llcc=function(){
 seed=11;
 /* infield: bare dirt with weeds and patches */
 flat(loopPts(R0,30),.02,0xa8946c,1);
 for(let i=0;i<70;i++){let x,z,k=0;do{x=(rnd()*2-1)*(R0-1.5);z=(rnd()*2-1)*(S+R0-1.5)}while(!inInfield(x,z,1.5)&&++k<30);if(k>=30)continue;
  const s=.7+rnd()*2.2,col=[0x6f8a3c,0x5d7634,0x84974a,0x7c8a44,0x8c7757,0xc2ae86,0xb09a72][Math.floor(rnd()*7)];
  deco(SPH,col,x,.02,z,s*(1+rnd()*.8),.06+rnd()*.05,s*(.8+rnd()*.7),false)}
 for(let i=0;i<5;i++){const a=rnd()*PI*2,rr=3+rnd()*9;deco(SPH,0xb7a47d,Math.cos(a)*rr,.1,(i%2?1:-1)*(S*.7)+Math.sin(a)*rr*.6,2.4+rnd()*1.6,.35,1.8+rnd()*1.2,false)} /* old sand heaps */
 /* the track: curb, eight red lanes, white lines, start line */
 ribbon(R0-.5,R0,.05,0x8f9396,2);
 ribbon(R0,R1,.03,0xb04632,1);
 for(let k=0;k<=LANES;k++)ribbon(R0+k*LANE-.045,R0+k*LANE+.045,.04,0xf2efe6,3);
 deco(BOXG,0xf2efe6,(R0+R1)/2,.055,0,LANE*LANES,.01,.3,false);
 ribbon(R1,R1+.6,.04,0x8f9396,2); /* outer drain strip */

 /* grandstand: tiers wrap round both straights and both curved ends */
 const TC=[0xbdbab0,0xaaa79d];
 for(let i=0;i<TIERS;i++){const ra=T0+i*TD,rb=ra+TD;for(const s of[-1,1])solidBox(s*(ra+rb)/2,0,0,TD,(i+1)*TH,2*S,TC[i%2])}
 /* the curved ends are cut into a grid of 1.4 m cells; every cell belongs to exactly one tier (by its distance from the track),
    and neighbouring cells in a row with the same tier are joined into one box. Result: a stepped ring with no gaps. */
 {const C=TD,nx=Math.ceil(ROUT/C);
  for(const sg of[-1,1])for(let k=0;k*C<ROUT;k++){const zc=(k+.5)*C;let runT=-1,runStart=0;
   const flush=j1=>{if(runT<0)return;const x0=runStart*C,x1=j1*C;solidBox((x0+x1)/2,0,sg*(S+zc),x1-x0,(runT+1)*TH,C,TC[runT%2])};
   for(let j=-nx;j<nx;j++){const d=Math.hypot((j+.5)*C,zc),t=d>=T0&&d<ROUT?Math.floor((d-T0)/TD):-1;if(t!==runT){flush(j);runT=t;runStart=j}}
   flush(nx)}}
 /* scaffold railing in front of the stands (looks only) */
 around(T0-.4,4.4,(p,q)=>{pole(p.x,p.z,1.1,.04,0x9aa0a6);
  for(const y of[.55,1.05])beam(new V3(p.x,y,p.z),new V3(q.x,y,q.z),0x8f969c,.05,.05,false)});
 /* half-built steel roof: columns at the back, ribs reaching over the seats, purlins, a few sheets and tarps */
 const dr=(ROUT-.3)-(T0+.8),HB=8.2,HF=6.6;let prevB=null,prevF=null,firstB=null,firstF=null;
 around(ROUT-.3,5.6,(p,q,i,n)=>{
  if(rnd()<.1)return; /* some ribs not built yet */
  const nx=p.tz,nz=-p.tx,B=new V3(p.x,HB,p.z),F=new V3(p.x-nx*dr,HF,p.z-nz*dr);
  pole(p.x,p.z,HB,.17,0x6f767c);beam(B,F,0x7d858b,.2,.3);
  const M=new V3((B.x+F.x)/2,(B.y+F.y)/2,(B.z+F.z)/2);beam(new V3(M.x,M.y-.5,M.z),M,0x7d858b,.08,.08,false); /* small brace */
  if(prevB){beam(prevB,B,0x7d858b,.14,.16);beam(prevF,F,0x7d858b,.14,.16)}else{firstB=B;firstF=F}
  prevB=B;prevF=F});
 /* roof sheets and tarps over chosen bays */
 around(ROUT-.3,5.6,(p,q)=>{
  const sheet=(c)=>{const n1x=p.tz,n1z=-p.tx,n2x=q.tz,n2z=-q.tx;
   const B1=new V3(p.x,HB+.2,p.z),B2=new V3(q.x,HB+.2,q.z),F1=new V3(p.x-n1x*dr,HF+.2,p.z-n1z*dr),F2=new V3(q.x-n2x*dr,HF+.2,q.z-n2z*dr);
   const Bm=B1.clone().add(B2).multiplyScalar(.5),Fm=F1.clone().add(F2).multiplyScalar(.5),w=B1.distanceTo(B2)*.97;
   const m=deco(BOXG,c,(Bm.x+Fm.x)/2,(Bm.y+Fm.y)/2,(Bm.z+Fm.z)/2,w,.05,Bm.distanceTo(Fm),true);m.lookAt(Fm)};
  if(p.x>20&&p.z<10&&p.z>-16)sheet(0xd8d9d4);
  else if(p.x<-20&&p.z>-5&&p.z<7)sheet(0xe36f1e);
  else if(p.z>S+8&&Math.abs(p.x)<12)sheet(0x2b66b8)});
 /* scaffold decks behind the top tier on both straights: step up from the last row, then up again onto the deck */
 const TOP=TIERS*TH;
 for(const s of[-1,1])for(const z of[-8,8]){
  const px=s*(ROUT+.5);
  solidBox(s*(ROUT-.3),TOP+.2,z,1.2,.3,2.4,0x8a8f94);        /* low step on the last row: top at TOP+.5 */
  solidBox(px,TOP+.7,z,2.4,.3,2.8,0x7d858b);                 /* deck: top at TOP+1.0 */
  for(const dx of[-1.1,1.1])for(const dz of[-1.3,1.3])pole(px+dx,z+dz,TOP+4.2,.05,0x9aa0a6);
  for(const y of[TOP+1.9,TOP+3.4]){const c=[[-1.1,-1.3],[1.1,-1.3],[1.1,1.3],[-1.1,1.3]];for(let k=0;k<4;k++){const a=c[k],b=c[(k+1)%4];beam(new V3(px+a[0],y,z+a[1]),new V3(px+b[0],y,z+b[1]),0x9aa0a6,.04,.04,false)}}
  deco(BOXG,0x9aa0a6,px,TOP+4.7,z,2.6,.06,3,false)}
 /* crane at one corner, material yards at the others */
 solidBox(30,0,-46,2.4,5,2.4,0xd9b13b);pole(30,-46,26,.55,0xd9b13b,5);
 beam(new V3(14,27.5,-46),new V3(44,27.5,-46),0xd9b13b,.7,.9);beam(new V3(30,31,-46),new V3(14,27.5,-46),0xd9b13b,.22,.22,false);beam(new V3(30,31,-46),new V3(44,27.5,-46),0xd9b13b,.22,.22,false);
 deco(BOXG,0x2b2f33,17,26.4,-46,2.4,1.8,1.8);deco(BOXG,0xd9b13b,30,29,-44.2,2,2,2.4);pole(22,-46,13,.03,0x2b2f33,13.5);deco(BOXG,0x2b2f33,22,13.2,-46,.5,.7,.5);
 cont(-30,-44,1,0x8e3b2a);cont(-30,-34,1,0x3f5a6b,0x8e3b2a);cont(34,38,1,0x7a6a4a);cont(34,28,1,0x3f5a6b);cont(-33,40,1,0x2f6b8a);
 for(const[x,z]of[[-27,44],[28,-34],[-26,-48],[-25,30],[26,46]])crates(x,z);
 for(const[x,z,a]of[[-22,-30,0],[24,-28,1],[-24,32,1],[22,34,0],[-12,-50,0],[12,50,0],[0,-52,0]])barrier(x,z,a);
 for(let i=0;i<9;i++){const p=deco(CYL,0x7e858b,-34+(i%3)*1.2,.4+Math.floor(i/3)*.7,-26+(i%3)*.1,.38,3.6,.38);p.rotation.z=PI/2} /* stack of drainage pipes */
 /* cover in the infield */
 for(const[x,z,w,h,d,c]of[[-8,-6,3,1.1,.7,0xbfbab0],[9,5,.7,1.1,3,0xbfbab0],[0,21,3,1.1,.7,0xbfbab0],[-6,-22,1.4,1.2,1.4,0x7b6a4e],[7,-18,2.2,1.3,1.2,0x8a7752],[-10,12,1.6,1.1,1.6,0x6e7a5e],[10,-5,1.2,1.2,1.2,0x7b6a4e],[3,-3,3,1.1,.7,0xbfbab0],[-4,6,.7,1.1,3,0xbfbab0],[-1,30,2,1.2,1.2,0x8a7752]])solidBox(x,0,z,w,h,d,c);
 /* school buildings and a gym behind the fence (looks only) */
 const win=(cx,cz,w,h0,floors,face,sx,sz)=>{const n=Math.floor(w/3.4);for(let f=0;f<floors;f++)for(let i=0;i<n;i++){const t=(i+.5)/n-.5,y=2.4+f*3.8;
   if(face==='x')deco(BOXG,0x9fd0ff,cx+t*w,y,cz,1.9,1.5,.06,false);else deco(BOXG,0x9fd0ff,cx,y,cz+t*w,.06,1.5,1.9,false)}};
 const bz=MAP.bz,bx=MAP.bx;
 deco(BOXG,0xe3d2ae,-6,7.5,bz+17,64,15,12);win(-6,bz+10.9,60,0,4,'x');deco(BOXG,0xb89a6e,-6,15.3,bz+17,65,.6,13);
 deco(BOXG,0xd6d0c4,2,4.5,-(bz+19),40,9,16);{const r=deco(CYL,0xc9c4b8,2,9,-(bz+19),8,40,8);r.rotation.z=PI/2}win(2,-(bz+10.9),36,0,2,'x');
 for(const s of[-1,1]){deco(BOXG,0xe0d0ac,s*(bx+17),9.5,6,12,19,52);win(s*(bx+10.9),6,46,0,5,'z');deco(BOXG,0xb89a6e,s*(bx+17),19.3,6,13,.6,53)}
 for(const[x,z,h]of[[-50,-62,1],[52,60,1],[-52,58,1],[50,-64,1]])deco(ICO,0x6a7a4a,x,5,z,9,8+h,9);
};
})();
