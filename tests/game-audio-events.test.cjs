'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../dist/game.js'),'utf8');
const {atSignal,enterArena}=require('./engine-path.cjs');
function boot(withSound=true){
 const events=new Map(),notes=[];const no=()=>{};
 let cfg=null,unlocks=0,unlocked=false;
 const on=(k,fn)=>events.set(k,[...(events.get(k)||[]),fn]);
 const emit=(k,extra={})=>{for(const fn of events.get(k)||[])fn({type:k,...extra});};
 const mix={configure(s){cfg={...s};},unlock(){unlocks++;unlocked=true;},play(type,detail){
  if(unlocked&&!cfg?.muted&&!cfg?.paused)notes.push({type,detail,...cfg});
 },inspect(){return {...cfg,state:unlocked?'running':'locked'};}};
 const ctx=new Proxy({}, {get:(o,k)=>o[k]??no});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const doc={hidden:false,visibilityState:'visible',getElementById:()=>canvas,addEventListener:on};
 const win={document:doc,location:{search:'?qa'},devicePixelRatio:1,URLSearchParams,Math,console,
  Input:{reset:no},UI:{render:no},Scene:{draw:no},matchMedia:()=>({matches:false}),addEventListener:on};
 if(withSound)win.GameAudio={create(){return mix;}};
 win.window=win;
 vm.runInNewContext(src,win);
 return {g:win.Game,doc,emit,notes,cfg:()=>cfg,unlocks:()=>unlocks};
}
function playerGesture(f){f.emit('pointerdown',{isTrusted:true});}
function listen(g){
 g.action('start');g.action('skip');g.step(56,{x:1});g.action('interact');
 for(let i=0;i<3;i++)g.action('accept');
 g.step(75,{x:1});g.step(67,{y:-1});g.step(118,{x:1});g.action('interact');
 assert.equal(g.snapshot().phase,'listen');
}
test('Playback is locked on load and programmatic actions; a trusted gesture arms the configured rainy title',()=>{
 const f=boot();
 assert.equal(f.cfg()?.space,'menu');assert.equal(f.unlocks(),0);
 f.g.action('menuSelect');assert.equal(f.notes.length,0);
 f.emit('pointerdown',{isTrusted:false});assert.equal(f.unlocks(),0);
 playerGesture(f);assert.equal(f.unlocks(),1);
 assert.equal(f.g.audioStatus().space,'menu');
 assert.equal(f.g.audioStatus().state,'running');
});
test('Menu change has one cue only for actual navigation and never leaks into comic',()=>{
 const f=boot();playerGesture(f);
 assert.deepEqual(f.notes,[]);
 f.g.action('menuSelect');assert.deepEqual(f.notes.map(x=>x.type),['menu']);
 f.g.action('start');assert.equal(f.cfg().space,'silent');
 f.g.action('menuSelect');assert.equal(f.notes.length,1);
});
test('Radio is ducked during its three ordered cues, without duplicating an impulse on pause',()=>{
 const f=boot();playerGesture(f);listen(f.g);
 assert.equal(f.cfg().space,'cave');assert.equal(f.cfg().radio,true);
 f.g.step(170);assert.equal(f.g.snapshot().phase,'reply');
 assert.deepEqual(f.notes.filter(n=>n.type.startsWith('signal')).map(n=>n.type),['signal1']);
 f.g.action('pause');assert.equal(f.cfg().paused,true);
 f.g.step(600);assert.equal(f.notes.filter(n=>n.type.startsWith('signal')).length,1);
 f.g.action('resume');f.g.step(140);
 const radio=f.notes.filter(n=>n.type.startsWith('signal'));
 assert.deepEqual(radio.map(n=>n.type),['signal1','signal2','signal3']);
 assert.ok(radio.every(n=>n.radio));
 assert.equal(f.g.snapshot().phase,'exit');assert.equal(f.cfg().radio,false);
 assert.ok(f.notes.some(n=>n.type==='step'));
});
test('Silent settings and hidden menu affect the complete audio mix without changing menu state',()=>{
 const f=boot();playerGesture(f);
 f.g.action('mute');assert.ok(f.cfg().muted);
 f.g.action('menuSelect');assert.equal(f.notes.length,0);
 f.g.action('mute');assert.ok(!f.cfg().muted);assert.equal(f.unlocks(),1);
 f.doc.hidden=true;f.doc.visibilityState='hidden';f.emit('visibilitychange');
 assert.ok(f.cfg().paused);assert.equal(f.g.snapshot().mode,'title');
 f.doc.hidden=false;f.doc.visibilityState='visible';f.emit('visibilitychange');
 assert.ok(!f.cfg().paused);
});
test('A windup emits one distinct warning before the same enemy attacks and hits',()=>{
 const f=boot();playerGesture(f);atSignal(f.g);enterArena(f.g);f.g.action('skipTutorial');
 f.notes.length=0;assert.equal(f.cfg().space,'combat');
 for(let i=0;i<360&&!f.notes.some(n=>n.type==='wound');i++)f.g.step(1);
 const events=f.notes.filter(n=>['warning','hound','wound'].includes(n.type));
 assert.equal(events[0]?.type,'warning');
 assert.ok(events[0]?.detail.variant);
 const cue=events.findIndex(n=>n.type==='hound'&&n.detail?.variant===events[0].detail.variant);
 assert.ok(cue>0&&events.findIndex(n=>n.type==='wound')>0);
});
test('Without a WebAudio renderer the page still presents radio captions and opens the passage',()=>{
 const f=boot(false);playerGesture(f);listen(f.g);f.g.step(174);
 const reply=f.g.snapshot();
 assert.match(reply.caption,/dwa.+jeden/i);assert.equal(reply.phase,'reply');
 f.g.step(150);assert.equal(f.g.snapshot().phase,'exit');
});

test('Whiff, hit, dash, perfect timing, counter and winning are driven by real fight actions',()=>{
 const f=boot(),g=f.g;playerGesture(f);atSignal(g);enterArena(g);g.action('skipTutorial');
 f.notes.length=0;
 const aim=(s,e)=>{const dx=e.x-s.player.x,dy=e.y-s.player.y,d=Math.hypot(dx,dy);return {x:dx/d,y:dy/d,aimX:dx/d,aimY:dy/d,aimMode:'axis'};};
 g.step(15,{attack:true,aimMode:'axis',aimX:-1,aimY:0});
 assert.equal(f.notes.filter(n=>n.type==='knife').length,1);
 assert.equal(f.notes.filter(n=>n.type==='contact').length,0);
 g.step(18);
 let s=g.snapshot(),e=s.combat.enemies[0];
 for(let i=0;i<100&&Math.hypot(e.x-s.player.x,e.y-s.player.y)>51;i++){s=g.step(1,aim(s,e));e=s.combat.enemies[0];}
 assert.ok(Math.hypot(e.x-s.player.x,e.y-s.player.y)<=51);
 const a=aim(s,e);
 s=g.step(15,{attack:true,aimMode:'axis',aimX:a.x,aimY:a.y});
 assert.ok(s.combat.enemies[0].hp<19&&f.notes.some(n=>n.type==='contact'));
 for(let i=0;i<160;i++){
  s=g.snapshot();
  e=s.combat.enemies.find(t=>t.hp>0&&t.state==='windup'&&t.phaseDuration-t.phaseAge<=.13&&
   Math.hypot(t.x-s.player.x,t.y-s.player.y)<t.reach-1);
  if(e)break;
  g.step(1);
 }
 assert.ok(e);
 s=g.step(1,{...aim(s,e),dash:true});
 assert.ok(s.combat.counter>0);
 assert.deepEqual(f.notes.slice(-2).map(n=>n.type),['evade','perfect']);
 s=g.step(15);
 e=s.combat.enemies.find(t=>t.hp>0&&t.id===e.id);
 const b=aim(s,e);
 s=g.step(14,{attack:true,aimMode:'axis',aimX:b.x,aimY:b.y});
 assert.ok(f.notes.some(n=>n.type==='counter'));
 for(let i=0;i<1450&&s.mode==='arena';i++){
  const targets=s.combat.enemies.filter(x=>x.hp>0);
  const target=targets.sort((p,q)=>Math.hypot(s.player.x-p.x,s.player.y-p.y)-Math.hypot(s.player.x-q.x,s.player.y-q.y))[0];
  if(!target){s=g.step(1);continue;}
  const dir=aim(s,target),near=Math.hypot(s.player.x-target.x,s.player.y-target.y)<=48;
  s=g.step(1,{...dir,x:near?0:dir.x,y:near?0:dir.y,attack:near&&i%2===0});
 }
 assert.equal(s.mode,'victory');
 assert.equal(f.notes.filter(n=>n.type==='won').length,1);
 g.step(600);
 assert.equal(f.notes.filter(n=>n.type==='won').length,1);
});
