'use strict';
const test = require('node:test'), assert=require('node:assert/strict');
const fs = require('node:fs'), vm=require('node:vm'), path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const html=read('index.html');
function setup(){
  const entries={},noop=()=>{},events={};
  const node=id=>entries[id]??={
    id, dataset:{}, hidden:false,style:{},classList:{toggle(key,v){this[key]=v;}},
    setAttribute(k,v){this[k]=v;},addEventListener(type,fn){events[id+':'+type]=fn;},
    querySelector:s=>node(id+' '+s),replaceChildren:noop,blur(){doc.activeElement=null;},
    focus(){doc.activeElement=this;events[id+':focus']?.();},
  };
  const doc={body:node('body'),getElementById:node,activeElement:null,querySelectorAll:()=>[]};
  const win={document:doc,Input:{device:'keyboard',releaseStick:noop},addEventListener:noop};
  win.window=win;vm.runInNewContext(read('ui.js'),win);
  return {ui:win.UI,node};
}
test('The new name is present in browser and menu, with the existing chapter in the reader',()=>{
  assert.match(html,/<title>Never-Ending Leveling<\/title>/);
  const name=html.match(/<h1 id="heading"[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
  assert.equal(name,'Never-Ending Leveling');
  assert.match(html,/Manga: Ostatni sygnał/);
  assert.match(html,/class="menuOrnament"/);
  assert.doesNotMatch(html+read('input.js')+read('ui.js'), /fightComplete|id="complete"|data-action="fight"/);
});
test('Default highlighted choice follows the real save, focus can still choose New Game',()=>{
  const {node,ui}=setup();
  ui.render({mode:'title',save:{available:false}});
  assert.equal(node('title').dataset.choice,'newGame');assert.ok(node('loadGame').disabled);
  ui.render({mode:'title',save:{available:true,label:'Rozwidlenie'}});
  assert.equal(node('title').dataset.choice,'loadGame');assert.equal(node('loadGame').disabled,false);
  node('newGame').focus();
  ui.render({mode:'title',save:{available:true,label:'Rozwidlenie'}});
  assert.equal(node('title').dataset.choice,'newGame');
  node('soundTitle').focus();
  ui.render({mode:'title',save:{available:true},muted:true});
  assert.equal(node('title').dataset.choice,'soundTitle');assert.equal(node('soundLabel').textContent,'Włącz dźwięk');
});
test('A live exit outside the viewport has an edge waypoint, not an interact button or overlay',()=>{
  const {node,ui}=setup();
  const snap={mode:'play',phase:'exit',exit:{x:1120,y:270},player:{moving:true},objective:'Przejdź przez śluzę',caption:'Sygnał za śluzą.',view:{width:320,height:568,x:600,y:40,zoom:1.2}};
  ui.render(snap);
  assert.equal(node('play').hidden,false);assert.equal(node('waypoint').hidden,false);
  assert.equal(node('waypoint').style.top,'264px');assert.ok(node('interact').hidden);
  assert.equal(node('objective').textContent,snap.objective);
  snap.view.x=930;ui.render(snap);
  assert.equal(node('waypoint').hidden,true);assert.equal(node('play').dataset.phase,'exit');
});
