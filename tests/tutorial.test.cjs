'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=fs.readFileSync(path.resolve(__dirname,'../dist/game.js'),'utf8');
const noop=()=>{};
const {atSignal,enterArena}=require('./engine-path.cjs');
function game({width=1280,height=720,store=new Map(),storageBlocked=false}={}){
 const ctx=new Proxy({}, {get:(t,p)=>t[p]??noop});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width,height})};
 const root={document:{getElementById:()=>canvas,addEventListener:noop},location:{search:'?qa'},
  URLSearchParams,Math,console,devicePixelRatio:1,Input:{reset:noop},UI:{render:noop}};
 Object.defineProperty(root,'localStorage',{get(){if(storageBlocked)throw new Error('disabled');return {
  getItem:key=>store.get(key)||null,setItem:(key,v)=>store.set(key,String(v))
 };}});
 root.window=root;vm.runInNewContext(src,root);return root.Game;
}
const step=s=>s.combat.tutorial?.step;
function begin(g,{skip=true}={}){
 if(g.snapshot().mode==='title')atSignal(g,{skip});
 const s=enterArena(g);assert.equal(s.mode,'arena');return s;
}

test('Reading or skipping the comic still leads to training after the real prologue',()=>{
 for(const skip of [false,true]){
  const g=game(), initial=begin(g,{skip});
  assert.equal(step(initial),'move','First arena entry offers movement');
  const held=g.step(600);
  assert.equal(held.combat.hp,held.combat.maxHp);
  assert.deepEqual(held.combat.enemies,initial.combat.enemies,'Enemies do not advance during instructions');
 }
});

test('Do something in the arena: actual movement, knife stroke, then dodge; a key bump cannot progress',()=>{
 const g=game(),s=begin(g);
 assert.equal(step(g.step(17,{attack:true,dash:true})),'move');
 assert.equal(step(g.step(17,{x:1})),'attack');
 assert.ok(g.snapshot().player.x>s.player.x+34);
 assert.equal(step(g.step(1,{attack:true})),'attack','Windup alone does not count');
 assert.equal(step(g.step(8)),'dash');
 assert.equal(g.snapshot().combat.enemies[0].hp,19,'Training slash must not weaken later fight');
 assert.equal(step(g.step(1,{dash:true,y:1})),'dash','Dodge must actually occur');
 const done=g.step(16);
 assert.equal(done.combat.tutorial,null);
 assert.equal(done.combat.dashCooldown,0,'New players also begin with their dodge ready');
 assert.equal(done.combat.hp,54);
 assert.ok(g.step(75).combat.enemies.some(e=>e.x!==s.combat.enemies.find(a=>a.id===e.id).x||e.state!=='approach'),
  'Combat never starts after successful training');
});

test('Skip is usable from any step, retry or reload does not bring it back, and combat is still real',()=>{
 const store=new Map(),g=game({store});begin(g);g.step(17,{x:1});
 g.action('skipTutorial');
 assert.equal(g.snapshot().combat.tutorial,null);
 assert.equal(g.step(1300).mode,'dead');
 g.action('retry');assert.equal(g.snapshot().combat.tutorial,null);assert.equal(g.snapshot().combat.hp,54);
 const restored=game({store});restored.action('load');
 assert.equal(restored.snapshot().combat.tutorial,null,'Trained checkpoint lost on reload');
});

test('Storage blocked: skipping persists through loading in the same tab',()=>{
 const g=game({storageBlocked:true});assert.equal(step(begin(g)),'move');
 g.action('skipTutorial');g.action('replay');g.action('load');assert.equal(g.snapshot().combat.tutorial,null);
});

test('Pausing training never moves the player, advances lesson or wakes the wolves',()=>{
 const g=game();begin(g);g.action('pause');
 let s=g.step(120,{x:1,attack:true,dash:true});
 assert.equal(s.mode,'pause');assert.equal(step(s),'move');assert.ok(s.combat.age<=1/60);
 g.action('resume');s=g.step(18,{x:1});
 assert.equal(s.mode,'arena');assert.equal(step(s),'attack');
});

test('Only the arena is zoomed out a little, portrait stays slightly closer',()=>{
 const desktop=game(),wide=begin(desktop);
 assert.equal(wide.view.heroScreenRatio,.1125);
 const portrait=game({width:320,height:568}),phone=begin(portrait);
 assert.equal(phone.view.heroScreenRatio,.117);
 const old=game();old.action('start');old.action('skip');assert.equal(old.snapshot().view.heroScreenRatio,.125);
 assert.ok(wide.view.zoom<720*.125/64&&phone.view.zoom<568*.125/64);
});
