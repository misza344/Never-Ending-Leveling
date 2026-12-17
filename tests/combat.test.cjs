'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=fs.readFileSync(path.resolve(__dirname,'../dist/game.js'),'utf8');
const noop=()=>{};
const {atSignal,enterArena}=require('./engine-path.cjs');
function game(){
  const target=new Proxy({}, {get:(t,p)=>t[p]??noop});
  const canvas={getContext:()=>target,getBoundingClientRect:()=>({width:1280,height:720})};
  const s={document:{getElementById:()=>canvas,addEventListener:noop},location:{search:'?qa'},
    URLSearchParams,Math,console,devicePixelRatio:1,Input:{reset:noop},UI:{render:noop}};
  s.window=s;vm.runInNewContext(src,s);return s.Game;
}
function combat(g){
  if(g.snapshot().mode==='title')atSignal(g);
  enterArena(g);
  g.action('skipTutorial'); // This suite exercises combat after the new onboarding.
  const s=g.snapshot();
  assert.equal(s.mode,'arena','The response must lead into a playable encounter');
  assert.equal(s.combat.total,2);
  return s;
}
const nearest=s=>s.combat.enemies.filter(e=>e.hp>0).sort((a,b)=>distance(a,s.player)-distance(b,s.player))[0];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const toward=(s,e)=>{const a=Math.atan2(e.y-s.player.y,e.x-s.player.x);return {x:Math.cos(a),y:Math.sin(a),aimX:Math.cos(a),aimY:Math.sin(a),aimMode:'axis'}};
function atReach(g){
  let s=g.snapshot();
  for(let i=0;i<180;i++){
    const e=nearest(s);
    if(distance(e,s.player)<=56)return s;
    s=g.step(1,toward(s,e));
  }
  assert.fail('Unable to approach while using normal movement');
}
function windup(g){
  for(let i=0;i<500;i++){
    const s=g.step(1);
    const e=nearest(s);
    if(e?.state==='windup'&&e.phaseDuration-e.phaseAge<.12)return {s,e};
  }
  assert.fail('Enemy never telegraphed a nearby attack');
}
test('Skipping only the comic and reading it fully reach the same live encounter',()=>{
  const direct=game(), viaStory=game();
  const a=combat(direct);
  atSignal(viaStory,{skip:false});const b=combat(viaStory);
  assert.equal(a.combat.hp,54);
  assert.equal(a.combat.hp,b.combat.hp);
  assert.deepEqual(JSON.parse(JSON.stringify(a.player)),JSON.parse(JSON.stringify(b.player)));
  assert.deepEqual(a.combat.enemies.map(x=>[x.type,x.hp]).flat().join(),b.combat.enemies.map(x=>[x.type,x.hp]).flat().join());
  assert.equal(a.combat.enemies[0].state,'approach');
});

test('Moving armpit-to-armpit through the 2D room is not restricted to a side-scroller lane',()=>{
  const g=game(),a=combat(g);
  let b=g.step(18,{x:1,y:-1});
  assert.ok(b.player.x>a.player.x+10&&b.player.y<a.player.y-10);
  b=g.step(240,{x:-1,y:-1});
  assert.ok(b.player.x>=350&&b.player.y>=180);
  assert.ok(b.player.x<b.combat.room.x+30&&b.player.y<b.combat.room.y+30);
});

test('Weapon direction and real hit window matter',()=>{
  const g=game();combat(g);
  let s=atReach(g);
  const target=nearest(s),v=toward(s,target);
  g.step(1,{attack:true,aimX:-v.aimX,aimY:-v.aimY,aimMode:'axis'});
  assert.equal(g.step(8).combat.enemies.find(e=>e.id===target.id).hp,target.hp,'Facing away must miss');
  g.step(28);
  s=g.snapshot();const e=s.combat.enemies.find(e=>e.id===target.id);
  const aim=toward(s,e);
  s=g.step(1,{attack:true,aimX:aim.aimX,aimY:aim.aimY,aimMode:'axis'});
  assert.equal(s.combat.enemies.find(e=>e.id===target.id).hp,e.hp,'Startup frame must not hit yet');
  s=g.step(8);
  assert.ok(s.combat.enemies.find(e=>e.id===target.id).hp<e.hp,'Knife must really damage within its arc and reach');
});

test('Telegraph can hit an exposed hunter, but not during a correctly timed dodge',()=>{
  const stand=game();combat(stand);const h=windup(stand);
  const exposed=stand.step(12);
  assert.ok(exposed.combat.hp<h.s.combat.hp,'Standing idle near the telegraph must really hurt');
  const dodge=game();combat(dodge);
  const d=windup(dodge),a=d.e.angle+Math.PI/2;
  const dodged=dodge.step(1,{dash:true,x:Math.cos(a),y:Math.sin(a)});
  assert.ok(dodged.combat.invulnerable&&dodged.combat.dash&&dodged.combat.dashCooldown>0);
  assert.equal(dodge.step(11).combat.hp,d.s.combat.hp);
});

test('Wait without fighting and lose; retry restores both enemies and health',()=>{
  const g=game();combat(g);
  const lost=g.step(2400);
  assert.equal(lost.mode,'dead');
  assert.equal(lost.combat.hp,0);
  assert.equal(g.step(80,{x:1,attack:true}).player.x,lost.player.x);
  g.action('retry');
  const retry=g.snapshot();
  assert.equal(retry.mode,'arena');
  assert.equal(retry.combat.hp,54);
  assert.equal(retry.combat.kills,0);
  assert.ok(retry.combat.enemies.every(e=>e.hp===e.maxHp));
});

test('A dangerous late dodge earns a real counter window, not any dodge',()=>{
  const early=game();combat(early);
  assert.equal(early.step(1,{dash:true,x:1}).combat.counter,0);
  const late=game();combat(late);
  const d=windup(late);
  const parry=late.step(1,{dash:true,x:Math.cos(d.e.angle+Math.PI/2),y:Math.sin(d.e.angle+Math.PI/2)});
  assert.ok(parry.combat.counter>.8,'A late escape from a real threat earns the counter');
  let s=late.step(12);
  for(let i=0;i<32&&distance(nearest(s),s.player)>58;i++)s=late.step(1,toward(s,nearest(s)));
  const e=nearest(s),v=toward(s,e);
  s=late.step(1,{attack:true,aimX:v.aimX,aimY:v.aimY,aimMode:'axis'});
  assert.equal(s.combat.attack.counter,true);
  s=late.step(9);
  assert.ok(e.hp-s.combat.enemies.find(a=>a.id===e.id).hp>=12,
    'Counter has to deal more damage, not just label a normal attack');
});

test('Default accept and a direct New Game choose the first page with no save',()=>{
  const direct=game();direct.action('accept');assert.equal(direct.snapshot().mode,'comic');assert.equal(direct.snapshot().comicPage,0);
  const read=game();read.action('start');assert.equal(read.snapshot().mode,'comic');assert.equal(read.snapshot().comicPage,0);
});

test('Mouse location is converted from CSS screen pixels to world facing, and contact is real',()=>{
  const g=game();combat(g);
  const initial=atReach(g),e=nearest(initial);
  const {x,y,zoom}=initial.view,aimX=(e.x-x)*zoom,aimY=(e.y-y)*zoom;
  const stamped=g.step(1,{attack:true,aimMode:'pointer',aimX,aimY});
  assert.ok(stamped.combat.attack);
  assert.ok(Math.abs(stamped.combat.attack.angle-Math.atan2(e.y-initial.player.y,e.x-initial.player.x))<.045);
  assert.ok(g.step(9).combat.enemies.find(a=>a.id===e.id).hp<e.hp);
});
