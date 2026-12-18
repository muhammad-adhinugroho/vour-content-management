// Run with puppeteer-core from HyperFrames and Chrome. Optional argument is a directory for proofs.
const {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,rmSync}=require('node:fs');
const {join,resolve}=require('node:path');
const {tmpdir}=require('node:os');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const puppeteer=require('puppeteer-core'),assert=require('node:assert/strict');
const dest=process.argv[2]&&resolve(process.argv[2]);
const base=resolve(__dirname,'../library');
const temp=mkdtempSync(join(tmpdir(),'check-v2-'));
const ids='terminal browser chip server database lock chain mic habits circle globe lens'.split(' ');
if(dest) mkdirSync(dest,{recursive:true});
const script=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'});
function make(style,models){
 const graph=style==='graphite';
 const sk=join(base,style),dir=join(temp,style+models[0]),comp=join(dir,'comp');
 const cli=join(sk,'scripts',graph?'graphite.mjs':'lb.mjs');
 script(cli,'new',dir);
 const on=models.length*2;
 if(graph){
   const plan={dur:on+4,clockRing:1.2,drops:[],cards:models.map((obj,i)=>({obj,on:2*i,off:2*i+2,beat:2*i+1,title:[]})),
   caps:[{on,off:on+2,align:'right',anchor:.535,lines:[[["It's",on],['a',on]],[['proactive',on+.4,'r']],[['awareness.',on+.8]]]},
    {on:on+2,off:on+4,align:'left',anchor:.08,lines:[[['pengembangan',on+2],['website',on+2]]]}]};
   writeFileSync(join(comp,'assets/plan.js'),'export const PLAN='+JSON.stringify(plan));
 }else{
   writeFileSync(join(dir,'work/frame.json'),JSON.stringify({dur:on+4}));
   writeFileSync(join(dir,'work/words.json'),'{"words":[]}');
   writeFileSync(join(dir,'work/aroll.mp4'),'');
   writeFileSync(join(comp,'scenes.js'),`
import {scene,stack,captions,start} from './lightbox.js';
import {hero} from './objects.js';
export function edit(){
 const n=${on};
 ${JSON.stringify(models)}.forEach((id,i)=>{
 const s=i*2,e=s+2;
 const g=scene({s,e,inn:'white',out:'none',ground:'spot'});
 hero(g,{s,e,beat:s+1,id,size:960});
 });
 stack([{html:'akses',t:n,it:true,size:86},{html:'terkunci',t:n+.4,size:110}],{out:n+1.8,anchor:.535});
 captions([{s:n+2,e:n+4,w:'pengembangan website',anchor:.97}],[],{size:112});
 start();
}`);
   script(cli,'build',dir);
 }
 return comp;
}
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.LB_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
 try{
 for(const style of ['graphite','lightbox'])for(let j=0;j<12;j+=4){
  const models=ids.slice(j,j+4),comp=make(style,models),page=await browser.newPage();
  const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e)});
  await page.setViewport({width:1080,height:1920});
  await page.goto(pathToFileURL(join(comp,'index.html')).href);
  await page.waitForFunction(()=>!!window.__timelines?.main,{timeout:12000});
  const seek=t=>page.evaluate(t=>window.__at?window.__at(t):window.__graphite.renderAt(t),t);
  for(const [i,id] of models.entries()){
   const frames=[];
   for(const dt of [.32,1,1.87,1]){
    await seek(i*2+dt);
    const frame=await page.evaluate(i=>{
     const c=document.querySelector('#gl')||document.querySelectorAll('canvas')[i];
     const copy=document.createElement('canvas');copy.width=copy.height=128;
     const ctx=copy.getContext('2d');ctx.drawImage(c,0,0,128,128);
     const data=ctx.getImageData(0,0,128,128).data;
     let pixels=0,edge=0;
     for(let k=3;k<data.length;k+=4)if(data[k]>100){
      pixels++;
      const n=(k-3)/4;
      if(n%128===0||n%128===127||n<128||n>=127*128)edge++;
     }
     return {pixels,edge,png:copy.toDataURL()};
    },i);
    assert(frame.pixels>150,style+' '+id+' empty at '+dt);
    assert(!frame.edge,style+' '+id+' clipped at '+dt);
    frames.push(frame.png);
   }
   assert.notEqual(frames[0],frames[2]);
   assert.equal(frames[1],frames[3],id+' unstable seek');
   if(dest)await page.screenshot({path:join(dest,style+'-'+id+'.jpg'),quality:91,clip:{x:52,y:464,width:976,height:976}});
  }
  for(const t of [9.3,11.3]){
   await seek(t);
   const bounds=await page.evaluate(()=>{
    const rs=[...document.querySelectorAll('#caps .cw,#caps .txi')].filter(el=>el.offsetWidth&&getComputedStyle(el).visibility!=='hidden').map(el=>el.getBoundingClientRect());
    return [Math.min(...rs.map(r=>r.left)),Math.max(...rs.map(r=>r.right)),Math.min(...rs.map(r=>r.top)),Math.max(...rs.map(r=>r.bottom))];
   });
   const [l,r,top,bottom]=bounds;
   console.log(style,t,bounds);
   assert(l>=138&&r<=751&&top>=834&&bottom<=1190&&r>l);
   if(t===9.3)assert(Math.abs((l+r)/2160-.535)<.003 || Math.abs(r-749.52)<2);
  }
  assert.equal(errors.length,0);
  await page.close();
 }
 }finally{await browser.close();rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
