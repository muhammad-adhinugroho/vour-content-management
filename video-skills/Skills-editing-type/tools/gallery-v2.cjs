const puppeteer=require('puppeteer-core'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const ids='terminal browser chip server database lock chain mic habits circle globe lens'.split(' ');
const src=process.argv[2];
(async()=>{
const browser=await puppeteer.launch({executablePath:process.env.LB_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
const p=await browser.newPage();
await p.setViewport({width:1160,height:1400,deviceScaleFactor:1});
await p.setContent(`<style>
body{margin:0;padding:35px;background:#161617;color:#f8f8f8;font:16px Helvetica}
h1{font-weight:500;letter-spacing:-1.4px;font-size:34px;margin:0 0 25px}
section{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}
h2{font-size:16px;letter-spacing:2px;font-weight:500;margin:0 0 16px;color:#ccc}
article{grid-column:span 2;margin:0 0 18px}
div{display:flex;gap:2px;border-radius:9px;overflow:hidden}
img{width:calc(50% - 1px)}
p{font-size:17px;margin:9px 0 0;letter-spacing:.25px}
</style><h1>Graphite &nbsp; + &nbsp; Lightbox &nbsp; / &nbsp; 3D V2</h1>
<h2>GRAPHITE DI KIRI &nbsp; · &nbsp; LIGHTBOX DI KANAN</h2>
<section>${ids.map(id=>'<article><div>'+['graphite','lightbox'].map(style=>'<img src="data:image/jpeg;base64,'+readFileSync(join(src,style+'-'+id+'.jpg')).toString('base64')+'">').join('')+'</div><p>'+id+'</p></article>').join('')}</section>`);
await p.screenshot({path:join(__dirname,'../shared-v2/Katalog.jpg'),quality:94,clip:{x:0,y:0,width:1160,height:await p.evaluate(()=>document.querySelector("section").getBoundingClientRect().bottom+25)}});
}finally{await browser.close()}
})();
