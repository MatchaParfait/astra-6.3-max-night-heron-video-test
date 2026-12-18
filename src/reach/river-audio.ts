/** A single, user-started audio track. Native media time drives the picture;
 * never pass a time-warped wing/physics clock into the sound cut.
 * A seek never waits for a frame to stop the previous voice. */
type FilmState={at:number;rate:number;running:boolean};
export function riverAudio(readFilm:()=>FilmState,end=281){
 const track=document.querySelector<HTMLAudioElement>('#river-track')!;
 const mute=document.querySelector<HTMLButtonElement>('#score-toggle')!;
 const status=document.querySelector<HTMLElement>('#score-status')!;
 let version=0,starting=false,failed=false,blocked=false,lastSync=-Infinity;
 let jumps=0,driftFixes=0;
 const label=()=>{
  mute.textContent=failed?'声音不可用':blocked?'点此开启声音':track.muted?'取消静音':'静音';
  mute.setAttribute('aria-pressed',String(track.muted));
  mute.disabled=failed;
  status.textContent=failed?'当前浏览器无法解码，画面仍可播放。':
   blocked?'浏览器暂停了声音，请再点一下。':
   track.muted?'当前静音。':'河岸原声 · 随画面播放';
 };
 function align(at:number){
  if(track.readyState===0||failed)return;
  if(Math.abs(at-track.currentTime)<.008)return;
  track.currentTime=Math.max(0,Math.min(end,at));lastSync=performance.now();jumps++;
 }
 function stop(){
  ++version;starting=false;
  if(!track.paused)track.pause();
  // Holding at 281 is deliberate: the MP3 container may expose encoder
  // padding after the actual 281.000s of sound. Do not rescale the mix.
  align(readFilm().at);
 }
 function sync(state=readFilm(),reset=false){
  if(failed)return;
  if(document.hidden||!state.running||state.at>=end){stop();return;}
  if(track.playbackRate!==state.rate)track.playbackRate=state.rate;
  if(reset||track.paused&&!starting)align(state.at);
  else if(!track.seeking&&!starting&&performance.now()-lastSync>450&&
   Math.abs(track.currentTime-state.at)>Math.max(.13,.09*state.rate)){
   align(state.at);driftFixes++;
  }
  if(!track.paused||starting||blocked)return;
  if(track.ended&&state.at>end-.08)return;
  const current=++version;starting=true;
  // Called from the same click as the visual Play button. A pending
  // play() may be interrupted by a different chapter, scrub, or pause.
  track.play().then(()=>{
   if(current!==version)return;
   starting=false;blocked=false;
   const now=readFilm();
   if(!now.running||document.hidden){stop();return;}
   if(Math.abs(now.at-track.currentTime)>.11)align(now.at);
   label();
  },err=>{
   if(current!==version)return;
   starting=false;
   if(err?.name==='AbortError')return;
   if(err?.name==='NotAllowedError')blocked=true;else failed=true;
   label();
  });
 }
 track.addEventListener('loadedmetadata',()=>{if(!failed)align(readFilm().at);});
 track.addEventListener('error',()=>{failed=true;stop();label();});
 track.preservesPitch=true;
 mute.onclick=()=>{
  if(blocked){blocked=false;track.muted=false;sync(readFilm(),true);}
  else track.muted=!track.muted;
  label();
 };
 if(track.error)failed=true;
 window.addEventListener('pagehide',stop);
 label();
 return {sync,stop,probe:()=>({
  mode:'full',available:!failed,ended:track.ended,starting,enabled:!failed&&!track.muted&&!blocked,muted:track.muted,
  active:!track.paused&&!track.ended,rate:track.playbackRate,at:track.currentTime,
  duration:track.duration,ready:track.readyState,seeking:track.seeking,
  drift:track.currentTime-readFilm().at,blocked,jumps,driftFixes
 })};
}
