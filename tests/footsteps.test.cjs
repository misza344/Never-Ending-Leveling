'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const {atSignal,enterArena}=require('./engine-path.cjs');
const sources=['pixel-actors','game'].map(n=>fs.readFileSync(path.join(__dirname,'../dist',n+'.js'),'utf8'));
const near=(a,b,e=1e-4)=>Math.abs(a-b)<e;
function boot({realtime=false}={}){
 let next,input={},stamp=0,mix=null,unlocked=false,visible;
 const events=new Map(),notes=[],store=new Map(),noop=()=>{};
 const body=createCanvas(1,1);
 body.getBoundingClientRect=()=>({width:480,height:300});
 const on=(k,fn)=>events.set(k,[...(events.get(k)||[]),fn]);
 const doc={hidden:false,visibilityState:'visible',getElementById:()=>body,createElement:()=>createCanvas(1,1),addEventListener:on};
 const win={document:doc,location:{search:realtime?'':'?qa'},devicePixelRatio:1,URLSearchParams,Math,console,
  localStorage:{getItem:key=>store.get(key)??null,setItem:(key,val)=>store.set(key,val)},
  Input:{read:()=>input,reset:noop},UI:{render:noop},matchMedia:()=>({matches:false}),addEventListener:on,
  requestAnimationFrame:fn=>{next=fn;},GameAudio:{create:()=>({configure(s){mix=s;},unlock(){unlocked=true;},play(kind,detail){
    if(unlocked&&!mix?.muted&&!mix?.paused)notes.push({kind,detail,stamp});
  }})}};
 win.window=win;
 vm.runInNewContext(sources[0],win,{filename:'pixel-actors.js'});
 const actor=win.PixelActors;
 const render=(c,s)=>{
  visible={...s};
  actor.draw(c,s.player,s,s.time);
 };
 win.Scene={draw:render};win.CombatArt={draw:render};
 vm.runInNewContext(sources[1],win,{filename:'game.js'});
 for(const fn of events.get('pointerdown')||[])fn({type:'pointerdown',isTrusted:true});
 const g=win.Game;
 return {g,visible:()=>visible,footsteps:()=>notes.filter(e=>e.kind==='step'),actor,
  renderFrame:(t,i={})=>{input=i;stamp=t;next(t);}};
}
function begin(f){f.g.action('start');f.g.action('skip');}
function advance(f,n,i){for(let j=0;j<n;j++)f.g.step(1,i);}
function walkTrace(f,n,i){
 const out=[];let count=f.footsteps().length;
 for(let j=0;j<n;j++){
  const s=f.g.step(1,i),before=count;
  count=f.footsteps().length;
  if(count!==before)out.push({tick:j+1,s,cue:f.footsteps()[count-1],pose:f.visible()});
 }
 return out;
}
const side=e=>e.cue.detail?.side;
test('A walking sound begins on the first rendered landing and alternates the two boots',()=>{
 const f=boot();begin(f);
 const trace=walkTrace(f,57,{x:1});
 assert.deepEqual(trace.slice(0,4).map(side),['right','left','right','left'],'Sound must say which newly planted foot landed');
 assert.ok(trace[0].s.player.x>=160&&trace[0].s.player.x<=170,'First real contact is after the initial lift');
 for(const {s,cue,pose} of trace){
  assert.equal(s.player.gaitFrame,pose.player.gaitFrame);
  assert.equal(f.actor.pose(pose.player,pose,pose.time).plant,cue.detail.side,
   'The displayed foot at this world position must be the audible foot');
 }
});
test('The apparent front foot changes with facing while anatomical right and left stay consistent',()=>{
 for(const {input,angles} of [
  {input:{x:1},angles:[1,3]},{input:{x:-1},angles:[3,1]},
  {input:{y:1},angles:[3,1]},{input:{y:-1},angles:[1,3]}
 ]){
  const f=boot();atSignal(f.g);enterArena(f.g);
  const trace=walkTrace(f,40,input);
  assert.ok(trace.length>=2);
  assert.deepEqual(trace.slice(0,2).map(side),['right','left']);
  const poses=trace.slice(0,2).map(({pose})=>f.actor.pose(pose.player,pose,pose.time));
  assert.deepEqual(poses.map(p=>p.walk),angles,'Changing facing must not switch the sound to the wrong foot');
  assert.deepEqual(poses.map(p=>p.plant),['right','left']);
  // Independently render actual sprites and probe the highest-density boot row.
  const painted=trace.slice(0,2).map(({pose:s})=>{
    const canvas=createCanvas(80,80),c=canvas.getContext('2d');
    f.actor.draw(c,{...s.player,x:40,y:64},s,s.time);
    return Array.from(c.getImageData(26,55,28,9).data);
  });
  assert.notDeepEqual(painted[0],painted[1],'The real boot pixels must differ on the two contact poses');
 }
});
test('A slow analogue walk needs the same real travel before landing and sounds softer by speed',()=>{
 const fast=boot(),slow=boot();begin(fast);begin(slow);
 const [a]=walkTrace(fast,30,{x:1}),[b]=walkTrace(slow,45,{x:.38});
 assert.ok(a&&b&&b.tick>a.tick*2);
 assert.ok(Math.abs(a.s.player.x-b.s.player.x)<=2.4);
 assert.ok(a.cue.detail.speed>.9&&b.cue.detail.speed>.33&&b.cue.detail.speed<.43);
});
test('A nudge, stop or physical wall cannot keep generating steps or a walking pose',()=>{
 const f=boot();begin(f);
 advance(f,3,{x:1});
 assert.equal(f.footsteps().length,0);
 advance(f,60,{});
 assert.equal(f.footsteps().length,0,'No delayed sound after releasing controls');
 assert.equal(f.actor.pose(f.visible().player,f.visible()).walk,0);
 advance(f,70,{x:-1});const wall=f.g.snapshot().player.x,count=f.footsteps().length;
 advance(f,45,{x:-1});
 assert.equal(f.g.snapshot().player.x,wall,'Fixture needs to be pressing into the left wall');
 assert.equal(f.footsteps().length,count);
 assert.equal(f.actor.pose(f.visible().player,f.visible()).walk,0);
});
test('Turning, stopping and pausing do not reset which foot will land next',()=>{
 const f=boot();begin(f);
 const [a]=walkTrace(f,12,{x:1});
 assert.equal(side(a),'right');
 f.g.action('pause');advance(f,40,{x:-1});
 const paused=f.footsteps().length;
 f.g.action('resume');advance(f,40,{});
 const [b]=walkTrace(f,24,{x:-1});
 assert.equal(paused,1,'No step cues in pause');
 assert.equal(side(b),'left');
 assert.equal(f.actor.pose(b.pose.player,b.pose).plant,'left');
});
test('An arena dash moves Leon without alternating walk frames or adding footfalls',()=>{
 const f=boot();atSignal(f.g);enterArena(f.g);
 walkTrace(f,17,{x:1});
 const before=f.g.snapshot().player.x,count=f.footsteps().length;
 f.g.action('skipTutorial');
 let s=f.g.step(1,{dash:true,y:1});
 assert.ok(s.combat.dash);
 for(let j=0;j<10;j++){
  assert.equal(s.player.gaitFrame,null);
  assert.equal(f.footsteps().length,count);
  s=f.g.step(1);
 }
 assert.equal(s.player.x,before);assert.ok(s.player.y>430);
 const [firstAfter]=walkTrace(f,24,{x:1});
 assert.equal(side(firstAfter),'left','A dash does not consume a stride or restart the cycle');
});
test('30, 60 and 144 Hz render loops play the same ordered footsteps as the same ground is covered',()=>{
 const runs=[30,60,144].map(hz=>{
  const f=boot({realtime:true});begin(f);
  for(let i=0;i<=hz*1.5;i++)f.renderFrame(1000+1000*i/hz,{x:1});
  return {hz,p:f.g.snapshot().player,notes:f.footsteps()};
 });
 assert.ok(runs.every(r=>near(r.p.x,359)));
 assert.ok(runs.every(r=>r.notes.length===6),'A low refresh rate must not skip or duplicate the held contact frame');
 const wanted=['right','left','right','left','right','left'];
 for(const run of runs)assert.deepEqual(run.notes.map(n=>n.detail?.side),wanted);
 for(let k=0;k<6;k++)assert.ok(Math.max(...runs.map(r=>r.notes[k].stamp))-Math.min(...runs.map(r=>r.notes[k].stamp))<=34);
});
