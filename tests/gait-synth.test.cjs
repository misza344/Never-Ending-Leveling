'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const code=fs.readFileSync(path.resolve(__dirname,'../dist/audio.js'),'utf8');

function load(){
 const started=[];
 const param=(value=1)=>({value,cancelScheduledValues(){},setTargetAtTime(x){this.value=x;}});
 const node=(x={})=>({connect(to){this.to=to;return to;},disconnect(){this.to=null;},...x});
 class AudioContext{
  constructor(){this.state='running';this.destination=node();this.currentTime=1;}
  createGain(){return node({gain:param()});}
  createStereoPanner(){return node({pan:param(0)});}
  createDynamicsCompressor(){return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});}
  createBuffer(count,len,rate){
   const pcm=Array.from({length:count},()=>new Float32Array(len));return {duration:len/rate,sampleRate:rate,getChannelData:n=>pcm[n]};
  }
  createBufferSource(){return node({playbackRate:param(),start(){started.push(this);},stop(){this.onended?.();}});}
 }
 const w={AudioContext};vm.runInNewContext(code,{window:w});
 const audio=w.GameAudio.create({inspect:true});
 audio.unlock();
 return {audio,started};
}
const xsum=(samples,from=0,end=samples.length)=>{
 let sum=0;
 for(let i=from;i<end;i++)sum+=samples[i]*samples[i];
 return sum;
};
test('Boot contact uses real left/right pan and speed gains, not just changed diagnostic tags',()=>{
 const {audio,started}=load();
 audio.play('step',{side:'left',speed:.12});
 assert.ok(audio.inspect().lastStep,'Missing a measured step event');
 const slow=audio.inspect().lastStep,src=started.at(-1);
 assert.equal(slow.side,'left');assert.equal(slow.speed,.12);
 assert.equal(slow.rate,src.playbackRate.value);assert.equal(slow.gain,src.to.gain.value);
 assert.equal(slow.pan,src.to.to.pan.value);assert.ok(slow.pan<0&&slow.pan>=-.04);
 audio.play('step',{side:'right',speed:1.25});
 const fast=audio.inspect().lastStep;
 assert.equal(fast.side,'right');assert.ok(fast.pan>0&&fast.pan<=.04);
 assert.ok(fast.rate>slow.rate&&fast.rate<=1.13);assert.ok(fast.gain>slow.gain&&fast.gain<=1.2);
 audio.play('step',{side:'bad',speed:99});
 assert.equal(audio.inspect().lastStep.side,null);assert.equal(audio.inspect().lastStep.speed,1.25);
 const prior=audio.inspect().lastStep;
 audio.configure({muted:true});audio.play('step',{side:'left',speed:0});
 assert.deepEqual(audio.inspect().lastStep,prior);
});
test('Texture rotates through four to eight actual recycled boot samples, with no immediate acoustic repeats',()=>{
 const {audio,started}=load();const pool=new Set();
 for(let i=0;i<32;i++){
  audio.play('step',{side:i%2?'right':'left',speed:.75});
  const b=started.at(-1).buffer;
  assert.notEqual(b,started.at(-2)?.buffer);
  pool.add(b);
 }
 assert.ok(pool.size>=4&&pool.size<=8,'Boot sample pool should contain 4–8, found '+pool.size);
});
test('Impact is rounded, with a measurable but quieter gravel tail instead of an isolated second click',()=>{
 const {audio,started}=load();
 for(let j=0;j<8;j++){
  audio.play('step',{side:j%2?'right':'left',speed:1});
  const b=started.at(-1).buffer,a=b.getChannelData(0),s=Math.floor(b.sampleRate);
  const early=xsum(a,0,Math.round(s*.004)),foot=xsum(a,Math.round(s*.004),Math.round(s*.065));
  const tail=xsum(a,Math.round(s*.065),Math.round(s*.153));
  assert.ok(early/foot<.19,'sub-4ms impulse '+(early/foot).toFixed(3));
  assert.ok(tail/foot>.035&&tail/foot<.72,'tail ratio '+(tail/foot).toFixed(3));
  const peak=a.reduce((z,x)=>Math.max(z,Math.abs(x)),0);
  assert.ok(peak<.34&&peak>.055,'peak '+peak.toFixed(3));
  assert.ok(Math.abs(a[0])<.002&&Math.abs(a.at(-1))<.002);
  let bass=0,below=0;
  for(const x of a){bass+=.0292*(x-bass);below+=bass*bass;}
  assert.ok(below/(early+foot+tail)<.35,'Rhythmic bass energy '+(below/(early+foot+tail)).toFixed(3));
 }
});
