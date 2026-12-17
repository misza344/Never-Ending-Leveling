/* Play the actual quest/arena with deterministic inputs; never mutate Game state. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const source=fs.readFileSync(path.resolve(__dirname,'../dist/game.js'),'utf8');
const clone=o=>JSON.parse(JSON.stringify(o));
const {atSignal,enterArena}=require('./engine-path.cjs');

function make(){
  const noop=()=>{};
  const doc={hidden:false,visibilityState:'visible',addEventListener:noop};
  const ctx=new Proxy({}, {get:(t,k)=>t[k]??noop});
  const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
  doc.getElementById=()=>canvas;
  const w={document:doc,console,URLSearchParams,Math,location:{search:'?qa'},
    devicePixelRatio:1,addEventListener:noop,
    matchMedia:()=>({matches:false,addEventListener:noop}),Scene:{draw:noop}};
  w.window=w;vm.runInNewContext(source,w,{filename:'game.js'});const g=w.Game;
  assert.ok(g?.step,'No deterministic action clock');
  return g;
}
function select(g,label){g.action(label);return g.snapshot()}
function direct(){
  const g=make();atSignal(g);
  assert.equal(enterArena(g).mode,'arena','Walking through the door must start a playable fight');
  select(g,'skipTutorial'); // The separate tutorial suite exercises each lesson.
  return g;
}
const gap=(s,e)=>Math.hypot(s.player.x-e.x,s.player.y-e.y);
function alive(s){
  return s.combat.enemies.filter(e=>e.hp>0).sort((a,b)=>gap(s,a)-gap(s,b));
}
function inputToward(s,e,away=false){
  const d=gap(s,e)||1,sign=away?-1:1;
  return {x:sign*(e.x-s.player.x)/d,y:sign*(e.y-s.player.y)/d};
}
function near(g,want){
  for(let i=0;i<180;i++){
    const s=g.snapshot();const e=alive(s)[0];
    assert.ok(e&&s.mode==='arena');
    if(gap(s,e)<=want)return [s,e];
    g.step(1,inputToward(s,e));
  }
  assert.fail('Never reached a crawling enemy');
}
function walk(g,axis,target){
  for(let i=0;i<800;i++){
    const s=g.snapshot(),left=target-s.player[axis];if(Math.abs(left)<=3)return;
    g.step(1,{[axis]:Math.sign(left)});
  }
  assert.fail('The prologue path to '+axis+'='+target+' no longer exists');
}
function finalWindup(g){
  for(let i=0;i<320;i++){
    const s=g.snapshot(),e=alive(s).find(t=>{
      const remaining=t.phaseDuration-t.phaseAge;
      const angle=Math.atan2(s.player.y-t.y,s.player.x-t.x)-t.angle;
      return t.state==='windup'&&remaining>=.045&&remaining<=.125&&gap(s,t)<t.reach-2&&Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.24;
    });
    if(e)return [s,e];
    g.step(1);
  }
  assert.fail('No threatening final windup to dodge');
}
function swingAt(g,target,steps=16){
  const dir=inputToward(g.snapshot(),target);
  return g.step(steps,{attack:true,aimMode:'axis',aimX:dir.x,aimY:dir.y});
}

test('Start in a genuine arena with two hostile targets, no instant arbitrary win, and a solid boundary',()=>{
  const g=direct(),s=g.snapshot();
  assert.equal(s.combat.total,2);assert.equal(s.combat.kills,0);assert.ok(s.combat.hp>0);
  assert.equal(alive(s).length,2);
  for(const a of ['victory','win','skip','retry','next','fight']){
    const next=select(g,a);assert.equal(next.mode,'arena');assert.equal(next.combat.kills,0);
  }
  const after=g.step(180,{x:-1});
  assert.ok(['arena','dead'].includes(after.mode));
  assert.ok(after.player.x>=s.combat.room.x);assert.equal(after.combat.kills,0);
});

test('The default keyboard/pad accept on the cover starts a new game with manga',()=>{
  const normal=make();
  assert.equal(normal.step(1,{accept:true}).mode,'comic');
  const reader=make();assert.equal(select(reader,'start').mode,'comic');
  assert.equal(reader.snapshot().comicPage,0);
});

test('The existing manga expedition still proceeds to the same response, then into the fight',()=>{
  const g=make();select(g,'start');assert.equal(g.snapshot().mode,'comic');
  select(g,'next');assert.equal(g.snapshot().comicPage,1);
  select(g,'next');assert.equal(g.snapshot().mode,'play');
  assert.equal(select(g,'fight').mode,'play','Do not unexpectedly interrupt a chapter with a shortcut');
  walk(g,'x',278);assert.equal(select(g,'interact').mode,'dialogue');
  for(let i=0;i<3;i++)select(g,'next');
  walk(g,'x',455);walk(g,'y',345);walk(g,'x',735);
  assert.equal(select(g,'interact').phase,'listen');
  const done=g.step(410);
  assert.equal(done.mode,'play');assert.equal(done.phase,'exit');
  assert.equal(done.caption,'Odpowiedź przyszła zza rozwidlenia. Leon nie mógł powiedzieć, czy to człowiek.');
  assert.equal(enterArena(g).mode,'arena');
});

test('Movement is freely top-down; pause preserves both player and enemy state and resumes the arena',()=>{
  const g=direct(),s=g.snapshot(),toEast=g.step(5,{x:1}),toNorth=g.step(5,{y:-1});
  assert.ok(toEast.player.x>s.player.x+4);assert.equal(toEast.player.y,s.player.y);
  assert.ok(toNorth.player.y<toEast.player.y-4);assert.equal(toNorth.player.x,toEast.player.x);
  const p=select(g,'pause');assert.equal(p.mode,'pause');
  g.step(100,{x:1,y:1});const still=g.snapshot();
  assert.deepEqual(clone(still.player),clone(p.player));
  assert.deepEqual(clone(still.combat),clone(p.combat));
  assert.equal(select(g,'resume').mode,'arena');
});

test('An actual directional melee swing misses facing away and hits facing the same nearest enemy',()=>{
  function swing(wrong){
    const g=direct();const [s,target]=near(g,43),dir=inputToward(s,target,wrong);
    const after=g.step(16,{attack:true,aimMode:'axis',aimX:dir.x,aimY:dir.y});
    const enemy=after.combat.enemies.find(e=>e.id===target.id);
    assert.ok(enemy,'The tracked combatant must not disappear');
    return target.hp-enemy.hp;
  }
  assert.equal(swing(true),0,'Swing should not damage the opposite side');
  assert.ok(swing(false)>0,'Enemy in front and in range took no damage');
});

test('Enemies close distance, telegraph, and damage Leon only if their strike actually reaches him',()=>{
  const g=direct(),s=g.snapshot(),nearest=alive(s)[0];
  let approach=false;
  for(let i=0;i<60&&!approach;i++){
    const early=g.step(1),at=early.combat.enemies.find(e=>e.id===nearest.id);
    assert.equal(early.combat.hp,s.combat.hp,'Damage before contact: the actor is still out of reach');
    approach=gap(early,at)<gap(s,nearest)-1;
  }
  assert.ok(approach,'The wolf never moves after its opening tell');
  let warning=false,hit=false;
  for(let i=0;i<310;i++){
    const n=g.step(1);warning ||= n.combat.enemies.some(e=>e.state==='windup');
    if(n.combat.hp<s.combat.hp){hit=true;break;}
  }
  assert.ok(warning,'No pre-impact telegraph');assert.ok(hit,'In-range enemy strike cannot damage the player');

  const missed=direct();let e,n=missed.snapshot();
  for(let i=0;i<300&&!(e=alive(n).find(o=>o.state==='windup'));i++)n=missed.step(1);
  assert.ok(e,'The actual attack did not wind up');
  const run=inputToward(n,e,true),health=n.combat.hp;
  for(let i=0;i<75;i++){
    n=missed.step(1,run);e=n.combat.enemies.find(o=>o.id===e.id);
    if(e.state==='strike')break;
  }
  assert.equal(e.state,'strike');
  assert.ok(gap(n,e)>e.reach,'Fixture failed to leave reach before the swing');
  assert.equal(n.combat.hp,health,'An out-of-range swing caused phantom damage');
});

test('Dodge changes position and grants only a brief invulnerability window, not immunity during cooldown',()=>{
  const g=direct(),s=g.snapshot();
  const first=g.step(1,{dash:true,x:-1});assert.ok(first.combat.dash,'No dash started');
  assert.ok(first.combat.invulnerable,'The first dash frame does not protect the player');
  const end=g.step(17,{x:0});
  assert.ok(end.player.x<s.player.x-18,'The dodge did not actually move the player');
  assert.ok(!end.combat.dash&&!end.combat.invulnerable,'Dodge immunity persisted after its window');
  const cooldown=g.step(1,{dash:true,x:-1});
  assert.ok(!cooldown.combat.dash&&!cooldown.combat.invulnerable,'Dash bypassed cooldown');
});

test('Only a late, threatening dodge arms a short-lived real counter, which strengthens a hit once',()=>{
  const early=direct(),none=early.step(1,{dash:true,x:-1});
  assert.equal(none.combat.counter,0,'A normal dodge was marked perfect');
  const clean=direct(),[,base]=near(clean,38),hit=swingAt(clean,base);
  const basicDamage=base.hp-hit.combat.enemies.find(e=>e.id===base.id).hp;
  assert.ok(basicDamage>0);

  const g=direct(),[danger,e]=finalWindup(g),dir=inputToward(danger,e);
  const dodge=g.step(1,{...dir,dash:true});
  assert.ok(dodge.combat.counter>=.75&&dodge.combat.counter<=1.05,'Last-moment dodge did not open a short counter');
  assert.ok(dodge.combat.effects.some(f=>f.kind==='perfect'||f.type==='perfect'),'No observable perfect-dodge effect');
  const after=g.step(13);
  assert.equal(after.combat.hp,danger.combat.hp,'The same lethal swing landed during the dodge');
  assert.ok(after.combat.counter>0&&after.combat.counter<dodge.combat.counter,'Counter did not count down');
  const target=after.combat.enemies.find(x=>x.id===e.id);
  const result=swingAt(g,target);
  const damaged=target.hp-result.combat.enemies.find(x=>x.id===e.id).hp;
  assert.ok(damaged>basicDamage,'Counter is visual only, without stronger damage: '+damaged+' / '+basicDamage);
  assert.equal(result.combat.counter,0,'Counter persists after the empowered attack');

  const expired=direct(),[late,attacker]=finalWindup(expired),retreat=inputToward(late,attacker,true);
  expired.step(1,{...retreat,dash:true});
  assert.ok(expired.snapshot().combat.counter>0);
  assert.equal(expired.step(70,retreat).combat.counter,0,'Unused counter does not expire');
});

test('Enemy damage can kill Leon; retry is gated and resets HP, enemies, and movement',()=>{
  const g=direct(),before=g.snapshot();
  let s=before;
  for(let i=0;i<60&&s.mode==='arena';i++)s=g.step(30);
  assert.equal(s.mode,'dead');assert.equal(s.combat.hp,0);assert.equal(s.combat.kills,0);
  const noMove=g.step(120,{x:1,y:1});
  assert.equal(noMove.mode,'dead');assert.equal(noMove.player.x,s.player.x);assert.equal(noMove.player.y,s.player.y);
  const again=select(g,'retry');assert.equal(again.mode,'arena');
  assert.equal(again.combat.hp,before.combat.hp);assert.equal(again.combat.kills,0);
  assert.deepEqual(alive(again).map(({x,y,hp})=>[x,y,hp]),alive(before).map(({x,y,hp})=>[x,y,hp]));
  assert.equal(again.player.x,before.player.x);assert.equal(again.player.y,before.player.y);
});

test('Victory can be earned by completing the two-enemy fight, never after a single KO',()=>{
  const g=direct();let sawOne=false,s=g.snapshot();
  for(let i=0;i<1200&&s.mode==='arena';i++){
    const target=alive(s)[0];
    if(!target){s=g.step(1);continue;}
    const near=gap(s,target)<=47,vec=inputToward(s,target);
    const dir=near?{}:vec;
    s=g.step(1,{...dir,attack:near&&i%2===0,aimMode:'axis',aimX:vec.x,aimY:vec.y});
    if(s.combat.kills===1){assert.equal(s.mode,'arena');sawOne=true;}
  }
  assert.ok(sawOne,'First KO was not an independent milestone');assert.equal(s.mode,'victory');
  assert.equal(s.combat.kills,2);assert.equal(alive(s).length,0);
  assert.equal(select(g,'retry').mode,'victory','Retry should not restart a won fight');
  assert.equal(select(g,'replay').mode,'title');
});
