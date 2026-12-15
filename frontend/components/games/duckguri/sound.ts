/**
 * 덕구리(DUCKGURI) v2 — Web Audio 칩튠 사운드 엔진
 *
 * · AudioContext 는 사용자가 처음 누른 뒤에만 만든다 (자동재생 정책 + SSR 안전)
 * · BGM 은 룩어헤드 스케줄러로 박자가 흔들리지 않는다 (악보는 gameData.ts 의 MUSIC_MELODY / MUSIC_BASS 그대로)
 * · 배경음악 / 효과음을 따로 켜고 끌 수 있고, 컴프레서로 음량이 튀지 않는다
 */

import { MUSIC_BASS, MUSIC_MELODY, MUSIC_STEP } from './gameData';

export interface SoundEngine {
  /** 브라우저 오디오 잠금 해제 (사용자 제스처 안에서 호출) */
  unlock: () => void;
  isMuted: () => boolean;
  /** 전체 음소거 (배경음악·효과음 모두) */
  setMuted: (muted: boolean) => void;
  setBgm: (on: boolean) => void;
  setSfx: (on: boolean) => void;
  /** 남은 시간이 적을 때 템포 업 */
  setHurry: (on: boolean) => void;
  startMusic: () => void;
  stopMusic: () => void;
  jump: () => void;
  land: () => void;
  fruit: (combo?: number) => void;
  pot: () => void;
  /** v2.2: 멈춤 방울 · 과일 자석 · 화로가 타오를 때 */
  bell: () => void;
  magnet: () => void;
  flare: () => void;
  hurt: () => void;
  clear: () => void;
  over: () => void;
  tick: () => void;
  start: () => void;
  coin: () => void;
  climb: () => void;
  count: (go: boolean) => void;
  click: () => void;
  newBest: () => void;
  suspend: () => void;
  resume: () => void;
  /** 컨텍스트/타이머 정리 */
  dispose: () => void;
}

type Voice = OscillatorType | 'pulse25' | 'pulse12';

export function createSoundEngine(): SoundEngine {
  let ctx: AudioContext | null = null;
  let bgmBus: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  const waves = new Map<number, PeriodicWave>();
  let muted = false;
  let bgmOn = true;
  let sfxOn = true;
  let hurry = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let step = 0;
  let nextT = 0;
  let playing = false;
  let disposed = false;

  function init(): AudioContext | null {
    if (ctx) return ctx;
    if (disposed || typeof window === 'undefined') return null;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ac = new Ctor();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      const master = ac.createGain();
      master.gain.value = 0.85;
      master.connect(comp);
      comp.connect(ac.destination);
      bgmBus = ac.createGain();
      bgmBus.gain.value = 0.36;
      bgmBus.connect(master);
      sfxBus = ac.createGain();
      sfxBus.gain.value = 0.9;
      sfxBus.connect(master);
      const len = Math.floor(ac.sampleRate * 0.5);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      ctx = ac;
      return ac;
    } catch {
      return null;
    }
  }

  const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

  function pulse(ac: AudioContext, duty: number): PeriodicWave {
    const got = waves.get(duty);
    if (got) return got;
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i++) real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    const w = ac.createPeriodicWave(real, imag);
    waves.set(duty, w);
    return w;
  }

  function live(bus: 'bgm' | 'sfx'): AudioContext | null {
    if (muted) return null;
    if (bus === 'bgm' ? !bgmOn : !sfxOn) return null;
    const ac = init();
    if (!ac) return null;
    if (ac.state === 'suspended') void ac.resume().catch(() => undefined);
    return ac;
  }

  function tone(bus: 'bgm' | 'sfx', freq: number, dur: number, voice: Voice, vol: number, at?: number, slideTo?: number): void {
    const ac = live(bus);
    const dest = bus === 'bgm' ? bgmBus : sfxBus;
    if (!ac || !dest) return;
    try {
      const t = Math.max(at ?? ac.currentTime, ac.currentTime);
      const o = ac.createOscillator();
      if (voice === 'pulse25') o.setPeriodicWave(pulse(ac, 0.25));
      else if (voice === 'pulse12') o.setPeriodicWave(pulse(ac, 0.125));
      else o.type = voice;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      /* 무시 */
    }
  }

  function noise(bus: 'bgm' | 'sfx', dur: number, vol: number, at?: number, freq = 1800, type: BiquadFilterType = 'bandpass', sweep?: number): void {
    const ac = live(bus);
    const dest = bus === 'bgm' ? bgmBus : sfxBus;
    if (!ac || !dest || !noiseBuf) return;
    try {
      const t = Math.max(at ?? ac.currentTime, ac.currentTime);
      const s = ac.createBufferSource();
      s.buffer = noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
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

  const stepDur = (): number => (hurry ? MUSIC_STEP * 0.84 : MUSIC_STEP);

  function playStep(i: number, t: number): void {
    const s = i % 32;
    const d = stepDur();
    const m = MUSIC_MELODY[s];
    if (m !== null && m !== undefined) {
      tone('bgm', mtof(m), d * 0.95, 'pulse25', 0.085, t);
      if (Math.floor(i / 32) % 2 === 1) tone('bgm', mtof(m - 12), d * 0.8, 'triangle', 0.05, t);
    }
    const b = MUSIC_BASS[s];
    if (b !== null && b !== undefined) tone('bgm', mtof(b), d * 1.25, 'triangle', 0.3, t);
    if (s % 4 === 0) tone('bgm', 150, 0.12, 'sine', 0.45, t, 42);
    if (s % 8 === 4) {
      noise('bgm', 0.1, 0.16, t, 1900);
      tone('bgm', 190, 0.06, 'triangle', 0.1, t, 120);
    }
    if (s % 2 === 1 || hurry) noise('bgm', 0.03, 0.05, t, 7000, 'highpass');
  }

  function sched(): void {
    const ac = ctx;
    if (!ac || !playing || ac.state !== 'running') return;
    if (nextT < ac.currentTime - 0.1) nextT = ac.currentTime + 0.03;
    while (nextT < ac.currentTime + 0.15) {
      playStep(step, nextT);
      nextT += stepDur();
      step++;
    }
  }

  const now = (): number => (ctx ? ctx.currentTime : 0);

  function startMusic(): void {
    if (playing) return;
    const ac = live('bgm');
    if (!ac) return;
    playing = true;
    step = 0;
    nextT = ac.currentTime + 0.06;
    timer = setInterval(sched, 25);
    sched();
  }

  function stopMusic(): void {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  return {
    unlock() {
      if (muted || (!bgmOn && !sfxOn)) return;
      const ac = init();
      if (!ac) return;
      try {
        if (ac.state !== 'running') void ac.resume();
        const b = ac.createBuffer(1, 1, 22050);
        const s = ac.createBufferSource();
        s.buffer = b;
        s.connect(ac.destination);
        s.start(0);
      } catch {
        /* 무시 */
      }
    },
    isMuted() {
      return muted || (!bgmOn && !sfxOn);
    },
    setMuted(v: boolean) {
      muted = v;
      if (v) stopMusic();
    },
    setBgm(v: boolean) {
      bgmOn = v;
      if (!v) stopMusic();
    },
    setSfx(v: boolean) {
      sfxOn = v;
    },
    setHurry(v: boolean) {
      hurry = v;
    },
    startMusic,
    stopMusic,
    jump() {
      tone('sfx', 420, 0.11, 'pulse25', 0.1, undefined, 820);
    },
    land() {
      noise('sfx', 0.05, 0.06, undefined, 600, 'lowpass');
    },
    fruit(combo = 1) {
      const t = now();
      const up = Math.min(8, combo - 1) * 60;
      tone('sfx', 880 + up, 0.06, 'square', 0.09, t);
      tone('sfx', 1320 + up, 0.09, 'square', 0.08, t + 0.06);
    },
    pot() {
      const t = now();
      [660, 880, 1100, 1320].forEach((f, i) => tone('sfx', f, 0.09, 'pulse25', 0.1, t + i * 0.055));
      tone('sfx', 2093, 0.25, 'sine', 0.04, t + 0.22);
    },
    bell() {
      const t = now();
      [1568, 2093, 1568, 2093].forEach((f, i) => tone('sfx', f, 0.22, 'sine', 0.09, t + i * 0.09));
      tone('sfx', 784, 0.5, 'triangle', 0.05, t);
    },
    magnet() {
      const t = now();
      tone('sfx', 300, 0.28, 'square', 0.06, t, 900);
      tone('sfx', 600, 0.2, 'pulse25', 0.05, t + 0.12, 1400);
    },
    flare() {
      noise('sfx', 0.32, 0.05, undefined, 1200);
    },
    hurt() {
      const t = now();
      tone('sfx', 300, 0.32, 'square', 0.13, t, 70);
      noise('sfx', 0.18, 0.12, t, 400, 'lowpass');
    },
    clear() {
      const t = now();
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone('sfx', f, 0.16, 'pulse25', 0.1, t + i * 0.1));
      tone('sfx', 2093, 0.4, 'sine', 0.05, t + 0.5);
    },
    over() {
      const t = now();
      [523, 440, 349, 262].forEach((f, i) => tone('sfx', f, 0.28, 'triangle', 0.14, t + i * 0.16));
      tone('sfx', 98, 0.8, 'sine', 0.22, t + 0.66, 70);
    },
    tick() {
      tone('sfx', 1500, 0.05, 'square', 0.06);
    },
    start() {
      const t = now();
      [523, 659, 784, 1046].forEach((f, i) => tone('sfx', f, 0.1, 'pulse25', 0.1, t + i * 0.08));
    },
    coin() {
      const t = now();
      tone('sfx', 988, 0.06, 'square', 0.09, t);
      tone('sfx', 1318, 0.16, 'square', 0.08, t + 0.06);
    },
    climb() {
      tone('sfx', 700, 0.03, 'triangle', 0.05);
    },
    count(go: boolean) {
      if (go) {
        tone('sfx', 880, 0.26, 'pulse25', 0.09);
        tone('sfx', 1320, 0.26, 'square', 0.035);
      } else tone('sfx', 440, 0.12, 'pulse25', 0.08);
    },
    click() {
      tone('sfx', 900, 0.035, 'sine', 0.05, undefined, 1200);
    },
    newBest() {
      const t = now() + 0.05;
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone('sfx', f, 0.16, 'pulse25', 0.08, t + i * 0.08));
      tone('sfx', 2093, 0.4, 'sine', 0.05, t + 0.42);
    },
    suspend() {
      if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
    },
    resume() {
      if (ctx && ctx.state === 'suspended' && !muted) void ctx.resume().catch(() => undefined);
    },
    dispose() {
      disposed = true;
      stopMusic();
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
        bgmBus = null;
        sfxBus = null;
        noiseBuf = null;
      }
    },
  };
}
