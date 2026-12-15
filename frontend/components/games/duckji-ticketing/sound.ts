/* ==========================================================================
   덕지 광클 티켓팅 — sound.ts
   Web Audio 효과음 엔진 (원작 game.js Sound 이식)
   브라우저에서만 동작하며, 모듈 로드 시점에는 AudioContext 를 만들지 않습니다(SSR 안전).
   ========================================================================== */

type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth';

interface ToneOptions {
  freq?: number;
  to?: number;
  dur?: number;
  type?: Wave;
  vol?: number;
  delay?: number;
}

export class TicketingSound {
  private ctx: AudioContext | null = null;
  on = true;

  /** 사용자 제스처 안에서 호출하면 브라우저 자동재생 잠금이 풀립니다 */
  ensure(): AudioContext | null {
    if (!this.on) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      try {
        void this.ctx.resume();
      } catch {
        /* noop */
      }
    }
    return this.ctx;
  }

  private tone(o: ToneOptions = {}): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const dur = o.dur ?? 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq ?? 440, t0);
    if (o.to) {
      try {
        osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
      } catch {
        /* noop */
      }
    }
    const vol = o.vol ?? 0.16;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  tick(sec: number): void {
    this.tone({ freq: sec <= 1 ? 1180 : 760, dur: 0.055, type: 'square', vol: 0.09 });
  }
  open(): void {
    this.tone({ freq: 620, to: 1240, dur: 0.28, type: 'triangle', vol: 0.2 });
    this.tone({ freq: 1240, dur: 0.18, type: 'sine', vol: 0.14, delay: 0.16 });
  }
  early(): void {
    this.tone({ freq: 170, to: 90, dur: 0.34, type: 'sawtooth', vol: 0.16 });
    this.tone({ freq: 120, dur: 0.22, type: 'square', vol: 0.1, delay: 0.12 });
  }
  pop(): void {
    this.tone({ freq: 520 + Math.random() * 260, to: 980, dur: 0.07, type: 'sine', vol: 0.1 });
  }
  tap(): void {
    this.tone({ freq: 1500, dur: 0.03, type: 'square', vol: 0.05 });
  }
  type(): void {
    this.tone({ freq: 900 + Math.random() * 220, dur: 0.03, type: 'square', vol: 0.05 });
  }
  error(): void {
    this.tone({ freq: 300, to: 150, dur: 0.22, type: 'square', vol: 0.14 });
  }
  gate(): void {
    this.tone({ freq: 320, to: 980, dur: 0.42, type: 'triangle', vol: 0.16 });
    this.tone({ freq: 980, dur: 0.2, type: 'sine', vol: 0.12, delay: 0.3 });
  }
  coin(): void {
    this.tone({ freq: 1568, dur: 0.07, type: 'triangle', vol: 0.12 });
    this.tone({ freq: 2093, dur: 0.1, type: 'triangle', vol: 0.1, delay: 0.06 });
  }
  fanfare(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      this.tone({ freq, dur: 0.24, type: 'triangle', vol: 0.13, delay: i * 0.1 });
    });
    this.tone({ freq: 1568, dur: 0.5, type: 'sine', vol: 0.08, delay: 0.42 });
  }
  fail(): void {
    this.tone({ freq: 392, to: 196, dur: 0.5, type: 'sawtooth', vol: 0.12 });
    this.tone({ freq: 196, dur: 0.4, type: 'square', vol: 0.08, delay: 0.32 });
  }
  dispose(): void {
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        /* noop */
      }
      this.ctx = null;
    }
  }
}
