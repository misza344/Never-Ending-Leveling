'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../dist/game.js'),'utf8');
const legacy='lowca-ostatni-sygnal/tutorial-v1', key='lowca-ostatni-sygnal/save-v1-qa';
const {enterArena}=require('./engine-path.cjs');
function boot(storage=new Map(), blocked=false) {
 const no=()=>{},ctx=new Proxy({}, {get:(o,k)=>o[k]??no});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:1280,height:720})};
 const win={document:{getElementById:()=>canvas,addEventListener:no},location:{search:'?qa'},
  devicePixelRatio:1,URLSearchParams,Math,console,Input:{reset:no},UI:{render:no},Scene:{draw:no},
  matchMedia:()=>({matches:false}),localStorage:{getItem:k=>{if(blocked)throw Error('Denied');return storage.get(k)??null},setItem:(k,v)=>{if(blocked)throw Error('Denied');storage.set(k,v)}}};win.window=win;
 vm.runInNewContext(src,win);const g=win.Game;
 const snap=()=>g.snapshot(), act=k=>{g.action(k);return snap()};
 const walk=(axis,dest)=>{
  for(let i=0;i<600;i++){
   const p=snap().player[axis],dir=Math.sign(dest-p);if(Math.abs(dest-p)<3)return;
   const cur=g.step(1,{[axis]:dir}).player[axis];assert.notEqual(cur,p,'Blocked '+axis+' at '+p);
  }
  assert.fail('Could not reach '+dest);
 };
 return {g,snap,act,walk};
}
function reachSignal(f) {
 f.act('skip');f.walk('x',278);assert.equal(f.act('interact').mode,'dialogue');
 for(let i=0;i<3;i++)f.act('next');
 f.walk('x',455);f.walk('y',345);f.walk('x',735);f.act('interact');
 assert.equal(f.g.step(301).phase,'exit');
}
test('A legacy tutorial preference is not a game save and cannot skip the canonical prologue',()=>{
 const store=new Map([[legacy,'done']]),f=boot(store);
 assert.equal(f.snap().mode,'title');assert.equal(f.snap().save.available,false);
 assert.equal(f.act('load').mode,'title');
 assert.equal(f.act('fight').mode,'title');assert.equal(f.act('tutorial').mode,'title');
 const next=f.act('accept');
 assert.equal(next.mode,'comic');assert.equal(next.comicPage,0);assert.equal(store.get(legacy),'done');
 reachSignal(f);assert.equal(enterArena(f.g).combat.tutorial.step,'move');
});
test('A new tab loads the last comic page without changing stored bytes',()=>{
 const store=new Map(),f=boot(store);
 assert.equal(f.act('start').mode,'comic');assert.equal(f.act('next').comicPage,1);
 const raw=store.get(key);assert.ok(raw);
 const opened=boot(store);assert.equal(opened.snap().save.available,true);
 const reloaded=opened.act('load');assert.equal(reloaded.mode,'comic');assert.equal(reloaded.comicPage,1);
 assert.equal(store.get(key),raw);
});
test('New game asks before replacing a checkpoint and cancel or default accept do not modify it',()=>{
 const store=new Map(),f=boot(store);f.act('start');reachSignal(f);
 const raw=store.get(key);
 f.act('replay');assert.equal(f.act('start').mode,'confirmNew');
 assert.equal(store.get(key),raw);
 assert.equal(f.act('accept').mode,'title');assert.equal(store.get(key),raw);
 assert.equal(f.act('start').mode,'confirmNew');
 assert.equal(f.act('back').mode,'title');assert.equal(store.get(key),raw);
 assert.equal(f.act('start').mode,'confirmNew');
 assert.equal(f.act('confirmNew').mode,'comic');assert.notEqual(store.get(key),raw);
});
test('A checkpoint after Iwa restores the right goal and a reachable marker path',()=>{
 const store=new Map(),f=boot(store);
 f.act('start');f.act('skip');f.walk('x',278);f.act('interact');for(let i=0;i<3;i++)f.act('next');
 const loaded=boot(store);
 const s=loaded.act('load');assert.equal(s.mode,'play');assert.equal(s.phase,'mark');assert.equal(s.marked,false);
 loaded.walk('x',455);loaded.walk('y',345);loaded.walk('x',735);assert.equal(loaded.act('interact').phase,'listen');
 assert.equal(loaded.g.step(301).phase,'exit');
 const signal=boot(store).act('load');assert.equal(signal.mode,'play');assert.equal(signal.phase,'exit');assert.equal(signal.marked,true);assert.equal(signal.answered,true);
});
test('A checkpoint at the arena remembers skipping the tutorial and does not prompt again on death/retry',()=>{
 const store=new Map(),f=boot(store);f.act('start');reachSignal(f);
 const fresh=enterArena(f.g);assert.equal(fresh.combat.tutorial.step,'move');
 assert.equal(boot(store).act('load').combat.tutorial.step,'move');
 assert.equal(f.act('skipTutorial').combat.tutorial,null);
 const loaded=boot(store);
 const s=loaded.act('load');assert.equal(s.mode,'arena');assert.equal(s.combat.hp,54);
 assert.equal(s.combat.tutorial,null);assert.equal(s.combat.from,'signal');
 assert.equal(loaded.g.step(1700).mode,'dead');assert.equal(loaded.act('retry').combat.tutorial,null);
});
test('A completed chapter reloads the result, not a new fight',()=>{
 const store=new Map([[key,'{"v":1,"stage":"victory","trained":true}']]);
 const opened=boot(store),s=opened.act('load');
 assert.equal(s.mode,'victory');assert.equal(s.combat.kills,2);
 assert.ok(s.combat.enemies.every(e=>e.hp===0));
});
test('Unknown save data stays intact unless explicitly replaced',()=>{
 const raw='{"v":9,"stage":"another-chapter"}',store=new Map([[key,raw]]),f=boot(store);
 assert.equal(f.snap().save.available,false);assert.equal(f.snap().save.exists,true);
 assert.equal(f.act('load').mode,'title');assert.equal(f.act('accept').mode,'confirmNew');
 assert.equal(f.act('cancelNew').mode,'title');assert.equal(store.get(key),raw);
});
test('A different-tab write invalidates a previously displayed replace confirmation',()=>{
 const store=new Map([[key,'{"v":1,"stage":"fork","trained":false}']]),f=boot(store);
 assert.equal(f.act('start').mode,'confirmNew');
 const updated='{"v":1,"stage":"signal","trained":false}';store.set(key,updated);
 assert.equal(f.act('confirmNew').mode,'title');assert.equal(store.get(key),updated);
 assert.equal(f.act('load').phase,'exit');
});
test('Denied browser storage still permits an honest same-tab checkpoint',()=>{
 const f=boot(new Map(),true);
 assert.equal(f.act('start').mode,'comic');assert.equal(f.act('next').comicPage,1);f.act('replay');
 assert.equal(f.snap().save.sessionOnly,true);assert.equal(f.snap().save.available,true);
 assert.equal(f.act('load').comicPage,1);
});

function fight(g,dodge=true){
 let s=g.snapshot(),echo=false,rage=false;
 for(let frame=0;frame<3600&&s.mode==='arena';frame++){
  const p=s.player,d=e=>Math.hypot(e.x-p.x,e.y-p.y);
  const e=s.combat.enemies.filter(e=>e.hp).sort((a,b)=>d(a)-d(b))[0];
  if(!e){s=g.step(1);continue;}
  const x=(e.x-p.x)/d(e),y=(e.y-p.y)/d(e),near=d(e)<62;
  const dash=dodge&&e.state==='windup'&&e.phaseDuration-e.phaseAge<.11&&!s.combat.dashCooldown;
  s=g.step(1,{x:near&&!dash?0:x,y:near&&!dash?0:y,aimX:x,aimY:y,attack:near&&frame%9===0,dash});
  echo||=s.combat.echo>0;
  rage||=e.type==='warden'&&e.hp<=e.maxHp/2;
 }
 return {s,echo,rage};
}
test('Act I from new game through a saved attribute choice, death, retry and ending',()=>{
 const storage=new Map(),{g}=boot(storage);
 require('./engine-path.cjs').atSignal(g);enterArena(g);g.action('skipTutorial');
 assert.equal(fight(g).s.combat.stage,'victory');
 g.action('continue');g.step(24,{y:-1});g.step(150,{x:1});
 assert.equal(g.snapshot().combat.stage,'fall');g.action('continue');assert.equal(g.snapshot().combat.stage,'awakening');
 g.action('continue');assert.equal(fight(g).s.combat.stage,'stats');
 g.action('power');
 const f=boot(storage);
 assert.equal(f.act('load').combat.points,1);
 assert.equal(f.act('continue').combat.stage,'stats');
 f.act('life');f.act('agility');
 assert.equal(f.act('continue').combat.stage,'forge');
 assert.equal(f.act('power').combat.stage,'atlas');
 assert.equal(f.act('heart').combat.stage,'atlas');
 assert.equal(f.act('boss').combat.hp,96);
 assert.equal(f.g.step(1300).mode,'dead');
 assert.equal(f.act('retry').combat.hp,96);
 const {s,echo,rage}=fight(f.g);
 assert.ok(!echo&&rage);assert.equal(s.combat.stage,'end');
 assert.equal(boot(storage).act('load').combat.level,3);
});
for(const build of [[2,0,0],[1,1,0],[1,0,1],[0,2,0],[0,1,1],[0,0,2]]){
 test('Warden can be beaten with '+build,()=>{
  const storage=new Map([[key,JSON.stringify({v:1,stage:'boss',build,trained:true})]]);
  const f=boot(storage);f.act('load');
  assert.equal(fight(f.g).s.combat.stage,'end');
 });
}

function clearRoom(g){
 let s=g.snapshot();
 const stage=s.combat.stage;
 for(let i=0;i<4200&&s.mode==='arena'&&s.combat.stage===stage;i++){
  const p=s.player,c=s.combat,d=e=>Math.hypot(e.x-p.x,e.y-p.y);
  const target=c.enemies.filter(e=>e.hp).sort((a,b)=>d(a)-d(b))[0]||c.anchors?.find(a=>!a.lit);
  if(!target){s=g.step(1);continue;}
  const gap=d(target)||1,x=(target.x-p.x)/gap,y=(target.y-p.y)/gap;
  const dash=!c.dashCooldown&&c.enemies.some(e=>e.hp&&e.state==='windup'&&e.phaseDuration-e.phaseAge<.11&&d(e)<e.reach);
  const move=!target.hp||gap>60||dash;
  s=g.step(1,{x:move?x:0,y:move?y:0,aimX:x,aimY:y,repeat:gap<66,dash,shadow:!c.shadowCD,pulse:gap<124&&!c.pulse});
 }
 assert.notEqual(s.mode,'dead','Defeated in '+stage+' with '+s.combat.gear);
 assert.notEqual(s.combat.stage,stage);
 return s.combat.stage;
}
for(const weapon of ['power','life'])for(const rune of ['power','life']){
 test('Acts II and III from v11, '+weapon+' / '+rune,()=>{
  const storage=new Map([[key,JSON.stringify({v:1,stage:'end',trained:true,build:[0,0,2]})]]);
  let f=boot(storage);f.act('load');
  assert.equal(f.act('continue').combat.stage,'forge');
  assert.equal(f.act(weapon).combat.stage,'atlas');
  f.act('flood');assert.equal(clearRoom(f.g),'atlas');
  assert.equal(f.act('flood').combat.stage,'atlas');
  assert.equal(f.act('lift').combat.stage,'lift');
  assert.equal(clearRoom(f.g),'atlas');f.act('belfry');assert.equal(clearRoom(f.g),'classTrial');
  assert.equal(f.act('continue').combat.stage,'camp');
  assert.equal(f.act(rune).combat.stage,'atlas');f.act('vault');
  f=boot(storage);const saved=f.act('load');
  assert.equal(saved.combat.gear.join(),[weapon==='power'?1:2,rune==='power'?1:2].join());
  assert.equal(clearRoom(f.g),'army');f.act(weapon);
  f=boot(storage);assert.equal(f.act('load').combat.ally,weapon==='power'?1:2);
  f.act('rescue');assert.equal(clearRoom(f.g),'atlas');assert.equal(f.act('heart').combat.stage,'voice');
  f.act('continue');assert.equal(clearRoom(f.g),'home');
  assert.equal(f.snap().combat.level,8);
  const end=storage.get(key);assert.equal(f.act('challenge').combat.enemies[0].hp,820);
  assert.equal(f.g.step(1200).mode,'dead');f.act('retry');
  assert.equal(f.snap().combat.challenge,true);assert.equal(storage.get(key),end);
  assert.equal(boot(storage).act('load').combat.stage,'home');
 });
}
test('Equipment, skill gates and independent wave record survive a reload',()=>{
 const storage=new Map([[key,JSON.stringify({v:1,stage:'home',trained:true,gear:[1,2],build:[2,0,0],mask:127})]]);
 const f=boot(storage);f.act('load');
 const slot=storage.get(key);f.act('waves');
 const s=f.g.step(1,{shadow:true,pulse:true});
 assert.ok(s.combat.echo>0&&s.combat.shadowCD>8&&s.combat.pulse===3);
 assert.equal(clearRoom(f.g),'flood');assert.equal(f.snap().combat.wave,2);
 assert.equal(storage.get(key),slot);
 assert.equal(boot(storage).act('load').combat.record,1);
});
test('Choose rescue first, reload extraction and go back to map without losing XP',()=>{
 const storage=new Map([[key,JSON.stringify({v:1,stage:'atlas',mask:15,gear:[1,1],trained:true,build:[0,1,1]})]]);
 const f=boot(storage);assert.equal(f.act('load').combat.level,5);
 f.act('rescue');assert.equal(clearRoom(f.g),'army');
 const n=boot(storage);assert.equal(n.act('load').combat.stage,'army');
 assert.equal(n.act('life').combat.xp,810);
 n.act('vault');n.act('pause');assert.equal(n.act('atlas').combat.stage,'atlas');
 assert.equal(n.snap().combat.xp,810);assert.equal(n.act('rescue').combat.stage,'atlas');
});
test('Impulse and extraction stay locked at level two; the first gate grants only impulse',()=>{
 const storage=new Map([[key,JSON.stringify({v:1,stage:'atlas',mask:0,gear:[2,0],trained:true,build:[0,1,1]})]]);
 const f=boot(storage);f.act('load');f.act('lift');
 assert.equal(f.g.step(1,{pulse:true,shadow:true}).combat.pulse,0);
 assert.equal(clearRoom(f.g),'atlas');
 f.act('boss');const c=f.g.step(1,{pulse:true,shadow:true}).combat;
 assert.equal(c.pulse,4);assert.equal(c.echo,0);
});
