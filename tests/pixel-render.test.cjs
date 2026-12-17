'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const source=readFileSync(resolve(__dirname,'../dist/game.js'),'utf8');
const noop=()=>{};

function run(canvas,viewport,dpr){
  canvas.getBoundingClientRect=()=>viewport;
  const sandbox={document:{getElementById:()=>canvas,createElement:()=>createCanvas(1,1),addEventListener:noop},
    devicePixelRatio:dpr,location:{search:'?qa'},URLSearchParams,Math,console,addEventListener:noop,
    Scene:{draw(c,s){
      const {x,y,width,height}=s.view;
      c.fillStyle='#404069';
      c.fillRect(x-4,y-4,width+8,height+8);
      c.fillStyle='#d08c41';
      for(let i=4*Math.floor(x/4);i<x+width+4;i+=4)c.fillRect(i,y-4,2,height+8);
    }}};
  sandbox.window=sandbox;
  vm.runInNewContext(source,sandbox,{filename:'game.js'});
  sandbox.Game.action('start');sandbox.Game.action('skip');
  sandbox.Game.step(20,{x:1});
  return sandbox.Game;
}

function tiledBacking(canvas,cell){
  const w=Math.min(canvas.width,150),h=40;
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const at=(x,y)=>(pixels[(y*w+x)*4]<<16)|(pixels[(y*w+x)*4+1]<<8)|pixels[(y*w+x)*4+2];
  const colors=new Set();
  for(let y=cell;y+cell<h;y+=cell)for(let x=cell;x+cell<w;x+=cell){
    const base=at(x,y);
    colors.add(base);
    for(let dy=0;dy<cell;dy++)for(let dx=0;dx<cell;dx++){
      assert.equal(at(x+dx,y+dy),base,'Interpolated or fractional backing pixel at '+(x+dx)+','+(y+dy));
    }
  }
  assert.ok(colors.size>1,'Pixel test cannot pass on a flat/blank image');
}

test('Moving desktop camera paints full 3×3 device-pixel blocks, without adjacent color bleed',()=>{
  const canvas=createCanvas(1,1);
  const game=run(canvas,{width:1280,height:720},1);
  assert.equal(canvas.width,1280);
  assert.equal(canvas.height,720);
  assert.ok(game.snapshot().player.x>146,'Test must move the world camera');
  tiledBacking(canvas,3);
});

test('Switching to a phone and then rotating retains crisp full cells and unchanged input/camera projection',()=>{
  const canvas=createCanvas(1,1), viewport={width:390,height:844};
  const game=run(canvas,viewport,2);
  assert.equal(canvas.width,780);
  assert.equal(canvas.height,1688);
  tiledBacking(canvas,7);
  const {player}=game.snapshot();
  Object.assign(viewport,{width:844,height:390});
  const after=game.step(0);
  assert.equal(canvas.width,1688);
  assert.equal(canvas.height,780);
  assert.deepEqual(after.player,player,'Resizing must not move the player');
  assert.equal(after.view.width,844);
  assert.equal(after.view.height,390);
  assert.ok(after.view.heroScreenRatio>=.12&&after.view.heroScreenRatio<=.14);
  tiledBacking(canvas,3);
});
