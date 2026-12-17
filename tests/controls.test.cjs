/*
 * Device adapter contract only. This synthetic browser surface exercises edge
 * conditions (key repeats, disconnects, pointer cancel), not real hardware.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'../dist/input.js'),'utf8');
const noop=()=>{};
function emitter(other={}){
  const events={};
  return {...other,
    addEventListener(key,fn){(events[key]??=[]).push(fn)},
    emit(key,event={}){for(const fn of events[key]||[])fn({preventDefault:noop,...event})}
  };
}
function setup(){
  const controls={},actions=[],pads=[];
  const knob={style:{}},html={dataset:{}},body={dataset:{mode:'play'}};
  const get=id=>controls[id]??=emitter({
    id,querySelector:()=>knob,classList:{add:noop,remove:noop},
    getBoundingClientRect:()=>({width:100,height:100,left:15,top:26}),
    setPointerCapture:noop,hasPointerCapture:()=>false,releasePointerCapture:noop,
    focus(){doc.activeElement=this},click(){actions.push(id)}
  });
  const doc=emitter({documentElement:html,body,activeElement:null,getElementById:get});
  const env=emitter({navigator:{maxTouchPoints:0,getGamepads:()=>pads},document:doc,
    Game:{action:n=>actions.push(n)},matchMedia:()=>({matches:false})});
  env.window=env;vm.runInNewContext(src,env,{filename:'input.js'});
  const press=(code,down=true,extra={})=>doc.emit(down?'keydown':'keyup',{code,...extra});
  const pointer=(type,x,y,id=1)=>get('joystick').emit('pointer'+type,{button:0,pointerId:id,clientX:x,clientY:y,pointerType:'touch'});
  const read=()=>env.Input.read();
  const mode=n=>{body.dataset.mode=n;doc.activeElement=null};
  return {env,press,pointer,read,actions,pads,mode,get,doc};
}
test('Both sets of movement keys are normalized and a focus loss clears held keys',()=>{
  const f=setup();
  for(const [code,axis,dir] of [['KeyA','x',-1],['KeyD','x',1],['KeyW','y',-1],['KeyS','y',1],
      ['ArrowLeft','x',-1],['ArrowRight','x',1],['ArrowUp','y',-1],['ArrowDown','y',1]]){
    f.press(code);assert.equal(f.read()[axis],dir);f.press(code,false);assert.equal(f.read()[axis],0);
  }
  f.press('KeyA');f.press('ArrowDown');const v=f.read();
  assert.ok(v.x<0&&v.y>0&&Math.hypot(v.x,v.y)<=1.00001);
  f.env.emit('blur');assert.ok(!f.read().x&&!f.read().y);
});
test('Interaction uses one edge per press, including a tap shorter than a frame',()=>{
  const f=setup();
  f.press('KeyE');f.press('KeyE',false);
  assert.equal(f.read().interact,true);assert.equal(f.read().interact,false);
  f.mode('dialogue');f.press('KeyE');
  assert.equal(f.read().accept,true);
  f.press('KeyE',true,{repeat:true});assert.equal(f.read().accept,false);assert.equal(f.read().accept,false);
  f.press('KeyE',false);f.press('KeyP');assert.ok(f.read().pause);
  f.press('KeyP',false);f.press('Escape');assert.ok(f.read().back);
});
test('Touch joystick: center dead zone, independent second pointer, OS cancel and rotation',()=>{
  const f=setup();f.pointer('down',65,76);
  assert.ok(!f.read().x&&!f.read().y);
  f.pointer('move',107,76);assert.equal(f.read().x,1);
  f.pointer('move',22,76,2);f.pointer('up',22,76,2);assert.equal(f.read().x,1);
  f.pointer('cancel',107,76);assert.equal(f.read().x,0);
  f.pointer('down',65,8);assert.ok(f.read().y<-.9999);
  f.env.emit('resize');assert.equal(f.read().y,0);
  f.mode('comic');f.pointer('down',105,76);assert.equal(f.read().x,0);
});
test('Virtual pad: deadzone, stick, D-pad, A/B/Start, held press, skip, mute, disconnect',()=>{
  const f=setup(),p={connected:true,axes:[.08,-.06,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  const press=(id,on=true)=>{p.buttons[id]={value:on?1:0,pressed:on};return f.read()};
  f.pads.push(p);assert.ok(!f.read().x&&!f.read().y);
  p.axes=[-.8,.75,0,0];assert.ok(f.read().x<-.5&&f.read().y>.4);
  p.axes.fill(0);assert.equal(press(15).x,1);press(15,false);
  assert.ok(press(0).accept);assert.equal(f.read().accept,false);press(0,false);
  assert.ok(press(1).pause);press(1,false);
  f.mode('dialogue');assert.ok(press(9).pause);press(9,false);
  f.mode('pause');assert.ok(press(1).back);press(1,false);
  f.mode('title');press(2);press(2,false);press(3);press(3,false);
  assert.deepEqual(f.actions,['mute']);
  f.mode('play');p.axes[0]=1;assert.equal(f.read().x,1);
  f.pads.length=0;assert.equal(f.read().x,0);
});
test('Menu traversal: arrows choose the selected action; no interaction leaks to gameplay',()=>{
  const f=setup();f.mode('title');f.get('loadGame').focus();
  f.press('ArrowUp');assert.equal(f.doc.activeElement.id,'newGame');
  f.press('ArrowUp',false);f.press('Enter');assert.deepEqual(f.actions,['newGame']);
  f.press('Enter',false);f.mode('play');const state=f.read();
  assert.equal(state.x,0);assert.equal(state.y,0);assert.equal(state.accept,false);
});
test('Reader navigation: PageUp/PageDown and vertical stick scroll, D-pad changes focus; no accidental page advance',()=>{
  const f=setup(),events=[];
  f.mode('comic');f.env.UI={scrollReader:dy=>events.push(dy)};
  f.press('PageDown');f.press('PageUp');assert.ok(events[0]>0 && events[1]<0);
  const p={connected:true,axes:[.02,.92,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  f.pads.push(p);
  for(let i=0;i<5;i++){
    const r=f.read();
    assert.ok(!r.x&&!r.y&&!r.accept&&!r.back&&!r.interact&&!r.pause);
  }
  assert.equal(events.length,7);assert.ok(events.slice(2).every(dy=>dy>0));
  p.axes=[0,-1];f.read();assert.ok(events.at(-1)<0);
  p.axes.fill(0);f.read();
  for(const id of ['back','transcriptToggle']){
    p.buttons[13].pressed=true;f.read();assert.equal(f.doc.activeElement.id,id);
    p.buttons[13].pressed=false;f.read();
  }
  p.buttons[0].pressed=true;assert.ok(!f.read().accept);assert.deepEqual(f.actions,['transcriptToggle']);
  p.buttons[0].pressed=false;f.read();f.mode('play');p.axes=[0,-1];assert.equal(f.read().y,-1);
  assert.equal(events.length,8);
});
test('Arena keyboard uses one J/Space edge and never lets combat commands leak into the manga',()=>{
  const f=setup();f.mode('arena');
  f.press('KeyJ');f.press('KeyJ',false);f.press('Space');f.press('Space',false);
  const tap=f.read();assert.equal(tap.attack,true);assert.equal(tap.dash,true);assert.equal(tap.accept,false);
  const rest=f.read();assert.ok(!rest.attack&&!rest.dash);
  f.press('KeyJ');f.mode('comic');assert.ok(!f.read().attack);
});
test('Unfocused Enter/A hand off the default action; an available save remains selectable',()=>{
  const f=setup();f.mode('title');
  f.press('Enter');assert.ok(f.read().accept);assert.deepEqual(f.actions,[]);f.press('Enter',false);
  f.get('loadGame').focus();f.press('Enter');assert.deepEqual(f.actions,['loadGame']);assert.ok(!f.read().accept);f.press('Enter',false);
  f.mode('title');const p={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  f.pads.push(p);p.buttons[0].pressed=true;assert.ok(f.read().accept);
  assert.deepEqual(f.actions,['loadGame']);
});
test('Canvas mouse aim uses screen coordinates and LMB queues a single attack',()=>{
  const f=setup();f.mode('arena');const ground=f.get('game');
  ground.emit('pointermove',{pointerType:'mouse',clientX:64,clientY:71,pointerId:1});
  let r=f.read();assert.equal(r.aimMode,'pointer');assert.equal(r.aimX,49);assert.equal(r.aimY,45);assert.ok(!r.attack);
  ground.emit('pointerdown',{pointerType:'mouse',clientX:65,clientY:72,pointerId:1,button:0});
  r=f.read();assert.ok(r.attack);assert.equal(r.aimX,50);assert.equal(r.aimY,46);
  assert.ok(!f.read().attack,'An unchanged pointer retriggers attack');
  f.env.emit('blur');assert.equal(f.read().aimMode,undefined);
});
test('Pad can move left and aim right independently and maps X to strike and A to dodge',()=>{
  const f=setup(),p={connected:true,axes:[-.90,0,.92,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  f.mode('arena');f.pads.push(p);let r=f.read();
  assert.ok(r.x<-.8&&r.aimX>.8);assert.equal(r.aimMode,'axis');
  p.buttons[0].pressed=true;p.buttons[2].pressed=true;r=f.read();assert.ok(r.attack&&r.dash&&!r.accept);
  r=f.read();assert.ok(!r.attack&&!r.dash);p.axes[2]=.05;
  assert.equal(f.read().aimMode,undefined,'Right stick inside dead zone steers the sword');
});
test('A touch attack does not release the movement finger and a cancelled button does not repeat',()=>{
  const f=setup();f.mode('arena');f.pointer('down',65,76,17);f.pointer('move',107,76,17);
  const a=f.get('attackButton');
  a.emit('pointerdown',{pointerType:'touch',pointerId:19,button:0});
  let r=f.read();assert.equal(r.x,1);assert.ok(r.attack);
  a.emit('pointercancel',{pointerType:'touch',pointerId:19,button:0});
  r=f.read();assert.equal(r.x,1);assert.ok(!r.attack);
  const j=f.get('dashButton');j.emit('pointerdown',{pointerType:'touch',pointerId:20,button:0});
  assert.ok(f.read().dash);j.emit('pointerup',{pointerType:'touch',pointerId:20,button:0});
  f.pointer('up',107,76,17);r=f.read();assert.ok(!r.x&&!r.dash);
});
test('T and Xbox Y skip training as single presses, without replacing the mute control in the title',()=>{
  const f=setup();f.mode('arena');
  f.press('KeyT');f.press('KeyT',true,{repeat:true});f.press('KeyT',false);
  assert.deepEqual(f.actions,['skipTutorial']);
  const p={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  f.pads.push(p);
  p.buttons[3].pressed=true;f.read();f.read();p.buttons[3].pressed=false;f.read();
  assert.deepEqual(f.actions,['skipTutorial','skipTutorial']);
  f.mode('title');p.buttons[3].pressed=true;f.read();assert.equal(f.actions.at(-1),'mute');
});


test('Pad skips unavailable Load and can select it only when enabled',()=>{
  const f=setup();f.mode('title');f.get('newGame').focus();f.get('loadGame').disabled=true;
  const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  f.pads.push(pad);
  const down=on=>{pad.buttons[13].pressed=on;f.read()};
  down(true);assert.equal(f.doc.activeElement.id,'soundTitle');down(false);
  f.get('newGame').focus();f.get('loadGame').disabled=false;
  down(true);assert.equal(f.doc.activeElement.id,'loadGame');down(false);
  pad.buttons[0].pressed=true;assert.ok(!f.read().accept);
  assert.deepEqual(f.actions,['loadGame']);
});
test('Enter on the default cancel in the confirmation does not activate overwrite',()=>{
  const f=setup();f.mode('confirmNew');f.get('confirmNewCancel').focus();
  f.press('Enter');assert.deepEqual(f.actions,['confirmNewCancel']);
  f.press('Enter',false);f.press('Tab');assert.equal(f.doc.activeElement.id,'confirmNewAccept');
  f.press('Tab',false);f.press('Tab',true,{shiftKey:true});assert.equal(f.doc.activeElement.id,'confirmNewCancel');
});
