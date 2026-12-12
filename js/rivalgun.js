/* Sarhad Siege · the other player in a Duel holds the same gun model they hold in first person (switches when they swap),
   aims it with both hands, and the old black block is hidden. Looks only: hits, damage and netcode stay in duel.js. */
'use strict';
(function(){
const G=window.GUN;if(typeof DUEL==='undefined'||!G||!G.models)return;
const CACHE={};
/* one merged copy of a viewmodel gun (body and moving parts at rest), no hands, sleeves, string or flash */
function worldGun(id){if(CACHE[id])return CACHE[id];const M=G.models[id];if(!M)return null;
 const tmp=new THREE.Group(),hand=c=>{for(let a=c;a;a=a.parent)if(a===M.rh||a===M.lh||a===M.lh2)return true;return false},add=o=>{o.updateMatrixWorld(true);o.traverse(c=>{if(c.isMesh&&!hand(c)){const m=new THREE.Mesh(c.geometry,(c.userData&&c.userData.hiMat)||c.material);m.matrix.copy(c.matrixWorld);m.matrix.decompose(m.position,m.quaternion,m.scale);tmp.add(m)}})};
 const root=M.root,saved=[root.position.clone(),root.quaternion.clone(),root.scale.clone(),root.parent];root.parent&&root.parent.remove(root);root.position.set(0,0,0);root.quaternion.identity();root.scale.set(1,1,1);root.updateMatrixWorld(true);
 add(M.S);for(const k in M.parts){const p=M.parts[k];p.position.copy(p.userData.home.p);p.quaternion.copy(p.userData.hq);add(p)}
 root.position.copy(saved[0]);root.quaternion.copy(saved[1]);root.scale.copy(saved[2]);if(saved[3])saved[3].add(root);
 G.bake(tmp);tmp.traverse(o=>{o.castShadow=true;o.receiveShadow=false});return CACHE[id]=tmp}
/* gun lies along the right forearm: barrel down the arm (forward when aiming), top of the gun up, grip in the hand */
const BASIS=new THREE.Matrix4().makeBasis(new THREE.Vector3(-1,0,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,1,0)),BQ=new THREE.Quaternion().setFromRotationMatrix(BASIS);
function holdGun(e,id){if(e._wid===id)return;e._wid=id;if(e._tg){e._tg.parent.remove(e._tg);e._tg=null}
 const src=worldGun(id);if(!src)return;const g=new THREE.Group();for(const c of src.children)g.add(new THREE.Mesh(c.geometry,c.material));g.traverse(o=>{o.castShadow=true});const M=G.models[id],gr=M.trig||[0,-.07,-.04];
 g.quaternion.copy(BQ);const grip=new THREE.Vector3(gr[0],gr[1]-.02,-gr[2]).applyQuaternion(BQ);g.position.set(0,-.62,.02).sub(grip);e.arms[1].add(g);e._tg=g}
const _mk=DUEL.makeRival.bind(DUEL);
DUEL.makeRival=function(){const e=_mk();try{if(e.gun){e.gun.visible=false;e.gun.material=e.gun.material.clone();e.gun.material.visible=false}
 holdGun(e,(DUEL.opp&&DUEL.opp.pri)||'ar')}catch(err){console.warn('rival gun',err)}return e};
const _up=DUEL.updRival.bind(DUEL);
DUEL.updRival=function(e,dt){_up(e,dt);try{const s=this.rs;if(s&&s.w)holdGun(e,s.w);
 /* support hand reaches the front of the gun; both arms follow the aim up and down */
 const pist=s&&s.w&&W(s.w)&&W(s.w).slot==='sec';e.arms[1].rotation.z=pist?-.12:-.22;e.arms[0].rotation.x=e.arms[1].rotation.x+(pist?.02:.12);e.arms[0].rotation.z=pist?.62:.55;e.arms[0].rotation.y=0}catch(err){}};
})();
