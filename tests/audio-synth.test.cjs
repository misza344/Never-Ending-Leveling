const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm = require('node:vm');
const code=readFileSync(join(__dirname,'../dist/audio.js'),'utf8');

function setup(inspect=true, system='supported'){
 const starts=[],contexts=[],gains=[];
 function param(value=1){return {value,setValueAtTime(x){this.value=x},setTargetAtTime(x){this.value=x},cancelScheduledValues(){}}}
 function node(data){return {connect(n){return n},disconnect(){},...data}}
 class Context {
   constructor(){
    if(system==='throws')throw Error('blocked');
    contexts.push(this);
    Object.assign(this,{destination:node(),state:system==='reject'?'suspended':'running',sampleRate:32000,currentTime:3});
   }
   createGain(){const g=param(); gains.push(g);return node({gain:g})}
   createDynamicsCompressor(){return node({threshold:param(),attack:param(),release:param(),knee:param(),ratio:param()})}
   createAnalyser(){return node({getFloatTimeDomainData(a){a.fill(.125)}})}
   createBuffer(channels,length,rate){
    const planes=Array.from({length:channels},()=>new Float32Array(length));
    return {numberOfChannels:channels,length,duration:length/rate,getChannelData:n=>planes[n]};
   }
   createBufferSource(){return node({playbackRate:param(),start(){starts.push(this)},stop(){this.stopped=true;this.onended?.()}})}
   resume(){return Promise.reject(new Error('denied'))}
 }
 const window=system==='absent'?{}:{AudioContext:Context};
 vm.runInNewContext(code,{window,console,Math,Float32Array,Uint8Array});
 const audio=window.GameAudio.create({inspect});
 return {audio,starts,contexts,gains};
}
const rms=a=>Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length);

test('Only a gesture unlocks the graph; absent or refused audio is nonfatal',async()=>{
 const {audio,contexts,starts}=setup();
 audio.configure({space:'menu',muted:false,paused:false,radio:false});
 assert.equal(contexts.length,0); assert.equal(audio.inspect().state,'locked');
 audio.play('menu'); assert.equal(starts.length,0);
 audio.unlock();audio.unlock();assert.equal(contexts.length,1);
 assert.equal(audio.inspect().state,'running'); assert.equal(audio.inspect().level,.125); assert.equal(audio.inspect().peak,.125);
 for (const system of ['absent','throws','reject']){
  const s=setup(false,system);await s.audio.unlock(); s.audio.configure({space:'combat'}); s.audio.play('warning');
  assert.equal(s.audio.inspect(),null);
 }
});
test('Each cue is distinct bounded PCM, with two short calls and one long',()=>{
 const {audio,starts}=setup();
 audio.configure({space:'combat'});audio.unlock();
 const energies=new Set();
 for (const kind of 'menu step marker knife contact wound evade perfect counter warning hound won signal1 signal2 signal3'.split(' ')){
  const n=starts.length;
  audio.play(kind,{variant:'runner'});
  assert.equal(starts.length,n+1,kind);
  const {buffer}=starts.at(-1),data=buffer.getChannelData(0);
  const level=rms(data);
  assert.ok(level>.008,kind+' level '+level); assert.ok(data.every(x=>Math.abs(x)<.94),kind);
  assert.ok(Math.abs(data[0])<.01&&Math.abs(data.at(-1))<.01,kind+' envelope');
  if(kind.startsWith('signal'))assert.equal(buffer.duration,{signal1:.09,signal2:.08,signal3:.33}[kind]);
  energies.add(level);assert.equal(audio.inspect().lastCue,kind);assert.equal(audio.inspect().cueCounts[kind],1);
 }
 assert.equal(energies.size,15);
});
test('No stacked loops; radio ducks ambience; mute, pause silence and do not queue cues',()=>{
 const {audio,starts,gains}=setup();
 const conf={space:'menu',paused:false,muted:false,radio:false};
 audio.configure(conf);audio.unlock();let menu=starts.length;
 assert.ok(menu>0&&starts[0].loop);
 for(let i=0;i<18;i++)audio.configure(conf);
 assert.equal(starts.length,menu);
 audio.configure({...conf,space:'cave'});
 assert.ok(starts.length>menu);
 const ambient=starts.at(-1).buffer;
 assert.ok(ambient.duration>=5);
 assert.notEqual(ambient,starts[0].buffer);
 const data=ambient.getChannelData(0);assert.ok(rms(data)>.01);assert.ok(Math.abs(data[0]-data.at(-1))<.12);
 const before=gains.map(g=>g.value);
 audio.configure({...conf,space:'cave',radio:true});assert.ok(gains.some((g,i)=>g.value<before[i]));
 audio.play('signal1');const live=starts.at(-1);audio.configure({...conf,space:'cave',muted:true});
 assert.ok(live.stopped);const n=starts.length;audio.play('step');assert.equal(starts.length,n);
 audio.configure({...conf,space:'cave',paused:true});audio.play('knife');assert.equal(starts.length,n);
 audio.configure({...conf,space:'cave'});audio.play('step');assert.equal(audio.inspect().cueCounts.step,1);
});
test('Crossing the chamber reuses the existing field and changes its pitch without another allocation',()=>{
 const {audio,starts}=setup();
 audio.configure({space:'cave'});audio.unlock();
 const source=starts[0];assert.equal(source.playbackRate.value,1);
 audio.configure({space:'combat'});
 assert.equal(starts.length,1);
 assert.ok(source.playbackRate.value<1&&!source.stopped);
 audio.configure({space:'cave'});
 assert.equal(starts.length,1);assert.equal(source.playbackRate.value,1);
 audio.play('warning',{variant:'shell'});const heavy=starts.at(-1).buffer;
 audio.play('warning',{variant:'crawler'});const swift=starts.at(-1).buffer;
 assert.notDeepEqual(heavy.getChannelData(0),swift.getChannelData(0));
});
