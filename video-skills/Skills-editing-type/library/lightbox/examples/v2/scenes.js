import {label,text,scene,faceReturn,glass,grid,cue,start,el,rev,pen} from './lightbox.js';
import {protect} from './caption-fit.js';

import {hero} from './objects.js';
export function edit(){
 protect([{kind:'face',box:[.18,.04,.93,.536]},{kind:'mic',box:[0,.48,.325,.76]},{kind:'hands',box:[0,.69,1,1]}]);
 const caps=document.getElementById('caps');
 function line(html,t,out,y,size,cls='bdw onface',x=557){
   text(caps,html,{cls,x,y,size,t,out,dur:.15,rev:{y:12,outDur:.09,outY:-3}});
 }
 line("I think it's",0,1.45,1088,56,'it onface',493);
 line('self-realization',.36,1.45,1152,57);
 pen(caps,{line:[431,1196,709,1191],t:.74,dur:.35,width:7,out:1.37});
 line("So I'm",1.51,2.23,1082,41,'cap');
 line('constantly',1.80,2.23,1134,44);
 line('AWARE',2.32,2.92,1132,79);
 for(const [s,e,items] of [[2.96,4.13,['of my habits']],[5.1,6.07,['my mental','thoughts']],[7.15,8.53,['people that I','hang out with']]]){
   const card=glass({s,e:e-.18,x:366,y:1060,w:388,h:143});
   items.forEach((str,i)=>{
     const row=el(card.inn,'point',{top:(items.length===1?43:13+i*57)+'px'},str);
     rev(row,s+i*.09,{y:6,dur:.14}); 
   });
   cue(s+.1,'click',-3);
 }
 for(const s of [4.15,6.07]){
   line("I'm constantly",s,s+.94,1094,53,'cap');
   line('aware of',s+.38,s+.94,1160,68,'it onface');
 }
 const s=8.5,e=11.34,g=scene({s,e,inn:'circle',out:'blur',ground:'spot',gopt:{shadow:'blind'}});
 grid(g,{cy:824,r:369,t:8.7});
 text(g,'And in that',{cls:'it',x:460,y:370,size:66,t:8.49,out:9.86});
 text(g,'you kind of',{cls:'bd',x:460,y:458,size:72,t:8.82,out:9.93});
 text(g,'develop an',{cls:'it',x:460,y:370,size:68,t:9.86});
 text(g,'awareness',{cls:'bd',x:460,y:458,size:86,t:10.11});
 hero(g,{id:'lens',x:462,y:809,size:722,t:8.83,s,e,beat:9.94});
 label(g,'for the world',{x:463,y:1156,size:67,t:10.16});
 cue(9.15,'pop',-3);cue(9.98,'click',-1);faceReturn(e);
 line("It's not an",11.36,12.74,1082,43,'cap',500);
 line('intuitive',11.65,12.74,1127,45,'it onface',522);
 line('awareness',12.01,12.74,1183,43);
 line("It's a",12.81,14.32,1080,42,'cap',605);
 line('PROACTIVE',13.95,null,1123,47);
 line('awareness',14.45,null,1182,47,'it onface',592);
 pen(caps,{line:[463,1224,716,1219],t:14.72,dur:.3,width:7,out:16.9});
 start();
}
