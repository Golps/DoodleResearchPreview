// Browser-owned audio graph. Effects are generated locally and cancelled as a group.
const preferenceKey='dd:sound';
const changeEvent='dd:sound';
let preference:boolean|undefined;
function storedPreference(){try{return localStorage.getItem(preferenceKey)!=='off';}catch{return true;}}
export function soundOn(){return preference??(preference=storedPreference());}
const notify=()=>{if(typeof window!=='undefined')window.dispatchEvent(new Event(changeEvent));};
export function onSoundChange(listener:()=>void){window.addEventListener(changeEvent,listener);return()=>window.removeEventListener(changeEvent,listener);}
type SignalResult='none'|'sent'|'blocked'|'stalled';
type PenGraph={source:AudioBufferSourceNode;volume:GainNode;filter:BiquadFilterNode};
class EffectsEngine {
  context:AudioContext|null=null;
  output:GainNode|null=null;
  analyser:AnalyserNode|null=null;
  active=new Set<AudioScheduledSourceNode>();
  stroke:PenGraph|null=null;
  noise:AudioBuffer|null=null;
  generation=0;
  error:string|null=null;
  lastTest:SignalResult='none';
  pending:Promise<boolean>|null=null;
  stream:MediaStreamAudioDestinationNode|null=null;
  player:HTMLAudioElement|null=null;
  readonly streamMode=typeof window!=='undefined'&&new URLSearchParams(location.search).get('audioRoute')==='stream';
  policy(active:boolean){
    try{const session=(navigator as Navigator&{audioSession?:{type:string}}).audioSession;const value=active&&!this.streamMode?'ambient':'auto';if(session&&session.type!==value)session.type=value;}catch{}
  }
  detachStream(){
    if(this.player){this.player.pause();this.player.srcObject=null;this.player=null;}
    if(this.stream){this.stream.stream.getTracks().forEach(track=>track.stop());try{this.analyser?.disconnect(this.stream);}catch{}this.stream=null;}
  }
  connectStream(){
    if(!this.streamMode||this.stream||!this.context||!this.analyser)return;
    try{if(navigator.mediaSession){navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState='none';}}catch{}
    this.stream=this.context.createMediaStreamDestination();this.analyser.connect(this.stream);
    this.player=new Audio();this.player.controls=false;this.player.loop=false;this.player.setAttribute('playsinline','');this.player.disableRemotePlayback=true;this.player.srcObject=this.stream.stream;
  }
  playStream():Promise<boolean>{
    if(!this.player||!this.player.paused)return Promise.resolve(true);
    const player=this.player;
    return player.play().then(()=>true,()=>{if(player===this.player)this.error='Sound is paused. Tap the sound button to retry.';return false;});
  }
  prepare(){
    if(typeof window==='undefined'||!soundOn())return null;
    this.policy(true);
    if(!this.context||this.context.state==='closed'){
      const Constructor=window.AudioContext||(window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext;
      if(!Constructor){this.error='This browser doesn’t support game audio.';return null;}
      try{
        this.detachStream();this.context=new Constructor();this.output=this.context.createGain();this.output.gain.value=1;
        this.analyser=this.context.createAnalyser();this.analyser.fftSize=1024;
        this.output.connect(this.analyser);if(!this.streamMode)this.analyser.connect(this.context.destination);
        this.active.clear();this.stroke=null;this.noise=null;this.pending=null;this.error=null;
        this.context.onstatechange=notify;
      }catch{this.context=null;this.output=null;this.error='Sound couldn’t start. Tap the sound button to retry.';return null;}
    }
    this.connectStream();return this.context;
  }
  resume(context:AudioContext,gesture=false):Promise<boolean>{
    if(context.state==='running')return Promise.resolve(true);
    if(this.pending){if(gesture)void context.resume().catch(()=>{});return this.pending;}
    let timeout:ReturnType<typeof setTimeout>;
    const resumed=new Promise<boolean>(resolve=>{
      timeout=setTimeout(()=>resolve(false),1000);
      try{void context.resume().then(()=>resolve(context.state==='running'),()=>resolve(false));}catch{resolve(false);}
    });
    this.pending=resumed;
    void resumed.then(ready=>{clearTimeout(timeout);if(this.pending===resumed)this.pending=null;if(this.context===context){this.error=ready?null:'Audio is paused by the browser. Tap the sound button to try again.';notify();}});
    return resumed;
  }
  stopAll(){
    this.generation++;this.stroke=null;
    for(const source of this.active){try{source.stop();}catch{}}
    this.active.clear();this.detachStream();this.policy(false);
    try{if(navigator.mediaSession)navigator.mediaSession.playbackState='none';}catch{}
  }
  apply(){
    if(!soundOn()){this.stopAll();this.lastTest='none';}
    if(this.context&&this.output&&this.context.state!=='closed'){
      const time=this.context.currentTime,volume=this.output.gain;volume.cancelScheduledValues(time);volume.setValueAtTime(volume.value,time);volume.linearRampToValueAtTime(soundOn()?1:0,time+.008);
    }
  }
  background(){this.stopAll();if(this.context&&this.context.state!=='closed')void this.context.suspend().catch(()=>{});}
  register(source:AudioScheduledSourceNode,cleanup:()=>void){
    this.active.add(source);source.onended=()=>{this.active.delete(source);cleanup();};
  }
  tone(frequency:number,delay:number,duration:number,level:number,wave:OscillatorType='sine'){
    const context=this.prepare();if(!context)return;
    const generation=this.generation,requested=performance.now();
    const start=()=>{
      if(!soundOn()||this.context!==context||context.state!=='running'||generation!==this.generation||!this.output)return;
      const voice=context.createOscillator(),envelope=context.createGain(),time=context.currentTime+delay;
      voice.type=wave;voice.frequency.setValueAtTime(frequency,time);
      envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(level,time+.008);envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);
      voice.connect(envelope).connect(this.output);this.register(voice,()=>{voice.disconnect();envelope.disconnect();});voice.start(time);voice.stop(time+duration+.02);
    };
    if(context.state==='running')start();else void this.resume(context).then(ready=>{if(ready&&performance.now()-requested<350)start();});
  }
  unlock(){
    const context=this.prepare();if(!context)return Promise.resolve(false);
    try{const impulse=context.createBufferSource();impulse.buffer=context.createBuffer(1,1,context.sampleRate);impulse.connect(this.output!);this.register(impulse,()=>impulse.disconnect());impulse.start();}catch{}
    return Promise.all([this.resume(context,true),this.playStream()]).then(([running,playing])=>running&&playing);
  }
  startPen(){
    const context=this.prepare();if(!context||this.stroke||!this.output)return;
    void this.resume(context,true);void this.playStream();
    if(!this.noise){
      this.noise=context.createBuffer(1,Math.ceil(context.sampleRate),context.sampleRate);
      const data=this.noise.getChannelData(0);let previous=0;
      for(let i=0;i<data.length;i++){previous=previous*.6+(Math.random()*2-1)*.4;data[i]=previous;}
    }
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),volume=context.createGain();
    source.buffer=this.noise;source.loop=true;filter.type='bandpass';filter.frequency.value=2200;filter.Q.value=.8;volume.gain.value=0;
    source.connect(filter).connect(volume).connect(this.output);this.register(source,()=>{source.disconnect();filter.disconnect();volume.disconnect();});source.start();this.stroke={source,filter,volume};
  }
  movePen(speed:number){
    if(!this.stroke||!this.context||!soundOn())return;
    const strength=Math.min(1,Math.max(0,speed)/2.6),time=this.context.currentTime;
    this.stroke.volume.gain.setTargetAtTime(strength*.018,time,.03);this.stroke.filter.frequency.setTargetAtTime(1700+1700*strength,time,.05);
  }
  endPen(){
    if(!this.stroke||!this.context)return;
    const {source,volume}=this.stroke;this.stroke=null;const time=this.context.currentTime;
    volume.gain.setTargetAtTime(0,time,.035);try{source.stop(time+.25);}catch{}
  }
  status(){return {enabled:soundOn(),state:this.context?.state??'not-started',error:this.error,lastTest:this.lastTest,route:this.streamMode?'stream':'web-audio',outputPlaying:this.player?!this.player.paused:undefined};}
  async test(){
    setSoundOn(true);this.lastTest='none';const generation=this.generation;
    if(!await this.unlock()){this.lastTest='blocked';notify();return {...this.status(),rms:0,clockAdvanced:false};}
    const context=this.context!,begin=context.currentTime;
    [440,660,880].forEach((frequency,index)=>this.tone(frequency,index*.22,.4,.11));
    await new Promise(resolve=>setTimeout(resolve,220));
    if(!soundOn()||generation!==this.generation)return {...this.status(),rms:0,clockAdvanced:false};
    const data=new Float32Array(this.analyser!.fftSize);this.analyser!.getFloatTimeDomainData(data);
    const rms=Math.sqrt(data.reduce((sum,sample)=>sum+sample*sample,0)/data.length),clockAdvanced=context.currentTime-begin>.03;
    this.lastTest=clockAdvanced&&rms>.00001?'sent':'stalled';notify();return {...this.status(),rms,clockAdvanced};
  }
}
const engine=new EffectsEngine();
export const audioStatus=()=>engine.status();
export function setSoundOn(value:boolean){preference=value;try{localStorage.setItem(preferenceKey,value?'on':'off');}catch{}engine.apply();notify();}
const scale=[523.25,587.33,659.25,783.99,880,1046.5];
let lastTick=-Infinity,lastClose=-Infinity;
export const sound={
  unlock:()=>engine.unlock(),test:()=>engine.test(),
  tick(lane:number){const now=performance.now();if(now-lastTick<160)return;lastTick=now;engine.tone(scale[lane%scale.length]??660,0,.09,.035,'triangle');},
  close(){const now=performance.now();if(now-lastClose<400)return;lastClose=now;engine.tone(659.25,0,.12,.04,'triangle');engine.tone(880,.07,.16,.04,'triangle');},
  solve(){engine.tone(783.99,0,.2,.045);engine.tone(1046.5,.06,.24,.04);},
  win(lane:number){
    const base=[392,440,523.25,587.33,659.25,783.99][lane%6]??392;
    [1,1.25,1.5,2].forEach((ratio,index)=>engine.tone(base*ratio,index*(.075+lane*.008),index===3?.65:.24,.055,lane%2?'sine':'triangle'));
  },
  pick(){engine.tone(880,0,.08,.04);engine.tone(1318.5,.04,.12,.035);},
  sparkle(at=.7){[1567.98,2093,2637].forEach((frequency,index)=>engine.tone(frequency,at+index*.07,.18+index*.06,.03-index*.004));},
  pen:{down:()=>engine.startPen(),move:(speed:number)=>engine.movePen(speed),up:()=>engine.endPen()},
};
if(typeof window!=='undefined'){
  window.addEventListener('storage',event=>{if(event.key===preferenceKey||event.key===null){preference=storedPreference();engine.apply();notify();}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')engine.background();});window.addEventListener('pagehide',()=>engine.background());
  const activate=()=>{if(soundOn()&&engine.context?.state!=='running')void engine.unlock();};
  for(const event of ['pointerdown','pointerup','touchend','click','keydown'])window.addEventListener(event,activate,{capture:true,passive:true});
}
