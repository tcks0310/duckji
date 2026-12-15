/**
 * 덕지덕지(DUCKJI DUCKJI) v2 — Web Audio 칩튠 사운드 엔진
 *
 * · AudioContext 는 사용자 입력(unlock) 이후에만 만든다 → SSR · 자동재생 정책 안전
 * · BGM 은 원작 악보(일반 · 보스 2트랙)를 룩어헤드 예약 재생으로 박자 흔들림 없이 연주
 * · 배경음악 / 효과음을 따로 끌 수 있고, 컴프레서로 겹치는 소리가 찢어지지 않는다
 * · 공개 메서드 이름은 v1 과 같다 (bubble · pop · jump … status · setMuted · startMusic)
 */

const MEL_N: Array<number | null> = [
  72, null, 76, 79, 76, null, 72, 74, 77, null, 81, 79, 77, 76, 74, null,
  72, null, 76, 79, 84, null, 81, 79, 77, 76, 74, 72, 71, null, 67, null,
];
const BAS_N: Array<number | null> = [
  45, null, 45, null, 52, null, 52, null, 48, null, 48, null, 53, null, 52, null,
  45, null, 45, null, 52, null, 52, null, 50, null, 50, null, 43, null, 45, null,
];
const MEL_B: Array<number | null> = [
  57, null, 60, 63, 60, null, 57, 58, 63, null, 66, 63, 60, 58, 57, null,
  56, null, 60, 63, 68, null, 63, 60, 58, 57, 56, 53, 51, null, 49, null,
];
const BAS_B: Array<number | null> = [
  33, 33, null, 33, 36, null, 36, null, 31, 31, null, 31, 34, null, 33, null,
  29, 29, null, 29, 32, null, 32, null, 28, 28, 26, 26, 31, null, 33, null,
];

export type MusicMode = 'normal' | 'boss';
type Bus = 'bgm' | 'sfx';
type Voice = OscillatorType | 'pulse25';

export class DuckjiduckjiSound {
  private ac: AudioContext | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private pulse: PeriodicWave | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextT = 0;
  private playing = false;
  private mode: MusicMode = 'normal';
  private hurryOn = false;
  private _muted: boolean;
  private bgmOn = true;
  private sfxOn = true;
  private disposed = false;

  constructor(initialMuted = false) {
    this._muted = initialMuted;
  }

  /** AudioContext 생성 (사용자 제스처 이후) */
  private init(): boolean {
    if (this.ac) return true;
    if (this.disposed || typeof window === 'undefined') return false;
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    try {
      const ac = new Ctor();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      const master = ac.createGain();
      master.gain.value = 0.8;
      master.connect(comp);
      comp.connect(ac.destination);
      this.bgmBus = ac.createGain();
      this.bgmBus.gain.value = 0.34;
      this.bgmBus.connect(master);
      this.sfxBus = ac.createGain();
      this.sfxBus.gain.value = 0.85;
      this.sfxBus.connect(master);
      const len = Math.floor(ac.sampleRate * 0.5);
      this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const n = 32;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let i = 1; i < n; i++) real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * 0.25);
      this.pulse = ac.createPeriodicWave(real, imag);
      this.ac = ac;
      return true;
    } catch {
      return false;
    }
  }

  unlock(): void {
    if (this._muted || (!this.bgmOn && !this.sfxOn)) return;
    if (!this.init() || !this.ac) return;
    try {
      if (this.ac.state !== 'running') void this.ac.resume();
      const b = this.ac.createBuffer(1, 1, 22050);
      const s = this.ac.createBufferSource();
      s.buffer = b;
      s.connect(this.ac.destination);
      s.start(0);
    } catch {
      /* 무시 */
    }
  }

  muted(): boolean {
    return this._muted || (!this.bgmOn && !this.sfxOn);
  }

  status(): { has: boolean; state: string; muted: boolean; playing: boolean; gain: number } {
    return {
      has: !!this.ac,
      state: this.ac ? this.ac.state : 'none',
      muted: this.muted(),
      playing: this.playing,
      gain: this.muted() ? 0 : this.bgmBus ? this.bgmBus.gain.value : -1,
    };
  }

  setMuted(v: boolean): void {
    this._muted = v;
    if (v) this.stopMusic();
  }

  setBgm(on: boolean): void {
    this.bgmOn = on;
    if (!on) this.stopMusic();
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
  }

  setHurry(on: boolean): void {
    this.hurryOn = on;
  }

  private live(bus: Bus): AudioContext | null {
    if (this._muted || (bus === 'bgm' ? !this.bgmOn : !this.sfxOn)) return null;
    if (!this.init() || !this.ac) return null;
    if (this.ac.state === 'suspended') void this.ac.resume().catch(() => undefined);
    return this.ac;
  }

  private mtof(m: number): number {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  private tone(bus: Bus, freq: number, dur: number, voice: Voice, vol: number, at?: number, slideTo?: number): void {
    const ac = this.live(bus);
    const dest = bus === 'bgm' ? this.bgmBus : this.sfxBus;
    if (!ac || !dest) return;
    try {
      const t = Math.max(at ?? ac.currentTime, ac.currentTime);
      const o = ac.createOscillator();
      if (voice === 'pulse25' && this.pulse) o.setPeriodicWave(this.pulse);
      else o.type = voice === 'pulse25' ? 'square' : voice;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* 무시 */
    }
  }

  private noise(bus: Bus, dur: number, vol: number, at?: number, freq = 1600, type: BiquadFilterType = 'bandpass'): void {
    const ac = this.live(bus);
    const dest = bus === 'bgm' ? this.bgmBus : this.sfxBus;
    if (!ac || !dest || !this.noiseBuf) return;
    try {
      const t = Math.max(at ?? ac.currentTime, ac.currentTime);
      const s = ac.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(dest);
      s.start(t, Math.random() * 0.3);
      s.stop(t + dur + 0.02);
    } catch {
      /* 무시 */
    }
  }

  private stepDur(): number {
    const base = this.mode === 'boss' ? 0.138 : 0.14;
    return this.hurryOn ? base * 0.84 : base;
  }

  private playStep(i: number, t: number): void {
    const s = i % 32;
    const mel = this.mode === 'boss' ? MEL_B : MEL_N;
    const bas = this.mode === 'boss' ? BAS_B : BAS_N;
    const d = this.stepDur();
    const m = mel[s];
    if (m) {
      this.tone('bgm', this.mtof(m), d * 0.85, 'pulse25', 0.1, t);
      if (Math.floor(i / 32) % 2 === 1) this.tone('bgm', this.mtof(m + 12), d * 0.5, 'triangle', 0.035, t);
    }
    const b = bas[s];
    if (b) this.tone('bgm', this.mtof(b), d * 1.3, 'triangle', 0.3, t);
    if (s % 4 === 0) this.tone('bgm', 140, 0.11, 'sine', 0.42, t, 44);
    if (s % 8 === 6 || (this.mode === 'boss' && s % 8 === 2)) this.noise('bgm', 0.08, 0.14, t, 1800);
    if (s % 2 === 0 || this.hurryOn) this.noise('bgm', 0.028, 0.05, t, 7000, 'highpass');
  }

  private sched(): void {
    const ac = this.ac;
    if (!ac || !this.playing || ac.state !== 'running') return;
    if (this.nextT < ac.currentTime - 0.1) this.nextT = ac.currentTime + 0.03;
    while (this.nextT < ac.currentTime + 0.15) {
      this.playStep(this.step, this.nextT);
      this.nextT += this.stepDur();
      this.step++;
    }
  }

  startMusic(which?: MusicMode): void {
    const next = which || 'normal';
    if (this.playing && next === this.mode) return;
    this.mode = next;
    const ac = this.live('bgm');
    if (!ac) return;
    if (this.playing) {
      this.step = 0;
      return;
    }
    this.playing = true;
    this.step = 0;
    this.nextT = ac.currentTime + 0.06;
    this.timer = setInterval(() => this.sched(), 25);
    this.sched();
  }

  stopMusic(): void {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  suspend(): void {
    if (this.ac && this.ac.state === 'running') void this.ac.suspend().catch(() => undefined);
  }

  resume(): void {
    if (this.ac && this.ac.state === 'suspended' && !this._muted) void this.ac.resume().catch(() => undefined);
  }

  /* ---------------- 효과음 (v1 과 같은 이름) ---------------- */

  private now(): number {
    return this.ac ? this.ac.currentTime : 0;
  }

  bubble(): void {
    this.tone('sfx', 700, 0.1, 'sine', 0.14, undefined, 340);
    this.tone('sfx', 1400, 0.05, 'sine', 0.04, this.now() + 0.02, 900);
  }

  pop(): void {
    const t = this.now();
    this.tone('sfx', 880, 0.05, 'square', 0.12, t);
    this.tone('sfx', 1320, 0.07, 'pulse25', 0.1, t + 0.04);
    this.noise('sfx', 0.05, 0.08, t, 2400);
  }

  jump(): void {
    this.tone('sfx', 400, 0.1, 'pulse25', 0.12, undefined, 800);
  }

  land(): void {
    this.noise('sfx', 0.04, 0.05, undefined, 600, 'lowpass');
  }

  item(): void {
    const t = this.now();
    this.tone('sfx', 880, 0.05, 'square', 0.1, t);
    this.tone('sfx', 1320, 0.09, 'square', 0.09, t + 0.05);
  }

  chain(n: number): void {
    const t = this.now();
    const base = 620 + Math.min(6, n) * 120;
    this.tone('sfx', base, 0.06, 'square', 0.11, t);
    this.tone('sfx', base * 1.5, 0.1, 'pulse25', 0.1, t + 0.05);
  }

  golden(): void {
    const t = this.now();
    [784, 988, 1174, 1568].forEach((f, i) => this.tone('sfx', f, 0.1, 'pulse25', 0.11, t + i * 0.06));
    this.tone('sfx', 2093, 0.3, 'sine', 0.04, t + 0.24);
  }

  hurt(): void {
    const t = this.now();
    this.tone('sfx', 320, 0.3, 'square', 0.15, t, 70);
    this.noise('sfx', 0.16, 0.1, t, 420, 'lowpass');
  }

  bossHit(): void {
    const t = this.now();
    this.tone('sfx', 240, 0.12, 'sawtooth', 0.12, t, 110);
    this.noise('sfx', 0.08, 0.08, t, 1200);
  }

  zap(): void {
    const t = this.now();
    for (let i = 0; i < 6; i++) this.tone('sfx', 1800 - i * 160, 0.05, 'sawtooth', 0.08, t + i * 0.03);
    this.noise('sfx', 0.22, 0.1, t, 3000);
  }

  fire(): void {
    this.noise('sfx', 0.32, 0.13, undefined, 700);
    this.tone('sfx', 300, 0.26, 'sawtooth', 0.09, undefined, 110);
  }

  clear(): void {
    const t = this.now();
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone('sfx', f, 0.15, 'pulse25', 0.12, t + i * 0.09));
    this.tone('sfx', 2093, 0.4, 'sine', 0.04, t + 0.45);
  }

  over(): void {
    const t = this.now();
    [523, 440, 349, 262].forEach((f, i) => this.tone('sfx', f, 0.3, 'triangle', 0.15, t + i * 0.16));
    this.tone('sfx', 98, 0.8, 'sine', 0.2, t + 0.66, 70);
  }

  ending(): void {
    const t = this.now();
    [523, 659, 784, 1046, 1318, 1568, 1318, 1046].forEach((f, i) => this.tone('sfx', f, 0.22, 'pulse25', 0.11, t + i * 0.14));
    [262, 330, 392, 523].forEach((f, i) => this.tone('sfx', f, 0.5, 'triangle', 0.08, t + i * 0.28));
  }

  hurry(): void {
    const t = this.now();
    [880, 880, 880].forEach((f, i) => this.tone('sfx', f, 0.09, 'square', 0.12, t + i * 0.12));
  }

  tick(): void {
    this.tone('sfx', 1500, 0.04, 'square', 0.06);
  }

  start(): void {
    const t = this.now();
    [523, 659, 784, 1046].forEach((f, i) => this.tone('sfx', f, 0.09, 'pulse25', 0.12, t + i * 0.07));
  }

  /* v2 */
  count(go: boolean): void {
    if (go) {
      this.tone('sfx', 880, 0.26, 'pulse25', 0.09);
      this.tone('sfx', 1320, 0.26, 'square', 0.035);
    } else this.tone('sfx', 440, 0.12, 'pulse25', 0.08);
  }

  click(): void {
    this.tone('sfx', 900, 0.035, 'sine', 0.05, undefined, 1200);
  }

  newBest(): void {
    const t = this.now() + 0.05;
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone('sfx', f, 0.16, 'pulse25', 0.08, t + i * 0.08));
  }

  destroy(): void {
    this.disposed = true;
    this.stopMusic();
    if (this.ac) {
      void this.ac.close().catch(() => undefined);
      this.ac = null;
    }
    this.bgmBus = null;
    this.sfxBus = null;
    this.noiseBuf = null;
    this.pulse = null;
  }
}
