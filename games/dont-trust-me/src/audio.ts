export class Sound {
  context: AudioContext | null = null;
  enabled = true;
  musicEnabled = true;
  volume = .45;
  act = 0;
  private playing = false;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private step = 0;
  private noise: AudioBuffer | null = null;
  unlock() {
    if (!this.enabled) return;
    try {
      if(!this.context) {
        this.context=new AudioContext();
        this.master=this.context.createGain();this.master.connect(this.context.destination);
        this.musicBus=this.context.createGain();this.musicBus.gain.value=.42;this.musicBus.connect(this.master);
        this.noise=this.context.createBuffer(1,this.context.sampleRate*.15,this.context.sampleRate);
        const data=this.noise.getChannelData(0);let seed=47;
        for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=seed/1073741824-1;}
      }
      void this.context.resume().then(()=>this.sync()).catch(()=>{});
      this.sync();
    } catch { /* Audio is optional. */ }
  }
  setPlaying(playing: boolean) {this.playing=playing;this.sync();}
  sync() {
    if(!this.context||!this.master||!this.musicBus)return;
    const ctx=this.context;
    this.master.gain.setTargetAtTime(this.enabled&&this.playing?this.volume:0,ctx.currentTime,.025);
    this.musicBus.gain.setTargetAtTime(this.musicEnabled?.42:0,ctx.currentTime,.025);
    const run=this.enabled&&this.musicEnabled&&this.playing&&ctx.state==='running';
    if(run&&!this.timer){this.next=ctx.currentTime+.04;this.timer=setInterval(()=>this.schedule(),60);this.schedule();}
    if(!run&&this.timer){clearInterval(this.timer);this.timer=null;}
  }
  private tone(frequency:number,at:number,duration:number,volume:number,type:OscillatorType,bus:AudioNode) {
    const ctx=this.context!;const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,at);
    gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.008);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(gain);gain.connect(bus);osc.start(at);osc.stop(at+duration+.015);
  }
  private schedule() {
    if(!this.context||!this.musicBus)return;
    const ctx=this.context, note=(midi:number)=>440*2**((midi-69)/12);
    // Original 16-bar chiptune: minor melody, pulse arpeggios, bass and percussion.
    const roots=[45,45,41,43,45,48,41,43,45,45,41,43,48,43,41,40];
    const melody=[0,7,12,7,10,7,3,7,0,7,15,12,10,7,3,7,0,12,7,15,12,7,10,3,7,12,15,19,15,12,10,7];
    while(this.next<ctx.currentTime+.16) {
      const beat=this.step%16,bar=Math.floor(this.step/16)%16,root=roots[bar]+[0,2,5][this.act%3],at=this.next;
      if(beat%4===0)this.tone(note(root-12),at,.19,.11,'triangle',this.musicBus);
      this.tone(note(root+[0,7,12,15][beat%4]),at,.07,.024,'square',this.musicBus);
      if(beat%2===0)this.tone(note(root+12+melody[(this.step/2)%32]),at,.13,.036,'square',this.musicBus);
      if(beat===0||beat===8){
        const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(120,at);o.frequency.exponentialRampToValueAtTime(42,at+.12);
        g.gain.setValueAtTime(.2,at);g.gain.exponentialRampToValueAtTime(.0001,at+.14);o.connect(g);g.connect(this.musicBus);o.start(at);o.stop(at+.15);
      }
      if(beat%2===0&&this.noise){
        const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=this.noise;filter.type='highpass';filter.frequency.value=beat%8===4?1200:6500;
        const snare=beat%8===4;g.gain.setValueAtTime(snare?.06:.025,at);g.gain.exponentialRampToValueAtTime(.0001,at+(snare?.11:.035));n.connect(filter);filter.connect(g);g.connect(this.musicBus);n.start(at);n.stop(at+.14);
      }
      this.step=(this.step+1)%256;this.next+=60/116/4;
    }
  }
  play(kind: string) {
    if(!this.enabled||!this.playing||!this.context||!this.master||this.context.state!=='running')return;
    const now=this.context.currentTime;
    const notes=kind==='win'?[392,494,587,784]:kind==='jump'?[240,400]:kind==='death'||kind==='wrong'?[170,85]:kind==='unlock'||kind==='key'?[440,660,880]:kind==='blocked'?[110,95]:[260,330];
    notes.forEach((frequency,i)=>this.tone(frequency,now+i*.065,.15,.09,'triangle',this.master!));
  }
}
