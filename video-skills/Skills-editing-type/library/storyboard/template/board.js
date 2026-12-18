// The plan supplies text and timing. Only the template supplies markup.
const plan = window.boardPlan;
const tl = gsap.timeline({paused:true});
const duration = Number(document.querySelector('#root').dataset.duration);
const escapeText = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ink = ['#147df5','#8b45e9','#0a9a69','#e55127'];
const positions = {
  face:[0,0,1080,1920,0], phone:[72,258,362,504,35], desktop:[72,247,282,376,32],
  map:[350,250,380,475,38], card:[70,245,280,380,32]
};
const layouts = {
  face: s => '<div class="head hero"><em>'+s.lead+'</em><span class="selected">'+s.title+'</span></div>',
  phone: s => `
    <div class="head" style="left:74px;top:856px;font-size:91px"><em>${s.lead}</em>${s.title}</div>
    <div class="panel phone">
      <section class="status"><b>9:41</b><b>▴▴▴　◉　▰</b></section>
      <small>${s.label}</small><h2>${s.title}</h2>
      <section class="ring"><b>${s.value}</b></section>
      ${s.items.map(t=>'<section class="row"><i>✓</i>'+t+'</section>').join('')}
      <div class="home"></div>
    </div>`,
  desktop: s => `
    <div class="head" style="left:412px;top:319px;font-size:102px"><em>${s.lead}</em><span class="selected">${s.title}</span></div>
    <div class="panel desktop">
      <section class="bar">● ● ●　　 ${s.label}</section>
      <div class="ui" style="top:111px;left:34px;line-height:56px">▤　Media<br>✦　Effects<br>T　 Text</div>
      <div style="top:83px;left:250px;width:663px;height:212px;background:#101117;border-radius:14px;display:grid;place-items:center;font:italic 52px Georgia">${s.items[0]}</div>
      <div style="top:329px;left:71px;width:803px;height:8px;background:repeating-linear-gradient(90deg,#868895 0 2px,transparent 2px 20px)"></div>
      <div class="track" style="top:351px;background:#136feb;width:795px">${s.items[1]}</div>
      <div class="track" style="top:425px;background:#8b45e9;width:551px">${s.items[2]}</div>
      <div class="playhead" style="left:110px"></div>
    </div>`,
  map: s => `
    <svg width="1080" height="1200" fill="none" stroke="#7491aa" stroke-width="4" stroke-dasharray="10 13">
      <path d="M540 724 V852 Q540 897 490 897 H208 Q180 897 180 953 M540 724 V953 M540 897 H866 Q900 897 900 953"/>
    </svg>
    ${s.items.map((t,i)=>'<div class="note" style="left:'+(60+345*i)+'px;top:950px;background:'+['#cce6ff','#ffdf89','#ddcffd'][i]+';transform:rotate('+[-4,2,-2][i]+'deg)">'+t+'</div>').join('')}
    <div style="top:784px;width:100%;text-align:center;font:italic 59px Georgia"><span style="background:#f8f8f6;padding:5px 30px">${s.title}</span></div>`,
  card: s => `
    <div class="head" style="left:406px;top:297px;font-size:95px"><em>${s.lead}</em>${s.title}</div>
    <div class="panel" style="top:707px;left:85px;width:910px;height:478px;background:#de4925;color:white;padding:54px;transform:rotate(-3deg)">
      <b style="font-size:29px;letter-spacing:2px">✳　${s.label}</b>
      <div class="head" style="top:160px;font-size:94px;line-height:1.08">${s.items.join('<br>')}</div>
    </div>`
};
document.querySelector('#file').textContent = plan.file;
document.querySelector('#page').textContent = plan.page;
gsap.set('#board',{autoAlpha:0});
let last = 'face';
for (const [index, scene] of plan.scenes.entries()) {
  const {type, at, until} = scene;
  const [left,top,width,height,borderRadius] = positions[type];
  const slide = last !== 'face' && type !== 'face';
  const start = Math.max(0,at-.15);
  if (type !== last) {
    if (last === 'face') tl.set('#board',{autoAlpha:1},start);
    if (type === 'face') tl.set('#board',{autoAlpha:0},start+.32);
    const scale = width/1080;
    const crop = Math.max(0,1920-height/scale);
    tl.to('#camera',{x:left,y:top-crop*.4*scale,scale,transformOrigin:'0 0',
      clipPath:'inset('+crop*.4+'px 0px '+crop*.6+'px 0px round '+borderRadius/scale+'px)',
      duration:.32,ease:'power3.inOut'},start);
    tl.to('#camera',{filter:'blur(9px)',duration:.13,repeat:1,yoyo:true},start);
  }
  last = type;
  const layer = document.createElement('div');
  layer.className = 'scene';
  layer.innerHTML = layouts[type]({...Object.fromEntries(Object.entries(scene).map(([k,v])=>[k,escapeText(v)])),items:(scene.items || []).map(escapeText)});
  document.querySelector('#graphics').append(layer);
  tl.set(layer,{autoAlpha:1},start);
  const exitX = plan.scenes[index+1]?.type !== 'face' && type !== 'face';
  if(type !== 'face') tl.from(layer,{x:slide?1050:0,y:slide?0:1120,filter:'blur(12px)',duration:.34,ease:'power3.out'},start);
  if(until < duration-.01) tl.to(layer,{x:exitX?-1080:0,y:exitX?0:-245,autoAlpha:0,filter:'blur(10px)',duration:.21},until-.15);
  function enter(selector,delay,props) {
    const nodes=layer.querySelectorAll(selector);
    if(nodes.length) tl.from(nodes,{duration:.32,ease:'power3.out',...props},at+delay);
  }
  enter('em',0,{y:22,opacity:0});
  enter('.selected',.12,{scale:.87,opacity:0,ease:'back.out(1.5)'});
  enter('.panel',.02,{scale:.88,opacity:0,y:55});
  enter('.row,.note',.18,{stagger:.13,y:50,opacity:0});
  enter('.row i',.52,{scale:0,stagger:.16,ease:'back.out(2)'});
  enter('.track',.18,{scaleX:0,transformOrigin:'left',stagger:.13});
  enter('.playhead',.38,{x:580,duration:Math.max(.1,until-at-.56),ease:'none'});
  for (const [n,[delay,x,y,text]] of (scene.cursors || []).entries()) {
    const cursor=document.createElement('div');
    cursor.className='pointer';
    cursor.textContent=text;
    Object.assign(cursor.style,{left:x+'px',top:y+'px',background:ink[(index+n)%ink.length]});
    layer.append(cursor);
    tl.from(cursor,{autoAlpha:0,scale:.7,x:95,y:67,duration:.3,ease:'back.out(1.4)'},at+delay)
      .to(cursor,{x:-13,y:-10,duration:Math.max(.1,until-at-delay-.45),ease:'sine.inOut'},at+delay+.3);
  }
}
for (const [at,until,words] of plan.captions) {
  const line=document.createElement('div');
  const mode=plan.scenes.filter(s=>s.at<=at).at(-1)?.type;
  line.className='caption'+(mode==='face'?' light':'');
  document.querySelector('#captions').append(line);
  tl.set(line,{autoAlpha:1},at).set(line,{autoAlpha:0},until);
  words.forEach(([time,text,focus])=>{
    const word=document.createElement('span');
    word.textContent=text;
    line.append(word);
    tl.set(word,{opacity:1,fontWeight:800},time);
    if(focus) {
      tl.set(word,{className:'selected'},time);
      tl.from(word,{scale:.92,duration:.13,ease:'back.out(2)'},time);
    }
  });
}
tl.set('#root',{opacity:1},duration);
window.__timelines = {storyboard:tl};

