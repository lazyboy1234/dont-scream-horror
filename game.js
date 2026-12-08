import * as T from './vendor/three.module.js';
import {BATTERIES,TOWER,SPAWN,routeX,groundY,makeWorld,makeStalker,makeFlashlight} from './world.js';
import {CampAudio} from './sound.js';

const DURATION = 90;
const PLAYER_RADIUS = .32;
const SENSITIVITY = .00235;
const MOBILE = matchMedia('(pointer: coarse)').matches;
const $ = (id) => document.getElementById(id);
const hud = {
  root:$('hud'), clock:$('time'), countdown:$('remaining'), objective:$('objective-name'),
  distance:$('objective-distance'), notice:$('notice'), prompt:$('prompt'), damage:$('damage'),
  charge:$('charge'), percent:$('percent'),
};
const screens = ['home','setup','paused','result'].map($);
const sound = new CampAudio();
const WAVEFORMS = [
  {view:$('wave'),level:$('mic-level'),mode:$('mic-mode'),alert:$('mic-alert')},
  {view:$('setup-wave'),level:$('setup-level'),mode:$('setup-mode'),alert:$('setup-alert')},
];
for(const waveform of WAVEFORMS) waveform.ink=waveform.view.getContext('2d');

let renderer;
try {
  renderer=new T.WebGLRenderer({antialias:devicePixelRatio<=1.25,powerPreference:'high-performance'});
} catch (_error) {
  $('play').textContent='WebGL 2 is unavailable';
  $('home').querySelector('p').textContent='Open in a browser with hardware acceleration to play.';
}
if(renderer) boot(renderer);

function boot(render) {
  const world=makeWorld();
  const {scene}=world;
  const camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.025,170);
  camera.rotation.order='YXZ';
  scene.add(camera);
  const stalker=makeStalker();scene.add(stalker.body);
  const flashlight=makeFlashlight(scene,camera);
  render.toneMapping=T.ACESFilmicToneMapping;
  render.toneMappingExposure=1.37;
  render.domElement.id='stage';
  $('game').prepend(render.domElement);
  const resize=()=>{
    render.setPixelRatio(Math.min(devicePixelRatio || 1,MOBILE?1.35:1.5));
    render.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  };
  resize(); window.addEventListener('resize',resize);

  let mode='home', yaw=0, pitch=0, elapsed=0, lastFrame=0, activeAt=0;
  let charge=100, flashlightOn=true, threat=0, panic=0, noiseCount=0;
  let noticeTo=0, lastNoise=-10, loudSince=0, noiseLatched=false, peak=0;
  let stepTime=0, nextBreath=11, nextTwig=8, stepIndex=0, bob=0, footLift=0;
  let lastMeterAt=0, ambient=null, lunge=null, recentSounds=[];
  let nearest=null, collected=0, wasLocked=false, dragPointer=null, dragX=0, dragY=0;
  let micRequesting=false, setupMessage=0, touchX=0, touchZ=0, stickPointer=null;
  const keys=new Set();
  const taken=new Set();
  const player=new T.Vector2();
  const monster=new T.Vector2();
  const delta=new T.Vector2();
  const ahead=new T.Vector2();
  const cameraDirection=new T.Vector3();
  const temporary=new T.Vector2();
  const audioEvents=[];
  let checkpointLog=[];

  const nextTarget=()=>BATTERIES.find((_,index)=>!taken.has(index))??TOWER;
  const distance=(p)=>Math.hypot(player.x-p.x,player.y-p.z);
  const bearing=(x,z)=>Math.atan2(x-player.x,-(z-player.y));
  const soundPan=(point)=>T.MathUtils.clamp(Math.sin(bearing(point.x,point.z)+yaw)*.84,-.84,.84);
  const record=(event)=>audioEvents.push({event,time:Number(elapsed.toFixed(3))});

  function show(name) {
    mode=name;
    const inRun=name==='run';
    if(inRun)activeAt=performance.now()-elapsed*1000;
    $('overlay').hidden=inRun;
    hud.root.hidden=!inRun && name!=='paused';
    $('controls').hidden=!inRun || !MOBILE;
    $('pause').hidden=!inRun || !MOBILE;
    $('touch-noise').hidden=sound.mode!=='demo';
    screens.forEach(screen=>{screen.hidden=screen.id!==name;});
    if(name!=='run') {keys.clear();touchX=touchZ=0;dragPointer=stickPointer=null;}
    if(name==='setup') $('enable').focus();
    if(name==='paused') $('resume').focus();
    if(name==='result') $('replay').focus();
  }

  function notice(text, seconds=2.6) {
    hud.notice.textContent=text;
    noticeTo=elapsed+seconds;
  }

  function fx(name,gain,options={}) {
    const played=sound.play(name,gain,options);
    if(played && name!=='wind'){
      recentSounds=recentSounds.filter(sample=>elapsed-sample.time<10);
      recentSounds.push({node:played.sound,time:elapsed});
    }
    return played;
  }

  function lock() {
    if(!MOBILE && render.domElement.requestPointerLock) {
      try { render.domElement.requestPointerLock()?.catch(()=>{}); } catch (_error) {}
    }
  }
  function unlock() {
    if(document.pointerLockElement)document.exitPointerLock();
  }
  function exitAudio() {
    ambient?.sound.stop();
    ambient=null;
    for(const sample of recentSounds) {
      try { sample.node.stop(); } catch (_error) {}
    }
    recentSounds=[];
    sound.stopMic();
  }

  function clearAt(x,z,radius) {
    if(Math.abs(x)>42 || z>12 || z<-123)return false;
    for(const tree of world.trees){
      if(Math.abs(x-tree.x)>2 || Math.abs(z-tree.z)>2)continue;
      if(Math.hypot(x-tree.x,z-tree.z)<tree.r+radius)return false;
    }
    return !world.boxes.some(box=>{
      const dx=Math.max(0,Math.abs(x-box.x)-box.w),dz=Math.max(0,Math.abs(z-box.z)-box.d);
      return Math.hypot(dx,dz)<radius;
    });
  }

  function slide(position,dx,dz,radius) {
    if(clearAt(position.x+dx,position.y,radius)) position.x+=dx;
    if(clearAt(position.x,position.y+dz,radius)) position.y+=dz;
  }

  function placeNear(distanceFromPlayer,angleOffset) {
    for(const rotation of [0,.47,-.47,.94,-.94,1.57,-1.57,Math.PI]){
      const angle=-yaw+angleOffset+rotation;
      const x=player.x+Math.sin(angle)*distanceFromPlayer;
      const z=player.y-Math.cos(angle)*distanceFromPlayer;
      if(clearAt(x,z,.3)){
        monster.set(x,z);
        return;
      }
    }
  }

  function setupText(text) {
    $('mic-description').textContent=text;
  }
  function selectDemo() {
    micRequesting=false;
    setupMessage++;
    $('enable').disabled=false;
    sound.demo();
    sound.testNoise(performance.now());
    setupText("Mic off. Press Space to make noise. On touch, use Noise.");
    $('start').disabled=false;
  }
  $('play').addEventListener('click',()=>{
    sound.ensure();
    show('setup');
  });
  $('enable').addEventListener('click',async()=>{
    const revision=++setupMessage;
    micRequesting=true;
    $('enable').disabled=true;
    $('start').disabled=true;
    setupText('Allow the browser to use your microphone.');
    try {
      const connected=await sound.connectMic(()=>{
        record('microphone disconnected');
        if(mode==='setup'){
          setupText('Mic disconnected. Demo Mic is active.');
          $('start').disabled=false;
        }
        if(mode==='run')notice('Mic disconnected · Demo active');
        $('touch-noise').hidden=false;
      });
      if(!connected || revision!==setupMessage)return;
      setupText('Stay quiet for a moment while we check the room.');
    } catch (_error) {
      if(revision!==setupMessage)return;
      setupText('Mic not available. You can still play in Demo Mic.');
    } finally {
      if(revision===setupMessage){
        micRequesting=false;
        $('enable').disabled=false;
      }
    }
  });
  $('demo').addEventListener('click',selectDemo);
  $('start').addEventListener('click',()=>{
    if(micRequesting || !sound.calibrated)return;
    reset();
    show('run');
    lock();
  });
  $('resume').addEventListener('click',()=>{
    show('run');sound.fadeVolume(.87);lock();
  });
  $('pause').addEventListener('click',pause);
  $('leave').addEventListener('click',()=>{
    exitAudio(); $('start').disabled=true; setupText('Allow your microphone, or play without one.'); show('home'); $('play').focus();
  });
  $('replay').addEventListener('click',()=>{
    show('setup');$('start').disabled=true;
    setupText('Allow your microphone, or play without one.');
  });

  function reset() {
    player.set(SPAWN.x,SPAWN.z);
    yaw=-.06;
    pitch=-.024;
    charge=100;flashlightOn=true;
    elapsed=0;threat=0;panic=0;noiseCount=0;lunge=null;lastNoise=-10;peak=0;
    stepTime=.13;nextBreath=9;nextTwig=10.8;stepIndex=0;bob=0;footLift=0;
    loudSince=0;noiseLatched=false;noticeTo=0;nearest=null;sound.demoUntil=0;
    taken.clear();collected=0;checkpointLog=[];audioEvents.length=0;
    world.batteries.forEach(battery=>{battery.object.visible=true;});
    monster.set(routeX(-18)-3.8,-18);
    sound.fadeVolume(.87);
    sound.loading?.then(()=>{
      if(['run','paused'].includes(mode) && !ambient)ambient=fx('wind',.27,{loop:true});
    }).catch(()=>{ if(mode==='run')notice('Game audio could not load'); });
    hud.notice.textContent='';
    hud.damage.style.opacity='0';
    record('run started');
  }
  function pause(){
    if(mode!=='run')return;
    show('paused');
    sound.fadeVolume(.045);
    unlock();
  }
  function finish(won){
    record(won?'signal sent':'caught');
    $('result-title').textContent=won?'Signal sent.':'It heard you.';
    $('result-copy').textContent=won
      ? 'The tower answered. Keep the light on until the rescue team gets here.'
      : `${collected} of 3 batteries recovered. Try again, and keep your voice down.`;
    $('result-marker').lastChild.textContent=won?' RESCUE EN ROUTE':' SIGNAL LOST';
    show('result');unlock();
    ambient?.sound.stop(); ambient=null;
    sound.stopMic();
  }

  function interact(){
    if(mode!=='run' || !nearest)return;
    if(nearest===TOWER){
      if(collected<3 || elapsed<DURATION){
        fx('static',.38,{rate:.95});
        notice(collected<3?'RADIO NEEDS THREE BATTERIES':'WAIT FOR THE RADIO WINDOW');
        return;
      }
      fx('static',.68);
      finish(true);
      return;
    }
    const index=BATTERIES.indexOf(nearest);
    if(taken.has(index))return;
    taken.add(index);collected=taken.size;
    checkpointLog.push({battery:collected,time:Number(elapsed.toFixed(3))});
    world.batteries[index].object.visible=false;
    charge=Math.min(100,charge+26);
    fx('pickup',.77);
    fx('static',.18,{rate:1.35});
    notice(collected===3?'ALL BATTERIES FOUND':'BATTERY RECOVERED');
  }

  function keydown(event){
    if(event.code==='Space' && (mode==='run' || (mode==='setup' && !event.target.closest('button')))){
      event.preventDefault();
      if(!event.repeat)sound.testNoise(performance.now());
      return;
    }
    if(mode!=='run')return;
    if(event.code.startsWith('Arrow') || event.code==='Tab'){
      if(event.code==='Tab')return;
      event.preventDefault();
    }
    keys.add(event.code);
    if(event.repeat)return;
    if(event.code==='Escape')pause();
    if(event.code==='KeyE')interact();
    if(event.code==='KeyF')flashlightOn=!flashlightOn;
  }
  document.addEventListener('keydown',keydown);
  document.addEventListener('keyup',event=>keys.delete(event.code));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('blur',()=>keys.clear());
  window.addEventListener('pagehide',exitAudio);
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    if(mode==='run' || mode==='paused' || mode==='setup'){
      show('setup');
      setupText('Re-enable your mic or choose Demo Mic to start a fresh run.');
      $('start').disabled=true;
    }
  });
  document.addEventListener('pointerlockchange',()=>{
    const locked=document.pointerLockElement===render.domElement;
    if(!locked && wasLocked && mode==='run')pause();
    wasLocked=locked;
  });

  function look(dx,dy){
    yaw-=dx*SENSITIVITY;
    pitch=T.MathUtils.clamp(pitch-dy*SENSITIVITY,-1.3,1.19);
  }
  document.addEventListener('mousemove',event=>{
    if(mode==='run' && document.pointerLockElement===render.domElement)look(event.movementX,event.movementY);
  });
  render.domElement.addEventListener('pointerdown',event=>{
    if(mode!=='run' || document.pointerLockElement || dragPointer!==null)return;
    dragPointer=event.pointerId;dragX=event.clientX;dragY=event.clientY;
    render.domElement.setPointerCapture(event.pointerId);
  });
  render.domElement.addEventListener('pointermove',event=>{
    if(mode!=='run' || event.pointerId!==dragPointer || document.pointerLockElement)return;
    look(event.clientX-dragX,event.clientY-dragY);
    dragX=event.clientX;dragY=event.clientY;
  });
  for(const eventName of ['pointercancel','pointerup','lostpointercapture']){
    render.domElement.addEventListener(eventName,event=>{if(event.pointerId===dragPointer)dragPointer=null;});
  }
  setupTouch();
  function setupTouch(){
    if(!MOBILE)return;
    $('desktop-keys').textContent='Left stick to move. Drag the screen to look.';
    const stick=$('stick'),dot=stick.firstElementChild;
    function move(event){
      const bounds=stick.getBoundingClientRect();
      const x=event.clientX-bounds.x-bounds.width*.5,z=event.clientY-bounds.y-bounds.height*.5;
      const size=Math.max(36,Math.hypot(x,z));
      touchX=x/size; touchZ=-z/size;
      dot.style.transform=`translate(${touchX*32}px,${-touchZ*32}px)`;
    }
    stick.addEventListener('pointerdown',event=>{
      if(stickPointer!==null)return;
      stickPointer=event.pointerId;
      stick.setPointerCapture(event.pointerId);
      move(event);
    });
    stick.addEventListener('pointermove',event=>{if(event.pointerId===stickPointer)move(event);});
    for(const eventName of ['pointercancel','pointerup','lostpointercapture']){
      stick.addEventListener(eventName,event=>{
        if(event.pointerId!==stickPointer)return;
        stickPointer=null;
        touchX=touchZ=0;
        dot.style.transform='';
      });
    }
    $('touch-light').addEventListener('click',()=>{flashlightOn=!flashlightOn;});
    $('touch-noise').addEventListener('click',()=>sound.testNoise(performance.now()));
    $('touch-action').addEventListener('click',interact);
  }

  function movePlayer(dt) {
    const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+touchX;
    const z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+touchZ;
    yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt*1.55;
    pitch=T.MathUtils.clamp(pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt*1.1,-1.3,1.19);
    const magnitude=Math.hypot(x,z);
    const sprint=keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed=sprint?4.35:2.82;
    if(magnitude>.01){
      const scale=dt*speed/Math.max(1,magnitude);
      slide(player,(Math.cos(yaw)*x-Math.sin(yaw)*z)*scale,(-Math.sin(yaw)*x-Math.cos(yaw)*z)*scale,PLAYER_RADIUS);
      bob+=dt*(sprint?11.9:8.7);
      footLift=T.MathUtils.lerp(footLift,sprint?.048:.026,.14);
      stepTime-=dt;
      if(stepTime<=0){
        const offset=stepIndex++%3;
        fx('step'+(offset+1),sprint?.87:.66,{pan:offset===1?.14:-.14,rate:1+(offset-1)*.065});
        stepTime=sprint?.37:.56;
      }
    }else{
      footLift=T.MathUtils.lerp(footLift,0,.11);
      stepTime=Math.min(.25,stepTime);
    }
    if(flashlightOn) charge=Math.max(0,charge-dt*(sprint?.69:.39));
  }

  function triggerNoise(){
    lastNoise=elapsed;
    noiseCount++;
    threat=1; panic=Math.min(1,panic+.6);
    record('noise detected');
    const approach=monster.distanceTo(player)>9 ? 7.1:5.4;
    placeNear(approach,noiseCount%2?.085:-.16);
    lunge={start:elapsed,called:false,resolved:false};
    fx('heart',.9);
    fx('twig',.61,{pan:noiseCount%2?.65:-.60});
  }

  function clearStrikePath(){
    return [.12,.25,.38,.51,.64,.77,.90].every(t=>
      clearAt(T.MathUtils.lerp(monster.x,player.x,t),T.MathUtils.lerp(monster.y,player.y,t),.08)
    );
  }

  function updateStalker(dt){
    const distanceBefore=monster.distanceTo(player);
    let stride=0, strike=0;
    if(lunge){
      const age=elapsed-lunge.start;
      strike=T.MathUtils.smoothstep(age,.35,.85)*(1-T.MathUtils.smoothstep(age,1.64,2.25));
      delta.copy(player).sub(monster);
      const limit=age<1.32?2.26:2.11;
      if(distanceBefore>limit && age>.42 && age<1.62){
        delta.setLength(Math.min(distanceBefore-limit,dt*(4.62+age*2.4)));
        slide(monster,delta.x,delta.y,.27);stride=.83;
      }
      if(!lunge.called && (distanceBefore<3.65 || age>1.14)){
        lunge.called=true;
        fx('strike',.89,{pan:soundPan({x:monster.x,z:monster.y})});
        record('lunge');
      }
      if(age>=2.12 && !lunge.resolved){
        lunge.resolved=true;
        if(distanceBefore<3.05 && noiseCount>=3 && clearStrikePath()){finish(false);return;}
      }
      if(age>2.42){placeNear(12.7,2.22);lunge=null;}
    }else{
      const desired=elapsed<12?11.5:9.3;
      if(distanceBefore>desired){
        delta.copy(player).sub(monster).normalize();
        const phase=elapsed*.7;
        temporary.set(-delta.y,delta.x).multiplyScalar(Math.sin(phase)*.33);
        delta.add(temporary).setLength(dt*(elapsed<13?.83:1.17)+dt*panic);
        const beforeX=monster.x,beforeZ=monster.y;
        slide(monster,delta.x,delta.y,.32);
        if(monster.x===beforeX && monster.y===beforeZ){
          delta.set(-delta.y,delta.x);
          slide(monster,delta.x,delta.y,.32);
        }
        stride=.49;
      }
      if(distanceBefore<1.7 && elapsed>8 && clearStrikePath()){fx('strike',.78);finish(false);return;}
      if(elapsed>nextTwig){
        fx('twig',.31,{pan:soundPan({x:monster.x,z:monster.y})});
        nextTwig=elapsed+9.6+Math.sin(elapsed*.41)*3.1;
      }
      if(elapsed>nextBreath){
        fx('breath',.33+panic*.22);
        nextBreath=elapsed+10.3-panic*3.2;
      }
    }
    stalker.body.position.set(monster.x,groundY(monster.x,monster.y),monster.y);
    stalker.body.rotation.y=Math.atan2(player.x-monster.x,player.y-monster.y);
    stalker.pose(elapsed,stride,strike);
  }

  function drawMeter(waveform,hot,retained=0){
    const color=hot?'#ff6256':'#8ef2bd';
    const {view,ink,mode:caption,level,alert}=waveform;
    const levelDb=Math.max(sound.level,retained);
    level.textContent=sound.mode==='off'?'— dB':`${Math.round(levelDb)} dB`;
    caption.textContent=({off:'MIC OFF',live:'MIC',demo:'DEMO MIC'})[sound.mode];
    alert.textContent=hot?'NOISE DETECTED':sound.mode==='off'?'WAITING':'QUIET';
    view.closest('.meter').classList.toggle('hot',hot);
    ink.clearRect(0,0,view.width,view.height);
    const crest=sound.mode==='off'?0:levelDb/85;
    const count=44, channelWidth=view.width/count;
    for(let i=0;i<count;i++){
      let mean=0;
      const chunk=Math.floor(sound.samples.length/count);
      for(let j=0;j<chunk;j++)mean+=Math.abs(sound.samples[i*chunk+j]);
      const height=Math.min(view.height-3,1.5+mean/chunk*102+((i+1)/count<=crest?3:0));
      ink.globalAlpha=(i+1)/count<=crest?.94:.17;
      ink.shadowBlur=hot?9:4;ink.shadowColor=color;ink.fillStyle=color;
      ink.fillRect(i*channelWidth,(view.height-height)*.5,channelWidth-2.6,height);
    }
    ink.shadowBlur=0;
    ink.globalAlpha=.48;
    ink.fillStyle='#f0fffb';
    ink.fillRect(view.width*T.MathUtils.clamp(sound.threshold/85,0,1),3,1,view.height-6);
    ink.globalAlpha=1;
  }

  function updateHud(now,hot) {
    const left=Math.max(0,Math.ceil(DURATION-elapsed));
    hud.countdown.textContent=left>0?`0${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`:'RADIO WINDOW OPEN';
    hud.clock.textContent=elapsed<60?'12:00 AM':elapsed<120?'12:01 AM':'12:02 AM';
    hud.objective.textContent=`Reach Radio Tower (${collected}/3)`;
    const target=nextTarget();
    const relative=bearing(target.x,target.z)+yaw;
    const pointer=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(relative/(Math.PI/4))%8+8)%8];
    hud.distance.textContent=`${pointer} ${target.name} · ${Math.ceil(distance(target))} m`;
    nearest=BATTERIES.find((location,index)=>!taken.has(index)&&distance(location)<2.32);
    if(!nearest && distance(TOWER)<2.9)nearest=TOWER;
    hud.prompt.hidden=!nearest;
    if(nearest){
      if(nearest!==TOWER) hud.prompt.textContent=MOBILE?'Use · Take battery':'[E] Take battery';
      else if(collected<3)hud.prompt.textContent='Radio needs three batteries';
      else if(left>0)hud.prompt.textContent=`Wait for the radio · ${left}s`;
      else hud.prompt.textContent=MOBILE?'Use · Send distress call':'[E] Send distress call';
    }
    if(noticeTo<=elapsed)hud.notice.textContent='';
    hud.charge.style.width=charge+'%';
    hud.percent.textContent=flashlightOn?Math.round(charge)+'%':'OFF';
    hud.damage.style.opacity=String(threat*.72);
    if(now-lastMeterAt>32){drawMeter(WAVEFORMS[0],hot || elapsed-lastNoise<1.72,elapsed-lastNoise<1.72?peak:0);lastMeterAt=now;}
  }

  function tick(now) {
    const dt=lastFrame ? Math.min(.1,(now-lastFrame)/1000) : 0;
    lastFrame=now;
    const hot=sound.meter(now);
    if(mode==='run'){
      elapsed=Math.max(elapsed,(now-activeAt)/1000);
      if(hot){
        loudSince+=dt;
        peak=elapsed-lastNoise<1.72?Math.max(peak,sound.level):sound.level;
        if(!noiseLatched && loudSince>.085 && elapsed>.65 && elapsed-lastNoise>3.2){
          noiseLatched=true;
          triggerNoise();
        }
      }else{
        loudSince=0;
        noiseLatched=false;
      }
      movePlayer(dt);
      updateStalker(dt);
      panic=Math.max(0,panic-dt*.069);
      threat=Math.max(0,threat-dt*.58);
      camera.position.set(player.x,groundY(player.x,player.y)+1.69+Math.sin(bob)*footLift,player.y);
      camera.rotation.set(pitch,yaw,Math.sin(bob*.47)*footLift*.20+Math.sin(elapsed*25)*threat*.028);
      const buzz=(1-Math.max(0,Math.sin(elapsed*24.1)*Math.sin(elapsed*6.5)-.45)*(panic*.63+.12));
      const weak=charge<19?.49+charge/38:1;
      const power=flashlightOn && charge>0 ? (weak+.045*Math.sin(elapsed*7.59))*buzz : 0;
      const range=lunge?T.MathUtils.clamp(monster.distanceTo(player),2.20,5.40):5.40;
      flashlight.aim(elapsed,power,Math.sin(bob)*footLift*12,0,range);
      if(mode==='run')updateHud(now,hot);
    }else if(mode==='home' || mode==='setup'){
      const drift=now/1000;
      camera.position.set(SPAWN.x-6.6+Math.sin(drift*.22)*.22,2.1,3.3);
      camera.lookAt(SPAWN.x+2+.48*Math.sin(drift*.17),1.66,-14);
      stalker.body.position.set(routeX(-14)+3,groundY(routeX(-14)+3,-14),-14);
      stalker.body.rotation.y=Math.atan2(camera.position.x-stalker.body.position.x,camera.position.z-stalker.body.position.z);
      stalker.pose(drift,.0,0);
      flashlight.aim(drift,mode==='home'?.48:.33,0);
      if(mode==='setup' && now-lastMeterAt>32){
        if(sound.mode==='live' && sound.calibrated && $('start').disabled){
          setupText('Mic connected. Make a little noise to check the meter.');
          $('start').disabled=false;
        }
        drawMeter(WAVEFORMS[1],hot);lastMeterAt=now;
      }
    }else if(mode==='result'){
      flashlight.aim(now/1000,.60,0);
    }
    world.animate(now/1000,camera.position);
    render.render(scene,camera);
  }

  // Optional observer for locally controlled Chromium recordings. Only state snapshots leave the game.
  window.__cg05StateSink?.(()=>{
    camera.getWorldDirection(cameraDirection);
    return {
      mode,elapsed,yaw,pitch,player:[player.x,player.y],monster:[monster.x,monster.y],
      mic:sound.mode,level:sound.level,threshold:sound.threshold,noiseCount,collected,
      audioEvents:[...audioEvents],checkpoints:[...checkpointLog],lunge:!!lunge,result:$('result-title').textContent,
      cameraDirection:cameraDirection.toArray(),near:nearest?.name??null,locked:wasLocked,flashlightOn
    };
  });

  player.set(SPAWN.x,SPAWN.z);
  $('play').innerHTML='Play <span aria-hidden="true">↗</span>';
  $('play').disabled=false;
  document.body.dataset.ready='true';
  render.setAnimationLoop(tick);
}
