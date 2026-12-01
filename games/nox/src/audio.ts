type SoundPosition = { x: number; z: number };
type ListenerPose = SoundPosition & { y: number; yaw: number; pitch: number };
type SpatialCreature = SoundPosition & { id: string; kind: string; mode: string };
type PhantomSound = SoundPosition & { kind: string };
type SoundScene = 'menu' | 'game' | 'paused';
type GameplaySound = { chasing: boolean; running: boolean; hidden: boolean };
type Cue = 'pulse' | 'seal' | 'trap' | 'finish' | 'found' | 'hide' | 'emerge' | 'alert' | 'safe' | 'damage' | 'shot' | 'hit' | 'kill' | 'empty' | 'omen' | 'switch' | 'battery' | 'room' | 'wire' | 'plate' | 'fragile' | 'snare' | 'code' | 'code-error' | 'recording';

let engine: Soundscape | undefined;
let scene: SoundScene = 'menu';
let volume = 0.65;
let gameplay: GameplaySound = { chasing: false, running: false, hidden: false };

class Soundscape {
  readonly context = new AudioContext();
  readonly master = this.context.createGain();
  readonly music = this.context.createGain();
  readonly maze = this.context.createGain();
  readonly effects = this.context.createGain();
  readonly heart = this.context.createGain();
  readonly noise: AudioBuffer;
  private nextNote = 0;
  private nextBeat = 0;
  private note = 0;
  private foot = 0;
  private nextAmbience = 0;
  private ambienceNote = 0;
  private shotBuffer: AudioBuffer | null = null;
  private emitters = new Map<string, { panner: PannerNode; step: number; breath: number; x: number; z: number }>();
  private falseStep = 0;
  private tapeBuffer: AudioBuffer | null = null;
  private tapeSource: AudioBufferSourceNode | null = null;
  private tapeOffset = 0;
  private tapeStarted = 0;
  private tapePaused = false;
  private tapeLoad: Promise<void>;
  private tapeRequest = 0;

  constructor() {
    const audio = this.context;
    const compressor = audio.createDynamicsCompressor();
    compressor.threshold.value = -19;
    compressor.ratio.value = 4;
    this.master.gain.value = 0;
    this.master.connect(compressor).connect(audio.destination);
    for (const bus of [this.music, this.maze, this.effects, this.heart]) {
      bus.gain.value = 0;
      bus.connect(this.master);
    }
    this.noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    void fetch(import.meta.env.BASE_URL + 'audio/crossbow-dryshot.flac')
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable');
        return response.arrayBuffer();
      })
      .then(data => audio.decodeAudioData(data))
      .then(buffer => { this.shotBuffer = buffer; })
      .catch(() => { /* The other audio layers remain available if a file fails to load. */ });
    this.tapeLoad = fetch(import.meta.env.BASE_URL + 'audio/aurora-recording.mp3').then(response => {
      if (!response.ok) throw new Error('Recording unavailable');
      return response.arrayBuffer();
    }).then(data => audio.decodeAudioData(data)).then(buffer => { this.tapeBuffer = buffer; })
      .catch(() => {});
    for (const frequency of [73.416, 110, 146.832]) {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      tone.detune.value = frequency === 110 ? -4 : 3;
      gain.gain.value = 0.035;
      tone.connect(gain).connect(this.music);
      tone.start();
    }
    // A single short look-ahead scheduler prevents duplicate loops after pause or restart.
    window.setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => this.mix());
    this.mix();
  }

  resetRun() {
    this.tapeRequest++;
    const source = this.tapeSource;
    this.tapeSource = null;
    source?.stop();
    this.tapeOffset = 0;
    this.tapePaused = false;
    for (const emitter of this.emitters.values()) emitter.panner.disconnect();
    this.emitters.clear();
    this.falseStep = 0;
  }

  mix() {
    const now = this.context.currentTime;
    if (this.tapeSource && (scene !== 'game' || document.hidden)) {
      this.tapeOffset += now - this.tapeStarted;
      const source = this.tapeSource;
      this.tapeSource = null;
      source.stop();
      this.tapePaused = true;
    }
    if (scene === 'menu') { this.tapeRequest++; this.tapePaused = false; this.tapeOffset = 0; }
    if (this.tapePaused && scene === 'game' && !document.hidden) this.startTape();
    const audible = !document.hidden && scene !== 'paused';
    this.master.gain.setTargetAtTime(audible ? volume : 0, now, 0.065);
    this.music.gain.setTargetAtTime(scene === 'menu' ? 0.58 : 0, now, 0.32);
    this.maze.gain.setTargetAtTime(scene === 'game' ? 0.7 : 0, now, 0.22);
    this.effects.gain.setTargetAtTime(scene === 'game' ? 0.85 : 0.55, now, 0.035);
    this.heart.gain.setTargetAtTime(scene === 'game' && gameplay.chasing ? (gameplay.hidden ? 0.63 : 0.95) : 0, now, 0.18);
  }

  private panner(position: SoundPosition) {
    const panner = this.context.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 2.5;
    panner.maxDistance = 38;
    panner.rolloffFactor = 1.3;
    panner.positionX.value = position.x;
    panner.positionY.value = 0.9;
    panner.positionZ.value = position.z;
    panner.connect(this.effects);
    return panner;
  }

  spatial(listener: ListenerPose, creatures: readonly SpatialCreature[], dt: number, phantom: PhantomSound | null, moving: boolean) {
    const target = this.context.listener;
    const now = this.context.currentTime;
    target.positionX.setTargetAtTime(listener.x, now, 0.025);
    target.positionY.setTargetAtTime(listener.y, now, 0.025);
    target.positionZ.setTargetAtTime(listener.z, now, 0.025);
    target.forwardX.value = -Math.sin(listener.yaw) * Math.cos(listener.pitch);
    target.forwardY.value = Math.sin(listener.pitch);
    target.forwardZ.value = -Math.cos(listener.yaw) * Math.cos(listener.pitch);
    target.upX.value = Math.sin(listener.yaw) * Math.sin(listener.pitch);
    target.upY.value = Math.cos(listener.pitch);
    target.upZ.value = Math.cos(listener.yaw) * Math.sin(listener.pitch);
    for (const creature of creatures) {
      if (creature.mode === 'dormant' || creature.mode === 'dead') continue;
      let emitter = this.emitters.get(creature.id);
      if (!emitter) {
        emitter = { panner: this.panner(creature), step: 0, breath: 1, x: creature.x, z: creature.z };
        this.emitters.set(creature.id, emitter);
      }
      emitter.panner.positionX.setTargetAtTime(creature.x, now, 0.05);
      emitter.panner.positionZ.setTargetAtTime(creature.z, now, 0.05);
      const walking = Math.hypot(creature.x - emitter.x, creature.z - emitter.z) > 0.001;
      emitter.x = creature.x; emitter.z = creature.z;
      emitter.step -= dt;
      emitter.breath -= dt;
      if (scene !== 'game' || !volume || this.context.state !== 'running') continue;
      if (walking && emitter.step <= 0) {
        this.noiseHit(0.16, 0.38, creature.kind === 'crawler' ? 1700 : 750, emitter.panner);
        this.tone(68, now, 0.19, 0.17, emitter.panner, 'sine', 32);
        emitter.step = creature.mode === 'patrol' ? 0.7 : creature.kind === 'crawler' ? 0.25 : 0.38;
      }
      if (emitter.breath <= 0) {
        this.noiseHit(0.52, 0.13, 580, emitter.panner);
        this.tone(59, now, 0.7, 0.075, emitter.panner, 'triangle', 43);
        emitter.breath = 3.4;
      }
    }
    this.falseStep -= dt;
    if (phantom?.kind === 'footsteps' && moving && this.falseStep <= 0 && scene === 'game') {
      const bus = this.panner(phantom);
      this.noiseHit(0.13, 0.35, 950, bus);
      window.setTimeout(() => bus.disconnect(), 350);
      this.falseStep = 0.48;
    }
  }

  private startTape() {
    if (!this.tapeBuffer || this.tapeOffset >= this.tapeBuffer.duration) {
      this.tapePaused = false;
      this.tapeOffset = 0;
      return;
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.tapeBuffer;
    filter.type = 'lowpass';
    filter.frequency.value = 3400;
    gain.gain.value = 0.72;
    source.connect(filter).connect(gain).connect(this.master);
    this.tapeStarted = this.context.currentTime;
    this.tapePaused = false;
    this.tapeSource = source;
    source.onended = () => {
      source.disconnect(); filter.disconnect(); gain.disconnect();
      if (this.tapeSource === source) { this.tapeSource = null; this.tapeOffset = 0; }
    };
    source.start(0, this.tapeOffset);
  }

  private playRecording() {
    if (this.tapeSource) {
      this.tapeSource.stop();
      this.tapeSource = null;
    }
    this.tapeOffset = 0;
    const request = ++this.tapeRequest;
    void this.tapeLoad.then(() => {
      if (request !== this.tapeRequest || scene === 'menu') return;
      if (scene === 'game' && !document.hidden) this.startTape();
      else this.tapePaused = true;
    });
  }

  private tone(frequency: number, start: number, duration: number, loudness: number, bus: AudioNode, type: OscillatorType = 'sine', endFrequency?: number) {
    const tone = this.context.createOscillator();
    const gain = this.context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(frequency, start);
    if (endFrequency) tone.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(loudness, start + Math.min(0.025, duration / 5));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    tone.connect(gain).connect(bus);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    tone.start(start);
    tone.stop(start + duration + 0.02);
  }

  private noiseHit(duration: number, loudness: number, frequency: number, bus: AudioNode, pan = 0) {
    const audio = this.context;
    const start = audio.currentTime;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    const stereo = audio.createStereoPanner();
    source.buffer = this.noise;
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(loudness, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(gain).connect(stereo).connect(bus);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); stereo.disconnect(); };
    source.start(start, Math.random() * 2);
    source.stop(start + duration);
  }

  private schedule() {
    if (this.context.state !== 'running' || document.hidden || !volume || scene === 'paused') return;
    const now = this.context.currentTime;
    if (scene === 'menu') {
      if (this.nextNote < now) this.nextNote = now + 0.04;
      if (this.nextNote < now + 0.15) {
        const melody = [0, 7, 12, 15, 14, 7, 3, 10, 0, 7, 12, 19, 15, 12, 10, 7];
        const frequency = 146.832 * 2 ** (melody[this.note++ % melody.length] / 12);
        this.tone(frequency, this.nextNote, 2.8, 0.070, this.music);
        this.tone(frequency * 2.003, this.nextNote, 1.8, 0.012, this.music);
        this.nextNote += 0.72;
      }
    }
    if (scene === 'game') {
      if (this.nextAmbience < now) this.nextAmbience = now + 0.08;
      if (this.nextAmbience < now + 0.15) {
        const intervals = [0, 7, 3, 10, 0, -2, 5, 7];
        const step = this.ambienceNote++;
        const frequency = 73.416 * 2 ** (intervals[step % intervals.length] / 12);
        this.tone(frequency, this.nextAmbience, 6.4, 0.025, this.maze);
        this.tone(frequency * 2.002, this.nextAmbience + 0.07, 5.7, 0.008, this.maze);
        if (step % 3 === 0) this.tone(frequency * 4, this.nextAmbience + 0.9, 3.8, 0.009, this.maze);
        this.nextAmbience += 4.8;
      }
    }
    if (scene === 'game' && gameplay.chasing) {
      if (this.nextBeat < now) this.nextBeat = now + 0.025;
      if (this.nextBeat < now + 0.15) {
        this.tone(76, this.nextBeat, 0.15, 0.43, this.heart, 'sine', 34);
        this.tone(65, this.nextBeat + 0.19, 0.13, 0.28, this.heart, 'sine', 31);
        this.nextBeat += gameplay.running ? 0.51 : 0.67;
      }
    }
  }

  step(running: boolean) {
    if (scene !== 'game' || !volume || this.context.state !== 'running') return;
    this.noiseHit(running ? 0.13 : 0.105, running ? 0.40 : 0.27, 1250, this.effects, ++this.foot % 2 ? -0.28 : 0.28);
    this.tone(running ? 95 : 77, this.context.currentTime, 0.13, running ? 0.16 : 0.1, this.effects, 'sine', 38);
  }

  cue(kind: Cue, position?: SoundPosition) {
    if (this.context.state !== 'running' || !volume) return;
    if (kind === 'recording') { this.playRecording(); return; }
    const bus = position ? this.panner(position) : this.effects;
    if (position) window.setTimeout(() => bus.disconnect(), 2500);
    if (kind === 'code' || kind === 'code-error') return;
    const now = this.context.currentTime;
    if (kind === 'shot') {
      if (this.shotBuffer) {
        const shot = this.context.createBufferSource();
        const gain = this.context.createGain();
        shot.buffer = this.shotBuffer;
        shot.playbackRate.value = 0.92 + Math.random() * 0.04;
        gain.gain.value = 0.85;
        shot.connect(gain).connect(bus);
        shot.onended = () => { shot.disconnect(); gain.disconnect(); };
        shot.start();
      } else this.noiseHit(0.15, 0.22, 2100, bus);
      return;
    }
    if (kind === 'omen') {
      this.noiseHit(0.31, 0.07, 710, bus, this.note++ % 2 ? -0.7 : 0.7);
      this.tone(71, now + 0.08, 1.1, 0.038, bus, 'triangle', 48);
      return;
    }
    if (kind === 'switch' || kind === 'battery') {
      this.noiseHit(0.09, 0.15, 1600, bus);
      this.tone(kind === 'battery' ? 196 : 110, now, 0.11, 0.04, bus, 'triangle');
      return;
    }
    if (kind === 'wire') {
      for (let i = 0; i < 5; i++) {
        this.tone(1400 + i % 2 * 360, now + i * 0.09, 0.85, 0.22, bus);
        this.tone(2630, now + i * 0.09, 0.35, 0.04, bus);
      }
      return;
    }
    if (kind === 'plate' || kind === 'fragile' || kind === 'snare') {
      this.noiseHit(kind === 'plate' ? 0.65 : 0.3, 0.48, kind === 'fragile' ? 1100 : 2700, bus);
      this.tone(kind === 'plate' ? 112 : 180, now, 0.45, 0.2, bus, 'triangle', 38);
      return;
    }
    if (kind === 'room') return;
    if (kind === 'damage' || kind === 'alert') {
      this.noiseHit(kind === 'alert' ? 0.8 : 0.3, 0.29, 480, bus);
      this.tone(kind === 'alert' ? 88 : 63, now, 0.55, 0.23, bus, 'sawtooth', 32);
      return;
    }
    if (kind === 'hide' || kind === 'emerge') {
      this.noiseHit(0.28, 0.27, 430, bus);
      this.tone(91, now, 0.18, 0.12, bus, 'triangle', 44);
      return;
    }
    const notes: Partial<Record<Cue, number[]>> = {
      pulse: [136, 274, 548], seal: [523.25, 659.25, 783.99], trap: [150, 95],
      finish: [293.66, 392, 587.33, 783.99], found: [392, 587], safe: [146.8, 220],
      hit: [180, 240], kill: [220, 146.8, 73.4], empty: [120],
    };
    (notes[kind] ?? []).forEach((frequency, i) => {
      this.tone(frequency, now + i * 0.1, kind === 'empty' ? 0.12 : 0.69, 0.095, bus,
        kind === 'trap' || kind === 'hit' ? 'triangle' : 'sine', kind === 'pulse' ? frequency * 0.75 : undefined);
    });
  }
}

export function enableAudio() {
  try {
    engine ??= new Soundscape();
    if (engine.context.state === 'suspended') void engine.context.resume().catch(() => {});
  } catch {
    // Audio output is optional on devices without Web Audio support.
  }
}

export function setSoundScene(nextScene: SoundScene, nextVolume: number) {
  scene = nextScene;
  volume = Math.max(0, Math.min(1, nextVolume));
  engine?.mix();
}

export function updateGameplayAudio(next: GameplaySound) {
  if (gameplay.chasing === next.chasing && gameplay.running === next.running && gameplay.hidden === next.hidden) return;
  gameplay = next;
  engine?.mix();
}

export function footstep(running: boolean) { engine?.step(running); }
export function cue(kind: Cue, _volume?: number, position?: SoundPosition) { engine?.cue(kind, position); }
export function updateSpatialAudio(listener: ListenerPose, creatures: readonly SpatialCreature[], dt: number, phantom: PhantomSound | null, moving: boolean) {
  engine?.spatial(listener, creatures, dt, phantom, moving);
}

export function resetRunAudio() { engine?.resetRun(); }

