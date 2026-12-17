(function(){
"use strict";
const W=1200,H=710, DT=1/60,R=13, HERO_HEIGHT=64, HERO_SHARE=.125, WALK_SPEED=142;
const LISTEN=2.8, REPLY=2.2;
const GAIT_FRAME_DISTANCE=19;
const ARENA=Object.freeze({x:350,y:180,w:500,h:375}), ARENA_SPAWN=Object.freeze({x:425,y:406});
const DASH_LENGTH=.18, DASH_COOLDOWN=.88;
const TUTORIAL_STEPS=["move","attack","dash"];
const FOES=Object.freeze([
 {id:"c1",type:"crawler",x:630,y:373,r:15,hp:19,speed:103,ready:.52,trigger:55,reach:68,arc:.72,wind:.56,rest:.58,damage:13},
 {id:"s1",type:"shell",x:740,y:430,r:19,hp:26,speed:71,ready:.82,trigger:70,reach:86,arc:.79,wind:.78,rest:.81,damage:17}
]);
const canvas=document.getElementById("game");
if(!canvas)return;
const ctx=canvas.getContext("2d");
if(!ctx)throw new Error("Nie udało się uruchomić obrazu gry.");
const raster=document.createElement?.("canvas");
const rasterCtx=raster?.getContext("2d",{alpha:false});
const ART_PIXEL=2;
const QA=new URLSearchParams(location.search).has("qa");
const SAVE_KEY="lowca-ostatni-sygnal/save-v1"+(QA?"-qa":"");
// Fixed rewards prevent retries and repeated loads from duplicating experience.
const GATES=[
 ["boss","Strażnik","D",150,0],["lift","Szyb VI","E",110,0],["flood","Galeria","D",120,0],
 ["belfry","Dzwonnik","C",170,7],["vault","Archiwum","B",170,15],
 ["rescue","Trzy kotwy","C",160,15],["heart","Serce Bramy","A",270,63]
];
function route(mask){
 return GATES.map(([id,name,rank,reward,need],i)=>({id,name,rank,reward,
  done:!!(mask&(1<<i)),open:(mask&need)===need}));
}
function earned(mask){
 return GATES.reduce((sum,g,i)=>sum+((mask&(1<<i))?g[3]:0),100);
}
const PATH={
 army:{name:"Drugie wydobycie"},atlas:{name:"Mapa Bram"},fall:{name:"Ostatni oddech"},classTrial:{name:"Zmiana klasy"},
 forge:{name:"Warsztat Iwy",xp:250},
 lift:{name:"Szyb VI",xp:250,next:"flood"},
 flood:{name:"Zalana galeria",xp:360,next:"belfry"},
 belfry:{name:"Dzwonnik",xp:480,next:"camp",boss:"Dzwonnik"},
 camp:{name:"Izba ratowników",xp:650},
 vault:{name:"Archiwum",xp:650,next:"rescue"},
 rescue:{name:"Trzy kotwy",xp:820,next:"voice"},
 voice:{name:"Otwarty kanał",xp:980},
 heart:{name:"Serce Bramy",xp:980,next:"home",boss:"Serce Bramy"},
 home:{name:"Powrót • finał",xp:1250}
};
const ANCHORS=[{x:715,y:275},{x:466,y:480},{x:768,y:469}];
function expedition(stage){
 const dog=(id,x,y,delay,heavy=false)=>({...FOES[+heavy],id,x,y,ready:delay,hp:heavy?72:46,speed:heavy?89:133});
 const eye=(id,x,y,ready)=>({id,type:"eye",x,y,r:15,hp:52,ready,trigger:315,reach:345,arc:.16,wind:1.04,rest:1.22,damage:16,speed:72});
 switch(stage){
 case "lift":return [dog("d",590,320,.4),eye("a",768,417,1.3),dog("s",662,510,2,true)];
 case "flood":return [eye("a",700,230,1),dog("d",600,390,.3),dog("s",800,475,2,true),eye("b",470,204,2.4)];
 case "belfry":return [{...WARDEN,type:"bell",hp:365}];
 case "vault":return [dog("d",617,454,.6),dog("s",655,235,1.2,true),eye("a",795,360,1.3),dog("t",728,500,2,true),eye("b",389,216,2.7)];
 case "rescue":return [eye("b",794,364,1),dog("s",602,300,.5,true),eye("a",445,247,2)];
 case "heart":return [{...WARDEN,type:"heart",hp:560}];
 default:return [];
 }
}
const isChief=e=>["warden","bell","heart"].includes(e.type);
function validGear(data){
 if(data.ally!==undefined&&![0,1,2].includes(data.ally))return false;
 if(data.mask!==undefined&&(!Number.isInteger(data.mask)||data.mask<0||data.mask>127))return false;
 if(!Object.hasOwn(PATH,data.stage))return true;
 const {stage,gear}=data;
 if(!Array.isArray(gear)||gear.length!==2)return false;
 if(stage==="fall")return gear.every(n=>n===0);
 if(stage==="atlas")return [1,2].includes(gear[0])&&[0,1,2].includes(gear[1])&&Number.isInteger(data.mask);
 return (stage==="forge"?gear[0]===0:[1,2].includes(gear[0]))&&
  (["forge","lift","flood","belfry","camp","classTrial"].includes(stage)?gear[1]===0:[1,2].includes(gear[1]));
}
const SAVE_LABELS=Object.freeze({comic1:"Prolog · strona 1",comic2:"Prolog · strona 2",entrance:"Wejście do Bramy",
 fork:"Rozwidlenie",signal:"Sygnał zza rozwidlenia",arena:"Przed starciem z ogarami",victory:"Po ogarach",relay:"Stacja nasłuchu",awakening:"Druga szansa",trial:"Próba Systemu",stats:"Rozwój Leona",boss:"Strażnik przekaźnika",end:"Koniec aktu I",...Object.fromEntries(Object.entries(PATH).map(([k,v])=>[k,v.name]))});
const LATER=["relay","awakening","trial","stats","boss","end",...Object.keys(PATH)];
const BEACON={x:774,y:350};
const WARDEN={id:"warden",type:"warden",x:726,y:365,r:32,hp:245,speed:91,ready:1,trigger:148,turn:0};
function validBuild(data){
 if(typeof data.stage!=="string"||!validGear(data))return false;
 if(!LATER.includes(data.stage))return true;
 const a=data.build;
 if(!Array.isArray(a)||a.length!==3||!a.every(n=>Number.isInteger(n)&&n>=0&&n<=2))return false;
 const spent=a[0]+a[1]+a[2];
 return data.stage==="fall"?spent===0:data.stage==="stats"?spent<=2:(["boss","end"].includes(data.stage)||Object.hasOwn(PATH,data.stage))?spent===2:spent===0;
}
const WALK=Object.freeze([{x:72,y:425,w:130,h:137},{x:150,y:385,w:240,h:185},{x:335,y:355,w:145,h:194},{x:408,y:306,w:165,h:205},{x:510,y:296,w:226,h:176},{x:713,y:274,w:130,h:163},{x:833,y:252,w:160,h:177},{x:960,y:197,w:188,h:173}].map(Object.freeze));
const BLOCK=Object.freeze([{x:825,y:203,w:25,h:285}].map(Object.freeze));
const EXIT=Object.freeze({x:1030,y:334,minY:301,maxY:357});
const OPEN_BARRICADE=Object.freeze([
 {x:825,y:203,w:25,h:95},{x:825,y:386,w:25,h:102},
 {x:1017,y:196,w:131,h:92},{x:1017,y:370,w:131,h:61}
].map(Object.freeze));
const START={x:146,y:476}, IWA={x:312,y:446,facing:2.5}, MARKER={x:768,y:345}, RADIO={x:1075,y:272};
const TALK=[
 {speaker:"Iwa",line:"Prawa dłoń znowu ci drży. Oprzyj sprzęt o biodro, nie ciągnij go ręką."},
 {speaker:"Leon",line:"Pola zapytała, czy ktokolwiek jeszcze szuka jej mamy. Nie wiedziałem, co odpowiedzieć."},
 {speaker:"Iwa",line:"Dzisiaj szukamy my. Postaw znacznik przy rozwidleniu i poczekaj. Głębiej nie idziemy."}
];
const END="Odpowiedź przyszła zza rozwidlenia. Leon nie mógł powiedzieć, czy to człowiek.";
const ROUND=[[-1,0],[1,0],[0,-1],[0,1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707],[0,0]];
const KEYS=["shadow","pulse","accept","interact","back","pause","attack","dash"];
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const between=(v,l,h)=>v>=l&&v<=h;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const within=(p,b)=>between(p.x,b.x,b.x+b.w)&&between(p.y,b.y,b.y+b.h);
const reduce=typeof window.matchMedia==="function"?window.matchMedia("(prefers-reduced-motion: reduce)"):null;
let mode="title",phase="meet",returnMode="play",comicPage=0,talkIndex=0,sceneTime=0,phaseAge=0,plantedAt=null,marked=false,answered=false,muted=false;
let hero,view,previous={},buffer={},last=0,accumulator=0,uiAge=0;
let gaitPhase=3,gaitDistance=0;
let battle=null,titleAge=0,audioBlurred=false;
const sound=(()=>{try{return window.GameAudio?.create?.({inspect:QA})??null;}catch{return null;}})();
let sessionSave=null,sessionOnly=false,replacement=null,saveNotice="";
const viewport={width:960,height:540,dpr:1};
const motion=()=>!reduce?.matches;
const menuScreen=m=>m==="title"||m==="confirmNew";
const blockers=()=>phase==="exit"?OPEN_BARRICADE:BLOCK;
function actor(position=START,facing=-.15){
 gaitPhase=3;gaitDistance=0;
 return {...position,facing,moving:false,gaitFrame:null};
}
function moveGait(moved,walking=true){
 hero.gaitFrame=null;
 if(!walking||!hero.moving)return;
 // Phases 0 and 2 are anatomical right/left contact in PixelActors.
 // Only real ground covered advances this shared footstep and sprite clock.
 gaitDistance+=moved;
 let plant=null;
 if(gaitDistance>=GAIT_FRAME_DISTANCE){
  gaitDistance-=GAIT_FRAME_DISTANCE;
  gaitPhase=(gaitPhase+1)&3;
  if((gaitPhase&1)===0)plant=gaitPhase===0?"right":"left";
 }
 hero.gaitFrame=gaitPhase;
 if(plant)foley("step",{side:plant,speed:clamp(moved/(WALK_SPEED*DT),0,1.25)});
}
hero=actor();
function resize(){
 const box=canvas.getBoundingClientRect?.();
 const width=Math.max(1,Math.round(box?.width||canvas.clientWidth||viewport.width));
 const height=Math.max(1,Math.round(box?.height||canvas.clientHeight||viewport.height));
 const dpr=clamp(finite(window.devicePixelRatio,1),1,2);
 const backingWidth=Math.round(width*dpr),backingHeight=Math.round(height*dpr);
 if(width!==viewport.width||height!==viewport.height||dpr!==viewport.dpr||!view||canvas.width!==backingWidth||canvas.height!==backingHeight){
  viewport.width=width;viewport.height=height;viewport.dpr=dpr;
  canvas.width=backingWidth;canvas.height=backingHeight;
  camera(true);
 }
}
function camera(snap=false){
 const narrowPortrait=viewport.width<520&&viewport.width<viewport.height;
 const heroShare=battle?(narrowPortrait ? .117 : .1125):HERO_SHARE;
 const zoom=viewport.height*heroShare/HERO_HEIGHT;
 const width=viewport.width/zoom,height=viewport.height/zoom;
 if(menuScreen(mode)){
  // Fallback framing if the independent title renderer is unavailable.
  // Stage the same live Gate farther right on a wide screen and higher on a phone.
  const drift=motion()?Math.sin(titleAge*.33)*6:0;
  view={x:narrowPortrait ? 136-width*.49+drift*.55 : 264-width*.72+drift,
        y:narrowPortrait ? 426-height*.34 : 396-height*.54,
        width,height,zoom,heroScreenRatio:heroShare};
  return;
 }
 const aim=hero.moving&&motion()?1:0, ox=Math.cos(hero.facing)*width*.057*aim, oy=Math.sin(hero.facing)*height*.043*aim;
 const edge=(target,draw,extent,pad)=>draw>=extent+2*pad?(extent-draw)/2:clamp(target-draw/2,-pad,extent+pad-draw);
 const tx=edge(hero.x+ox,width,W,0), ty=edge(hero.y+oy,height,H,0);
 const k=snap||!view||!motion()?1:(1-Math.exp(-7*DT));
 view={x:(view?.x??tx)+((tx-(view?.x??tx))*k),y:(view?.y??ty)+((ty-(view?.y??ty))*k),width,height,zoom,heroScreenRatio:heroShare};
}
function activeInteract(){
 if(mode!=="play")return "";
 if(phase==="meet"&&distance(hero,IWA)<=59)return "Porozmawiaj z Iwą";
 if(phase==="mark"&&distance(hero,MARKER)<=60)return "Ustaw znacznik";
 return "";
}
function objective(){
 if(mode==="arena")return PATH[battle.stage]?.name||({relay:"Odszukaj nadajnik",trial:"Przetrwaj próbę",boss:"Pokonaj Strażnika"})[battle.stage]||"Zabezpiecz przejście";
 if(mode==="dead")return "Leon poległ";
 if(mode==="victory")return "Przejście zabezpieczone";
 if(phase==="exit")return "Przejdź przez śluzę";
 if(phase==="meet")return "Podejdź do Iwy";
 if(phase==="mark")return "Oznacz rozwidlenie";
 if(phase==="listen")return "Nasłuchuj";
 return "Posłuchaj odpowiedzi";
}
function caption(){
 if(battle&&["arena","dead","victory"].includes(mode))return arenaHint(battle);
 if(phase==="exit")return phaseAge<3.8?END:"";
 if(phase==="reply")return "Radio: [dwa krótkie trzaski, przerwa, jeden długi]";
 if(phase==="listen")return phaseAge<.8?"Znacznik przy rozwidleniu ustawiony.":"[Szum w słuchawce]";
 return "";
}
function readSlot(){
 let disk=null;
 try{disk=window.localStorage?.getItem(SAVE_KEY)??null;}catch{sessionOnly=true;}
 const raw=sessionOnly&&sessionSave!==null?sessionSave:disk;
 let save=null;
 try{
  const data=typeof raw==="string"&&raw.length<=192?JSON.parse(raw):null;
  if(data?.v===1&&Object.hasOwn(SAVE_LABELS,data.stage)&&typeof data.trained==="boolean"&&validBuild(data))save=data;
 }catch{/* An unsupported or damaged slot remains untouched. */}
 return {raw,disk,save};
}
function saveInfo(){
 const {raw,save}=readSlot();
 return {available:!!save,exists:raw!==null,label:save?SAVE_LABELS[save.stage]:raw!==null?"Nierozpoznany zapis":"",
  sessionOnly,notice:saveNotice};
}
function checkpoint(stage,trained=false){
 const raw=JSON.stringify({v:1,stage,trained,...(LATER.includes(stage)?{mask:battle.mask||0,ally:battle.ally||0}:{}),...(PATH[stage]||stage==="boss"||stage==="end"?{gear:battle.gear}:{}),...(LATER.includes(stage)?{build:battle.build}:{})});
 sessionSave=raw;
 try{
  if(!window.localStorage)throw new Error("Brak zapisu lokalnego");
  window.localStorage.setItem(SAVE_KEY,raw);
  sessionOnly=false;
 }catch{sessionOnly=true;}
}
function snapshot(){
 return {mode,comicPage,phase,objective:objective(),interact:activeInteract(),caption:caption(),
  dialogue:mode==="dialogue"?{...TALK[talkIndex],index:talkIndex,total:TALK.length}:null,
  player:{...hero},iwa:{...IWA},marker:{...MARKER},radio:{...RADIO},
  exit:mode==="play"&&phase==="exit"?{x:EXIT.x,y:EXIT.y}:null,
  walkable:WALK.map(o=>({...o})),blockers:blockers().map(o=>({...o})),
  view:{...view,width:viewport.width,height:viewport.height,worldWidth:view?.width,worldHeight:view?.height},
  marked,answered,muted,motion:motion(),time:sceneTime,combat:arenaSnapshot(),save:saveInfo()};
}
function paintUI(){
 syncAudio();uiAge=0;
 if(QA){window.UI?.render?.(snapshot());return;}
 try{window.UI?.render?.(snapshot());}catch(e){console.error(e);}
}
function setMode(m){
 const was=mode;
 mode=m;
 if(menuScreen(was)||menuScreen(m))camera(true);
 if(m!=="play"&&m!=="arena"){hero.moving=false;hero.gaitFrame=null;}
 paintUI();
}
function resetScene(){
 battle=null;hero=actor();phase="meet";sceneTime=phaseAge=0;marked=answered=false;plantedAt=null;talkIndex=0;returnMode="play";
 camera(true);
}
function startGame(){
 resetScene();checkpoint("entrance");
 setMode("play");
}
function newGame(){
 resetScene();comicPage=0;saveNotice="";
 checkpoint("comic1");setMode("comic");
}
function restoreGame(saved){
 resetScene();saveNotice="";
 if(LATER.includes(saved.stage)){chapter(saved.stage,saved.build,false,saved.gear,false,0,saved.mask??(saved.stage==="end"?1:0),saved.ally||0);return;}
 switch(saved.stage){
 case "comic1":case "comic2":
  comicPage=saved.stage==="comic2"?1:0;setMode("comic");break;
 case "entrance":setMode("play");break;
 case "fork":
  phase="mark";hero={...actor(),x:350,y:446};camera(true);setMode("play");break;
 case "signal":
  phase="exit";phaseAge=0;marked=answered=true;plantedAt=-5;
  hero={...actor(),x:735,y:345,facing:0};camera(true);setMode("play");break;
 case "arena":startCombat({training:!saved.trained,from:"signal",write:false});break;
 case "victory":startCombat({training:false,from:"signal",write:false,won:true});break;
 }
}
function audioState(){
 const active=mode==="pause"?returnMode:mode;
 const space=menuScreen(active)?"menu":active==="comic"?"silent":
  active==="arena"||active==="dead"?"combat":"cave";
 return {space,muted,paused:mode==="pause"||audioBlurred||document.hidden===true||document.visibilityState==="hidden",
  radio:active==="play"&&(phase==="listen"||phase==="reply")};
}
function syncAudio(){
 try{sound?.configure(audioState());}catch{/* There is a complete visual fallback. */}
}
function startSound(){
 try{sound?.unlock();}catch{/* Missing audio is never a gameplay error. */}
}
function audioGesture(event){
 if(event?.isTrusted!==true)return;
 if(document.hidden||document.visibilityState==="hidden")return;
 if(audioBlurred){audioBlurred=false;syncAudio();}
 startSound();
}
function foley(kind,detail){
 try{sound?.play(kind,detail);}catch{/* The game remains usable without sound. */}
}
function enemyTone(enemy){
 return {variant:isChief(enemy)?"warden":enemy.type,pan:clamp((enemy.x-hero.x)/260,-.86,.86)};
}
function talk(){
 if(mode!=="dialogue")return;
 if(++talkIndex<TALK.length){paintUI();return;}
 phase="mark";phaseAge=0;checkpoint("fork");setMode("play");
}
function interact(){
 const label=activeInteract();
 if(!label)return;
 if(phase==="meet"){
  talkIndex=0;hero.facing=Math.atan2(IWA.y-hero.y,IWA.x-hero.x);setMode("dialogue");return;
 }
 phase="listen";phaseAge=0;marked=true;plantedAt=sceneTime;
 hero.facing=Math.atan2(MARKER.y-hero.y,MARKER.x-hero.x);
 paintUI();foley("marker");
}
function pause(){
 if(mode!=="play"&&mode!=="dialogue"&&mode!=="arena")return;
 if(battle){battle.pending={};battle.attackBuffer=0;}
 returnMode=mode;hero.moving=false;setMode("pause");
}
function resume(){
 if(mode!=="pause")return;
 accumulator=0;buffer={};setMode(returnMode);
}
let record=0;
try{record=Math.max(0,parseInt(window.localStorage?.getItem(SAVE_KEY+"-waves"),10)||0);}catch{}
function wave(n){
 const {build,gear}=battle;
 const rotation=["lift","flood","belfry","vault","flood","heart"];
 chapter(rotation[(n-1)%rotation.length],build,false,gear,false,n);
}
function action(name){
 if(mode==="victory"&&battle.stage==="atlas"){
  const gate=route(battle.mask).find(g=>g.id===name);
  if(gate?.open&&!gate.done){chapter(name==="heart"?"voice":name);return;}
  if(["continue","accept","next","interact"].includes(name))return;
 }
 if(name==="atlas"&&["dead","pause"].includes(mode)&&battle?.gear?.[0]&&!battle.wave&&!battle.challenge){
  chapter("atlas");return;
 }
 if(name==="waves"&&mode==="victory"&&battle.stage==="home"){wave(1);return;}
 if(name==="retry"&&mode==="dead"&&battle.wave){wave(1);return;}

 if(mode==="victory"&&["accept","continue","interact","next"].includes(name)){
  const stage=battle.stage;
  if(stage==="stats"&&points(battle)>0)return;
  if(stage==="army"||stage==="forge"||stage==="camp")return;
  if(stage==="home"){action("replay");return;}
  chapter(({victory:"relay",fall:"awakening",awakening:"trial",stats:"forge",end:battle.gear?.[0]?"atlas":"forge",classTrial:"camp",voice:"heart"})[stage]);return;
 }
 if(mode==="victory"&&battle.stage==="army"&&["power","life"].includes(name)){
  battle.ally=name==="power"?1:2;foley("perfect");chapter("atlas");return;
 }
 if(mode==="victory"&&["forge","camp"].includes(battle.stage)&&["power","life"].includes(name)){
  const forge=battle.stage==="forge";
  battle.gear[forge?0:1]=name==="power"?1:2;
  chapter("atlas");return;
 }
 if(mode==="victory"&&battle.stage==="home"&&name==="challenge"){
  chapter("heart",battle.build,false,battle.gear,true);return;
 }
 if(mode==="victory"&&battle.stage==="stats"&&points(battle)>0){
  const n=["power","life","agility"].indexOf(name);
  if(n>=0){battle.build[n]++;checkpoint("stats",true);paintUI();return;}
 }
 if(mode==="dead"&&name==="retry"&&battle.stage){chapter(battle.stage,battle.build,false,battle.gear,battle.challenge);return;}
 if(name==="menuSelect"){if(mode==="title")foley("menu");return;}
 if(name==="padAudio"){
  if(window.navigator?.userActivation?.hasBeenActive===true)startSound();
  return;
 }
 if(name==="start"&&mode==="title"){
  saveNotice="";const slot=readSlot();
  if(slot.raw!==null){replacement=slot;setMode("confirmNew");}
  else newGame();
  return;
 }
 if(mode==="confirmNew"){
  if(name==="confirmNew"){
   const old=replacement,now=readSlot();replacement=null;
   if(old&&old.raw===now.raw&&old.disk===now.disk){newGame();}
   else{saveNotice="Zapis zmienił się w innej karcie. Sprawdź go i spróbuj ponownie.";setMode("title");}
  }else if(name==="cancelNew"||name==="back"||name==="accept"){replacement=null;setMode("title");}
  return;
 }
 if(name==="load"&&mode==="title"){
  const {save}=readSlot();if(save)restoreGame(save);
  return;
 }
 if(name==="skipTutorial"&&mode==="arena"&&battle.tutorial){
  finishTutorial(battle);return;
 }
 if(name==="retry"&&mode==="dead"){startCombat({training:false,from:battle.from,write:false});return;}
 if((name==="attack"||name==="dash")&&mode==="arena"){
  battle.pending[name]=true;return;
 }
 if(name==="mute"){muted=!muted;paintUI();return;}
 if(name==="skip"&&mode==="comic"){startGame();return;}
 if(name==="replay"||name==="menu"||name==="return"){
  if((mode==="play"||mode==="arena")&&name==="return"){pause();return;}
  resetScene();comicPage=0;setMode("title");return;
 }
 if(name==="pause"){if(mode==="pause")resume();else pause();return;}
 if(name==="resume"){resume();return;}
 if(name==="back"){
  if(mode==="comic"){if(comicPage>0){comicPage--;checkpoint("comic1");paintUI();}else setMode("title");}
  else if(mode==="pause")resume();
  else if(mode==="dialogue"||mode==="play"||mode==="arena")pause();
  else if(mode==="dead"||mode==="victory")action("replay");
  return;
 }
 if(name==="next"||name==="accept"||name==="interact"){
  if(mode==="title"){action(readSlot().save?"load":"start");return;}
  if(mode==="comic"){if(comicPage===0){comicPage=1;checkpoint("comic2");paintUI();}else startGame();return;}
  if(mode==="play"){interact();return;}
  if(mode==="dialogue"){talk();return;}
  if(mode==="pause"&&name==="accept"){resume();return;}
  if(mode==="dead"&&name==="accept")action("retry");
  
 }
}
function arenaFighter(src){
 return {...src,facing:Math.PI,angle:Math.PI,state:"approach",phaseAge:0,phaseDuration:0,maxHp:src.hp,hitAge:null,clap:0};
}
function lesson(step){
 return {step,index:TUTORIAL_STEPS.indexOf(step)+1,total:TUTORIAL_STEPS.length,travel:0};
}
function finishTutorial(c){
 if(!c.tutorial)return;
 c.tutorial=null;c.liveAt=c.age;c.dash=null;c.dashCooldown=0;
 c.attack=null;c.attackBuffer=0;c.recover=0;c.combo=0;c.pending={};c.effects=[];
 checkpoint("arena",true);
 paintUI();
}
function startCombat({training=true,from="signal",write=true,won=false,entered=false}={}){
 hero=actor(ARENA_SPAWN,0);
 battle={stage:won?"victory":null,room:ARENA,spawn:ARENA_SPAWN,hp:54,maxHp:54,kills:0,total:FOES.length,age:0,attack:null,dash:null,
  enemies:FOES.map(arenaFighter),effects:[],counter:0,dashCooldown:0,grace:0,hitAge:null,combo:0,recover:0,
  pending:{},attackBuffer:0,queuedAngle:0,clearedAt:null,from,liveAt:0,entered,
  tutorial:training?lesson("move"):null};
 sceneTime=0;
 previous={};buffer={};returnMode="arena";
 if(won){
  battle.kills=battle.total;battle.clearedAt=0;
  for(const e of battle.enemies){e.hp=0;enemyPhase(e,"dead",0);}
 }
 if(write)checkpoint("arena",!training);
 camera(true);setMode(won?"victory":"arena");
}
function points(c){return 2-c.build.reduce((sum,n)=>sum+n,0);}
function chapter(stage,build=battle.build||[0,0,0],write=true,gear=battle?.gear||[0,0],challenge=false,round=0,mask=battle?.mask||0,ally=battle?.ally||0){
 const area=PATH[stage];
 const boss=stage==="boss",trial=stage==="trial",live=boss||trial||stage==="relay"||!!area?.next;
 const foes=area?expedition(stage):boss?[WARDEN]:trial?[...FOES,{...FOES[0],id:"c2",x:782,y:240,ready:1.9}]:[];
 if(challenge)foes[0].hp=820;
 if(round){
  for(const e of foes){
   e.hp=Math.round(e.hp*(1+.085*(round-1)));
   e.ready=Math.max(.28,e.ready-.04*round);
   if(!isChief(e)){e.damage+=Math.floor(round/2);e.speed+=Math.min(50,round*3);}
   if(round%2===0)e.y=735-e.y;
  }
 }
 const maxHp=54+build[1]*18+(gear[0]?24:0)+(gear[1]?16:0)+(stage==="heart"||stage==="home"||round?8:0);
 hero=actor(live?ARENA_SPAWN:BEACON,0);
 battle={stage,mask,ally,shadowCD:0,wave:round,gear:[...gear],challenge,anchors:[],hazards:[],pulse:0,build:[...build],room:ARENA,spawn:ARENA_SPAWN,hp:maxHp,maxHp,kills:0,total:foes.length,
  age:0,attack:null,dash:null,enemies:foes.map(arenaFighter),effects:[],counter:0,dashCooldown:0,
  grace:0,hitAge:null,combo:0,recover:0,pending:{},attackBuffer:0,queuedAngle:0,clearedAt:null,
  from:"relay",liveAt:0,tutorial:null,echo:0};
 if(stage==="fall")battle.hp=0;
 sceneTime=0;previous={};buffer={};returnMode="arena";
 if(write)checkpoint(stage,true);
 camera(true);setMode(live?"arena":"victory");
}
function arenaHint(c){
 if(mode==="dead")return "Leon nie utrzymał przejścia.";
 if(mode==="victory")return "Oba ogary pokonane. Droga powrotna jest wolna.";
 if(c.tutorial)return "";
 if(c.counter>0)return "Idealny unik! Teraz kontra.";
 if(c.stage==="rescue"&&c.anchors.length<3){
  const next=ANCHORS.filter((p,i)=>!c.anchors.includes(i)).sort((a,b)=>distance(hero,a)-distance(hero,b))[0];
  const dir=Math.round(Math.atan2(next.y-hero.y,next.x-hero.x)*4/Math.PI);
  return "Kotwy • "+c.anchors.length+" / 3   "+"→↘↓↙←↖↑↗"[(dir+8)%8];
 }
 if(c.hazards?.length)return "Wyjdź z kręgu lub wykonaj unik!";
 if(c.clearedAt!==null)return "Przejście zabezpieczone.";
 if(c.stage==="relay")return "Idź w prawo do żółtego nadajnika →";
 if(c.stage==="trial")return "Próba • Pokonaj ogary w stacji.";
 if(PATH[c.stage]?.next&&!PATH[c.stage].boss)return c.age<4?"Oko strzela wzdłuż wąskiego pola. Zejdź z linii.":"";
 if(c.stage==="boss"||PATH[c.stage]?.boss){
  const e=c.enemies[0];
  if(e.state==="windup")return e.move+" • Unik!";
  if(e.state==="recovery")return "Rdzeń odsłonięty • podwójne obrażenia";
  return c.echo>0?"Cień Dzwonnika atakuje.":"Po ciosie uderz w rdzeń.";
 }
 if(c.age-c.liveAt<3.6)return c.from==="signal"
  ?"Za śluzą czekają dwa ogary. Zabezpiecz przejście."
  :"Dwa ogary odcięły drogę. Zabezpiecz przejście.";
 const incoming=c.enemies.find(e=>e.state==="windup"&&arcContains(e,e.angle,hero,e.reach,e.arc));
 return incoming?"Uważaj na doskok.":"";
}
function arenaSnapshot(){
 if(!battle)return null;
 const c=battle;
 // Each checkpoint implies a fixed reward total, including after reload.
 const xp=c.mask||c.gear?.[0]||c.stage==="forge"?earned(c.mask):(c.stage==="trial"?[0,30,65,100][c.kills]:c.stage==="end"?250:["stats","boss"].includes(c.stage)?100:0);
 const level=c.wave?8+Math.floor((c.wave-1)/3):xp>=1250?8:xp>=980?7:xp>=810?6:xp>=650?5:xp>=480?4:xp>=210?3:xp>=100?2:c.stage==="trial"?1:0;
 return {stage:c.stage,level,ally:c.ally,gates:c.stage==="atlas"?route(c.mask):null,shadowCD:c.shadowCD,shadow:!!c.gear?.[1],echoTarget:c.echoTarget,xp:c.wave?1250+100*(c.wave-1):xp,record,wave:c.wave,location:PATH[c.stage]?.name,chief:PATH[c.stage]?.boss,
  challenge:c.challenge,gear:c.gear&&[...c.gear],pulse:c.pulse,hazards:c.hazards?.map(h=>({...h})),
  anchors:c.stage==="rescue"?ANCHORS.map((p,i)=>({...p,lit:c.anchors.includes(i)})):null,
  build:c.build&&[...c.build],points:c.stage==="stats"?points(c):0,beacon:{...BEACON},echo:c.echo,
  room:{...ARENA},spawn:{...ARENA_SPAWN},hp:c.hp,maxHp:c.maxHp,kills:c.kills,total:c.total,age:c.age,
  attack:c.attack&&{...c.attack},dash:c.dash&&{...c.dash},dashCooldown:c.dashCooldown,
  activeAge:c.tutorial?0:c.age-c.liveAt,tutorial:c.tutorial&&{step:c.tutorial.step,index:c.tutorial.index,total:c.tutorial.total},
  counter:c.counter,invulnerable:Boolean(c.dash||c.grace>0),lock:Boolean(c.attack||c.dash),
  hint:arenaHint(c),hitAge:c.hitAge,from:c.from,
  enemies:c.enemies.map(({id,type,x,y,r,facing,hp,maxHp,state,phaseAge,phaseDuration,angle,reach,arc,hitAge})=>
   ({id,type,x,y,r,facing,hp,maxHp,state,phaseAge,phaseDuration,angle,reach,arc,hitAge})),
  effects:c.effects.map(e=>({...e}))};
}
function arcContains(o,angle,p,reach,arc){
 const x=p.x-o.x,y=p.y-o.y,d=Math.hypot(x,y);
 return d<=reach&&(d<.01||(Math.cos(angle)*x+Math.sin(angle)*y)>=Math.cos(arc)*d);
}
function arenaMove(a,dx,dy){
 const c=battle,b=ARENA,r=a.r||R, ox=a.x,oy=a.y;
 const neighbors=a===hero?c.enemies:[hero,...c.enemies.filter(e=>e!==a)];
 const free=(x,y)=>neighbors.every(o=>{
  if(o.hp===0)return true;
  const radius=r+(o.r||R)-1;
  return Math.hypot(x-o.x,y-o.y)>=radius;
 });
 const x=clamp(a.x+dx,b.x+r,b.x+b.w-r),y=clamp(a.y+dy,b.y+r,b.y+b.h-r);
 if(free(x,a.y))a.x=x;
 if(free(a.x,y))a.y=y;
 return Math.hypot(a.x-ox,a.y-oy);
}
function arenaFX(kind,p,angle,extra={}){
 const durability={pulse:.32,slash:.19,hit:.23,dash:.22,hurt:.28,down:.55,perfect:.38};
 battle.effects.push({kind,x:p.x,y:p.y,angle,age:0,duration:durability[kind],...extra});
}
function aimAngle(i,x,y){
 if(Number.isFinite(i.aimX)&&Number.isFinite(i.aimY)){
  let ax=i.aimX,ay=i.aimY;
  if(i.aimMode==="pointer"){ax=view.x+ax/view.zoom-hero.x;ay=view.y+ay/view.zoom-hero.y;}
  if(Math.hypot(ax,ay)>(i.aimMode==="pointer"?2:.14))return Math.atan2(ay,ax);
 }
 return x||y?Math.atan2(y*.86,x):hero.facing;
}
function beginKnife(c,angle){
 const combo=c.recover>0?c.combo%3+1:1;
 const hit=[.067,.084,.105][combo-1], duration=[.25,.285,.34][combo-1];
 const counter=c.counter>0, wide=c.gear?.[0]===1;
 const reach=(combo===3?72:68)+(wide?27:0),arc=(combo===3?1.12:.94)+(wide?.38:0);
 c.attack={angle,combo,age:0,duration:duration*(c.gear?.[0]===2?.73:1),windup:hit,counter,reach,arc,applied:false};
 c.combo=combo;c.recover=.71;c.attackBuffer=0;
 if(counter)c.counter=0;
 hero.facing=angle;
}
function doSlash(c,a){
 a.applied=true;
 const base=[7,7,10][a.combo-1],damage=a.pulse?36:base+(a.counter?6:0)+(c.build?.[0]||0)*2+(c.gear?.[0]?4:0)+(c.gear?.[1]?3:0)+Math.floor(Math.max(0,(c.wave||0)-1)/3);
 arenaFX("slash",hero,a.angle,{combo:a.combo,counter:a.counter,reach:a.reach,arc:a.arc});
 foley("knife");
 for(const e of c.enemies){
  if(e.hp<=0||!arcContains(hero,a.angle,e,a.reach,a.arc))continue;
  const dealt=Math.min(e.hp,isChief(e)&&!a.pulse?e.state==="recovery"?damage*2:Math.ceil(damage*.45):damage);
  e.hp-=dealt;e.hitAge=0;e.clap=.10;
  arenaFX("hit",e,a.angle,{damage:dealt,target:e.id,counter:a.counter});
  foley(a.counter?"counter":"contact",enemyTone(e));
  if(e.hp===0){
   enemyPhase(e,"dead",0);c.kills++;
   arenaFX("down",e,a.angle,{target:e.id,damage:dealt});
  }
 }
 if(c.total&&c.kills===c.total&&c.clearedAt===null&&(c.stage!=="rescue"||c.anchors.length===3)){c.clearedAt=c.age;paintUI();}
}
function enemyPhase(e,state,span){
 e.state=state;e.phaseAge=0;e.phaseDuration=span;
}
function enemyTurn(e,c){
 if(e.hp<=0)return;
 e.phaseAge+=DT;e.clap=Math.max(0,e.clap-DT);
 if(e.hitAge!==null)e.hitAge+=DT;
 const px=hero.x-e.x,py=hero.y-e.y,d=Math.hypot(px,py);
 const boss=isChief(e),rage=boss&&e.hp<=e.maxHp/2;
 if(c.echo>0&&e===c.enemies.find(a=>a.hp>0)){
  c.echoTarget=e.id;
  c.echo-=DT;
  if(c.echo<=c.echoNext){
   c.echoNext-=.48;
   const hit=Math.min(e.hp,(c.gear?.[1]===2?11:6)+(c.ally===1?4:0));
   if(c.ally===2)c.hp=Math.min(c.maxHp,c.hp+2);e.hp-=hit;
   arenaFX("hit",e,0,{damage:hit,target:e.id,counter:true});foley("contact");
   if(!e.hp){enemyPhase(e,"dead",0);c.kills++;if(c.kills===c.total&&c.stage!=="rescue")c.clearedAt=c.age;arenaFX("down",e,0,{target:e.id});return;}
  }
 }
 if(e.state==="approach"){
  if(boss){
   // The next pattern is locked when the telegraph starts.
   const patterns=[
    ["Pchnięcie",172,198,.39,.87,17],
    ["Wstrząs",89,120,Math.PI,1.04,21],
    ["Zamach",96,132,1.68,.74,16]];
   if(e.type==="bell")patterns.splice(0,3,["Bicie dzwonu",105,148,Math.PI,1.1,22],["Wahadło",190,212,.5,.82,18],["Pęknięcie",100,158,2,.81,19]);
   if(e.type==="heart")patterns.splice(0,3,["Rozdarcie",160,210,.62,.86,23],["Tętno",114,160,Math.PI,.98,24],["Sierp",133,170,2.28,.8,20]);
   const [move,trigger,reach,arc,wind,damage]=patterns[(rage?[1,0,2,0]:[0,2,1])[e.turn%(rage?4:3)]];
   Object.assign(e,{move,trigger,reach,arc,wind:wind*(rage?.79:1)*(c.challenge?.89:1),damage:damage+Math.floor((c.wave||0)/2)+(rage?3:0)+(c.challenge?6:0),rest:rage?.69:.91,speed:rage?127:91});
  }
  const direction=Math.atan2(py,px);
  e.facing=direction;e.angle=direction;
  if(c.age-c.liveAt<e.ready||(!boss&&e.clap>0))return;
  if(d<=e.trigger){
   if((e.type==="bell"&&rage&&e.turn%2===0)||e.type==="heart"){
    const delay=e.wind+(e.type==="heart"&&e.hp<=e.maxHp/4?.34:.54);
    const mark=(x,y)=>c.hazards.push({x,y,r:61,age:0,delay});
    mark(hero.x,hero.y);
    if(rage&&e.type==="heart"){mark(hero.x+113,hero.y);mark(hero.x-113,hero.y);}
   }
   enemyPhase(e,"windup",e.wind);foley("warning",enemyTone(e));return;}
  const dx=Math.cos(direction)*e.speed*DT,dy=Math.sin(direction)*e.speed*DT;
  if(arenaMove(e,dx,dy)<.04&&d>e.trigger+3){
   const steer=direction+(e.id==="c1"?1:-1)*.86;
   arenaMove(e,Math.cos(steer)*e.speed*DT,Math.sin(steer)*e.speed*DT);
  }
  return;
 }
 if(e.state==="windup"&&e.phaseAge>=e.phaseDuration-1e-8){
  if(boss)e.turn++;
  enemyPhase(e,"strike",.15);
  foley("hound",enemyTone(e));
  if(!c.dash&&c.grace<=0&&arcContains(e,e.angle,hero,e.reach,e.arc)){
   const damage=Math.min(c.hp,e.damage);
   c.hp-=damage;c.grace=.34;c.hitAge=0;
   arenaFX("hurt",hero,e.angle,{damage,target:"hero"});foley("wound");
   if(c.hp===0){hero.moving=false;setMode("dead");return;}
  }
  return;
 }
 if(e.state==="strike"){
  if(e.phaseAge>=e.phaseDuration-1e-8){enemyPhase(e,"recovery",e.rest);return;}
  const thrust=e.type==="eye"?0:boss?(e.move==="Pchnięcie"?575:0):e.type==="crawler"?151:130;
  arenaMove(e,Math.cos(e.angle)*thrust*DT,Math.sin(e.angle)*thrust*DT);
 }else if(e.state==="recovery"&&e.phaseAge>=e.phaseDuration-1e-8)enemyPhase(e,"approach",0);
}
function updateRoom(c){
 if(c.stage==="rescue"){
  ANCHORS.forEach((p,i)=>{
   if(!c.anchors.includes(i)&&distance(p,hero)<39){c.anchors.push(i);foley("perfect");}
  });
  if(c.anchors.length===3&&c.kills===c.total&&c.clearedAt===null)c.clearedAt=c.age;
 }
 if(c.clearedAt!==null){c.hazards=[];return;}
 for(const h of c.hazards){
  h.age+=DT;
  if(h.age<h.delay)continue;
  if(distance(h,hero)<=h.r&&!c.dash&&c.grace<=0){
   const damage=Math.min(c.hp,c.challenge?24:14);
   c.hp-=damage;c.grace=.34;c.hitAge=0;
   arenaFX("hurt",hero,0,{damage,target:"hero"});foley("wound");
   if(!c.hp){setMode("dead");return;}
  }
 }
 c.hazards=c.hazards.filter(h=>h.age<h.delay);
}
function tickArena(i,taps){
 const c=battle;
 c.age+=DT;sceneTime=c.age;
 c.dashCooldown=Math.max(0,c.dashCooldown-DT);c.counter=Math.max(0,c.counter-DT);
 c.grace=Math.max(0,c.grace-DT);c.recover=Math.max(0,c.recover-DT);
 c.attackBuffer=Math.max(0,c.attackBuffer-DT);
 if(c.hitAge!==null)c.hitAge+=DT;
 for(const f of c.effects)f.age+=DT;
 c.effects=c.effects.filter(f=>f.age<f.duration);
 const dx=clamp(finite(i.x),-1,1),dy=clamp(finite(i.y),-1,1),len=Math.max(1,Math.hypot(dx,dy));
 if(c.dash&&c.dash.age>=c.dash.duration-1e-8){
  c.dash=null;
  if(c.tutorial?.step==="dash")finishTutorial(c);
 }
 if(c.attack&&c.attack.age>=c.attack.duration-1e-8)c.attack=null;
 let angle=aimAngle(i,dx,dy);
 if(i.repeat&&!dx&&!dy&&!i.aimMode){
  const nearest=c.enemies.filter(e=>e.hp>0).sort((a,b)=>distance(hero,a)-distance(hero,b))[0];
  if(nearest&&distance(hero,nearest)<104)angle=Math.atan2(nearest.y-hero.y,nearest.x-hero.x);
 }
 const askDash=taps.dash||c.pending.dash, askAttack=taps.attack||c.pending.attack||(i.repeat&&!c.tutorial&&!c.attack);
 if(c.gear?.[1]){
  c.shadowCD=Math.max(0,c.shadowCD-DT);
  if(taps.shadow&&!c.shadowCD&&c.enemies.some(e=>e.hp)){
   c.shadowCD=9;c.echo=4;c.echoNext=3.99;foley("counter");
  }
 }
 if(c.gear?.[0]){
  c.pulse=Math.max(0,c.pulse-DT);
  if(taps.pulse&&earned(c.mask)>=210&&!askDash&&!c.pulse&&!c.dash&&c.clearedAt===null){
   c.pulse=earned(c.mask)>=980?3:4;c.attackBuffer=0;c.attack=null;
   if(c.gear[1]===1)c.hp=Math.min(c.maxHp,c.hp+14);
   doSlash(c,{combo:3,angle,reach:138,arc:Math.PI,pulse:true,counter:true});
   arenaFX("pulse",hero,angle);foley("perfect");
  }
 }
 c.pending={};
 if(askDash&&(!c.tutorial||c.tutorial.step==="dash")&&!c.dash&&c.dashCooldown<=0&&c.clearedAt===null){
  const direction=dx||dy?Math.atan2(dy*.86,dx):hero.facing;
  c.dash={angle:direction,age:0,duration:DASH_LENGTH};
  c.dashCooldown=DASH_COOLDOWN-.13*(c.build?.[2]||0)-(earned(c.mask)>=480?.10:0);c.attack=null;c.attackBuffer=0;
  hero.facing=direction;
  arenaFX("dash",hero,direction);foley("evade");
  const threat=c.enemies.find(e=>e.state==="windup"&&e.phaseDuration-e.phaseAge<=.14+1e-8&&
   arcContains(e,e.angle,hero,e.reach,e.arc));
  if(threat){
   if(c.gear?.[1])c.shadowCD=Math.max(0,c.shadowCD-1.5);
   c.counter=.95;arenaFX("perfect",hero,direction,{target:threat.id});foley("perfect");paintUI();
  }
 }
 if(askAttack&&c.tutorial?.step!=="move"&&c.clearedAt===null){c.queuedAngle=angle;c.attackBuffer=.145;}
 if(!c.dash&&!c.attack&&c.attackBuffer>0)beginKnife(c,c.queuedAngle);
 const active=c.attack,dash=c.dash;
 const speed=(WALK_SPEED+19*(c.build?.[2]||0))*(active?(active.age>=active.windup ? .60 : .40):1);
 let moved;
 if(dash){
  const pace=332-(dash.age/dash.duration)*90;
  moved=arenaMove(hero,Math.cos(dash.angle)*pace*DT,Math.sin(dash.angle)*pace*DT);
  dash.age+=DT;
 }else{
  moved=arenaMove(hero,dx/len*speed*DT,dy/len*speed*.86*DT);
  hero.facing=active?active.angle:angle;
 }
 hero.moving=moved>.02;
 if(c.tutorial?.step==="move"){
  c.tutorial.travel+=moved;
  if(c.tutorial.travel>=36){c.tutorial=lesson("attack");paintUI();}
 }
 if(active){
  active.age+=DT;
  if(!active.applied&&active.age>=active.windup-1e-8){
   if(c.tutorial){
    active.applied=true;
    arenaFX("slash",hero,active.angle,{combo:active.combo,reach:active.reach,arc:active.arc});
    foley("knife");
    if(c.tutorial.step==="attack"){c.tutorial=lesson("dash");paintUI();}
   }else doSlash(c,active);
  }
 }
 if(!c.tutorial)for(const e of c.enemies){
  enemyTurn(e,c);
  if(mode==="dead")break;
 }
 if(PATH[c.stage]&&mode==="arena")updateRoom(c);
 if(c.stage==="relay"&&distance(hero,BEACON)<45){foley("warning",{variant:"warden"});chapter("fall");return;}
 if(mode==="arena"&&c.clearedAt!==null&&c.age-c.clearedAt>=.5-1e-8){
  foley("won");
  if(c.wave){
   if(c.wave>record){
    record=c.wave;
    try{window.localStorage?.setItem(SAVE_KEY+"-waves",String(record));}catch{}
   }
   wave(c.wave+1);return;
  }
  const index=GATES.findIndex(g=>g[0]===c.stage);
  if(index>=0){
   c.mask|=1<<index;
   const dest=(c.stage==="vault"||c.stage==="rescue")&&!c.ally?"army":({boss:"end",belfry:"classTrial",heart:"home"})[c.stage]||"atlas";
   chapter(dest,c.build,!c.challenge);return;
  }
  if(c.stage==="trial"){chapter("stats");return;}
  c.stage="victory";checkpoint("victory",true);setMode("victory");
 }
 // A terminal cut switches sprites in this same tick; no hidden footfall.
 moveGait(moved,mode==="arena"&&!dash&&!active);
 camera();
}

function openSpace(x,y){
 for(const [a,b] of ROUND){
  const p={x:x+a*R,y:y+b*R};
  if(!WALK.some(o=>within(p,o))||blockers().some(o=>within(p,o)))return false;
 }
 return true;
}
function move(dx,dy){
 const x=hero.x,y=hero.y;
 if(openSpace(x+dx,y))hero.x+=dx;
 if(openSpace(hero.x,y+dy))hero.y+=dy;
 return Math.hypot(hero.x-x,hero.y-y);
}
function tick(i={}){
 const tap=k=>!!i[k]&&!previous[k];
 const wantsPause=tap("pause"),wantsBack=tap("back"),wantsAccept=tap("accept")||tap("interact");
 const taps={shadow:tap("shadow"),pulse:tap("pulse"),attack:tap("attack"),dash:tap("dash")};
 previous=Object.fromEntries(KEYS.map(k=>[k,!!i[k]]));
 if(wantsPause){action("pause");return;}
 if(wantsBack){action("back");return;}
 if(mode==="arena"){tickArena(i,taps);return;}
 if(menuScreen(mode)&&motion()){titleAge+=DT;camera();}
 if(mode!=="play"){
  if(wantsAccept)action("accept");
  return;
 }
 const canBefore=activeInteract();
 const beforePhaseAge=phaseAge,beforeX=hero.x;
 sceneTime+=DT;phaseAge+=DT;
 const x=clamp(finite(i.x),-1,1),y=clamp(finite(i.y),-1,1),l=Math.max(1,Math.hypot(x,y));
 const held=!!(x||y), listening=phase==="listen"||phase==="reply";
 const moved=listening?0:move(x/l*WALK_SPEED*DT,y/l*WALK_SPEED*.82*DT);
 hero.moving=moved>.02;
 if(held&&!listening)hero.facing=Math.atan2(y*.82,x);
 if(phase==="exit"&&beforeX<EXIT.x&&hero.x>=EXIT.x&&between(hero.y,EXIT.minY,EXIT.maxY)){
  startCombat({entered:true});return;
 }
 if(wantsAccept)action("accept");
 // Dialogue, kneeling and room cuts replace the walking pose immediately.
 moveGait(moved,mode==="play"&&!listening&&phase!=="listen");
 if(phase==="listen"&&phaseAge+1e-8>=LISTEN){
  phaseAge=0;phase="reply";answered=true;foley("signal1");paintUI();
 }else if(phase==="reply"){
  if(beforePhaseAge<.2&&phaseAge>=.2)foley("signal2");
  if(beforePhaseAge<.7&&phaseAge>=.7)foley("signal3");
  if(phaseAge+1e-8>=REPLY){phase="exit";phaseAge=0;checkpoint("signal");paintUI();}
 }
 camera();
 if(canBefore!==activeInteract())paintUI();
}
function fallback(ctx,s){
 ctx.fillStyle="#101b24";
 for(const o of WALK)ctx.fillRect(o.x,o.y,o.w,o.h);
 ctx.fillStyle="#483b32";for(const o of s.blockers)ctx.fillRect(o.x,o.y,o.w,o.h);
 if(s.phase==="exit"){
  ctx.fillStyle="#9ae3c3";ctx.fillRect(EXIT.x-2,EXIT.minY,4,EXIT.maxY-EXIT.minY);
 }
 if(s.marked){
  ctx.strokeStyle="#f8c575";ctx.lineWidth=2;ctx.strokeRect(MARKER.x-7,MARKER.y-9,14,18);
 }
 for(const [p,col] of [[IWA,"#ac593c"],[hero,"#788370"]]){
  ctx.fillStyle=col;ctx.fillRect(p.x-10,p.y-49,20,49);
  ctx.fillStyle="#c1a08a";ctx.beginPath();ctx.arc(p.x,p.y-51,8,0,Math.PI*2);ctx.fill();
 }
}
function fallbackArena(ctx,s){
 const c=s.combat,{x,y,w,h}=c.room;
 ctx.fillStyle="#262233";ctx.fillRect(x,y,w,h);
 ctx.strokeStyle="#604c48";ctx.lineWidth=4;ctx.strokeRect(x,y,w,h);
 for(const e of c.enemies){
  ctx.fillStyle=e.hp===0?"#302129":e.state==="windup"?"#da9a53":"#815f84";
  ctx.fillRect(e.x-e.r,e.y-e.r*1.7,e.r*2,e.r*1.7);
 }
 if(window.PixelActors?.draw)window.PixelActors.draw(ctx,s.player,{...s,phase:"arena",plantedAt:null},s.time);
 else{ctx.fillStyle="#96ae76";ctx.fillRect(s.player.x-10,s.player.y-40,20,40);}
}
function drawWorld(target,width,height,k,snap,scene){
 target.save();
 target.setTransform(1,0,0,1,0,0);
 target.imageSmoothingEnabled=false;
 target.fillStyle="#08070e";target.fillRect(0,0,width,height);
 const x=-view.x*k,y=-view.y*k;
 target.setTransform(k,0,0,k,snap?Math.round(x):x,snap?Math.round(y):y);
 if(scene.combat){
  if(window.CombatArt?.draw)window.CombatArt.draw(target,scene);else fallbackArena(target,scene);
 }else if(window.Scene?.draw)window.Scene.draw(target,scene);else fallback(target,scene);
 target.restore();
}
function entryShade(){
 if(!battle?.entered||battle.age>=.21||!motion())return;
 // The camera cuts only on a real step across the threshold. A short veil keeps
 // that cut soft; the player retains control throughout.
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=.78*(1-battle.age/.21);
 ctx.fillStyle="#091019";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore();
}
function draw(){
 resize();const k=viewport.dpr*view.zoom,isTitle=menuScreen(mode);
 if(isTitle&&window.MenuArt?.draw){
  window.MenuArt.draw(canvas,motion()?titleAge:0,!motion());return;
 }
 const scene={player:{...hero},iwa:{...IWA},marker:{...MARKER},radio:{...RADIO},phase:isTitle?"menu":battle?"arena":phase,marked,answered,plantedAt:battle?null:plantedAt,
  walkable:battle?[ARENA]:WALK,blockers:battle?[]:blockers(),exit:EXIT,view:{...view},motion:motion(),time:isTitle?titleAge:sceneTime,mode,combat:arenaSnapshot()};
 if(!rasterCtx){drawWorld(ctx,canvas.width,canvas.height,k,false,scene);entryShade();return;}
 // Keep the established CSS camera/HUD projection. Round only the raster's
 // origin and magnify a whole number of backing pixels, cropping the overhang.
 const cell=Math.max(1,Math.round(k*ART_PIXEL));
 const width=Math.ceil(canvas.width/cell),height=Math.ceil(canvas.height/cell);
 if(raster.width!==width||raster.height!==height){raster.width=width;raster.height=height;}
 drawWorld(rasterCtx,width,height,k/cell,true,scene);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;
 ctx.drawImage(raster,0,0,width*cell,height*cell);
 ctx.restore();entryShade();
}
function clearInput(){
 previous={};buffer={};accumulator=0;last=0;window.Input?.reset?.();
}
function pauseBlur(){pause();clearInput();syncAudio();}
document.addEventListener("visibilitychange",()=>{
 if(document.hidden||document.visibilityState==="hidden")pauseBlur();
 else syncAudio();
});
window.addEventListener?.("blur",()=>{audioBlurred=true;pauseBlur();});
window.addEventListener?.("focus",()=>{audioBlurred=false;syncAudio();});
window.addEventListener?.("pagehide",()=>{audioBlurred=true;pauseBlur();});
window.addEventListener?.("pageshow",()=>{audioBlurred=false;syncAudio();});
window.addEventListener?.("gamepaddisconnected",pauseBlur);
window.addEventListener?.("storage",event=>{
 if(menuScreen(mode)&&(event.key===SAVE_KEY||event.key===null))paintUI();
});
for(const type of ["pointerdown","pointerup","click","keydown"]){
 window.addEventListener?.(type,audioGesture,{capture:true,passive:true});
}
reduce?.addEventListener?.("change",()=>{camera(true);draw();paintUI();});
function frame(stamp){
 if(!last)last=stamp;
 const delta=clamp((stamp-last)/1000,0,.085);last=stamp;accumulator+=delta;uiAge+=delta;
 const input=window.Input?.read?.()||{};
 for(const k of KEYS)if(input[k])buffer[k]=true;
 if(input.attack&&Number.isFinite(input.aimX)&&Number.isFinite(input.aimY)){
  buffer.aimX=input.aimX;buffer.aimY=input.aimY;buffer.aimMode=input.aimMode;
 }
 let n=0;
 while(accumulator+1e-10>=DT&&n<5){
  const data=n===0?{...input,...buffer}:{x:input.x,y:input.y,aimX:input.aimX,aimY:input.aimY,aimMode:input.aimMode};
  tick(data);accumulator=Math.max(0,accumulator-DT);buffer={};n++;
 }
 if(uiAge>=.085)paintUI();
 draw();requestAnimationFrame(frame);
}
window.Game={action,snapshot};
if(QA)window.Game.audioStatus=()=>sound?.inspect?.()??{...audioState(),state:"unavailable"};
if(QA)window.Game.step=(n=1,input={})=>{
 resize();for(let i=0;i<clamp(Math.floor(finite(n)),0,3600);i++)tick(input);
 paintUI();draw();return snapshot();
};
resize();draw();paintUI();
if(!QA)requestAnimationFrame(frame);
})();
