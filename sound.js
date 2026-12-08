const SAMPLES = ['wind','step1','step2','step3','breath','twig','heart','static','strike','pickup'];
const clamp = (n, min, max) => Math.min(max, Math.max(min,n));

export class CampAudio {
  constructor() {
    this.context = null;
    this.buffers = new Map();
    this.samples = new Float32Array(1024);
    this.mode = 'off';
    this.micSequence = 0;
    this.stream = null;
    this.source = null;
    this.calibrateTo = 0;
    this.calibrated = false;
    this.roomSamples = [];
    this.threshold = 40;
    this.level = 0;
    this.demoUntil = 0;
  }

  ensure() {
    if(this.context) {
      this.context.resume().catch(()=>{});
      return this.context;
    }
    const Context=window.AudioContext || window.webkitAudioContext;
    if(!Context) return null;
    const context=new Context();
    this.context=context;
    this.output=context.createDynamicsCompressor();
    this.output.threshold.value=-16;
    this.output.ratio.value=2.2;
    this.volume=context.createGain();
    this.volume.gain.value=.87;
    this.output.connect(this.volume).connect(context.destination);
    window.__cg05SoundSink?.(context,this.volume);
    this.loading=Promise.all(SAMPLES.map(async name=>{
      try {
        const response=await fetch(new URL(`./audio/${name}.m4a`,import.meta.url));
        if(response.ok)this.buffers.set(name,await context.decodeAudioData(await response.arrayBuffer()));
      } catch (_error) {
        // A missing clip must not stop the other Foley or ambience from playing.
      }
    }));
    context.resume().catch(()=>{});
    return context;
  }

  stopMic() {
    this.micSequence++;
    this.stream?.getTracks().forEach(track=>track.stop());
    this.source?.disconnect();
    this.stream=null;
    this.source=null;
    this.analyser=null;
    this.mode='off';
    this.calibrated=false;
    this.level=0;
    this.samples.fill(0);
  }

  demo() {
    this.ensure();
    this.stopMic();
    this.mode='demo';
    this.calibrated=true;
    this.level=18;
    this.threshold=40;
    this.demoUntil=0;
  }

  async connectMic(onLost) {
    const context=this.ensure();
    this.stopMic();
    const sequence=this.micSequence;
    if(!context || !navigator.mediaDevices?.getUserMedia) throw new Error('Microphone unavailable');
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({
        audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:false},
        video:false,
      });
      if(sequence!==this.micSequence) {
        stream.getTracks().forEach(track=>track.stop());
        return false;
      }
      const source=context.createMediaStreamSource(stream);
      const analyser=context.createAnalyser();
      analyser.fftSize=this.samples.length;
      source.connect(analyser);
      this.source=source;
      this.analyser=analyser;
      this.stream=stream;
      this.mode='live';
      this.roomSamples=[];
      this.level=0;
      this.threshold=40;
      this.calibrateTo=performance.now()+880;
      stream.getAudioTracks()[0].addEventListener('ended',()=>{
        if(this.stream===stream) {
          this.demo();
          onLost();
        }
      },{once:true});
      return true;
    } catch(error) {
      stream?.getTracks().forEach(track=>track.stop());
      if(sequence!==this.micSequence)return false;
      throw error;
    }
  }

  testNoise(now) {
    if(this.mode==='demo') this.demoUntil=now+460;
  }

  meter(now) {
    if(this.mode==='demo'){
      const loud=now<this.demoUntil;
      this.level=loud?77+8*Math.sin(now*.045):18+2*Math.sin(now*.007);
      for(let i=0;i<this.samples.length;i++){
        this.samples[i]=(loud?.28:.006)*(Math.sin(i*.19+now*.021)+.57*Math.sin(i*.067-now*.011));
      }
      return loud;
    }
    if(this.mode!=='live') return false;
    this.analyser.getFloatTimeDomainData(this.samples);
    let power=0;
    for(const sample of this.samples)power+=sample*sample;
    const rms=Math.sqrt(power/this.samples.length);
    // Degree of signal above -85 dBFS; a browser cannot promise a calibrated SPL.
    const relative=clamp(85+20*Math.log10(Math.max(rms,1e-6)),0,85);
    this.level=this.level*.37+relative*.63;
    if(!this.calibrated){
      if(now>this.calibrateTo-690)this.roomSamples.push(relative);
      if(now<this.calibrateTo || this.roomSamples.length<10)return false;
      this.roomSamples.sort((a,b)=>a-b);
      const quiet=this.roomSamples[Math.floor(this.roomSamples.length*.25)];
      this.threshold=clamp(quiet+14,34,78);
      this.calibrated=true;
      this.roomSamples=[];
    }
    return this.level>=this.threshold;
  }

  play(name, gain=1, {pan=0, rate=1, loop=false, offset=0}={}) {
    const buffer=this.buffers.get(name);
    if(!buffer || !this.context)return null;
    const context=this.context;
    const sound=context.createBufferSource();
    const level=context.createGain();
    level.gain.value=gain;
    sound.buffer=buffer;
    sound.loop=loop;
    sound.playbackRate.value=rate;
    sound.connect(level);
    if(context.createStereoPanner){
      const stereo=context.createStereoPanner();
      stereo.pan.value=clamp(pan,-1,1);
      level.connect(stereo).connect(this.output);
    }else{
      level.connect(this.output);
    }
    sound.start(0,offset);
    return {sound,level};
  }

  fadeVolume(level) {
    if(!this.context)return;
    this.volume.gain.setTargetAtTime(level,this.context.currentTime,.12);
  }
}
