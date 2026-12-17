/* Managed preview only. Never unlock AudioContext from the harness.
 * Simulation time advances with real gameplay inputs; analyser evidence is
 * sampled against wall time. No user data or release save key is touched. */
'use strict';
const frame=document.getElementById('gameFrame'), log=document.getElementById('log');
const reload=document.getElementById('reloadAudio');
const banner=document.getElementById('preflight');
const SAVE='lowca-ostatni-sygnal/save-v1-qa', EPS=.00035;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=(condition,why)=>{if(!condition)throw new Error(why);};
const add=line=>{log.textContent+=line+'\n'; log.scrollTop=log.scrollHeight;};
let page, g;
const scene=()=>g.snapshot();
const sound=()=>{
 const data=g.audioStatus();
 check(data&&Number.isFinite(data.level)&&Number.isFinite(data.peak),'Brak odczytu głównego miernika');
 return data;
};
const sent=(name,data=sound())=>data.cueCounts?.[name]||0;
const radioList=data=>['signal1','signal2','signal3'].map(key=>sent(key,data));
const silent=s=>s.level<EPS&&s.peak<EPS*3;
const audible=s=>s.level>EPS&&s.peak>EPS;
const step=(frames=1, input={})=>g.step(frames,input);
function tap(id){
 const node=page.document.getElementById(id);
 check(node&&!node.disabled&&!node.closest('[hidden]'),'Brak aktywnego #'+id);
 node.click();step();
}
async function waitFor(predicate,why,limit=2300){
 const end=performance.now()+limit;
 let last=sound();
 while(!predicate(last)&&performance.now()<end){await sleep(25);last=sound();}
 check(predicate(last),why+' · '+ JSON.stringify({
   state:last.state,space:last.space,level:last.level,peak:last.peak,muted:last.muted,paused:last.paused
 }));
 return last;
}
function mustScene(mode,phase){
 const s=scene();
 check(s.mode===mode&&(!phase||s.phase===phase),'Stan gry: oczekiwano '+[mode,phase].join('/')+', jest '+s.mode+'/'+s.phase);
 return s;
}
async function boot(){
 reload.disabled=true;
 banner.textContent='Ładowanie podglądu…';banner.dataset.state='loading';
 try{
  check(!/\.chatgpt\.site$/i.test(location.hostname),'Użyj prywatnego podglądu testowego');
  localStorage.removeItem(SAVE);
  const loaded=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Gra nie załadowała się')),12000);
    frame.onload=()=>{clearTimeout(timer);resolve(frame.contentWindow);};
  });
  frame.src='../dist/index.html?qa&audio-test='+Date.now();
  page=await loaded;g=page.Game;
  check(g?.step&&g?.audioStatus,'Brak publicznego odczytu audio QA');
  mustScene('title');
  const before=sound();
  check(before.state==='locked'&&before.space==='menu'&&silent(before),'Audio działa przed wyborem gracza');
  // A synthetic event intentionally lacks trust and must not start audio.
  const heading=page.document.getElementById('heading');
  heading.dispatchEvent(new page.PointerEvent('pointerdown',{bubbles:true,pointerType:'mouse',button:0}));
  heading.dispatchEvent(new page.KeyboardEvent('keydown',{bubbles:true,code:'KeyZ'}));
  await sleep(45);
  check(sound().state==='locked'&&silent(sound()),'Nieufne zdarzenie uruchomiło audio');
  heading.addEventListener('click',event=>{if(event.isTrusted)runSuite();});
  banner.textContent='BLOKADA OK · kliknij w tytuł w ramce, żeby uruchomić cały test.';
  banner.dataset.state='ready';
 }catch(e){
  banner.textContent=e.message;banner.dataset.state='fail';log.className='fail';
 }finally{reload.disabled=false;}
}
async function titleAudio(){
 await waitFor(s=>s.state==='running'&&s.space==='menu'&&audible(s),'Brak sygnału menu po zaufanym geście');
 await sleep(520);
 const menu=sound();
 check(menu.level>=.006&&menu.peak<.6,'Po wejściu menu ma niesłyszalny albo zbyt głośny ambiens');
 const tickCount=sent('menu');
 const newButton=page.document.getElementById('newGame');
 newButton.focus({preventScroll:true});
 page.document.dispatchEvent(new page.KeyboardEvent('keydown',{bubbles:true,cancelable:true,code:'ArrowDown',key:'ArrowDown'}));
 page.document.dispatchEvent(new page.KeyboardEvent('keyup',{bubbles:true,cancelable:true,code:'ArrowDown',key:'ArrowDown'}));
 check(page.document.activeElement?.id==='soundTitle'&&sent('menu')===tickCount+1,'Wybór kolejnej pozycji menu nie gra kliknięcia');
 add('✓ Menu: sygnał po zaufanym geście, klik przy wyborze · RMS '+menu.level.toFixed(5)+', peak '+menu.peak.toFixed(5));
 tap('soundTitle');
 await waitFor(s=>s.muted&&silent(s),'Wycisz nie wygasił mastera');
 tap('soundTitle');
 await waitFor(s=>!s.muted&&s.state==='running'&&audible(s),'Włącz nie przywrócił mastera');
 add('✓ Przycisk wycisza i przywraca rzeczywisty sygnał mastera');
}
function walk(axis,target){
 for(let i=0;i<210;i++){
  const before=scene().player[axis], gap=target-before;
  if(Math.abs(gap)<4){step();return;}
  const ticks=Math.min(10,Math.max(1,Math.round(Math.abs(gap)/2.45)));
  const after=step(ticks,{[axis]:Math.sign(gap)}).player[axis];
  check(Math.abs(after-before)>.015,'Przeszkoda na '+axis+'='+before.toFixed(1)+' przed '+target);
 }
 throw new Error('Nie dotarto do '+axis+'='+target);
}
function transition(when,frames,why){
 for(let i=0;i<frames;i++){
  const value=when(scene());
  if(value)return value;
  step();
 }
 throw new Error(why);
}
async function pauseCheck(resume=true,wait=310){
 await waitFor(s=>s.paused&&silent(s),'Pauza nie wyciszyła miksu');
 await sleep(wait);
 if(resume){
  tap('resume');
  await waitFor(s=>!s.paused&&s.state==='running','Wznowienie nie przywróciło miksu');
 }
}
async function cadence(i,ticks,label){
 const steps=[];
 for(let j=0;j<ticks;j++){
  const previous=sent('step');
  const s=step(1,i);
  const a=sound(), count=sent('step',a);
  if(count!==previous){
   const visual=page.PixelActors.pose(s.player,{...s,plantedAt:null},s.time);
   check(count===previous+1&&a.lastStep?.side===visual.plant,'Nie ten but w klatce kontaktu: '+label);
   check(a.lastStep.side==='right'?a.lastStep.pan>0:a.lastStep.pan<0,'Lewy i prawy krok bez subtelnej panoramy');
   if(steps.length)check(a.lastStep.side!==steps[steps.length-1].side,'Zduplikowana stopa: '+label);
   steps.push({...a.lastStep,x:s.player.x,y:s.player.y,cueAt:a.lastCueAt});
  }
  await sleep(17);
 }
 check(steps.length>=2,'Za mało zarejestrowanych kontaktów: '+label);
 return steps;
}
async function emittedStep(){
 const count=sent('step'), start=performance.now();
 let base=sound().peak,peak=base;
 while(performance.now()-start<125){await sleep(10);base=Math.max(base,sound().peak);}
 let j=0;
 while(sent('step')===count&&j++<25)step(1,{x:1});
 check(sent('step')===count+1,'Brak uderzenia buta w badanym odcinku');
 const until=performance.now()+165;
 while(performance.now()<until){await sleep(8);peak=Math.max(peak,sound().peak);}
 check(peak>base+.006,'Brak osobnego impulsu buta w realnym miksie '+base.toFixed(5)+' → '+peak.toFixed(5));
 add('✓ Zmierzony impuls buta w Web Audio, peak '+base.toFixed(5)+' → '+peak.toFixed(5));
}
async function caveAudio(){
 tap('newGame');mustScene('comic');
 tap('next');tap('next');mustScene('play','meet');
 await waitFor(s=>s.state==='running'&&s.space==='cave'&&audible(s),'Brak ambiensu jaskini');
 await sleep(490);
 const cave=sound();
 check(cave.level>=.004&&cave.peak<.6,'Ambiens jaskini poza dyskretnym zakresem po wyciszeniu przejścia');
 const footsteps=sent('step');
 step(3,{x:1});step(16);
 check(sent('step')===footsteps,'Krótki ruch/stop dał niepodparty krok');
 await emittedStep();
 const traces=await cadence({x:1},34,'korytarz');
 check(Math.abs(Math.abs(traces[1].x-traces[0].x)-38)<3,'Nieprawidłowy dystans pomiędzy kontaktami');
 add('✓ Korytarz: '+traces.map(t=>t.side).join(' / ')+', dokładnie na klatkach podporu');
 walk('x',278);check(sent('step')>footsteps,'Ruch nie uruchamia kroków');
 tap('interact');mustScene('dialogue');
 for(let i=0;i<3;i++)tap('advance');
 mustScene('play','mark');
 walk('x',455);walk('y',345);walk('x',735);
 tap('interact');mustScene('play','listen');
 check(sent('marker')>=1&&sound().radio,'Brak interakcji dźwiękowej ze znacznikiem lub nasłuchu');
 // Let the marker click die out in real audio time while gameplay is stopped.
 // We can now look for an actual signal above the ducked cave bed.
 await sleep(410);
 const noiseFloor=sound().peak;
 const burst=s=>s.peak>Math.max(.012,noiseFloor*3);
 transition(s=>s.phase==='reply',240,'Brak przekazu z radia');
 check(String(radioList(sound()))==='1,0,0','Pierwszy impuls radia nie jest samodzielny');
 const r1=sound().lastCueAt;
 await waitFor(burst,'Pierwsza odpowiedź radia nie dociera do mastera',285);
 tap('pauseButton');mustScene('pause');
 step(180);await pauseCheck(false,410);
 check(String(radioList(sound()))==='1,0,0','W pauzie radio odtworzyło dalsze impulsy');
 tap('resume');mustScene('play','reply');
 await waitFor(s=>!s.paused&&s.state==='running','Radio nie wznowiło miksu');
 transition(()=>sent('signal2')===1,25,'Nie zagrano drugiego krótkiego impulsu');
 const r2=sound().lastCueAt;
 check(String(radioList(sound()))==='1,1,0'&&r2>=r1,'Drugi impuls jest po długim albo zdublowany');
 await waitFor(burst,'Drugi impuls nie dociera do mastera',285);
 await sleep(155);
 transition(()=>sent('signal3')===1,65,'Nie zagrano długiego impulsu');
 await waitFor(burst,'Długi impuls nie dociera do mastera',390);
 check(String(radioList(sound()))==='1,1,1'&&sound().lastCueAt>=r2,'Impulsy radia nie są w kolejności');
 transition(s=>s.phase==='exit',170,'Korytarz nie wrócił po odsłuchu');
 mustScene('play','exit');
 check(!sound().radio,'Miks radia osłabia dźwięk po zakończeniu odsłuchu');
 check(String(radioList(sound()))==='1,1,1','Impulsy radia powtórzone przy wyjściu');
 add('✓ Jaskinia RMS '+cave.level.toFixed(5)+'; kroki i znacznik reagują; radio dwa krótkie i jeden długi, bez odtwarzania podczas pauzy');
}
// Keep each input under a real simulation tick so spawn starts without movement.
function cross(){
 walk('y',334);walk('x',982);mustScene('play','exit');
 for(let i=0;i<60&&scene().mode==='play';i++)step(1,{x:1});
 mustScene('arena');
}
async function hideCheck(){
 const doc=page.document;
 // Simulates visibility at the browser boundary; no private audio methods used.
 const current=scene();
 const previous=Object.getOwnPropertyDescriptor(doc,'visibilityState');
 const hidden=Object.getOwnPropertyDescriptor(doc,'hidden');
 Object.defineProperty(doc,'visibilityState',{configurable:true,value:'hidden'});
 Object.defineProperty(doc,'hidden',{configurable:true,value:true});
 try{
  doc.dispatchEvent(new page.Event('visibilitychange'));
  step(25);mustScene('pause');
  await waitFor(s=>s.paused&&silent(s),'Symulowane ukrycie karty nie wyciszyło dźwięku');
  check(scene().player.x===current.player.x&&scene().player.y===current.player.y,'Ukrycie karty zmieniło pozycję');
 }finally{
  if(previous)Object.defineProperty(doc,'visibilityState',previous);else delete doc.visibilityState;
  if(hidden)Object.defineProperty(doc,'hidden',hidden);else delete doc.hidden;
  doc.dispatchEvent(new page.Event('visibilitychange'));
 }
 mustScene('pause');tap('resume');mustScene('arena');
 await waitFor(s=>s.state==='running'&&s.space==='combat'&&audible(s),'Po powrocie nie wrócił dźwięk areny');
 add('✓ Utrata widoczności (symulacja) zatrzymuje i wycisza; po świadomym wznowieniu wraca ambiens');
}
const gap=(p,e)=>Math.hypot(e.x-p.x,e.y-p.y);
const target=s=>s.combat.enemies.filter(e=>e.hp>0).sort((a,b)=>gap(s.player,a)-gap(s.player,b))[0];
const swing=(p,e)=>step(1,{attack:true,aimX:e.x-p.x,aimY:e.y-p.y,aimMode:'axis'});
function fightUntilEnd(){
 for(let i=0;i<1000&&scene().mode==='arena';i++){
  const s=scene(), targetEnemy=target(s);
  if(!targetEnemy){step(15);continue;}
  const d=gap(s.player,targetEnemy)||1, dir={x:(targetEnemy.x-s.player.x)/d,y:(targetEnemy.y-s.player.y)/d};
  const trap=s.combat.enemies.find(e=>e.state==='windup'&&e.phaseDuration-e.phaseAge<=.12&&gap(s.player,e)<e.reach);
  if(trap&&s.combat.dashCooldown<=0&&!s.combat.dash){step(1,{dash:true});step(13);}
  else if(d>45)step(3,dir);
  else if(!s.combat.attack&&!s.combat.dash){swing(s.player,targetEnemy);step(3);}
  else step(2);
 }
}
async function arenaAudio(){
 cross();
 const combat=await waitFor(s=>s.state==='running'&&s.space==='combat'&&audible(s),'Brak ambiensu areny');
 await hideCheck();
 const slow=await cadence({y:-.51},57,'arena, niepełny analog');
 check(slow.every(t=>t.speed<.5&&t.gain<.92),'Powolny marsz nie jest delikatniejszy');
 add('✓ Arena (częściowa prędkość): '+slow.map(t=>t.side).join(' / ')+' na podporze, gain '+slow[0].gain.toFixed(3));
 tap('skipTutorial');
 let s=mustScene('arena');
 const whiff=sent('knife'), contact=sent('contact');
 swing(s.player,{x:s.player.x-120,y:s.player.y});
 step(12);
 check(sent('knife')>whiff&&sent('contact')===contact,'Pudło nie zagrało cięcia albo dało potwierdzenie trafienia');
 const dash=sent('evade'),stepsBeforeDash=sent('step');
 const dodged=step(1,{dash:true,x:1});step(13);
 check(sent('evade')===dash+1,'Brak dźwięku uniku');
 check(dodged.player.gaitFrame===null&&sent('step')===stepsBeforeDash,'Unik nie może odtworzyć zwykłych kroków');
 const warned=sent('warning'), struck=sent('hound');
 transition(s=>s.combat.enemies.some(e=>e.state==='windup'),355,'Brak zamachu wilka');
 check(sent('warning')>warned&&sent('hound')===struck,'Sygnał ostrzegawczy nie pojawił się przed uderzeniem');
 const beforeHp=scene().combat.hp, hurt=sent('wound');
 transition(()=>sent('hound')>struck,65,'Brak dźwięku uderzenia ogara');
 check(scene().combat.hp<beforeHp&&sent('wound')>hurt,'Otrzymane obrażenia nie mają reakcji dźwiękowej');
 s=scene();const enemy=target(s);
 swing(s.player,enemy);step(12);
 check(sent('contact')>contact&&scene().combat.enemies.find(e=>e.id===enemy.id).hp<enemy.hp,
   'Trafienie nie gra odgłosu kontaktu z celem');
 add('✓ Arena RMS '+combat.level.toFixed(5)+'; pudło, unik, ostrzeżenie przed uderzeniem, obrażenia i trafienie na osobnych zdarzeniach');
 fightUntilEnd();
 if(scene().mode==='dead'){tap('retry');fightUntilEnd();}
 const result=mustScene('victory');
 check(result.combat.kills===2&&sent('won')===1,'Finał nie gra pojedynczego sygnału zwycięstwa');
 check(sent('perfect')>0&&sent('counter')>0,'Idealny unik lub kontra bez sygnału audio w pełnej walce');
 add('✓ Idealny unik i kontra dają osobny sygnał; finał gra jeden raz');
}
async function runSuite(){
 if(banner.dataset.state!=='ready')return;
 banner.dataset.state='running';banner.textContent='Trwa test sygnału audio… nie zmieniaj fokusu karty.';
 reload.disabled=true;log.textContent='';log.className='';
 try{
  await titleAudio();await caveAudio();await arenaAudio();
  log.className='pass';add('GOTOWE · rzeczywisty Web Audio w Chrome, nie odsłuch na sprzęcie');
 }catch(e){
  log.className='fail';add('BŁĄD: '+e.stack);
 }finally{
  reload.disabled=false;banner.dataset.state=log.className;
  banner.textContent=log.className==='pass'?'Test ukończony.':'Test wykrył problem.';
 }
}
reload.addEventListener('click',boot);
boot();
