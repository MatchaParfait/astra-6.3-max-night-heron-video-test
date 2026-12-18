/** Optional local sound. Timeline time is already mapped to the observed
 * physical cue by the mix. Never retime it a second time as a scene effect. */
type FilmState={at:number;rate:number;running:boolean};
type Scheduled={source:AudioBufferSourceNode;start:number;offset:number;rate:number};
export function bridgeAudio(readFilm:()=>FilmState){
 const asset=document.getElementById('bridge-audio-asset'),text=asset?.textContent?.trim();
 const from=Number(asset?.dataset.from),until=Number(asset?.dataset.until);
 const section=document.getElementById('local-audio');
 const button=document.querySelector<HTMLButtonElement>('#bridge-audio-toggle');
 const status=document.getElementById('bridge-audio-status');
 let want=false,error=false,version=0,context:AudioContext|undefined,buffer:AudioBuffer|undefined;
 let analyser:AnalyserNode|undefined,decode:Promise<AudioBuffer>|undefined,active:Scheduled|undefined;
 let meter:Float32Array<ArrayBuffer>|undefined;
 const stop=()=>{
  if(!active)return;
  const a=active;active=undefined;
  a.source.stop();a.source.disconnect();
 };
 function sync(state=readFilm(),reset=false){
  if(reset)stop();
  if(!want||!state.running||!buffer||!context||context.state!=='running'||!analyser||document.hidden||
   state.at<from-.25*state.rate||state.at>=until){stop();return;}
  if(active)return;
  const delay=Math.max(0,(from-state.at)/state.rate),offset=Math.max(0,state.at-from);
  if(offset>=buffer.duration)return;
  const source=context.createBufferSource(),start=context.currentTime+delay;
  source.buffer=buffer;source.playbackRate.value=state.rate;source.connect(analyser);
  const current={source,start,offset,rate:state.rate};active=current;
  source.onended=()=>{if(active===current){active=undefined;source.disconnect();}};
  source.start(start,offset);
 }
 function labels(){
  if(button){
   button.textContent=want?'桥脚试听：开':'桥脚试听：关';
   button.setAttribute('aria-pressed',String(want));
  }
  if(status)status.textContent=error?'这一浏览器未能播放内嵌录音。':
   want?'只在 2:03–2:10 有声音；拖动会立即停，点击播放可从新位置继续。':
    '仅 2:03–2:10 播放实录剪辑，默认关闭。';
 }
 if(text&&Number.isFinite(from)&&until>from&&section&&button){
  section.hidden=false;
  button.onclick=async()=>{
   const which=++version;error=false;
   if(want){want=false;stop();labels();return;}
   want=true;labels();
   try{
    if(!context){
     context=new AudioContext();
     analyser=context.createAnalyser();analyser.fftSize=1024;
     meter=new Float32Array(analyser.fftSize);
     analyser.connect(context.destination);
    }
    const resumed=context.resume();
    if(!decode){
     const pcm=Uint8Array.from(atob(text),x=>x.charCodeAt(0));
     decode=context.decodeAudioData(pcm.buffer);
    }
    const [decoded]=await Promise.all([decode,resumed]);
    buffer=decoded;
    if(which!==version||!want)return;
    sync(readFilm(),true);
   }catch(_){
    if(which!==version)return;
    error=true;want=false;stop();labels();
    if(!buffer)decode=undefined;
   }
  };
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else sync(readFilm(),true);});
 }
 return {sync,stop,probe:()=>{
  let rms=0;
  if(meter&&analyser){analyser.getFloatTimeDomainData(meter);for(const p of meter)rms+=p*p;rms=Math.sqrt(rms/meter.length);}
  return {available:!!text,enabled:want,buffered:!!buffer,active:!!active,
   rms,from,until,rate:active?.rate??null,offset:active?.offset??null,contextState:context?.state??null};
 }};
}
