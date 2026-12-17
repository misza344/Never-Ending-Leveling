/*
 * Untimed logic tests, deliberately isolated from rendering and controls.
 * Device input, fonts, actual artwork and DOM hit areas are checked in Chrome
 * through playtest.html. No direct state writes: all testing uses player actions.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const dist=path.resolve(__dirname,'../dist');
const read=f=>fs.readFileSync(path.join(dist,f),'utf8');

function start({width=1280,height=720,dpr=1,motion=false,qa=true,withAudio=false}={}){
  const events={},audio=[],queuedFrames=[];
  let liveInput={},stamp=1;
  const on=(what,fn)=>{(events[what]??=[]).push(fn)};
  const emit=(what,extra={})=>{for(const fn of events[what]||[])fn({type:what,...extra})};
  const noop=()=>{};
  const ctx=new Proxy({}, {get:(t,p)=>t[p]??noop});
  const canvas={style:{},getContext:()=>ctx,getBoundingClientRect:()=>({width,height,left:0,top:0})};
  const doc={getElementById:()=>canvas,querySelector:()=>canvas,hidden:false,visibilityState:'visible',addEventListener:on,
    documentElement:{clientWidth:width,clientHeight:height,dataset:{}}};
  const sandbox={document:doc,innerWidth:width,innerHeight:height,devicePixelRatio:dpr,
    console,URLSearchParams,Math,performance,location:{search:qa?'?qa':''},localStorage:{getItem:()=>null,setItem:noop},
    matchMedia:()=>({matches:motion,addEventListener:on}),addEventListener:on,
    Input:{read:()=>liveInput,reset:noop,clear:noop},UI:{render:noop},Scene:{draw:noop},Art:{draw:noop},
    requestAnimationFrame:fn=>queuedFrames.push(fn),cancelAnimationFrame:noop,Image:class{}};
  if(withAudio){
    let armed=false,mix={};
    sandbox.GameAudio={create:()=>({
      configure(state){mix=state;},
      unlock(){armed=true;},
      play(kind){if(armed&&!mix.muted&&!mix.paused)audio.push(kind);}
    })};
  }
  sandbox.window=sandbox;
  vm.runInNewContext(read('game.js'),sandbox,{filename:'game.js'});
  if(withAudio)emit('pointerdown',{isTrusted:true});
  const g=sandbox.Game;
  assert.ok(g,'No public Game object');
  const snap=()=>g.snapshot();
  const act=key=>{g.action(key);return snap()};
  const step=(n,input={})=>{g.step(n,input);return snap()};
  const walk=(axis,dest)=>{
    let curr=snap().player[axis],dir=Math.sign(dest-curr);
    for(let i=0;i<800&&Math.abs(curr-dest)>3;i++){
      const after=step(1,{[axis]:dir}).player[axis];
      assert.ok(Math.abs(after-curr)>.001,'Blocked '+axis+' at '+curr+' en route to '+dest);
      curr=after;
    }
    assert.ok(Math.abs(curr-dest)<=3,'Destination out of reach, '+axis+'='+dest);
    step(1);
  };
  function raf(elapsed,input={}){
    liveInput=input;assert.equal(queuedFrames.length,1,'Expected one animation callback');
    queuedFrames.shift()(stamp+=elapsed);
    return snap();
  }
  return {g,snap,act,step,walk,emit,doc,audio,raf};
}
function atIwa(f){
  f.act('start');f.act('next');f.act('next');f.walk('x',278);
  assert.match(f.snap().interact,/Iw|[Rr]ozm|[Pp]orozm/);
  const a=f.act('interact');assert.equal(a.mode,'dialogue');assert.equal(a.dialogue.index,0);assert.equal(a.dialogue.total,3);
}
function skipManga(f){
  assert.equal(f.act('start').mode,'comic');return f.act('skip');
}
function toFork(f){
  f.walk('x',455);f.walk('y',345);f.walk('x',735);
}
function ready(f){
  atIwa(f);
  for(let i=0;i<3;i++){assert.equal(f.snap().dialogue.index,i);f.act('next')}
  assert.equal(f.snap().mode,'play');assert.equal(f.snap().phase,'mark');
  toFork(f);
  assert.match(f.snap().interact,/znacz/i);
  const placed=f.act('interact');assert.equal(placed.phase,'listen');assert.equal(placed.marked,true);
}
test('Opening route is unhurried; only the chosen manga can be skipped to the narrative',()=>{
  const f=start();
  assert.equal(f.snap().mode,'title');assert.equal(f.act('start').comicPage,0);
  assert.equal(f.step(3600).mode,'comic');assert.equal(f.snap().comicPage,0);
  assert.equal(f.act('next').comicPage,1);
  assert.equal(f.step(3600).comicPage,1);
  assert.equal(f.act('back').comicPage,0);assert.equal(f.act('back').mode,'title');
  assert.equal(f.act('skip').mode,'title');
  for(const n of [1,2]){
    f.act('start');if(n===2)f.act('next');
    const s=f.act('skip');
    assert.equal(s.mode,'play');assert.equal(s.phase,'meet');assert.ok(!s.interact&&!s.marked&&!s.answered);
    f.act('pause');f.act('replay');assert.equal(f.snap().mode,'title');
  }
});
test('Walking to the fork before meeting Iwa cannot place a marker or softlock the route',()=>{
  const f=start();skipManga(f);toFork(f);
  for(let i=0;i<4;i++)f.act('interact');f.step(3600);
  const s=f.snap();assert.equal(s.phase,'meet');assert.equal(s.mode,'play');assert.ok(!s.marked&&!s.answered);
  f.walk('x',455);f.walk('y',476);f.walk('x',278);
  assert.equal(f.act('interact').mode,'dialogue');
});
test('Dialogue pauses on its actual line; walking, waiting or tab invisibility cannot lose it',()=>{
  const f=start();atIwa(f);const line=f.act('next');
  assert.equal(f.act('pause').mode,'pause');f.step(600,{x:1,y:1});const resumed=f.act('resume');
  assert.equal(resumed.mode,'dialogue');assert.deepEqual(resumed.dialogue,line.dialogue);
  f.step(3600,{x:1});assert.equal(f.snap().player.x,line.player.x);assert.deepEqual(f.snap().dialogue,line.dialogue);
  f.doc.hidden=true;f.doc.visibilityState='hidden';f.emit('visibilitychange');
  assert.equal(f.snap().mode,'pause');
  f.doc.hidden=false;f.doc.visibilityState='visible';f.emit('visibilitychange');
  assert.deepEqual(f.act('resume').dialogue,line.dialogue);
});
test('Signal is one-shot; pause, repeated button presses, ending, then a clean replay',()=>{
  const f=start();ready(f);f.step(45);f.act('pause');f.step(600);
  assert.equal(f.snap().mode,'pause');assert.equal(f.snap().phase,'listen');
  f.act('resume');for(let i=0;i<50;i++)f.act('interact');
  assert.equal(f.snap().phase,'listen');assert.equal(f.snap().answered,false);
  const heard=f.step(140);assert.equal(heard.phase,'reply');assert.ok(heard.answered&&heard.marked&&heard.caption);
  for(let i=0;i<80;i++)f.act('interact');assert.equal(f.snap().mode,'play');
  f.act('pause');f.step(600);assert.equal(f.snap().phase,'reply');assert.equal(f.snap().mode,'pause');
  f.act('resume');assert.equal(f.step(240).phase,'exit');
  assert.equal(f.act('replay').mode,'title');const s=skipManga(f);
  assert.equal(s.phase,'meet');assert.ok(!s.marked&&!s.answered);assert.equal(s.player.x,146);assert.equal(s.player.y,476);
});
test('Pixel art keeps the geography and narrative beats of the released opening',()=>{
  const f=start();atIwa(f);
  const read=[];
  for(let i=0;i<3;i++){
    const {speaker,line}=f.snap().dialogue;
    read.push([speaker,line]);f.act('next');
  }
  assert.deepEqual(read,[
    ['Iwa','Prawa dłoń znowu ci drży. Oprzyj sprzęt o biodro, nie ciągnij go ręką.'],
    ['Leon','Pola zapytała, czy ktokolwiek jeszcze szuka jej mamy. Nie wiedziałem, co odpowiedzieć.'],
    ['Iwa','Dzisiaj szukamy my. Postaw znacznik przy rozwidleniu i poczekaj. Głębiej nie idziemy.'],
  ]);
  const {iwa,marker,radio,blockers}=f.snap();
  assert.deepEqual([iwa.x,iwa.y,marker.x,marker.y,radio.x,radio.y],[312,446,768,345,1075,272]);
  assert.equal(blockers.length,1);assert.equal(blockers[0].x,825);
  toFork(f);f.act('interact');const s=f.step(410);
  assert.equal(s.mode,'play');assert.equal(s.phase,'exit');
  assert.equal(s.caption,'Odpowiedź przyszła zza rozwidlenia. Leon nie mógł powiedzieć, czy to człowiek.');
});
test('Listening holds the shot for all devices, not just touch where the stick disappears',()=>{
  const f=start();ready(f);const anchor=f.snap().player;
  for(const n of [150,130]){
    const s=f.step(n,{x:-1,y:.3});
    assert.equal(s.player.x,anchor.x);assert.equal(s.player.y,anchor.y);assert.equal(s.player.facing,anchor.facing);
  }
  assert.equal(f.step(35).phase,'exit');
});
test('Walls, endpoints and blocked east exit cannot be crossed with prolonged movement',()=>{
  const f=start();skipManga(f);
  const west=f.step(1200,{x:-1});assert.ok(west.player.x>=72&&west.player.x<130);
  const south=f.step(1200,{y:1});assert.ok(south.player.y<=566&&south.player.y>500);
  const north=f.step(1200,{y:-1});assert.ok(north.player.y>=370&&north.player.y<466);
  f.walk('y',476);toFork(f);
  const east=f.step(1200,{x:1});assert.ok(east.player.x>768&&east.player.x<855,'Walked beyond the fork boundary: '+east.player.x);
  f.walk('x',735);f.walk('x',455);f.walk('y',476);f.walk('x',278);
  assert.equal(f.act('interact').mode,'dialogue');
});
test('Diagonal velocity does not exceed full stick; no drift or automatic progression at rest',()=>{
  const f=start(), f2=start();
  const a=skipManga(f).player,b=skipManga(f2).player;
  const n=f.step(24,{x:1}).player,d=f2.step(24,{x:1,y:1}).player;
  assert.ok(n.x>a.x);assert.ok(d.x>b.x&&d.y>b.y);
  assert.ok(Math.hypot(d.x-b.x,d.y-b.y)<=n.x-a.x+.01);
  const frozen=f.step(3600);
  assert.equal(frozen.player.x,n.x);assert.equal(frozen.phase,'meet');
});
test('Camera uses CSS viewport at multiple aspect ratios; close hero, complete route including reduced motion',()=>{
  for(const [width,height,dpr] of [[320,568,2],[390,844,3],[844,390,3],[1280,720,1],[1920,1080,1.25]]){
    const f=start({width,height,dpr,motion:true});ready(f);
    const v=f.snap().view;
    assert.equal(v.width,width);assert.equal(v.height,height);assert.ok(v.heroScreenRatio>=.12&&v.heroScreenRatio<=.14,'Apparent ratio '+v.heroScreenRatio);
    assert.ok(v.zoom>0&&Number.isFinite(v.zoom));assert.equal(f.step(480).phase,'exit');
  }
});
test('Audio events: two short, one long, with text fallback in muted mode',()=>{
  const f=start({withAudio:true});ready(f);
  const before=f.audio.length;
  const times=[];
  for(let frame=1;frame<=245;frame++){
    f.step(1);
    if(f.audio.length>before+times.length)times.push(frame);
  }
  assert.equal(f.snap().phase,'reply');assert.match(f.snap().caption,/dwa.+jeden/i);
  assert.deepEqual(f.audio.slice(before),['signal1','signal2','signal3']);
  assert.equal(times[0],168);
  assert.ok(times[1]-times[0]>=12&&times[1]-times[0]<=13);
  assert.ok(times[2]-times[0]>=42&&times[2]-times[0]<=43);
  const quiet=start({withAudio:true});quiet.act('mute');ready(quiet);
  quiet.step(245);assert.equal(quiet.snap().phase,'reply');
  assert.equal(quiet.audio.length,0);assert.equal(quiet.snap().caption,f.snap().caption);
  assert.equal(quiet.step(200).phase,'exit');
});
test('Pausing and muting the radio between impulses defers or silences later sounds',()=>{
  const f=start({withAudio:true});ready(f);
  const before=f.audio.length;
  f.step(170);
  assert.equal(f.snap().phase,'reply');assert.equal(f.audio.length,before+1);
  f.act('pause');f.step(360);
  assert.equal(f.audio.length,before+1);
  f.act('resume');f.step(20);
  assert.equal(f.audio.length,before+2);
  f.act('mute');f.step(60);
  assert.equal(f.audio.length,before+2);assert.equal(f.snap().phase,'reply');
});
test('Public profile does not expose the manual test clock',()=>{
  const f=start({qa:false});assert.equal(typeof f.g.step,'undefined');
  assert.equal(skipManga(f).mode,'play');
});
test('Public animation clock: a single-frame tap at high refresh rate is remembered exactly once',()=>{
  for(const hz of [30,60,90,120,144]){
    const f=start({qa:false});
    const render=(i={})=>f.raf(1000/hz,i);
    const pulse=i=>{render(i);for(let n=0;n<6;n++)render();return f.snap()};
    render();assert.equal(f.act('start').mode,'comic');assert.equal(f.snap().comicPage,0);
    assert.equal(pulse({accept:true}).comicPage,1);
    assert.equal(pulse({accept:true}).mode,'play');
    for(let i=0;i<hz;i++)render({x:1});
    assert.ok(Math.abs(f.snap().player.x-288)<3);
    const s=pulse({interact:true});
    assert.equal(s.mode,'dialogue');assert.equal(s.dialogue.index,0);
    for(let i=1;i<=2;i++)assert.equal(pulse({accept:true}).dialogue.index,i);
    assert.equal(pulse({accept:true}).phase,'mark');
    const before=f.snap().player.x,after=f.raf(4000,{x:1}).player.x;
    assert.ok(after-before<14,'Long frame jumped through the map');
  }
});
test('At every approach, both the head and the footsteps fit the camera even on a narrow phone',()=>{
  for(const [width,height] of [[320,568],[390,844],[844,390],[1280,720]]){
    const f=start({width,height,dpr:3});skipManga(f);
    for(const dir of [{x:-1},{x:1},{y:-1},{x:1},{y:1},{x:-1},{x:1,y:-1}]){
      for(let i=0;i<60;i++){
        const {player:p,view:v}=f.step(3,dir);
        const x=(p.x-v.x)*v.zoom,foot=(p.y-v.y)*v.zoom,head=foot-64*v.zoom;
        assert.ok(x>14*v.zoom&&x<width-14*v.zoom&&head>0&&foot<height,'Clipped on '+width+'×'+height);
      }
    }
  }
});
test('App uses only packaged local resources and two distinct manga pages',()=>{
  const html=read('index.html');
  for(const [,file]of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    if(file.startsWith('#')||file.startsWith('data:'))continue;
    assert.ok(!file.startsWith('/')&&!file.includes('..')&&!file.includes(':'),'Non-local resource: '+file);
    assert.ok(fs.statSync(path.join(dist,file)).size>200,'Empty resource '+file);
  }
  for(const name of ['ui.js','style.css','art.js']){
    const body=read(name);
    for(const [,asset]of body.matchAll(/\b(assets\/[a-zA-Z0-9._-]+\.(?:png|webp|ttf|svg|jpg|woff2?))\b/g)){
      assert.ok(fs.statSync(path.join(dist,asset)).size>200,name+' references an empty resource: '+asset);
    }
  }
  const comics=[1,2].map(n=>fs.readFileSync(path.join(dist,'assets/prolog-manga-0'+n+'.webp')));
  for(const c of comics){assert.equal(c.toString('ascii',8,12),'WEBP');assert.ok(c.length>20000);}
  assert.equal(comics[0].equals(comics[1]),false);
  assert.ok(!/playtest|tests\/|\?qa/.test(html),'QA referenced in release');
});
test('Only the new monochrome reader is packaged, without the superseded painted pages',()=>{
  const body=['index.html','ui.js','style.css','input.js','game.js','art.js'].map(read).join('\n');
  assert.doesNotMatch(body,/prolog-0[12]\.webp/i,'Old assets used as cover or fallback');
  const old=fs.readdirSync(path.join(dist,'assets')).filter(n=>/^prolog-0[12]\.webp$/i.test(n));
  assert.deepEqual(old,[],'Remove superseded material from staging distribution, not from the source archive');
  const html=read('index.html');
  for(const id of ['readerScroll','comicImg','transcriptToggle','transcriptPanel','transcriptList','next','back','skip']){
    assert.ok(html.includes('id="'+id+'"'),'Missing reader contract: '+id);
  }
  assert.match(html,/aria-controls="transcriptPanel"/);
});
