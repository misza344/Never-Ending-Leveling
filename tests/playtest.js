/*
 * Preview only. Load the normal landing page inside a fixed CSS viewport. The
 * QA clock removes wall time, not rules: every change uses game interaction or
 * an input read. No synthetic teleportation or writes to quest state.
 */
'use strict';
const frame=document.querySelector('#gameFrame'), preset=document.querySelector('#preset');
const fit=document.querySelector('#fit'), log=document.querySelector('#log');
const check=(condition,why)=>{ if(!condition) throw new Error(why) };
const add=line=>{log.textContent+=line+'\n';log.scrollTop=log.scrollHeight;};
const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
function layout(){
  const ratio=fit.checked?Math.min(1, (window.innerWidth-3)/Number(frame.width),
    Math.max(220,window.innerHeight-document.querySelector('header').offsetHeight-log.offsetHeight-3)/Number(frame.height)):1;
  frame.style.transform='scale('+ratio+')';
  frame.parentElement.style.width=Math.ceil(frame.width*ratio)+'px';
  frame.parentElement.style.height=Math.ceil(frame.height*ratio)+'px';
}
window.addEventListener('resize',layout);
fit.addEventListener('change',layout);

const SAVE_KEY='lowca-ostatni-sygnal/save-v1-qa';
async function fresh(width,height,dpr,keepSave=false){
  check(!/\.chatgpt\.site$/i.test(location.hostname),'Use disposable preview only');
  // Only the disposable QA slot is reset; never touch a release key or flag.
  if(!keepSave)localStorage.removeItem(SAVE_KEY);
  frame.width=width;frame.height=height;layout();
  const ready=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Brak odpowiedzi podglądu')),12000);
    frame.onload=()=>{clearTimeout(timer);resolve(frame.contentWindow)};
  });
  frame.src='../dist/index.html?qa';
  const w=await ready;
  await w.document.fonts.ready;await tick();
  if(dpr)Object.defineProperty(w,'devicePixelRatio',{configurable:true,value:dpr});
  check(w.Game?.step&&w.Game?.snapshot&&w.Input?.read,'Brak wejścia w tryb testowy');
  check(w.Scene?.draw,'Brak właściwej sceny gry');
  check(await w.Scene.ready!==false,'Scena nie załadowała grafiki');w.Game.step(0);
  return w;
}
function visible(w,el){
  if(!el)return false;
  const r=el.getBoundingClientRect();
  const style=w.getComputedStyle(el);
  return r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden'&&style.opacity!=='0';
}
function box(w,id,clickable=true){
  const el=w.document.getElementById(id);
  check(visible(w,el),'Niewidoczny #'+id);
  const r=el.getBoundingClientRect();
  check(r.left>=-1&&r.top>=-1&&r.right<=w.innerWidth+1&&r.bottom<=w.innerHeight+1,
    '#'+id+' poza ekranem '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  const x=r.left+r.width*.5,y=r.top+r.height*.5;
  if(clickable){
    check(!el.disabled&&el.getAttribute('aria-disabled')!=='true','#'+id+' nieaktywny');
    const hit=w.document.elementFromPoint(x,y);
    check(hit&&el.contains(hit),'#'+id+' pod '+(hit?.id||hit?.className||hit?.tagName));
  }
  return {el,r,x,y};
}
const keyNames={Space:' ',ArrowRight:'ArrowRight',ArrowDown:'ArrowDown',ArrowUp:'ArrowUp',ArrowLeft:'ArrowLeft',Escape:'Escape',Enter:'Enter'};
function key(w,code,down){
  w.document.dispatchEvent(new w.KeyboardEvent(down?'keydown':'keyup',{
    code,key:keyNames[code]||code.slice(-1).toLowerCase(),bubbles:true,cancelable:true
  }));
}
function pointer(w,e,type,x,y,id=1){
  const down=type!=='pointerup'&&type!=='pointercancel';
  e.dispatchEvent(new w.PointerEvent(type,{bubbles:true,cancelable:true,
    pointerType:'touch',pointerId:id,button:0,buttons:down?1:0,clientX:x,clientY:y,isPrimary:true}));
}

function controls(w,kind){
  const {Game:g,Input:input}=w;
  const p={connected:true,mapping:'standard',id:'QA',index:0,timestamp:1,axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false,value:0,touched:false}))};
  const pad=(id,down)=>{p.buttons[id]={pressed:down,value:down?1:0,touched:down};p.timestamp++;};
  if(kind==='pad'){
    Object.defineProperty(w.navigator,'getGamepads',{configurable:true,value:()=>[p]});
    input.read();
    p.axes=[.052,-.05,0,0];p.timestamp++;const dead=input.read();
    check(!dead.x&&!dead.y,'Martwa strefa: dryf na padzie');p.axes.fill(0);
  }
  if(kind==='touch')input.setDevice?.('touch');
  const step=(ticks=1)=>{g.step(ticks,input.read());return g.snapshot()};
  async function press(id,code='Enter',button=0){
    await tick();
    if(kind==='touch'){
      const {x,y,el}=box(w,id);
      pointer(w,el,'pointerdown',x,y);pointer(w,el,'pointerup',x,y);
      el.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:x,clientY:y}));
      step();
    }else if(kind==='key'){
      key(w,code,true);step();key(w,code,false);step();
    }else{
      pad(button,true);step();pad(button,false);step();
    }
    await tick();
    return g.snapshot();
  }
  function hold(axis,sign,arrows=false){
    let release;
    if(kind==='touch'){
      const {x,y,el,r}=box(w,'joystick');
      const tx=x+(axis==='x'?sign*r.width*.44:0),ty=y+(axis==='y'?sign*r.height*.44:0);
      pointer(w,el,'pointerdown',x,y);pointer(w,el,'pointermove',tx,ty);
      release=()=>pointer(w,el,'pointerup',tx,ty);
    }else if(kind==='pad'&&!arrows){
      p.axes[axis==='x'?0:1]=sign;p.timestamp++;
      release=()=>{p.axes.fill(0);p.timestamp++};
    }else if(kind==='pad'){
      const id=axis==='x'?(sign<0?14:15):(sign<0?12:13);
      pad(id,true);release=()=>pad(id,false);
    }else{
      const k=arrows?(axis==='x'?(sign<0?'ArrowLeft':'ArrowRight'):(sign<0?'ArrowUp':'ArrowDown')):
        (axis==='x'?(sign<0?'KeyA':'KeyD'):(sign<0?'KeyW':'KeyS'));
      key(w,k,true);release=()=>key(w,k,false);
    }
    return ()=>{release();const r=input.read();check(!r.x&&!r.y,'Ruch zablokowany po zwolnieniu '+kind);
      g.step(1,r);};
  }
  function walk(axis,to,arrows=false){
    const from=g.snapshot().player[axis],dir=Math.sign(to-from);
    if(Math.abs(from-to)<5)return;
    const stop=hold(axis,dir,arrows);
    try{
      const s=step(3);
      const rate=(s.player[axis]-from)/3;
      check(rate*dir>.01,'Brak ruchu '+axis+' przy '+[kind,from,to]);
      const n=Math.max(0,Math.round((to-s.player[axis])/rate));
      if(n)step(n);
      for(let i=0;i<10;i++){
        const remains=(to-g.snapshot().player[axis])*dir;
        if(remains<=3)break;
        step(2);
      }
    }finally{stop()}
    const now=g.snapshot().player[axis];
    check(Math.abs(now-to)<6,'Nie dotarto do celu '+axis+'='+to+', pozycja '+now);
  }
  function scrollInput(){
    const scroll=w.document.querySelector('#readerScroll');
    if(kind==='touch'||scroll.scrollHeight<=scroll.clientHeight+1)return;
    for (const dir of [1,-1]){
      if(kind==='pad'){
        p.axes=[0,dir,0,0];p.timestamp++;step();p.axes.fill(0);step();
      }else{
        const k=dir>0?'PageDown':'PageUp';
        key(w,k,true);step();key(w,k,false);step();
      }
      check(dir===1?scroll.scrollTop>0:scroll.scrollTop===0,'Brak reakcji na przewijanie '+kind);
    }
  }
  function drive(x,y,n=1){
    let up;
    if(kind==='touch'){
      const {x:ox,y:oy,r,el}=box(w,'joystick');
      const tx=ox+x*r.width*.45,ty=oy+y*r.height*.45;
      pointer(w,el,'pointerdown',ox,oy,17);pointer(w,el,'pointermove',tx,ty,17);
      up=()=>pointer(w,el,'pointerup',tx,ty,17);
    }else if(kind==='pad'){
      p.axes[0]=x;p.axes[1]=y;p.timestamp++;
      up=()=>{p.axes[0]=p.axes[1]=0;p.timestamp++;};
    }else{
      const keys=[];
      if(Math.abs(x)>.2)keys.push(x<0?'KeyA':'KeyD');
      if(Math.abs(y)>.2)keys.push(y<0?'KeyW':'KeyS');
      keys.forEach(k=>key(w,k,true));up=()=>keys.forEach(k=>key(w,k,false));
    }
    try{return step(n);}finally{up();}
  }
  function aimAt(s,t){
    const dx=t.x-s.player.x,dy=t.y-s.player.y,d=Math.hypot(dx,dy)||1;
    if(kind==='pad'){p.axes[2]=dx/d;p.axes[3]=dy/d;p.timestamp++;}
    if(kind==='key'){
      const c=w.document.querySelector('#game'),r=c.getBoundingClientRect();
      c.dispatchEvent(new w.PointerEvent('pointermove',{pointerType:'mouse',pointerId:1,
        clientX:r.left+(t.x-s.view.x)*s.view.zoom,clientY:r.top+(t.y-s.view.y)*s.view.zoom,bubbles:true}));
    }
    // On touch, steer for one tick, release, and swing along the last heading.
    if(kind==='touch')drive(dx/d,dy/d);
  }
  function battleTap(a){
    const strike=a==='attack',code=strike?'KeyJ':'Space',padIndex=strike?2:0;
    if(kind==='touch'){
      const {x,y,el}=box(w,strike?'attackButton':'dashButton');
      pointer(w,el,'pointerdown',x,y,19);pointer(w,el,'pointerup',x,y,19);
    }else if(kind==='key'){key(w,code,true);key(w,code,false);}
    else pad(padIndex,true);
    const s=step();if(kind==='pad')pad(padIndex,false);
    return s;
  }
  return {step,press,walk,scrollInput,drive,aimAt,battleTap};
}
function stage(w,mode,phase){
  const s=w.Game.snapshot();
  check(s.mode===mode,'Oczekiwano '+mode+' zamiast '+s.mode);
  if(phase)check(s.phase===phase,'Oczekiwano '+phase+' zamiast '+s.phase);
  check(w.document.body.dataset.mode===mode,'DOM nie pokazuje '+mode);
  check(w.document.documentElement.scrollWidth<=w.innerWidth+1 && w.document.documentElement.scrollHeight<=w.innerHeight+1,'Główne okno gry przewija się');
  check(!/\b(system(?:u|em|ie)?|jinwoo|arise|przyzwij|przyzwanie)\b/i.test(w.document.body.innerText),'Obca lub przedwczesna mechanika w tekście');
  return s;
}
function monochrome(w,img,n){
  const sample=w.document.createElement('canvas'),sw=144,sh=216;
  sample.width=sw;sample.height=sh;
  const c=sample.getContext('2d');c.drawImage(img,0,0,sw,sh);
  const px=c.getImageData(0,0,sw,sh).data;
  let spread=0,dark=0,light=0;
  for(let i=0;i<px.length;i+=4){
    const r=px[i],g=px[i+1],b=px[i+2];
    spread+=Math.max(r,g,b)-Math.min(r,g,b);
    if((r+g+b)/3<65)dark++;
    if((r+g+b)/3>194)light++;
  }
  check(spread/(sw*sh)<12,'Kolor zamiast czerni i bieli na stronie '+n);
  check(Math.min(dark,light)>.035*sw*sh,'Słaby kontrast na stronie '+n);
}
async function page(w,n){
  const s=stage(w,'comic');
  check(s.comicPage===n-1 && w.document.querySelector('#comic').dataset.page===String(n),'Brak strony '+n);
  const img=w.document.querySelector('#comicImg');
  await img.decode();await w.document.fonts.ready;await tick();
  check(img.naturalHeight>=1150&&img.naturalWidth>=750&&img.src.includes('prolog-manga-0'+n+'.webp'),'Brak pełnej planszy '+n+' lub za mała rozdzielczość');
  check(visible(w,img),'Ukryty kadr '+n);
  monochrome(w,img,n);
  const r=img.getBoundingClientRect(),scroll=w.document.querySelector('#readerScroll');
  check(r.width>=Math.min(w.innerWidth*.90,335)&&Math.abs(r.height/r.width-img.naturalHeight/img.naturalWidth)<.01,'Zniekształcona lub zbyt mała plansza '+n);
  check(scroll.scrollTop<=1 && scroll.scrollWidth<=scroll.clientWidth+1,'Niezerowy scroll lub przewijanie poziome po zmianie planszy '+n);
  check(img.alt.trim().length>10,'Brak alternatywnego opisu planszy '+n);
  for(const id of ['next','skip','back','transcriptToggle']){
    const b=box(w,id);
    check(b.r.width>=42&&b.r.height>=42,'Za mała strefa dotyku: '+id);
  }
  check(!visible(w,w.document.getElementById('transcriptPanel')),'Tekst zasłania ilustrację przy otwarciu strony '+n);
  for(const [i,b] of [...w.document.querySelectorAll('#bubbleLayer .bubble')].entries()){
    const q=b.getBoundingClientRect();
    check(q.left>=r.left-1&&q.right<=r.right+1&&q.top>=r.top-1&&q.bottom<=r.bottom+1,'Dymek poza planszą '+n+'/'+i);
    // Measure lettering itself, not the intentionally protruding ::before tail.
    const lettering=w.document.createRange();
    lettering.selectNodeContents(b);
    const glyphs=lettering.getBoundingClientRect();
    check(glyphs.width>1&&glyphs.left>=q.left-1&&glyphs.right<=q.right+1&&glyphs.top>=q.top-2&&glyphs.bottom<=q.bottom+2,
      'Treść wystaje poza dymek '+n+'/'+i+' ('+Math.round(glyphs.width)+'×'+Math.round(glyphs.height)+' w '+Math.round(q.width)+'×'+Math.round(q.height)+')');
  }
}
async function inspectReader(w,n,stopAt){
  const scroll=w.document.querySelector('#readerScroll'),panel=w.document.querySelector('#transcriptPanel');
  scroll.scrollTop=scroll.scrollHeight;await tick();
  const low=w.document.querySelector('#comicImg').getBoundingClientRect().bottom;
  check(low<=scroll.getBoundingClientRect().bottom+1,'Nie można doczytać do końca planszy '+n);
  box(w,'next');box(w,'back');box(w,'skip');
  if(stopAt==='bottom'+n)return '';
  const toggle=box(w,'transcriptToggle').el;
  toggle.click();await tick();
  check(visible(w,panel)&&toggle.getAttribute('aria-expanded')==='true','Transkrypcja nie otwiera się przy planszy '+n);
  const items=[...w.document.querySelectorAll('#transcriptList li')];
  check(items.length>=2&&items.every(el=>el.innerText.trim().length>1),'Brak transkrypcji na stronie '+n);
  check(items.every(el=>parseFloat(w.getComputedStyle(el).fontSize)>=15),'Za mały tekst w transkrypcji '+n);
  check(scroll.scrollWidth<=scroll.clientWidth+1&&panel.scrollWidth<=panel.clientWidth+1,'Transkrypcja wystaje poza ekran '+n);
  const content=panel.innerText;
  box(w,'next');box(w,'back');box(w,'skip');
  if(stopAt==='text'+n)return content;
  toggle.click();await tick();
  check(!visible(w,panel)&&toggle.getAttribute('aria-expanded')==='false','Tekst nie znika po zamknięciu');
  scroll.scrollTop=scroll.scrollHeight;await tick();
  return content;
}
function gameplay(w,width,height,kind){
  const s=stage(w,'play','meet'), {r,el}=box(w,'game',false), {view:v}=s;
  check(!s.interact&&!s.marked&&!s.answered,'Interakcja lub odpowiedź już na starcie');
  check(r.width>=width-1&&r.height>=height-1,'Brak gry na całym ekranie');
  check(v.width===width&&v.height===height,'Niezgodny CSS i rozmiar kamery');
  check(Math.abs(el.width/el.height-width/height)<.01,'Rozciągnięte piksele');
  check(v.heroScreenRatio>=.12&&v.heroScreenRatio<=.14,'Wysokość bohatera: '+v.heroScreenRatio);
  const sample=w.document.createElement('canvas');
  sample.width=36;sample.height=24;
  const c=sample.getContext('2d');c.drawImage(el,0,0,36,24);
  const pixels=c.getImageData(0,0,36,24).data;
  const colors=new Set();
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>100)colors.add((pixels[i]<<16)+(pixels[i+1]<<8)+pixels[i+2]);
  check(colors.size>35,'Jednolity kadr: '+colors.size+' kolorów');
  box(w,'pauseButton');
  if(kind==='touch')box(w,'joystick');
}

// Test backing pixels rather than resampled screenshots. A browser can match
// CSS image-rendering while the canvas compositor still blurs every drawImage.
function pixelGrid(w,s,dpr){
  const c=w.document.querySelector('#game'),v=s.view;
  const W=c.width,H=c.height,scale=Math.min(2,dpr);
  const grid=Math.max(1,Math.round(v.zoom*scale*2));
  check(W===Math.round(v.width*scale)&&H===Math.round(v.height*scale),'Niewłaściwa wielkość bufora DPR '+dpr);
  check(w.getComputedStyle(c).imageRendering==='pixelated','Canvas jest skalowany z wygładzaniem');
  check(grid>=2,'Przypadek bez powiększenia nie sprawdza bloków piksela');
  const data=c.getContext('2d').getImageData(0,0,W,H).data;
  const px=(x,y)=>(y*W+x)*4;
  const eq=(a,b)=>data[a]===data[b]&&data[a+1]===data[b+1]&&data[a+2]===data[b+2]&&data[a+3]===data[b+3];
  let transitions=0,broken=0,covered=0;
  for(let y=0;y+grid<H;y+=grid*2)for(let x=0;x+grid<W;x+=grid*2){
    const root=px(x,y);
    if(data[root+3]===255)covered++;
    if(!eq(root,px(x+grid,y))||!eq(root,px(x,y+grid)))transitions++;
    if(!eq(root,px(x+1,y+1))||!eq(root,px(x+grid-1,y+grid-1))||!eq(root,px(x,y+grid-1)))broken++;
  }
  check(covered>125&&transitions>30,'Zamiast sceny pusty lub jednolity kadr: '+covered+'/'+transitions);
  check(broken===0,'Rozmyte lub nieprzywiązane do siatki piksele: '+broken+' bloków '+grid+'×'+grid);
  return {data,W,H,scale,grid};
}
function sampleWorld(raster,s,x,y,radius){
  const {data,W,H,grid,scale}=raster,v=s.view;
  const k=v.zoom*scale, cx=(x-v.x)*k, cy=(y-v.y)*k, span=radius*k;
  const bound=(a,v)=>Math.max(0,Math.min(a,Math.round(v/grid)*grid));
  const result=[];
  for(let i=bound(H,cy-span);i<bound(H,cy+span);i+=grid)
    for(let j=bound(W,cx-span);j<bound(W,cx+span);j+=grid){
      const p=(i*W+j)*4;result.push(data.subarray(p,p+3));
    }
  return result;
}
function spawnContrast(raster,s){
  const floor=sampleWorld(raster,s,232,396,8),pit=sampleWorld(raster,s,220,635,8);
  const luminance=xs=>xs.reduce((a,[r,g,b])=>a+.2126*r+.7152*g+.0722*b,0)/xs.length;
  check(floor.length>10&&pit.length>10,'Brak widocznej podłogi lub przepaści w oczekiwanym miejscu');
  const contrast=luminance(floor)-luminance(pit);
  check(contrast>=10,'Ścieżka zlewa się z przepaścią: różnica luminancji '+contrast.toFixed(1));
}
function amber(raster,s,point,offset,span){
  const a=sampleWorld(raster,s,point.x,point.y+offset,span);
  return a.filter(([r,g,b])=>r>=202&&g>=121&&r-g>=11&&g-b>=14).length;
}
function stagedActor(raster,s,p,isIwa){
  const torso=sampleWorld(raster,s,p.x,p.y-31,13);
  const costume=torso.filter(([r,g,b])=>isIwa ? r>=130&&r-g>=44&&g-b>=11 : g>=80&&g-r>=8&&g-b>=6);
  check(costume.length>=5,(isIwa?'Iwa':'Leon')+' nie jest czytelny na właściwym tle gry');
}
function sprite(w,s, opts={}){
  const c=w.document.createElement('canvas');c.width=c.height=72;
  const ctx=c.getContext('2d');ctx.setTransform(.5,0,0,.5,0,0);ctx.imageSmoothingEnabled=false;
  const actor={x:72,y:114,facing:opts.facing||0,moving:!!opts.moving,step:opts.step||0};
  const clock={...s,time:1,...opts.state};
  w.PixelActors.draw(ctx,actor,clock,clock.time,!!opts.iwa);
  const data=ctx.getImageData(0,0,c.width,c.height).data;
  let hash=2166136261, top=72,bottom=0,n=0,olive=0,rust=0;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const i=(y*c.width+x)*4;
    for(let o=0;o<4;o++)hash=Math.imul(hash^data[i+o],16777619);
    if(data[i+3]<240)continue;
    top=Math.min(y,top);bottom=Math.max(y,bottom);n++;
    const [r,g,b]=data.subarray(i,i+3);
    if(g-r>=9&&g-b>=7&&g>90)olive++;
    if(r>=135&&r-g>=49&&g-b>=14)rust++;
  }
  check(n>90,'Niewidoczny sprite: '+n+' pikseli');
  return {hash,height:bottom-top+1,foot:bottom,olive,rust};
}
function pixelActors(w,s){
  check(typeof w.PixelActors?.draw==='function','Brak własnych pikselowych sprite’ów');
  const dirs=[0,Math.PI/2,Math.PI,Math.PI*1.5];
  const still=dirs.map(facing=>sprite(w,s,{facing}));
  check(new Set(still.map(a=>a.hash)).size===4,'Sylwetka nie rozróżnia czterech kierunków');
  for(const a of still){
    check(a.height>=24&&a.height<=36&&Math.abs(a.foot-57)<=4,'Błędna skala lub kotwica stóp: '+a.height+'/'+a.foot);
  }
  const iwa=sprite(w,s,{iwa:true,facing:Math.PI/2});
  check(still[1].olive>=5&&iwa.rust>=5&&still[1].hash!==iwa.hash,'Leon i Iwa zlewają się lub stracili swoją paletę');
  for(const facing of dirs){
    const run=dirs.map(step=>sprite(w,s,{facing,step,moving:true,state:{motion:true}}));
    check(new Set(run.map(a=>a.hash)).size>=3,'Klatki marszu zamrożone lub lustrzane: '+facing);
    check(run.every(a=>Math.abs(a.foot-57)<=4),'Ślizganie stóp poza kotwicą');
    const gentle=dirs.map(step=>sprite(w,s,{facing,step,moving:true,state:{motion:false}}));
    check(new Set(gentle.map(a=>a.hash)).size===1,'Ograniczony ruch dalej animuje krok');
  }
  const bent=sprite(w,s,{state:{phase:'listen',motion:true,plantedAt:.8}});
  const up=sprite(w,s,{state:{phase:'listen',motion:true,plantedAt:-1}});
  check(bent.height<up.height-3,'Nie widać kucania przy ustawianiu znacznika');
}
function offscreenMarker(w,s){
  const target=s.phase==='meet'?s.iwa:s.marker;
  const x=(target.x-s.view.x)*s.view.zoom;
  if(x>0&&x<s.view.width)return; // on-stage marker uses the checked canvas
  const b=box(w,'waypoint',false);
  check(x<=0 ? b.x<48 : b.x>s.view.width-48,'Wskazówka patrzy na złą krawędź ekranu');
  const hud=w.document.querySelector('#pauseButton').getBoundingClientRect();
  check(b.r.bottom<hud.top||b.r.top>hud.bottom||b.r.left>hud.right||b.r.right<hud.left,'Wskazówka zasłonięta przez pauzę');
}
async function pixelRoute(kind,width,height,dpr){
  const w=await fresh(width,height,dpr), {press,walk,step}=controls(w,kind), g=w.Game;
  // The chronological route opens on the manga.
  for(const id of ['newGame','next','next']){box(w,id).el.click();step();await tick();}
  gameplay(w,width,height,kind);
  let s=g.snapshot(),frame=pixelGrid(w,s,dpr);
  spawnContrast(frame,s);pixelActors(w,s);stagedActor(frame,s,s.player,false);offscreenMarker(w,s);
  const iwaX=(s.iwa.x-s.view.x)*s.view.zoom;
  if(iwaX>=24&&iwaX<=width-24)check(amber(frame,s,s.iwa,-80,15)>=4,'Brak widocznego znacznika nad Iwą');
  walk('x',278);s=stage(w,'play','meet');
  stagedActor(pixelGrid(w,s,dpr),s,s.iwa,true);
  await press('interact','KeyE');stage(w,'dialogue','meet');
  for(let i=0;i<3;i++)await press('advance');
  s=stage(w,'play','mark');offscreenMarker(w,s);
  walk('x',455,true);walk('y',345);walk('x',735);s=stage(w,'play','mark');
  frame=pixelGrid(w,s,dpr);
  check(amber(frame,s,s.marker,-30,18)>=4,'Cel zadania zlewa się z otoczeniem');
  await press('interact','KeyE');s=stage(w,'play','listen');check(s.marked,'Znacznik nie został ustawiony');
  step(32);s=g.snapshot();frame=pixelGrid(w,s,dpr);
  check(amber(frame,s,s.marker,-13,15)>=4,'Po ustawieniu nie widać żółtego znacznika');
  step(200);stage(w,'play','reply');pixelGrid(w,g.snapshot(),dpr);
  step(240);const open=verifyPassage(w);pixelGrid(w,open,dpr);
}
async function route(kind,width,height,stopAt=''){
  const w=await fresh(width,height), g=w.Game, {press,walk,step,scrollInput,drive}=controls(w,kind);
  stage(w,'title');box(w,'newGame');box(w,'loadGame',false);box(w,'soundTitle');
  if(stopAt==='title')return;
  if(stopAt==='reader'||/^text|^bottom/.test(stopAt)){
    const texts=[];
    for(let n=1;n<=2;n++){
      box(w,n===1?'newGame':'next').el.click();step();await page(w,n);
      scrollInput();
      if(stopAt.endsWith(String(n))||stopAt==='reader'){
        texts.push(await inspectReader(w,n,stopAt));
        if(stopAt!=='reader')return;
      }
    }
    check(texts[0]!==texts[1],'Obie strony mają identyczne transkrypcje');
    box(w,'back').el.click();step();await page(w,1);
    box(w,'skip').el.click();step();gameplay(w,width,height,kind);
    return;
  }
  if(!stopAt){
    const before=g.snapshot().muted;
    await press('soundTitle','KeyM',3);
    check(g.snapshot().muted!==before,'Nie udało się wyciszyć gry');
    await press('soundTitle','KeyM',3);
    check(g.snapshot().muted===before,'Nie udało się włączyć dźwięku');
  }
  await press('newGame');await page(w,1);
  if(stopAt==='first')return;
  await press('next');await page(w,2);
  if(stopAt==='second')return;
  if(!stopAt){
    await press('back','Escape',1);await page(w,1);
    await press('next');await page(w,2);
  }
  await press('next');gameplay(w,width,height,kind);
  if(stopAt==='spawn')return;
  const spawn=g.snapshot().player;
  walk('x',278);await tick();
  check(stage(w,'play','meet').interact,'Brak interakcji przy Iwie');
  if(kind==='touch')box(w,'interact');
  if(stopAt==='meet')return;
  await press('interact','KeyE');
  const who=stage(w,'dialogue','meet').dialogue;
  check(who?.speaker&&who?.line,'Brak tekstu rozmowy');
  if(kind==='touch')box(w,'advance');
  if(stopAt==='dialogue')return;
  if(!stopAt){
    await press('pauseButton','KeyP',9);stage(w,'pause','meet');
    await press('resume','Escape',9);
    check(stage(w,'dialogue','meet').dialogue?.line===who.line,'Utracona linia dialogu przy wznowieniu');
  }
  let lines=0;
  while(g.snapshot().mode==='dialogue'&&lines++<8)await press('advance');
  check(lines>=2&&stage(w,'play','mark').objective,'Pominięta rozmowa');
  if(!stopAt||stopAt==='pause'){
    await press('pauseButton','Escape',9);
    const frozen=stage(w,'pause','mark').player;
    box(w,'resume');box(w,'replay');
    if(stopAt==='pause')return;
    g.step(120,{x:1,y:-1});
    const still=stage(w,'pause','mark').player;
    check(still.x===frozen.x&&still.y===frozen.y,'Ruch podczas pauzy');
    await press('resume','Escape',9);stage(w,'play','mark');
  }
  walk('x',455,true);walk('y',345);walk('x',735);await tick();
  check(stage(w,'play','mark').interact,'Brak interakcji przy rozwidleniu');
  if(kind==='touch')box(w,'interact');
  if(stopAt==='mark')return;
  await press('interact','KeyE');
  const ready=stage(w,'play','listen');
  check(ready.marked&&!ready.answered,'Zbyt wczesna odpowiedź');
  if(stopAt==='listen')return;
  for(let i=0;i<12&&g.snapshot().phase==='listen';i++)step(20);
  const echo=stage(w,'play','reply');
  check(echo.answered&&echo.caption,'Odpowiedź bez napisów');
  check(box(w,'caption',false).el.textContent.includes('Radio'),'Brak napisów dla niesłyszących');
  if(stopAt==='reply')return;
  step(240);await tick();
  verifyPassage(w);
  if(stopAt==='exit' || stopAt==='complete')return;
  await crossDoor(w,{press,walk,step,drive},kind);
  await press('pauseButton','Escape',9);stage(w,'pause');
  box(w,'replay').el.click();step();await tick();stage(w,'title');
  await choose(w,{press},'newGame',kind);stage(w,'confirmNew');
  await choose(w,{press},'confirmNewAccept',kind);await page(w,1);
  box(w,'skip').el.click();step();await tick();
  const replay=stage(w,'play','meet');
  check(!replay.marked&&!replay.answered&&replay.player.x===spawn.x&&replay.player.y===spawn.y,'Powtórka nie czyści stanu');
  const remote=w.performance.getEntriesByType('resource').filter(e=>e.name.startsWith('http')&&new URL(e.name).origin!==location.origin);
  check(!remote.length,'Zewnętrzne żądania: '+remote.map(e=>e.name).join());
  return lines;
}
async function run(stopAt=''){
  log.className='';log.textContent='';
  const buttons=[...document.querySelectorAll('button,select')];
  for(const b of buttons)b.disabled=true;
  let error=0;
  try{
    const options=stopAt==='reader'?[...preset.options,{value:'844,390,pad'},{value:'667,375,key'}]:stopAt?[preset]:[...preset.options];
    for(const o of options){
      const [x,y,kind]=o.value.split(','),label=x+'×'+y+' '+kind;
      try{
        const n=await route(kind,Number(x),Number(y),stopAt);
        add('✓ '+label+' · '+(stopAt||('2 strony · '+n+' kwestie · pauza · sygnał · krok przez śluzę · powtórka · pominięcie')));
      }catch(e){++error;add('BŁĄD '+label+': '+e.stack);}
    }
    log.className=error?'fail':'pass';add(error?('Błędy: '+error):'GOTOWE');
  }finally{for(const b of buttons)b.disabled=false;layout();}
}

async function runPixel(){
  log.className='';log.textContent='';
  const buttons=[...document.querySelectorAll('button,select')];
  buttons.forEach(b=>b.disabled=true);
  const cases=[['touch',390,844,1],['touch',390,844,2],['touch',320,568,3],
    ['touch',844,390,2],['pad',1280,720,1],['key',1280,720,2],['key',1920,1080,1.25]];
  let failures=0;
  try{
    for(const [kind,x,y,dpr] of cases){
      const label=`${x}×${y} ${kind} DPR ${dpr}`;
      try{await pixelRoute(kind,x,y,dpr);add('✓ '+label+' · siatka · 4 kierunki · klatki · wskazówka · sygnał');}
      catch(e){failures++;add('BŁĄD '+label+': '+e.stack);}
    }
    log.className=failures?'fail':'pass';add(failures?'Błędy: '+failures:'GOTOWE');
  }finally{buttons.forEach(b=>b.disabled=false);layout();}
}

const combatGap=(s,e)=>Math.hypot(e.x-s.player.x,e.y-s.player.y);
function bestTarget(s){
  return [...s.combat.enemies].filter(e=>e.hp>0).sort((a,b)=>combatGap(s,a)-combatGap(s,b))[0];
}
function lateThreat(s){
  return s.combat.enemies.find(e=>{
    const remaining=e.phaseDuration-e.phaseAge;
    const angle=Math.atan2(s.player.y-e.y,s.player.x-e.x)-e.angle;
    return e.state==='windup'&&remaining>=.045&&remaining<=.125&&combatGap(s,e)<e.reach-2&&Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.24;
  });
}
async function choose(w,c,id,kind){
  box(w,id);
  if(kind!=='touch'){
    for(let i=0;i<6&&w.document.activeElement?.id!==id;i++)await c.press(id,'ArrowDown',13);
    check(w.document.activeElement?.id===id,'Nie można wybrać #'+id+' kierunkami');
  }
  return c.press(id);
}
async function toIwa(w,c){
  c.walk('x',278);
  await c.press('interact','KeyE');stage(w,'dialogue','meet');
  for(let i=0;i<3;i++)await c.press('advance');
  stage(w,'play','mark');
}
function verifyPassage(w){
  const s=stage(w,'play','exit');
  check(s.marked&&s.answered&&!s.combat,'Po odpowiedzi nie ma swobodnego korytarza');
  check(s.exit&&Number.isFinite(s.exit.x)&&Number.isFinite(s.exit.y),'Brak celu w świecie przy śluzie');
  check(/śluz/i.test(s.objective)&&/śluz/i.test(w.document.querySelector('#objective').textContent),
    'Cel nie wskazuje śluzy');
  for(const id of ['fightComplete','returnTitle','complete','interact'])
    check(!visible(w,w.document.getElementById(id)),'Ekran lub przycisk '+id+' wciąż zatrzymuje grę');
  return s;
}
async function toSignal(w,c){
  c.walk('x',455,true);c.walk('y',345);c.walk('x',735);
  await c.press('interact','KeyE');stage(w,'play','listen');
  c.step(345);verifyPassage(w);
}
async function crossDoor(w,c,kind){
  const origin=verifyPassage(w);
  c.step(210);verifyPassage(w);
  if(kind==='key' || kind==='pad')await c.press('obsoleteSwitch');
  else {
    check(box(w,'joystick').r.height>=44,'Po sygnale nie można poruszać się drążkiem');
    w.Game.step(1,{accept:true});
    w.Game.step(1,{});
  }
  const manual=verifyPassage(w);
  check(manual.player.x===origin.player.x&&manual.player.y===origin.player.y,
    'Przejście ruszyło po Enter/A, zamiast po przekroczeniu śluzy');
  c.walk('y',origin.exit.y);
  // Cross the opened blocker while we are demonstrably still in the corridor.
  c.walk('x',Math.min(origin.exit.x-45,985));
  const near=verifyPassage(w);
  check(near.player.x>=925&&near.player.x>origin.player.x+115,
    'Gracz nie przeszedł pieszo przez wcześniejszą blokadę');
  let steps=0;
  while(w.Game.snapshot().mode==='play'&&steps++<95)c.drive(1,0,1);
  const s=stage(w,'arena');
  check(s.combat.from==='signal'&&s.combat.tutorial?.step==='move','Arena nie zaczęła się normalnie po przekroczeniu śluzy');
  checkpoint('arena',false);
  return s;
}
async function goArena(w,inputs,kind){
  // No title shortcut. A genuine New game and story interactions lead here.
  await inputs.press('newGame');stage(w,'comic');
  await inputs.press('next');await inputs.press('next');stage(w,'play','meet');
  await toIwa(w,inputs);await toSignal(w,inputs);
  const s=await crossDoor(w,inputs,kind);
  check(s.combat.total===2&&s.combat.kills===0&&s.combat.hp===s.combat.maxHp,'Brak dwóch zdrowych przeciwników lub Leon już jest ranny');
  const h=box(w,'health',false).el;
  check(Number(h.getAttribute('aria-valuenow'))===s.combat.hp,'Pasek HP nie opisuje stanu gry');
  box(w,'enemyCount',false);box(w,'pauseButton');
  if(w.Input.device==='touch')for(const id of ['joystick','attackButton','dashButton'])box(w,id);
  return s;
}
async function combatRoute(kind,width,height,stopAt=''){
  const w=await fresh(width,height),c=controls(w,kind),g=w.Game;
  let spawn=await goArena(w,c,kind),s=spawn;
  if(stopAt==='entry')return;
  if(spawn.combat.tutorial){
    await c.press('skipTutorial','KeyT',3);
    spawn=stage(w,'arena');s=spawn;
    check(spawn.combat.tutorial===null,'Nie da się pominąć samouczka');
  }
  if(!stopAt){
    c.drive(1,0,5);s=c.drive(0,-1,5);
    check(s.player.x>spawn.player.x+4&&s.player.y<spawn.player.y-4,'Ruch z góry nie działa w obu osiach');
    const ordinary=c.battleTap('dash');
    check(ordinary.combat.dash&&ordinary.combat.invulnerable&&!ordinary.combat.counter,'Nie działa zwykły unik lub każdy unik jest perfekcyjny');
    await c.press('pauseButton','Escape',9);stage(w,'pause');
    await c.press('resume','Escape',9);stage(w,'arena');
    for(let i=0;i<60&&g.snapshot().mode==='arena';i++)c.step(30);
    s=stage(w,'dead');check(s.combat.hp===0,'Przegrana nie wynika z walki');
    box(w,'retry');
    await c.press('retry');s=stage(w,'arena');
    check(s.combat.hp===spawn.combat.hp&&s.combat.kills===0,'Ponowienie nie resetuje walki');
  }
  let threat;
  for(let i=0;i<320&&!(threat=lateThreat(g.snapshot()));i++)c.step();
  check(threat,'Brak przygotowania zamachu przeciwnika');
  if(stopAt==='warning')return;
  c.aimAt(g.snapshot(),threat);
  const p=c.battleTap('dash');check(p.combat.counter>0,'Perfekcyjny unik nie uruchamia kontry');
  check(visible(w,w.document.getElementById('counterCue')),'Brak czytelnej podpowiedzi kontry');
  c.step(13);
  const now=g.snapshot(),wolf=now.combat.enemies.find(e=>e.id===threat.id);
  c.aimAt(now,wolf);c.battleTap('attack');
  const counter=c.step(14).combat;
  check(counter.enemies.find(e=>e.id===wolf.id).hp<wolf.hp&&counter.counter===0,'Kontra nie zużywa szansy lub nie trafia');
  if(stopAt==='counter')return;
  let attackCount=1,once=false;
  for(let i=0;i<820&&g.snapshot().mode==='arena';i++){
    s=g.snapshot();if(s.combat.kills===1)once=true;
    const target=bestTarget(s);
    if(!target){c.step(12);continue;}
    const gap=combatGap(s,target)||1;
    if(gap>43)c.drive((target.x-s.player.x)/gap,(target.y-s.player.y)/gap,3);
    else if(!s.combat.attack){c.aimAt(s,target);c.battleTap('attack');c.step(2);attackCount++;}
    else c.step(2);
  }
  s=stage(w,'victory');check(once&&s.combat.kills===2&&attackCount>=2,'Finał nie odzwierciedla dwóch osobnych trafionych celów');
  await c.press('chapterMenu','Escape',1);stage(w,'title');
  const [loaded]=await reloadSlot(kind,width,height);
  const result=stage(loaded,'victory');
  check(result.combat.kills===2 && !result.combat.tutorial,'Zapis zwycięstwa cofnął wynik walki');
}
async function runCombat(stopAt=''){
  log.className='';log.textContent='';
  const buttons=[...document.querySelectorAll('button,select')];buttons.forEach(b=>b.disabled=true);
  let failures=0;
  try{
    const [pW,pH,pK]=preset.value.split(',');
    const cases=stopAt?[[pK,Number(pW),Number(pH)]]:[['touch',320,568],['touch',390,844],['touch',844,390],['key',1280,720],['pad',1280,720]];
    for(const [kind,x,y] of cases){
      const label=`${x}×${y} ${kind}`;
      try{await combatRoute(kind,x,y,stopAt);add('✓ '+label+' · '+(stopAt||'2 osie · cięcie · śmierć · ponów · perfekcyjny unik · kontra · zwycięstwo'));}
      catch(e){failures++;add('BŁĄD '+label+': '+e.stack);}
    }
    log.className=failures?'fail':'pass';add(failures?'Błędy: '+failures:'GOTOWE');
  }finally{buttons.forEach(b=>b.disabled=false);layout();}
}
function tutorialCue(w,kind,lesson){
  const target={move:'joystick',attack:'attackButton',dash:'dashButton'}[lesson];
  const byId=id=>w.document.getElementById(id), panel=byId('tutorialPanel');
  check(panel.dataset.lesson===lesson,'Nie zmienił się krok strzałki: '+lesson);
  if(kind==='touch'){
    const arrow=box(w,'tutorialPointer',false), actual=box(w,target);
    check(arrow.el.dataset.for===target&&actual.el.classList.contains('tutorial-target'),
      'Strzałka nie wskazuje prawdziwej kontrolki '+target);
    check(Math.abs(arrow.x-actual.x)<3&&arrow.r.bottom<actual.r.top+1,
      'Strzałka jest przesunięta i nie wskazuje środka '+target);
    check(!visible(w,byId('tutorialDemo')),'Demo klawiszy zostało na dotyku');
  } else {
    const hint=box(w,'tutorialDemo',false), glyphs={key:{move:'WASD',attack:'JLPM',dash:'SPACJA'},
      pad:{move:'LEWY DRĄŻEKKRZYŻAK',attack:'X',dash:'A'}};
    check(byId('tutorialCaps').textContent.startsWith(glyphs[kind][lesson]),'Niewłaściwa seria klawiszy tutoriala');
    check(!visible(w,byId('tutorialPointer')),'Strzałka do dotyku została na padzie/klawiaturze');
    check(hint.r.height>=15,'Brak czytelnego przykładu tych klawiszy');
  }
  const visibleArrow=kind==='touch'?byId('tutorialPointer').querySelector('svg'):byId('tutorialDemo').querySelector('svg');
  const anim=w.getComputedStyle(visibleArrow).animationName;
  check(w.matchMedia('(prefers-reduced-motion: reduce)').matches ? anim==='none' : anim.startsWith('tutorial-'),
    'Animacja nie odpowiada ustawieniu ograniczania ruchu');
}
async function tutorialRoute(kind,w,h,story=false,skip=false){
  let pageWindow;
  if(story){
    await route(kind,w,h,'exit');
    pageWindow=frame.contentWindow;
  }else pageWindow=await fresh(w,h);
  const c=controls(pageWindow,kind),g=pageWindow.Game;
  if(story)await crossDoor(pageWindow,c,kind);else await goArena(pageWindow,c,kind);
  let s=stage(pageWindow,'arena');
  const tutorial=s.combat.tutorial;
  check(tutorial?.step==='move','Pierwsza lekcja ruchu nie pojawiła się');
  tutorialCue(pageWindow,kind,'move');
  const panel=box(pageWindow,'tutorialPanel',false);
  const button=box(pageWindow,'skipTutorial');
  check(button.r.height>=44,'Pomiń ma za mały obszar dotyku');
  const [x,y]=[(s.player.x-s.view.x)*s.view.zoom,(s.player.y-64-s.view.y)*s.view.zoom];
  check(panel.r.right<x||panel.r.left>x||panel.r.bottom<y,'Podpowiedź zasłania Leona');
  const label=selector=>pageWindow.document.querySelector(selector).textContent;
  const hints={touch:/[Dd]rążek/,pad:/Lewy drążek/,key:/WASD/};
  const moveStart=label('#tutorialKeys');
  check(hints[kind].test(moveStart),'Nieprawidłowa podpowiedź urządzenia: '+moveStart);
  if(skip){
    await c.press('skipTutorial','KeyT',3);
    check(!g.snapshot().combat.tutorial,'Nie działa Pomiń');
  }else{
    const before=s.combat.enemies[0].x;
    c.step(120);check(g.snapshot().combat.enemies[0].x===before,'Ogary nie czekają na ćwiczenie');
    c.drive(1,0,20);
    s=g.snapshot();check(s.combat.tutorial?.step==='attack','Ruch nie zaliczył lekcji');
    check(/Cięcie|J albo|X\./.test(label('#tutorialKeys')),'Brak instrukcji ciosu');
    tutorialCue(pageWindow,kind,'attack');
    c.battleTap('attack');c.step(10);
    s=g.snapshot();check(s.combat.tutorial?.step==='dash','Cios nie zaliczył lekcji');
    check(/Unik|Spacja|A\./.test(label('#tutorialKeys')),'Brak instrukcji uniku');
    tutorialCue(pageWindow,kind,'dash');
    c.battleTap('dash');c.step(16);
    s=g.snapshot();check(s.combat.tutorial===null,'Unik nie zakończył szkolenia');
  }
  check(!visible(pageWindow,pageWindow.document.getElementById('tutorialPanel')),'Samouczek zostaje nad walką');
  checkpoint('arena',true);
  s=g.step(2300);check(s.mode==='dead','Po samouczku nie zaczyna się właściwa walka');
  await c.press('retry');s=stage(pageWindow,'arena');
  check(s.combat.tutorial===null&&s.combat.hp===54,'Nauka powtarza się po śmierci');
  check(s.view.heroScreenRatio===(w<520&&w<h?.117:.1125),'Nieprawidłowe oddalenie areny');
}
async function runTutorial(){
  log.className='';log.textContent='';
  const buttons=[...document.querySelectorAll('button,select')];buttons.forEach(b=>b.disabled=true);
  let failures=0;
  try{
    for(const [kind,w,h,story,skip] of [
      ['touch',320,568,false,false], ['touch',844,390,false,true], ['pad',1280,720,false,false],
      ['key',1280,720,false,false], ['touch',390,844,true,false], ['pad',1280,720,false,true], ['key',667,375,false,true]]){
      const label=w+'×'+h+' '+kind+(story?' · przez mangę':'')+(skip?' · pomiń':' · trzy zadania');
      try{await tutorialRoute(kind,w,h,story,skip);add('✓ '+label+' · bez powtórki po śmierci');}
      catch(e){failures++;add('BŁĄD '+label+': '+e.stack);}
    }
    log.className=failures?'fail':'pass';add(failures?'Błędy: '+failures:'GOTOWE');
  }finally{buttons.forEach(b=>b.disabled=false);layout();}
}

function checkpoint(where,trained){
  const raw=localStorage.getItem(SAVE_KEY);
  check(raw,'Brak zapisu po etapie '+where);
  const record=JSON.parse(raw);
  check(record.v===1&&record.stage===where,'Błędny punkt zapisu: '+record.stage+' zamiast '+where);
  if(trained!==undefined)check(record.trained===trained,'Zapis pomylił ukończenie szkolenia');
  return raw;
}
async function reloadSlot(kind,width,height){
  const before=localStorage.getItem(SAVE_KEY);
  check(before,'Próba wczytania bez zapisu');
  // Navigating the iframe creates an entirely new game realm, not just the title.
  const w=await fresh(width,height,undefined,true),c=controls(w,kind);
  stage(w,'title');box(w,'loadGame');
  check(localStorage.getItem(SAVE_KEY)===before,'Sam start aplikacji nadpisał zapis');
  await choose(w,c,'loadGame',kind);
  return [w,c];
}
function animatedTitle(w,c){
  const relevant=[...w.document.querySelectorAll('h1, .menuDeck, .titleChoice, .menuDevice')];
  const name=w.document.querySelector('h1').textContent.replace(/[\s\u00a0]+/g,' ').trim();
  check(/^Never[-‑]Ending Leveling$/i.test(name)&&/Never[-‑]Ending Leveling/i.test(w.document.title),
    'Przy tytule została stara nazwa albo błędna pisownia: '+name);
  const reduced=w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const menuMotion=relevant.flatMap(el=>el.getAnimations({subtree:true})).filter(a=>{
    const timing=a.effect?.getTiming?.();
    return timing?.duration>0 && timing?.iterations>0;
  });
  check(reduced?menuMotion.length===0:menuMotion.length>0,
    reduced?'Panel menu nadal się animuje w ograniczonym ruchu':'Nie znaleziono animacji panelu lub przycisków menu');
  const board=box(w,'game',false).el;
  const sample=w.document.createElement('canvas');
  sample.width=160;sample.height=96;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  function sampleFrame(){
    ctx.drawImage(board,0,0,160,96);
    const a=ctx.getImageData(0,0,160,96);
    return new Uint32Array(a.data.buffer);
  }
  const before=sampleFrame();
  check(new Set(before).size>35,'Menu nie zawiera widocznej sceny');
  c.step(95);
  const after=sampleFrame();
  const changed=after.reduce((n,v,i)=>n+(before[i]!==v),0);
  check(reduced?changed===0:changed>3,reduced?'Tło animuje się w ograniczonym ruchu':'Brak animacji tła');
  check(!w.Game.snapshot().combat && !w.Game.snapshot().marked,'Tytuł zmienia postęp gry');
}
async function menuRoute(kind,width,height){
  let w=await fresh(width,height),c=controls(w,kind);
  const empty=stage(w,'title');
  const load=box(w,'loadGame',false).el;
  check(load.disabled&&!empty.save.available,'Wczytywanie bez zapisu jest aktywne');
  check(!visible(w,w.document.getElementById('menuTutorial'))&&!visible(w,w.document.getElementById('skipTitle')),
    'W menu nadal jest osobny samouczek lub skrót walki');
  for(const id of ['newGame','loadGame','soundTitle']){
    check(box(w,id,id!=='loadGame').r.height>=44,'Za mała kontrolka menu '+id);
  }
  load.click();c.step();stage(w,'title');
  animatedTitle(w,c);
  if(kind!=='touch'){
    w.document.getElementById('newGame').focus({preventScroll:true});
    await c.press('soundTitle','ArrowDown',13);
    check(w.document.activeElement?.id==='soundTitle','Nawigacja utknęła na pustym slocie');
    await c.press('newGame','ArrowUp',12);
    check(w.document.activeElement?.id==='newGame','Nie można wrócić do nowej gry');
  }
  await c.press('newGame');await page(w,1);checkpoint('comic1');
  await c.press('next');await page(w,2);checkpoint('comic2');
  [w,c]=await reloadSlot(kind,width,height);await page(w,2);
  await c.press('next');stage(w,'play','meet');checkpoint('entrance');
  await toIwa(w,c);
  const fork=checkpoint('fork');
  w=await fresh(width,height,undefined,true);c=controls(w,kind);
  await choose(w,c,'newGame',kind);stage(w,'confirmNew');
  check(localStorage.getItem(SAVE_KEY)===fork,'Pierwszy klik w Nową grę stracił bieżący zapis');
  box(w,'confirmNewAccept');box(w,'confirmNewCancel');
  if(kind!=='touch')check(w.document.activeElement?.id==='confirmNewCancel','Domyślna odpowiedź nadpisuje zapis');
  await c.press('confirmNewCancel');stage(w,'title');
  check(localStorage.getItem(SAVE_KEY)===fork,'Anulowanie usunęło postęp');
  [w,c]=await reloadSlot(kind,width,height);stage(w,'play','mark');
  await toSignal(w,c);checkpoint('signal');
  [w,c]=await reloadSlot(kind,width,height);
  verifyPassage(w);
  await crossDoor(w,c,kind);
  await c.press('skipTutorial','KeyT',3);checkpoint('arena',true);
  [w,c]=await reloadSlot(kind,width,height);
  const before=stage(w,'arena').combat;
  check(!before.tutorial&&before.hp===before.maxHp&&before.kills===0,'Wczytanie nie daje uczciwego początku walki po lekcji');
  await c.press('pauseButton','Escape',9);
  await choose(w,c,'replay',kind);stage(w,'title');
  await choose(w,c,'newGame',kind);stage(w,'confirmNew');
  await choose(w,c,'confirmNewAccept',kind);await page(w,1);
  checkpoint('comic1',false);
}
async function testPassage(){
  log.className='';log.textContent='';
  const buttons=[...document.querySelectorAll('button,select')];
  buttons.forEach(b=>b.disabled=true);
  let failures=0;
  try{
    for(const [kind,width,height] of [['touch',320,568],['touch',844,390],['key',1280,720],['pad',1280,720]]){
      const tag=width+'×'+height+' '+kind;
      try{
        await fresh(width,height); // Clears the disposable slot, not player storage.
        const v6='{"v":1,"stage":"signal","trained":false}';
        localStorage.setItem(SAVE_KEY,v6);
        let [w,c]=await reloadSlot(kind,width,height);
        verifyPassage(w);
        check(localStorage.getItem(SAVE_KEY)===v6,'Samo wczytanie uszkadza istniejący punkt v6');
        await crossDoor(w,c,kind);
        [w,c]=await reloadSlot(kind,width,height);
        check(stage(w,'arena').combat.tutorial?.step==='move','Zapis przejścia nie zapamiętał nowej lokacji');
        await c.press('skipTutorial','KeyT',3);
        [w,c]=await reloadSlot(kind,width,height);
        check(!stage(w,'arena').combat.tutorial,'Zapis przejścia przywrócił pominiętą lekcję');
        add('✓ '+tag+' · zgodny zapis v6 · bez automatycznego przejścia · ręczne kroki · zapis nowej lokacji');
      }catch(e){failures++;add('BŁĄD '+tag+': '+e.stack);}
    }
    log.className=failures?'fail':'pass';add(failures?'Błędy: '+failures:'GOTOWE');
  }finally{buttons.forEach(b=>b.disabled=false);layout();}
}
async function testMenu(){
  log.className='';log.textContent='';
  const controlsOnPage=[...document.querySelectorAll('button,select')];controlsOnPage.forEach(b=>b.disabled=true);
  let errors=0;
  try{
    for(const [kind,width,height] of [['touch',320,568],['touch',844,390],['key',1280,720],['pad',1280,720]]){
      const tag=width+'×'+height+' '+kind;
      try{
        await menuRoute(kind,width,height);
        add('✓ '+tag+' · animacja · puste wczytanie · druga plansza · rozwidlenie · anuluj · sygnał · arena · nadpisz');
      }catch(e){errors++;add('BŁĄD '+tag+': '+e.stack);}
    }
    log.className=errors?'fail':'pass';add(errors?'Błędy: '+errors:'GOTOWE');
  }finally{controlsOnPage.forEach(b=>b.disabled=false);layout();}
}
document.querySelector('#menuCheck').onclick=testMenu;
document.querySelector('#passageCheck').onclick=testPassage;
document.querySelector('#tutorial').onclick=runTutorial;
document.querySelector('#run').onclick=()=>run();
document.querySelector('#read').onclick=()=>run('reader');
document.querySelector('#pixel').onclick=runPixel;
document.querySelector('#fight').onclick=()=>runCombat();
for(const b of document.querySelectorAll('[data-stage]'))b.onclick=()=>run(b.dataset.stage);
for(const b of document.querySelectorAll('[data-fight-stage]'))b.onclick=()=>runCombat(b.dataset.fightStage);
