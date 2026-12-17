/* Never-Ending Leveling · signal room. Authored procedural PCM, no downloads.
   One world unit never owns a playing source: the mixer owns and bounds voices. */
(()=>{
'use strict';
const SR=24000, TAU=Math.PI*2, sin=Math.sin;
const clamp=(x,limit=1)=>Math.max(-limit,Math.min(limit,x));
const kinds={
 menu:.116,step:.168,marker:.34,knife:.185,contact:.236,wound:.39,
 evade:.258,perfect:.44,counter:.365,warning:.39,hound:.233,won:1.24,
 signal1:.09,signal2:.08,signal3:.33
};
function random(seed){
 let s=seed|0;
 return ()=>{s=(Math.imul(1664525,s)+1013904223)|0;return (s>>>0)/2147483648-1;};
}
// A brief phase-coherent pitch slide and damped modes for steel, leather and stone.
function note(t,hz,decay,drop=0){
 if(t<0)return 0;
 return sin(TAU*(hz*t+drop*.022*(1-Math.exp(-t/.022))))*Math.exp(-t*decay);
}
// A cushioned sole takes weight first; a few loose grains then settle. The
// rounded bands avoid a tonal thump or an identical "click" on each plant.
const STEP_TAKES=[0,5,2,7,4,1,6,3];
function bootOnStone(ctx,take){
 const b=ctx.createBuffer(1,Math.round(kinds.step*SR),SR);
 const data=b.getChannelData(0),rand=random(38119+take*8021);
 const pressure=.95+.095*rand(),roll=.015+.005*rand(),weight=.025+.005*rand();
 const gritTicks=Array.from({length:6},(_,i)=>({
  at:.033+i*.013+.006*rand(),width:.006+.002*rand(),amount:.025+.025*(rand()+1)
 }));
 let floor=0,sole=0,stone=0,dust=0;
 for(let i=0;i<data.length;i++){
  const t=i/SR,n=rand();
  floor+=.016*(n-floor);sole+=.071*(n-sole);
  stone+=.26*(n-stone);dust+=.61*(n-dust);
  const tilt=Math.min(1,t/.009);
  const heel=tilt*tilt*Math.exp(-t/weight);
  const toe=Math.max(0,t-roll);
  const loaded=(1-Math.exp(-toe/.012))*Math.exp(-toe/.031);
  const scrape=Math.max(0,Math.min(1,(t-.028)/.109));
  const smear=Math.sin(Math.PI*scrape)**1.6;
  let grains=0;
  for(const g of gritTicks){
   const x=Math.max(0,1-Math.abs(t-g.at)/g.width);
   grains+=g.amount*x*x;
  }
  const tread=pressure*(.76*(sole-floor)+.23*(stone-sole))*heel;
  const transfer=.35*(stone-sole)*loaded;
  const gravel=(.101*smear+.68*grains)*(.8*(dust-stone)+.52*(stone-sole)+.17*(n-dust));
  const end=Math.min(1,(data.length-i-1)/(.010*SR));
  data[i]=clamp(tread+transfer+gravel,.32)*end;
 }
 return b;
}
function sample(ctx,kind,alt){
 const span=kinds[kind], b=ctx.createBuffer(1,Math.round(span*SR),SR);
 const data=b.getChannelData(0), rng=random(kind.charCodeAt(0)*613+kind.length*1049+alt*7479);
 const tune=alt?.9:1;
 let body=0,air=0,grit=0,f0=0;
 for(let i=0;i<data.length;i++){
  const t=i/SR,u=t/span, n=rng();
  body+=.052*(n-body);air+=.37*(n-air);grit+=.14*(n-grit);
  const mid=air-body,high=n-air,low=grit-body;
  let s=0;
  switch(kind){
   case 'menu': // quiet spring contact, then a short glass overtone
    s=.128*note(t,934,36)+.055*note(t-.012,1401,38)+.095*high*Math.exp(-130*t);break;
   case 'marker':
    s=.249*note(t,389,46,121)+.17*mid*Math.exp(-53*t)
     +.113*note(t-.048,783,36)+.166*note(t-.122,639,20)+.056*note(t-.122,1735,32);break;
   case 'knife':{
    const swish=Math.pow(sin(Math.PI*u),1.1)*(1-u);
    s=swish*(.7*mid+.28*high*u+.128*sin(TAU*t*(817-374*u)*tune))+.051*note(t-.044,2194*tune,27);
    break;
   }
   case 'contact':case 'counter':{
    const impact=.33*note(t,101*tune,23,159)+.18*note(t,218*tune,41,82)
     +(.33*high+.42*mid)*Math.exp(-62*t)+.20*low*Math.exp(-19*t);
    s=impact+(kind==='counter'?.206*note(t-.018,955,12)+.123*note(t-.046,1432.5,14):.10*note(t-.022,620*tune,33));
    break;
   }
   case 'wound':
    s=.45*note(t,69,13,184)+.155*note(t,141,17,197)+(.64*low+.209*mid)*Math.exp(-11*t)
      +.155*note(t-.082,79,15,76);break;
   case 'evade':
    s=(.7*low+.345*mid+.095*high*u)*sin(Math.PI*Math.pow(u,.62))+.128*note(t-.108,119,32,130);break;
   case 'perfect':
    s=.19*note(t,784,10,108)+.148*note(t-.046,1174.66,11,79)+.078*note(t-.054,2350,15)
      +.135*high*Math.exp(-33*t);break;
   case 'warning':case 'hound':{
    if(alt===2){
     const wind=kind==='warning';
     s=wind ? .16*note(t,155,4)+.11*note(t-.095,413,6)+.09*note(t-.19,818,8)
            : .26*note(t,66,12,120)+.15*note(t,217,14)+.26*low*Math.exp(-17*t);
     break;
    }
    // Vibrating throat harmonics in the warning; closing snap on the actual lunge.
    const pre=kind==='warning', growl=pre?Math.min(1,9*u)*(1-u*u*u):Math.exp(-3.5*u);
    const pitch=(pre?83+59*u:159-89*u)*(alt?.79:1);
    f0+=TAU*pitch*(1+.084*sin(TAU*32*t)+.16*body)/SR;
    const formants=.14*sin(f0)+.105*sin(f0*2)+.076*sin(f0*3)+.058*sin(f0*5+.3)+.038*sin(f0*8);
    s=(formants+.282*low+.102*mid)*growl*(.84+.16*sin(TAU*(alt?21:27)*t))
     +(pre?.077*note(t,670,31,200):.27*high*Math.exp(-32*t)+.18*note(t,136,30,220));
    break;
   }
   case 'won':
    s=.184*note(t,196,4.9)+.133*note(t-.032,392,6.8)+.123*note(t-.173,587.33,6)
     +.117*note(t-.35,783.99,5.1)+.078*note(t-.365,293.665,5.2)+.041*note(t-.39,1174.66,8);
    break;
   default:{
    const [start,end]=kind==='signal1'?[723,425]:kind==='signal2'?[716,418]:[451,408];
    f0+=TAU*(start+(end-start)*u)/SR;
    s=(kind==='signal3'?.222*(sin(f0)-.11*sin(3*f0)):.219*(sin(f0)+.292*sin(3*f0)+.144*sin(5*f0)))+.026*mid;
   }
  }
  // Smooth both edges rather than truncating a waveform at a nonzero crossing.
  const edge=Math.min(1,t/.002,(data.length-1-i)/(.009*SR));
  data[i]=clamp(s,.84)*edge;
 }
 return b;
}
// Banded air and damped drops are printed once. A 260 ms seam blends the
// continuation into the start, so the texture never ticks at the loop point.
function field(ctx,place){
 const rain=place==='menu',rate=16000,len=(rain?8:7)*rate,overlap=Math.round(.26*rate);
 const b=ctx.createBuffer(2,len,rate),span=len+overlap;
 // Gate and bass content stays below 200 Hz. Interpolate every fourth sample
 // and share the low-end oscillators; noise and transients remain stereo.
 const bass=new Float32Array(span),pulse=new Float32Array(span);
 let prev=0;
 for(let i=0;i<span;i+=4){
  const t=(i+4)/rate;
  const hum=rain?
    .063*(sin(TAU*63*t+.16*sin(t*2.4))+.58*sin(TAU*94.4*t)+.27*sin(TAU*188.9*t))*(.67+.33*sin(t*2.35)):
    .042*(sin(TAU*71.5*t)+.54*sin(TAU*107*t))*(.72+.27*sin(t*1.02));
  const motion=.76+.17*sin(t*1.55)+.07*sin(t*4.34);
  for(let k=0;k<4;k++){
   pulse[i+k]=motion; bass[i+k]=prev+(hum-prev)*((k+1)*.25);
  }
  prev=hum;
 }
 for(let ch=0;ch<2;ch++){
  const data=b.getChannelData(ch),rng=random((rain?733:1193)+ch*851);
  const all=new Float32Array(span);
  let a=0,l=0,air=0;
  for(let i=0;i<span;i++){
   const n=rng(); a+=.019*(n-a);l+=.12*(n-l);air+=.65*(n-air);
   const layer=rain?.31*a+.15*(air-l)+.08*(n-air):.35*a+.084*(l-a)+.021*(air-l);
   all[i]=layer*pulse[i]+bass[i];
  }
  for(let at=.33;at<len/rate;at+=rain?.03+.082*(rng()+1):1.56+.67*rng()){
   const pos=Math.round(at*rate), f=rain?1480+600*rng():618+214*rng();
   const amp=rain?.057+.026*rng():.185+.065*rng();
   for(let j=0;j<(rain?.037:.39)*rate&&pos+j<span;j++){
    const t=j/rate;
    all[pos+j]+=amp*(rain?(rng()*.71+.39*sin(TAU*f*t))*Math.exp(-122*t):
     note(t,f,25,-f*.38)+.22*note(t-.086,f*.97,19,-f*.33)+.1*note(t-.137,f,16));
   }
  }
  data.set(all.subarray(0,len));
  for(let i=0;i<overlap;i++)data[i]=all[i]*(i/overlap)+all[i+len]*(1-i/overlap);
 }
 return b;
}
function create({inspect:qa=false}={}){
 let state={space:'silent',muted:false,paused:false,radio:false};
 let ctx=null,master,ambience,events,radio,meter,samples,failed=false,waiting=false;
 let bed=null,serial=0,stepSerial=0;
 const clips=new Map(), voices=new Set();
 const stats=qa?{lastCue:null,lastCueAt:null,cueCounts:{},lastStep:null}:null;
 function bus(to,value=1){const g=ctx.createGain();g.gain.value=value;g.connect(to);return g;}
 function ramp(g,to,speed){
  const a=g.gain,t=ctx.currentTime;
  a.cancelScheduledValues(t);
  a.setTargetAtTime(to,t,speed);
 }
 function stop(node,after){
  try{node.stop(ctx.currentTime+after)}catch{}
 }
 function sync(){
  if(!ctx)return;
  const hush=state.paused||state.muted;
  ramp(master,hush?0:.85,hush?.004:.013);
  ramp(ambience,state.radio?.027:state.space==='menu'?.34:state.space==='combat'?.42:.365,state.radio?.018:.14);
  ramp(events,state.radio?.26:.73,.012);
  if(hush){
   for(const voice of voices)stop(voice,.024);
   voices.clear();
  }
  // Same stone chamber behind the gate. Keep its air running through the
  // transition, but bend the resonant frequency down as the hounds appear.
  const place=state.space==='combat'?'cave':state.space;
  if(bed&&bed.place!==place){
   const old=bed;
   ramp(old.level,0,.062);
   stop(old.source,.45);bed=null;
  }
  if(!bed&&!hush&&place!=='silent'){
   const key='field:'+place;
   if(!clips.has(key))clips.set(key,field(ctx,place));
   const level=bus(ambience,0),source=ctx.createBufferSource();
   source.buffer=clips.get(key);source.loop=true;
   source.connect(level);
   source.onended=()=>{source.disconnect();level.disconnect()};
   source.start();
   ramp(level,1,.15);
   bed={source,level,place};
  }
  if(bed&&bed.source.playbackRate){
   const rate=bed.source.playbackRate;
   rate.cancelScheduledValues(ctx.currentTime);
   rate.setTargetAtTime(state.space==='combat'?.84:1,ctx.currentTime,.26);
  }
 }
 function configure(next={}){
  const n={...state,...next};
  if(!['menu','cave','combat','silent'].includes(n.space))n.space='silent';
  if(n.space===state.space&&n.paused===state.paused&&n.muted===state.muted&&n.radio===state.radio)return;
  state=n;
  try{sync()}catch{/* A missing audio device never changes level progression. */}
 }
 function unlock(){
  if(failed||state.muted)return;
  try{
   if(!ctx){
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C){failed=true;return;}
    ctx=new C();
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-11;limiter.knee.value=8;limiter.ratio.value=12;
    limiter.attack.value=.002;limiter.release.value=.115;
    if(qa&&ctx.createAnalyser){
     meter=ctx.createAnalyser();meter.fftSize=2048;samples=new Float32Array(meter.fftSize);
     limiter.connect(meter);meter.connect(ctx.destination);
    }else limiter.connect(ctx.destination);
    master=bus(limiter,0);
    ambience=bus(master,0);events=bus(master,.73);radio=bus(master,.83);
    sync();
   }
   if(ctx.state!=='running'&&ctx.state!=='closed'&&!waiting){
    waiting=true;
    Promise.resolve(ctx.resume()).then(()=>{waiting=false},()=>{waiting=false});
   }
  }catch{failed=true;waiting=false;}
 }
 function play(kind,detail={}){
  if(!ctx||failed||state.muted||state.paused||ctx.state!=='running'||!Object.prototype.hasOwnProperty.call(kinds,kind))return;
  try{
   const foot=kind==='step';
   const alt=foot?STEP_TAKES[stepSerial++%STEP_TAKES.length]:(kind==='hound'||kind==='warning')?
    detail.variant==='warden'?2:+['heavy','shell','s1',1].includes(detail.variant):
    (kind==='knife'||kind==='contact')?(++serial&1):0;
   if(foot)serial++; // Preserve the reused click/metal variations on other cues.
   const key=kind+alt;
   if(!clips.has(key))clips.set(key,foot?bootOnStone(ctx,alt):sample(ctx,kind,alt));
   const source=ctx.createBufferSource();source.buffer=clips.get(key);
   const destination=kind.startsWith('signal')?radio:events;
   const side=foot&&['left','right'].includes(detail.side)?detail.side:null;
   const speed=foot?(Number.isFinite(detail.speed)?Math.max(0,Math.min(1.25,detail.speed)):1):1;
   const rate=.943+.075*speed+((alt*3%7)-3)*.004;
   const gain=.74+.25*speed+((alt*5%9)-4)*.008;
   const footPan=side==='left'?-.036:side==='right'?.036:0;
   const pan=foot?footPan:detail.pan;
   const panner=Number.isFinite(pan)&&ctx.createStereoPanner?ctx.createStereoPanner():null;
   const outlet=panner||destination;
   if(panner){panner.pan.value=clamp(pan,.78);panner.connect(destination);}
   const volume=foot?bus(outlet,gain):null;
   if(foot&&source.playbackRate)source.playbackRate.value=rate;
   source.connect(volume||outlet);
   if(voices.size>=16){
    const oldest=voices.values().next().value;
    stop(oldest,.004);voices.delete(oldest);
   }
   voices.add(source);
   source.onended=()=>{source.disconnect();volume?.disconnect();panner?.disconnect();voices.delete(source)};
   source.start();
   if(stats){
    stats.lastCue=kind;stats.lastCueAt=ctx.currentTime;
    stats.cueCounts[kind]=(stats.cueCounts[kind]||0)+1;
    if(foot)stats.lastStep={side,speed,variant:alt,rate:source.playbackRate?.value??1,gain,pan:panner?.pan.value??0};
   }
  }catch{/* Captions and visual hit marks always work without Web Audio. */}
 }
 function inspect(){
  if(!qa)return null;
  let level=0,peak=0;
  if(meter&&ctx.state==='running'&&meter.getFloatTimeDomainData){
   meter.getFloatTimeDomainData(samples);
   for(const x of samples){level+=x*x;peak=Math.max(peak,Math.abs(x));}
   level=Math.sqrt(level/samples.length);
  }
  return {...state,...stats,lastStep:stats.lastStep?{...stats.lastStep}:null,cueCounts:{...stats.cueCounts},state:failed?'unavailable':ctx?.state||'locked',level,peak};
 }
 return Object.freeze({configure,unlock,play,inspect});
}
window.GameAudio=Object.freeze({create});
})();
