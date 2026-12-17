/*
 * Development-only plate capture, direct from the game renderer with fixed inputs.
 * No generated reference imagery is needed and the deployed build never loads this.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas');
const dist=path.resolve(__dirname,'../dist');
const output=path.resolve(__dirname,'../notes/pixel-captures');
fs.mkdirSync(output,{recursive:true});
const noop=()=>{};

async function capture(width,height,dpr,reduce,stages){
  const c=createCanvas(1,1);
  c.getBoundingClientRect=()=>({width,height});
  const scope={URLSearchParams,Math,console,devicePixelRatio:dpr,location:{search:'?qa'},
    matchMedia:()=>({matches:reduce}),addEventListener:noop,
    document:{getElementById:()=>c,createElement:()=>createCanvas(1,1),addEventListener:noop}};
  scope.window=scope;
  vm.createContext(scope);
  for(const name of ['pixel-actors.js','art.js','game.js'])vm.runInContext(fs.readFileSync(path.join(dist,name),'utf8'),scope,{filename:name});
  assert.equal(await scope.Scene.ready,true);
  const g=scope.Game;
  function save(key){
    if(reduce||!stages.includes(key))return;
    fs.writeFileSync(path.join(output,width+'x'+height+'-'+key+'.png'),c.toBuffer('image/png'));
  }
  g.action('start');g.action('skip');g.step(1);save('entry');
  assert.match(g.step(56,{x:1}).interact,/Iwą/);save('meet');
  g.action('interact');assert.equal(g.snapshot().mode,'dialogue');
  for(let i=0;i<3;i++)g.action('accept');
  g.step(75,{x:1});g.step(67,{y:-1});g.step(118,{x:1});g.step(3);
  assert.match(g.snapshot().interact,/znacznik/);save('fork');
  g.action('interact');g.step(14);
  assert.equal(g.snapshot().phase,'listen');
  assert.equal(g.snapshot().marked,true);
  save('plant');
  g.step(196);
  assert.equal(g.snapshot().phase,'reply');
  assert.equal(g.snapshot().answered,true);
  save('reply');
  g.step(110);
  assert.equal(g.snapshot().phase,'exit');
  console.log('Pełne przejście: '+width+'×'+height+', DPR '+dpr+', reduced motion '+reduce+'.');
}

(async()=>{
  for(const [w,h,dpr] of [[1280,720,1],[390,844,2],[844,390,2]])for(const reduce of [false,true]){
    await capture(w,h,dpr,reduce,['entry','meet','fork','plant','reply']);
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
