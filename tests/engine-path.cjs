'use strict';
const assert=require('node:assert/strict');

// A single test-fixture entrance through the real chapter's public actions.
// Each gameplay test still starts with unmodified game state.
function atSignal(g,{skip=true}={}){
  g.action('start');
  assert.equal(g.snapshot().mode,'comic');
  if(skip)g.action('skip');else {g.action('next');g.action('next');}
  assert.equal(g.snapshot().mode,'play');
  g.step(56,{x:1});
  assert.match(g.snapshot().interact,/Iwą/);g.action('interact');
  for(let i=0;i<3;i++)g.action('accept');
  g.step(75,{x:1});g.step(67,{y:-1});g.step(118,{x:1});
  assert.match(g.snapshot().interact,/znacznik/);g.action('interact');
  const s=g.step(380);
  assert.equal(s.mode,'play');assert.equal(s.phase,'exit');assert.equal(s.answered,true);
  return s;
}
function enterArena(g){
  assert.equal(g.snapshot().phase,'exit');
  for(let n=0;n<190;n++){
    const s=g.step(1,{x:1});
    if(s.mode==='arena'){g.step(1);return g.snapshot();}
  }
  assert.fail('Unable to enter arena after walking through the manual portal');
}
module.exports={atSignal,enterArena};
