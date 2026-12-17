(() => {
  'use strict';
  const root = document.documentElement;
  const mode = () => document.body.dataset.mode;
  const walking = current => current === 'play' || current === 'arena';
  const button = id => document.getElementById(id);
  const menus = {
    title: ['newGame', 'loadGame', 'soundTitle'],
    confirmNew: ['confirmNewCancel', 'confirmNewAccept'],
    comic: ['next', 'back', 'transcriptToggle', 'skip'],
    pause: ['resume', 'soundPause','pauseAtlas', 'replay'],
    dialogue: ['advance'],
    dead: ['retry','deadAtlas','deathExit'],
    victory: ['pin0','pin1','pin2','pin3','pin4','pin5','pin6','atlasExit','power','life','agility','leaveArena','waves','challenge','chapterMenu']
  };
  const stick = button('joystick');
  const knob = stick.querySelector('i');
  const canvas = button('game');
  const held = new Set();
  const taps = new Set();
  const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  const keys = new Set([...arrows, 'KeyW','KeyA','KeyS','KeyD','Enter','NumpadEnter','Space',
                        'KeyE','KeyF','KeyJ','KeyQ','KeyK','KeyT','Escape','KeyM','KeyP','Backspace']);
  let pointer = null, stickVector = [0,0], padDirection = 0, lastPad = {};
  let origin = null;
  let padAvailable = true;
  let cursor = null;
  const combatContacts = new Map();
  function setDevice(name) {
    if (root.dataset.device === name) return;
    root.dataset.device = name;
    window.UI?.deviceChanged?.();
  }
  setDevice(matchMedia('(pointer: coarse), (hover: none)').matches || navigator.maxTouchPoints > 0 ? 'touch' : 'keyboard');
  function vector(x, y, dead = 0) {
    const d = Math.hypot(x,y);
    if (!Number.isFinite(d) || d <= dead) return [0,0];
    const scale = Math.min(1, (d - dead)/(1 - dead))/d;
    return [x*scale, y*scale];
  }
  function selectable() {
    return (menus[mode()] || []).filter(id => {
      const el=button(id);
      return el && !el.disabled && !el.hidden;
    });
  }
  function focusStep(step) {
    const menu = selectable();
    if (!menu.length) return;
    const active = menu.indexOf(document.activeElement?.id);
    const highlighted = mode()==='title' ? button('title').dataset?.choice : null;
    const current = active >= 0 ? active : Math.max(0,menu.indexOf(highlighted));
    button(menu[(current+step+menu.length)%menu.length]).focus({preventScroll:mode()!=='victory'});
  }
  function activateSelected() {
    const el = document.activeElement;
    if (!el || !selectable().includes(el.id)) return false;
    el.click();
    return true;
  }
  function keydown(event) {
    const code = event.code;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = mode();
    if (current === 'confirmNew' && code === 'Tab') {
      event.preventDefault();focusStep(event.shiftKey ? -1 : 1);return;
    }
    if (current === 'comic' && (code === 'PageDown' || code === 'PageUp')) {
      event.preventDefault();
      window.UI?.scrollReader?.(code === 'PageDown' ? 320 : -320);
      return;
    }
    if (!keys.has(code)) return;
    if (current === 'comic' && document.activeElement?.id === 'readerScroll' &&
        (code === 'ArrowUp' || code === 'ArrowDown')) return; // Normal keyboard scrolling.
    event.preventDefault();
    if (event.repeat || held.has(code)) return;
    setDevice('keyboard');
    held.add(code);
    if (arrows.includes(code) && !walking(current)) {
      if (current === 'comic' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
        taps.add(code === 'ArrowLeft' ? 'back' : 'accept');
      } else if (menus[current]) {
        focusStep(code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1);
      }
    } else if (code === 'Escape' || code === 'Backspace') {
      taps.add(walking(current) ? 'pause' : 'back');
    } else if (code === 'KeyP') {
      if (walking(current) || current === 'pause' || current === 'dialogue') taps.add('pause');
    } else if (code === 'KeyM') {
      window.Game?.action('mute');
    } else if(current==='arena'&&code==='KeyQ') taps.add('shadow');
    else if(current==='arena'&&code==='KeyK') taps.add('pulse');
    else if (current === 'arena' && code === 'KeyT') {
      window.Game?.action('skipTutorial');
    } else if (current === 'arena' && (code === 'KeyJ' || code === 'Space')) {
      taps.add(code === 'KeyJ' ? 'attack' : 'dash');
    } else if (code === 'KeyE' || code === 'KeyF') {
      if (current === 'play' || current === 'dialogue') taps.add(current === 'play' ? 'interact' : 'accept');
    } else if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') {
      const focused = document.activeElement;
      if (walking(current) && focused?.id === 'pauseButton') taps.add('pause');
      else if (current === 'arena' && ['attackButton','dashButton','skipTutorial'].includes(focused?.id)) focused.click();
      else if (current === 'arena') return;
      else if (!activateSelected()) taps.add('accept');
    }
  }
  document.addEventListener('keydown', keydown);
  document.addEventListener('keyup', e => held.delete(e.code));
  document.addEventListener('pointerdown', e => {
    setDevice(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'keyboard');
  }, true);
  function drag(e) {
    if (pointer !== e.pointerId || !origin) return;
    e.preventDefault();
    const [x,y] = stickVector = vector((e.clientX-origin.x)/origin.r, (e.clientY-origin.y)/origin.r,.09);
    knob.style.transform = 'translate(' + x * origin.r + 'px,' + y * origin.r + 'px)';
  }
  function releaseStick(e) {
    if (pointer === null || (e && pointer !== e.pointerId)) return;
    const previous = pointer;
    pointer = origin = null;
    stickVector = [0,0];
    if (stick.hasPointerCapture?.(previous)) stick.releasePointerCapture(previous);
    knob.style.transform = '';
    stick.classList.remove('moving');
  }
  stick.addEventListener('pointerdown', e => {
    if (pointer !== null || !walking(mode()) || e.button !== 0) return;
    setDevice('touch');
    const r = stick.getBoundingClientRect();
    origin = {x:r.left+r.width/2, y:r.top+r.height/2, r:r.width*.30};
    pointer = e.pointerId;
    try { stick.setPointerCapture(pointer); } catch { /* pointer may have already ended */ }
    stick.classList.add('moving');
    drag(e);
  });
  stick.addEventListener('pointermove', drag);
  ['pointerup','pointercancel','lostpointercapture'].forEach(t => stick.addEventListener(t,releaseStick));
  stick.addEventListener('contextmenu', e => e.preventDefault());

  function aimAtPointer(e) {
    if (mode() !== 'arena' || e.pointerType !== 'mouse') return false;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    cursor = {aimMode:'pointer',aimX:e.clientX-r.left,aimY:e.clientY-r.top};
    setDevice('keyboard');
    return true;
  }
  let mouseAttack=false;
  window.addEventListener('pointerup',()=>{mouseAttack=false;});
  window.addEventListener('pointercancel',()=>{mouseAttack=false;});
  canvas.addEventListener('pointermove',aimAtPointer);
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !aimAtPointer(e)) return;
    e.preventDefault();
    mouseAttack=true;taps.add('attack');
  });
  for (const [id,kind] of [['shadowButton','shadow'],['pulseButton','pulse'],['attackButton','attack'],['dashButton','dash']]) {
    const btn = button(id);
    if (!btn) continue;
    const release = e => {
      if (!combatContacts.has(btn) || (e && combatContacts.get(btn) !== e.pointerId)) return;
      const prev = combatContacts.get(btn);
      combatContacts.delete(btn);
      btn.classList.remove('pressed');
      if (btn.hasPointerCapture?.(prev)) btn.releasePointerCapture(prev);
    };
    btn.addEventListener('pointerdown', e => {
      if (mode() !== 'arena' || e.button !== 0 || combatContacts.has(btn)) return;
      if (e.pointerType === 'touch' || e.pointerType === 'pen') setDevice('touch');
      e.preventDefault();
      combatContacts.set(btn,e.pointerId);
      btn.classList.add('pressed');
      try { btn.setPointerCapture(e.pointerId); } catch { /* Optional for synthetic pointers. */ }
      taps.add(kind);
    });
    for (const e of ['pointerup','pointercancel','lostpointercapture']) btn.addEventListener(e,release);
    btn.addEventListener('click', e => {
      // Assistive/keyboard activation was not handled by a physical pointer.
      if (mode() === 'arena' && e.detail === 0) taps.add(kind);
    });
    btn.addEventListener('contextmenu',e=>e.preventDefault());
  }
  function releaseCombat() {
    for (const [btn,id] of combatContacts) {
      btn.classList.remove('pressed');
      if (btn.hasPointerCapture?.(id)) btn.releasePointerCapture(id);
    }
    combatContacts.clear();
    mouseAttack=false;taps.delete('shadow');taps.delete('pulse');taps.delete('attack');taps.delete('dash');
    cursor=null;
  }

  function readPad() {
    if (!padAvailable || !navigator.getGamepads) return [0,0];
    let pad;
    try { pad = Array.from(navigator.getGamepads()).find(p => p && p.connected !== false); }
    catch { padAvailable = false; return [0,0]; } // Some embedded readers disallow Gamepad API.
    if (!pad) { lastPad = {}; padDirection = 0; return [0,0]; }
    const down = i => !!pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > .5;
    const padNow = {rb:down(5),a:down(0),b:down(1),x:down(2),y:down(3),start:down(9)};
    const edge = name => padNow[name] && !lastPad[name];
    if (navigator.userActivation?.hasBeenActive && Object.keys(padNow).some(edge)){
      window.Game?.action('padAudio');
    }
    const dx = +down(15) - +down(14), dy = +down(13) - +down(12);
    const [ax,ay] = vector(pad.axes[0] || 0,pad.axes[1] || 0,.19);
    const [x,y] = dx || dy ? vector(dx,dy) : [ax,ay];
    const current = mode();
    const [rx,ry] = current === 'arena' ? vector(pad.axes[2] || 0,pad.axes[3] || 0,.22) : [0,0];
    if (x || y || rx || ry || Object.values(padNow).some(Boolean)) setDevice('gamepad');
    const analogScroll = current === 'comic' && !dx && !dy && Math.abs(ay) > .27 && Math.abs(ay) > Math.abs(ax);
    if (analogScroll) window.UI?.scrollReader?.(ay*12);
    const dir = !walking(current) && !analogScroll && Math.max(Math.abs(x),Math.abs(y)) > .5
      ? (Math.abs(x)>Math.abs(y) ? Math.sign(x)*2 : Math.sign(y)) : 0;
    if (dir && !padDirection && menus[current]?.length > 1) {
      if (current === 'comic' && Math.abs(dir) === 2) taps.add(dir > 0 ? 'accept' : 'back');
      else focusStep(Math.sign(dir));
    }
    padDirection = dir;
    if (edge('start') && (walking(current) || current === 'pause' || current === 'dialogue')) taps.add('pause');
    else if (edge('b')) taps.add(walking(current) ? 'pause' : 'back');
    else if (current === 'arena') {
      if (edge('x')) taps.add('attack');
      if (edge('a')) taps.add('dash');
      if(edge('rb'))taps.add('shadow');
      if (edge('y')) {window.Game?.action('skipTutorial');taps.add('pulse');}
    }
    else if (edge('x') && current === 'comic') window.Game?.action('skip');
    else if (edge('y') && (current === 'title' || current === 'pause')) window.Game?.action('mute');
    else if (edge('a') && !activateSelected()) taps.add('accept');
    lastPad = padNow;
    return [x,y,rx,ry];
  }
  function read() {
    const [px,py,rx,ry] = readPad();
    const current = mode();
    const right = held.has('ArrowRight') || held.has('KeyD');
    const left = held.has('ArrowLeft') || held.has('KeyA');
    const down = held.has('ArrowDown') || held.has('KeyS');
    const up = held.has('ArrowUp') || held.has('KeyW');
    const [x,y] = walking(current) ?
      vector(+right - +left + px + stickVector[0], +down - +up + py + stickVector[1]) : [0,0];
    // Buffer a very short press until the next simulation frame, never between scenes.
    const inBattle = current === 'arena';
    const aim = inBattle && (rx || ry) ? {aimMode:'axis',aimX:rx,aimY:ry} :
      inBattle && root.dataset.device==='keyboard' ? cursor : null;
    const input = {x,y,accept:taps.has('accept'),interact:taps.has('interact'),
                   back:taps.has('back'),pause:taps.has('pause'),attack:inBattle&&taps.has('attack'),
                   dash:inBattle&&taps.has('dash'),shadow:inBattle&&taps.has('shadow'),pulse:inBattle&&taps.has('pulse'),
                   repeat:inBattle&&(held.has('KeyJ')||mouseAttack||!!lastPad.x||combatContacts.has(button('attackButton'))),...aim};
    taps.clear();
    return input;
  }
  function reset() {
    held.clear(); taps.clear(); releaseStick(); releaseCombat(); padDirection = 0;
  }
  window.addEventListener('blur', reset);
  window.addEventListener('resize', () => {releaseStick();releaseCombat();});
  window.Input = {read,reset,setDevice,releaseStick,releaseCombat,get device(){return root.dataset.device;}};
})();
