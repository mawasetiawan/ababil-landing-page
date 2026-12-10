// Shared attachment math: avatar bone * local user offset * inverse(item socket).
// The socket node can be a bone or a normal exported glTF transform.
import * as THREE from 'three';
const radians=Math.PI/180;
export function findSocketNodes(root){
 const list=[];root?.traverse(n=>{if(/^socket(?:$|[. _-])/i.test(String(n.name).split(':').at(-1)))list.push(n)});
 return list.sort((a,b)=>Number(b.name.toLowerCase()==='socket')-Number(a.name.toLowerCase()==='socket')||a.name.localeCompare(b.name))
}
export function selectItemSocket(root,name=''){
 const list=findSocketNodes(root);return (name?list.find(n=>n.name===name):null)||list[0]||null
}
export function avatarBones(root){const out=new Map();root?.traverse(n=>{if(n.isBone&&!out.has(n.name))out.set(n.name,n)});return out}
export function selectAvatarBone(root,name){const bones=root instanceof Map?root:avatarBones(root);return bones.get(name)||bones.get('RightHand_016')||[...bones.values()].find(b=>/^righthand(?:_|$)/i.test(b.name))||null}
export function actorTransform(group,actor){
 group.position.fromArray(actor.position);group.rotation.set(...actor.rotation.map(n=>n*radians));group.scale.fromArray(actor.scale);group.updateMatrix()
}
export function resetItemMount(mount){mount.matrixAutoUpdate=false;mount.matrix.identity();mount.matrixWorldNeedsUpdate=true}
export function alignItemSocket(mount,socket){
 resetItemMount(mount);if(!socket)return false;
 mount.updateWorldMatrix(true,true);socket.updateWorldMatrix(true,false);
 const local=new THREE.Matrix4().copy(mount.matrixWorld).invert().multiply(socket.matrixWorld);
 if(!Number.isFinite(local.determinant())||Math.abs(local.determinant())<1e-12)return false;
 mount.matrix.copy(local.invert());mount.matrixWorldNeedsUpdate=true;mount.updateWorldMatrix(false,true);return true
}
export function attachHeldItem(group,mount,socket,bone,d,placementScale=[1,1,1]){
 if(!bone)return false;if(group.parent!==bone)bone.add(group);
 group.position.fromArray(d.offset);group.rotation.set(...d.rotation.map(n=>n*radians));group.scale.fromArray(d.scale.map((v,i)=>v*placementScale[i]));group.updateMatrix();
 return alignItemSocket(mount,socket)
}
