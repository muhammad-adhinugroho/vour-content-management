// Normalized [left,top,right,bottom]. Use the union of tracked obstacles during a phrase.
let zones=[];
export function protect(regions){zones=regions;window.__captionZones=zones}
export function fitCaption({width,height,frameW:w,frameH:h,x,y,on=0,off=Infinity,avoid=zones}){
 const v=h>w, clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
 // Shared TikTok, Shorts and Reels band, including space for word animation.
 let spaces=v?[[.13,.435,.694,.619]]:[[.08,.57,.92,.91]];
 for(const {s=0,e=Infinity,box,absent} of avoid){
   if(absent===true||s>=off||e<=on)continue;
   const [l,t,r,b]=box;
   if(!(0<=l&&l<r&&r<=1&&0<=t&&t<b&&b<=1))throw Error('Invalid exclusion rectangle');
   spaces=spaces.flatMap(([a,c,d,f])=>{
     if(r<=a||b<=c||l>=d||t>=f)return [[a,c,d,f]];
     return [[a,c,l-.015,f],[r+.015,c,d,f],[a,c,d,t-.015],[a,b+.015,d,f]]
       .filter(([u,j,k,m])=>k>u&&m>j);
   });
 }
 let best;
 for(const [a,c,d,f] of spaces){
   const scale=Math.min(1,(d-a)*w/width,(f-c)*h/height);
   const dx=width*scale/2,dy=height*scale/2;
   const cx=clamp(x*w,a*w+dx,d*w-dx),cy=clamp(y,c*h+dy,f*h-dy);
   const score=scale-.2*Math.hypot(cx/w-x,(cy-y)/h);
   if(!best||score>best.score)best={scale,x:cx,y:cy,score};
 }
 if(!best||height*best.scale<32)throw Error('No readable caption space at '+on+'. Split the phrase or move to a card.');
 return best;
}
