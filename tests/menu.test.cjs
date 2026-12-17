'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../dist/game.js'),'utf8');
const key='lowca-ostatni-sygnal/tutorial-v1';
const {atSignal,enterArena}=require('./engine-path.cjs');
function setup({seen=false,width=1280,height=720,reduce=false}={}){
 const no=()=>{},ctx=new Proxy({}, {get:(o,k)=>o[k]??no});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width,height})};
 const storage=new Map(seen?[[key,'done']]:[]);let scene,backdrop;
 const root={document:{getElementById:()=>canvas,addEventListener:no},location:{search:'?qa'},
  devicePixelRatio:1,URLSearchParams,Math,console,Input:{reset:no},UI:{render:no},
  matchMedia:()=>({matches:reduce}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  Scene:{draw(c,s){scene=s;}},MenuArt:{draw(canvas,time,reduce){backdrop={time,reduce}}}};root.window=root;
 vm.runInNewContext(src,root);return {g:root.Game,storage,scene:()=>scene,backdrop:()=>backdrop};
}

test('A new game takes the three real training steps before the fight, never on retry',()=>{
 const {g,storage}=setup({seen:true});
 atSignal(g);enterArena(g);
 assert.equal(g.snapshot().mode,'arena');
 assert.equal(g.snapshot().combat.tutorial.step,'move');
 assert.equal(storage.get(key),'done','New save must not wipe the separate v5 preference');
 g.step(18,{x:1});assert.equal(g.snapshot().combat.tutorial.step,'attack');
 g.step(1,{attack:true});g.step(10);assert.equal(g.snapshot().combat.tutorial.step,'dash');
 g.step(1,{dash:true,y:1});g.step(17);assert.equal(g.snapshot().combat.tutorial,null);
 assert.equal(g.step(2400).mode,'dead');g.action('retry');assert.equal(g.snapshot().combat.tutorial,null);
});

test('The dedicated animated title advances without rendering or progressing the dungeon',()=>{
 const {g,scene,backdrop}=setup();
 assert.equal(g.snapshot().mode,'title');
 assert.equal(scene(),undefined,'The new title cannot simply be the dungeon scene');
 const t=backdrop().time;
 g.step(20);assert.ok(backdrop().time>t);
 assert.equal(g.snapshot().time,0);
 g.action('start');g.action('skip');const play=g.step(1);
 assert.equal(play.phase,'meet');assert.equal(play.view.heroScreenRatio,.125);
 const onscreen=(play.player.x-play.view.x)*play.view.zoom;
 assert.ok(onscreen>0&&onscreen<play.view.width,'Transition from scenic menu must restore the follow camera');
});

test('The cinematic menu and tutorial are accessible in reduced motion and portrait',()=>{
 const {g,backdrop}=setup({width:320,height:568,reduce:true,seen:true});
 const t=backdrop().time;
 g.step(120);
 assert.equal(backdrop().time,t);assert.equal(backdrop().reduce,true);
 assert.equal(g.snapshot().mode,'title');
 atSignal(g);enterArena(g);const world=g.snapshot();
 assert.equal(world.view.heroScreenRatio,.117,'Existing tight-phone battle zoom must be preserved');
 assert.equal(world.combat.tutorial.step,'move');
 g.action('skipTutorial');assert.equal(g.snapshot().combat.tutorial,null);
});
