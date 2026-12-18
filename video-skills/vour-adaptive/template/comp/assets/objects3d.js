import * as T from 'three';
const add=(parent,geometry,material,x=0,y=0,z=0)=>{
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
};
const pop=t=>{const q=Math.max(0,Math.min(t,1))-1;return Math.max(.001,1+2.35*q*q*q+1.35*q*q)};
export function circle(M){
 const root=new T.Group();
 const people=[0,-1,1].map((side,i)=>{
   const body=new T.Group();root.add(body);
   const mat=i===0?M.graphite:M.satin;
   const profile=[[0,0],[.67,0],[.73,.025],[.76,.07],[.76,.25],[.73,.40],[.65,.54],[.52,.66],[.35,.74],[.17,.78],[0,.79]];
   add(body,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),64),mat,0,-.86).scale.z=.67;
   add(body,new T.SphereGeometry(.44,48,32),mat,0,.46);
   return body;
 });
 const orbit=add(root,new T.TorusGeometry(1.94,.028,12,96),M.chrome,0,-.9);
 orbit.rotation.x=Math.PI*.5;
 const dot=add(root,new T.SphereGeometry(.09,24,16),M.graphite);
 root.userData.anim=t=>{
   root.rotation.set(.20,.23*Math.sin(1.7*t-.9),-.045);
   const a=1.7*t;
   dot.position.set(1.94*Math.cos(a),-.9,1.94*Math.sin(a));
   orbit.scale.setScalar(pop(t/.48));dot.visible=t>.48;
   people.forEach((b,i)=>{
     const p=pop((t-i*.145)/.42);
     b.scale.setScalar((i?.84:1.13)*p);
     b.position.set((i===1?-1:i===2?1:0)*1.22*p,(i?.23:0)+.07*Math.sin(t*3+i)-.3*(1-p),i?-.4:.54);
   });
 };
 return root;
}
export function globe(M){
 const root=new T.Group(), tilt=new T.Group(), globe=new T.Group();
 root.add(tilt);tilt.add(globe);
 tilt.rotation.z=-.409;tilt.position.y=.22;
 const radius=1.28;
 add(globe,new T.SphereGeometry(1.255,64,48),M.graphite);
 for(let j=0;j<8;j++)add(globe,new T.TorusGeometry(radius,.015,8,96),M.white).rotation.y=j*Math.PI/8;
 for(let j=-4;j<=4;j++){
   const t=j*Math.PI/10;
   add(globe,new T.TorusGeometry(radius*Math.cos(t),.015,8,96),M.white,0,radius*Math.sin(t)).rotation.x=Math.PI/2;
 }
 add(tilt,new T.TorusGeometry(1.46,.062,16,96,Math.PI),M.satin).rotation.z=Math.PI/2;
 add(tilt,new T.CylinderGeometry(.047,.047,3.16,24),M.chrome);
 add(root,new T.CylinderGeometry(.08,.16,.57,32),M.satin,0,-1.33);
 add(root,new T.CylinderGeometry(.59,.74,.13,64),M.graphite,0,-1.6);
 add(root,new T.CylinderGeometry(.73,.74,.045,64),M.chrome,0,-1.68);
 root.userData.anim=t=>{
  root.scale.setScalar(pop(t/.42));root.rotation.set(.12,.48*Math.sin(1.6*t-.5),0);
  globe.rotation.y=t*1.24-1.55*Math.exp(-5*t);
 };
 return root;
}

// A ratcheting habit dial. Each notch locks one more button in place.
export function habits(M){
 const root=new T.Group(), dial=new T.Group(); root.add(dial);
 const plate=(r,h,z,mat)=>{const p=add(dial,new T.CylinderGeometry(r,r,h,112),mat,0,0,z);p.rotation.x=Math.PI/2;};
 plate(1.8,.45,0,M.graphite);plate(1.77,.12,.24,M.satin);plate(1.67,.08,.32,M.white);
 add(dial,new T.TorusGeometry(1.74,.055,16,112),M.chrome,0,0,.31);
 plate(.9,.125,.41,M.graphite);
 const buttons=[];
 for(let i=0;i<7;i++){
   const a=(i-3)*2*Math.PI/7,x=1.27*Math.sin(a),y=1.27*Math.cos(a);
   add(dial,new T.TorusGeometry(.225,.027,12,48),M.satin,x,y,.38);
   buttons.push(add(dial,new T.SphereGeometry(.21,32,20),M.graphite,x,y,.38));
 }
 for(let i=0;i<84;i++){
  const a=i*Math.PI/42;
  add(dial,new T.BoxGeometry(.027,.088,.39),M.satin,1.8*Math.sin(a),1.8*Math.cos(a),0).rotation.z=-a;
 }
 const tick=new T.Group();dial.add(tick);
 for(const [x,y,l,r] of [[-.345,-.124,.5,-.79],[.178,.061,1.02,.81]]){
  const b=add(tick,new T.CapsuleGeometry(.091,l,8,24),M.white,x,y,.58); b.rotation.z=r-Math.PI/2;
 }
 root.userData.anim=t=>{
  root.scale.setScalar(pop(t/.42));root.rotation.set(.28-.22*t,-1.16*Math.exp(-2*t)+.28,-.19+.14*t);
  buttons.forEach((b,i)=>b.scale.setScalar(pop((t-.14-i*.154)/.22)));
  tick.scale.setScalar(pop((t-1.14)/.28));
 };
 return root;
}
function lens({THREE:T,M}){
 const group=new T.Group(), barrel=new T.Group();group.add(barrel);
 const mesh=(geo,mat,z)=>{const m=new T.Mesh(geo,mat);m.position.z=z;barrel.add(m);return m};
 const band=(r,h,z,m)=>{mesh(new T.CylinderGeometry(r,r,h,112),m,z).rotation.x=Math.PI/2};
 const ring=(r,w,z,m)=>mesh(new T.TorusGeometry(r,w,12,112),m,z);
 band(1.46,.42,-1,M.chrome);band(1.72,1.8,0,M.black);
 band(1.79,.68,-.28,M.matte);band(1.78,.12,.32,M.acc);
 band(1.81,.4,.68,M.black);ring(1.77,.056,.88,M.chrome);
 ring(1.35,.074,.94,M.steel);ring(1.18,.08,.99,M.black);
 for(let j=0;j<112;j++){
   const a=j*Math.PI/56;
   const ridge=mesh(new T.BoxGeometry(.053,.075,.61),M.matte,-.28);
   ridge.rotation.z=-a;ridge.position.set(1.8*Math.sin(a),1.8*Math.cos(a),-.28);
   if(j%2===0){
    const mark=mesh(new T.BoxGeometry(.021,j%8?.065:.16,.012),j?M.white:M.acc,.91);
    mark.rotation.z=-a;mark.position.set(1.56*Math.sin(a),1.56*Math.cos(a),.91);
   }
 }
 const iris=new T.Group();barrel.add(iris);
 for(let i=0;i<10;i++){
   const b=new T.Mesh(new T.RingGeometry(.44,1.14,8,1,i*Math.PI/5,.618),i%2?M.black:M.matte);
   b.position.z=1;iris.add(b);
 }
 const pupil=mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({color:0x08080b}),1.015);
 const rim=ring(1,.032,1.038,M.acc);
 const glass=mesh(new T.SphereGeometry(1.12,64,32),M.glass,1.04);glass.scale.z=.24;
 mesh(new T.SphereGeometry(.1,24,16),M.white,1.28).position.set(-.39,.43,1.28);
 return {group,anim(t){
   const a=t,tilt=smooth((a-.08)/.96),open=smooth((a-.85)/.55);
   group.rotation.set(.42-.52*tilt,-1.16+1.54*tilt+.13*Math.sin(2*a),-.25+.2*a);
   barrel.rotation.z=.75*open;iris.rotation.z=-open*1.3;
   pupil.scale.setScalar(.47+.43*open);rim.scale.setScalar(.47+.43*open);
   group.scale.setScalar(1.03+.065*open);
 }};
}

import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
function box(g,w,h,d,m,x=0,y=0,z=0,r=.08) {
 return add(g,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);
}
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function cylinder(g,r,h,m,x,y,z) {
 return add(g,new T.CylinderGeometry(r,r,h,64),m,x,y,z);
}
function studio(draw){
 return M=>{
   const g=new T.Group();
   const act=draw(g,M);
   g.userData.anim=a=>{
     g.scale.setScalar(pop(a/.4));
     g.rotation.set(.21+.07*Math.cos(2*a),-.55+.42*Math.sin(1.6*a),-.08+.05*a);
     act(a,smooth((a-.55)/.5));
   };
   return g;
 };
}

const terminal=studio((g,M)=>{
 box(g,3.72,2.55,.35,M.satin);
 box(g,3.53,2.35,.12,M.matte,0,0,.17);
 for(let i=0;i<3;i++) add(g,new T.SphereGeometry(.079,24,16),i?M.white:M.acc,-1.42+.26*i,.88,.24);
 for(const sign of [-1,1]) box(g,.81,.17,.12,M.white,-.89,.26*sign,.29).rotation.z=-sign*.73;
 const cursor=box(g,.68,.15,.12,M.acc,.34,-.45,.29);
 return (a,p)=>{cursor.position.x=-.06+.84*p;cursor.visible=a<1.1||Math.sin(a*9)>-.38};
});
const browser=studio((g,M)=>{
 box(g,3.78,2.72,.32,M.graphite);
 box(g,3.62,2.56,.1,M.white,0,0,.16);
 for(let i=0;i<3;i++)add(g,new T.SphereGeometry(.068,24,16),i?M.graphite:M.acc,-1.51+.22*i,1.05,.21);
 box(g,2.38,.14,.045,M.satin,.46,1.05,.23);
 box(g,3.2,.83,.12,M.graphite,0,.36,.25);
 box(g,1.12,.1,.05,M.white,-.82,.48,.32);
 box(g,.65,.16,.06,M.acc,-1.04,.19,.34);
 add(g,new T.IcosahedronGeometry(.46,1),M.satin,.93,.36,.49);
 const tiles=[-1,0,1].map(i=>box(g,.97,.77,.18,i?M.satin:M.acc,i*1.1,-.64,.25));
 return a=>tiles.forEach((b,i)=>{const p=pop((a-.36-.16*i)/.37);b.scale.setScalar(p);b.position.z=.25+.13*p});
});
const chip=studio((g,M)=>{
 box(g,2.72,2.72,.36,M.graphite);
 box(g,2.34,2.34,.17,M.chrome,0,0,.2);
 const die=group(g);
 box(die,1.94,1.94,.23,M.matte);
 for(let i=0;i<4;i++){
   const bank=group(g);bank.rotation.z=i*Math.PI/2;
   for(let j=-4;j<=4;j++)box(bank,.123,.52,.14,M.satin,j*.267,1.51);
 }
 for(const i of [-1,1])for(const j of [-1,1])
   box(die,.73,.73,.07,i+j===2?M.acc:M.satin,i*.42,j*.42,.13);
 return (a,p)=>{die.position.z=.42+.46*(1-p);g.rotation.z=-.43+.22*p;g.rotation.x=.48};
});
const server=studio((g,M)=>{
 const slots=[-1,0,1].map((i,k)=>{
   const unit=group(g,0,i*.92);
   box(unit,3.1,.82,1.52,M.graphite);
   box(unit,2.94,.68,.08,M.satin,0,0,.77);
   for(let j=0;j<10;j++)box(unit,.085,.38,.06,M.matte,-1.22+j*.153,0,.82);
   for(let j=0;j<2;j++)add(unit,new T.SphereGeometry(.089,24,16),j?M.acc:M.white,.86+j*.31,0,.815);
   return unit;
 });
 return a=>slots.forEach((u,i)=>{const p=pop((a-.23*i)/.48);u.scale.setScalar(p);u.position.z=.8*(1-p)});
});
const database=studio((g,M)=>{
 const layers=[-1,0,1].map(i=>{
  const layer=group(g,0,i*.94);
  cylinder(layer,1.34,.73,M.graphite,0,0,0);
  cylinder(layer,1.36,.11,M.satin,0,.34,0);
  cylinder(layer,1.21,.09,i===0?M.acc:M.chrome,0,-.39,0);
  add(layer,new T.SphereGeometry(.082,24,16),M.white,0,0,1.34);
  return layer;
 });
 return (a,p)=>{g.rotation.x=.42;layers.forEach((layer,i)=>layer.position.y=(i-1)*(1.21-.31*p))};
});
const lock=studio((g,M)=>{
 const shackle=group(g);
 add(shackle,new T.TorusGeometry(.82,.17,16,72,Math.PI),M.chrome,0,.62);
 for(const x of [-.82,.82]) cylinder(shackle,.17,.96,M.chrome,x,.15,0);
 box(g,2.68,1.94,.88,M.graphite,0,-.55,0,.19);
 add(g,new T.SphereGeometry(.22,36,24),M.acc,0,-.4,.44);
 box(g,.19,.5,.08,M.acc,0,-.72,.46);
 return (a,p)=>{shackle.position.y=.54*(1-p);shackle.rotation.y=.34*(1-p)};
});
const chain=studio((g,M)=>{
 const links=[-1,1].map(sign=>{
  const link=group(g);
  for(const i of [-1,1]){
   add(link,new T.TorusGeometry(.65,.158,20,56,Math.PI),sign>0?M.acc:M.satin,i*.42,0,0).rotation.z=-i*Math.PI/2;
   cylinder(link,.158,.84,sign>0?M.acc:M.satin,0,i*.65,0).rotation.z=Math.PI/2;
  }
  return link;
 });
 return (a,p)=>{
   g.rotation.z=.56;g.rotation.y=-.23;
   links.forEach((link,i)=>{link.position.x=(i?1:-1)*(.71+.16*p);link.rotation.x=.54-i*Math.PI/2+.16*Math.sin(3*a)});
 };
});
const mic=studio((g,M)=>{
 const capsule=group(g,0,.52);
 add(capsule,new T.CapsuleGeometry(.64,.99,12,48),M.graphite);
 for(let i=-3;i<=3;i++)box(capsule,1.15,.077,.16,M.satin,0,i*.168,.43);
 add(g,new T.TorusGeometry(.89,.091,16,72,Math.PI),M.satin,0,-.11).rotation.z=Math.PI;
 for(const x of [-.89,.89]){
  cylinder(g,.09,.73,M.satin,x,.25,0);
  cylinder(g,.15,.39,M.acc,x*.88,.54,0).rotation.z=Math.PI/2;
 }
 cylinder(g,.11,.55,M.chrome,0,-1.26,0);
 cylinder(g,.84,.16,M.graphite,0,-1.56,0);
 return (a,p)=>{capsule.rotation.x=-.68+.63*p};
});

const library={terminal,browser,chip,server,database,lock,chain,mic,habits,circle,globe,
 lens:M=>{const {group,anim}=lens({THREE:T,M});group.userData.anim=anim;return group}};
export const modelIds=Object.keys(library);

// The action reaches its emphasis at beat (in seconds relative to the card).
export function model3D(id,materials){
 if(!modelIds.includes(id)) throw Error('Unknown V2 model '+id);
 const M={...materials,matte:materials.matte??materials.black,graphite:materials.graphite??materials.black,
   satin:materials.satin??materials.steel,steel:materials.steel??materials.satin,acc:materials.acc??(["terminal","lock"].includes(id)?materials.white:materials.graphite)};
 if(id==='lens'&&!M.glass) M.glass=new T.MeshPhysicalMaterial({transparent:true,opacity:.16,roughness:.02,depthWrite:false});
 const g=library[id](M);
 const animate=g.userData.anim;
 const peak={habits:1.28,lens:1.14,circle:.61,server:.81,browser:.91}[id]??.93;
 g.userData.anim=(age,length,beat=length*.59)=>{
   const pivot=Math.min(.88*length,Math.max(.18*length,beat));
   const a=age<pivot?peak*clamp(age/pivot):peak+(2-peak)*clamp((age-pivot)/(length-pivot));
   animate(a);
 };
 return g;
}

// vour-adaptive: the object ids this module renders. Everything above is the shared V2 models file, byte for byte.
export const knownObjects = modelIds;
