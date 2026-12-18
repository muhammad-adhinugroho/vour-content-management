// Four folders on a 2x2 grid. Progress scales to the duration of the card.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function makeFolders() {
  const group = new THREE.Group();
  const folders = [0x585858,0x898989,0xf7f7f7,0xbfbfbf].map((color,i) => {
    const folder = new THREE.Group();
    const surface = new THREE.MeshPhysicalMaterial({color,roughness:0.45,clearcoat:0.2});
    const paper = new THREE.MeshStandardMaterial({color:0xffffff});
    const add=(w,h,d,x,y,z,material)=>{
      const part=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,4,0.047),material);
      part.position.set(x,y,z);
      folder.add(part);
      return part;
    };
    add(1.55,1.05,0.09,0,0,0,surface);
    add(0.62,0.24,0.09,-0.465,0.54,0,surface);
    add(1.4,0.91,0.045,0,0.04,0.085,paper);
    add(1.55,0.87,0.09,0,-0.1,0.19,surface).rotation.x=0.14;
    add(0.4,0.08,0.03,-0.4,0.12,0.275,i===2?new THREE.MeshStandardMaterial({color:0x555555}):paper);
    group.add(folder);
    return folder;
  });
  const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)};
  group.userData.anim=(seconds,duration)=>{
    const frame=94*seconds/duration;
    const merge=ease((frame-60)/20);
    folders.forEach((folder,i)=>{
      const appear=ease((frame-7-i*5)/10);
      const depth=[0,1,3,2][i];
      folder.visible=appear>0;
      folder.scale.setScalar(Math.max(0.001,appear*(1+0.19*merge)));
      folder.position.set((i%2?1:-1)*0.99*(1-merge)+(depth-3)*0.08*merge,
        (i<2?0.83:-0.83)*(1-merge)+(3-depth)*0.11*merge-0.25*(1-appear),
        (depth-1.5)*0.54*merge);
      folder.rotation.set(-0.13,0.16*(1-merge),0.035*(depth-3)*merge);
    });
  };
  return group;
}
