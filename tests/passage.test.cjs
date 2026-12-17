'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../dist/game.js'),'utf8');
const key='lowca-ostatni-sygnal/save-v1-qa';
function boot(storage=new Map()){
 const no=()=>{},ctx=new Proxy({}, {get:(o,k)=>o[k]??no});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const win={document:{getElementById:()=>canvas,addEventListener:no},location:{search:'?qa'},
  devicePixelRatio:1,URLSearchParams,Math,console,Input:{reset:no},UI:{render:no},Scene:{draw:no},
  matchMedia:()=>({matches:false}),localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};win.window=win;
 vm.runInNewContext(src,win);const g=win.Game;
 return {g,snap:()=>g.snapshot(),act:key=>{g.action(key);return g.snapshot();}};
}
function mark(f){
 const {g,act,snap}=f;
 act('start');act('skip');g.step(56,{x:1});assert.match(snap().interact,/Iwą/);act('interact');
 for(let i=0;i<3;i++)act('accept');g.step(75,{x:1});g.step(67,{y:-1});g.step(118,{x:1});
 assert.match(snap().interact,/znacznik/);return act('interact');
}
function walk(f,dx,dy,frames,check){
 for(let n=0;n<frames;n++){
  const s=f.g.step(1,{x:dx,y:dy});
  if(check(s))return s;
 }
 assert.fail('Player did not reach the requested position: '+JSON.stringify(f.snap().player));
}
test('Listening ends in the same playable room, without auto-travel, a popup, or an interactivity shortcut',()=>{
 const f=boot(),was=mark(f);const after=f.g.step(360);
 assert.equal(after.mode,'play');assert.equal(after.phase,'exit');
 assert.equal(after.player.x,was.player.x);assert.equal(after.player.y,was.player.y);
 assert.equal(after.combat,null);assert.ok(after.marked&&after.answered);assert.match(after.objective,/śluzę/);
 assert.equal(after.exit.x,1030);assert.equal(after.exit.y,334);
 for(const a of ['accept','interact','fight','next'])assert.equal(f.act(a).mode,'play');
 assert.equal(f.g.step(1900).mode,'play');
 assert.equal(f.snap().player.x,after.player.x);
});
test('Leon can move normally after the radio, walk through the reopened barricade and approach without entering early',()=>{
 const f=boot();mark(f);f.g.step(340);
 const start=f.snap().player.x,west=f.g.step(12,{x:-1});
 assert.ok(west.player.x<start-20,'Player could not freely move away from the destination');
 const middle=walk(f,1,0,170,s=>s.player.x>910);
 assert.equal(middle.mode,'play');assert.equal(middle.phase,'exit');
 const atNear=walk(f,1,0,100,s=>s.player.x>1017);
 assert.ok(atNear.player.x<1030);assert.equal(atNear.mode,'play');
 assert.equal(f.g.step(120).mode,'play');
 assert.equal(f.act('pause').mode,'pause');assert.equal(f.g.step(120,{x:1}).player.x,atNear.player.x);
 assert.equal(f.act('resume').mode,'play');
 const inside=walk(f,1,0,10,s=>s.mode==='arena');
 assert.equal(inside.combat.tutorial.step,'move');
 assert.ok(inside.player.x>=365&&inside.player.x<465,'Entry was not at the west end of the next room');
 assert.ok(inside.combat.enemies.every(e=>e.hp===e.maxHp));
});
test('Off-center movement outside the marked passage cannot cross the closed part of the barricade',()=>{
 const f=boot();mark(f);f.g.step(340);
 const south=walk(f,0,1,90,s=>s.player.y>392);
 const stopped=f.g.step(340,{x:1});
 assert.equal(stopped.mode,'play');assert.equal(stopped.player.y,south.player.y);
 assert.ok(stopped.player.x<825,'Collision outside the illuminated aperture vanished');
});
test('A real v6 radio checkpoint loads into the corridor and writes the arena checkpoint only on crossing',()=>{
 const raw='{"v":1,"stage":"signal","trained":false}',store=new Map([[key,raw]]),f=boot(store);
 const resumed=f.act('load');
 assert.equal(resumed.mode,'play');assert.equal(resumed.phase,'exit');assert.equal(resumed.combat,null);
 assert.ok(resumed.marked&&resumed.answered);assert.equal(resumed.player.x,735);
 assert.equal(f.g.step(1600).mode,'play');assert.equal(store.get(key),raw);
 walk(f,1,0,170,s=>s.mode==='arena');
 assert.equal(JSON.parse(store.get(key)).stage,'arena');
 const beforeFight=boot(store).act('load');assert.equal(beforeFight.mode,'arena');
 assert.equal(beforeFight.combat.tutorial.step,'move');
});
