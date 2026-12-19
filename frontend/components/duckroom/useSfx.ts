'use client';

/* =====================================================================
   UI 효과음 — Web Audio로 그때그때 합성 (파일 없음)
   · 진열 찰칵 · 조명 딸깍 · 포인트 결제음 · ON/OFF 토글 · 업적 팡
   · 사용자 첫 제스처 뒤에만 AudioContext를 만듭니다 (자동재생 정책).
   * 사용자가 효과음을 끄면(muted) 아무 소리도 내지 않습니다.
   ===================================================================== */

import { useCallback, useEffect, useRef } from 'react';

export type SfxName = 'tap' | 'clack' | 'light' | 'coin' | 'toggle' | 'badge' | 'whoosh';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface SfxApi {
  play: (name: SfxName) => void;
  setMuted: (muted: boolean) => void;
  muted: boolean;
}

export function useSfx(options: { muted?: boolean } = {}): SfxApi {
  const ctxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(Boolean(options.muted));
  useEffect(() => {
    mutedRef.current = Boolean(options.muted);
  }, [options.muted]);

  const ctx = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!Ctor) return null;
    if (!ctxRef.current) {
      try {
        ctxRef.current = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctxRef.current.state === 'suspended') void ctxRef.current.resume();
    return ctxRef.current;
  };

  const blip = (freq: number, duration: number, type: OscillatorType, volume: number, delay = 0): void => {
    const audio = ctx();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  };

  const noise = (duration: number, volume: number): void => {
    const audio = ctx();
    if (!audio) return;
    const length = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
    }
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start();
  };

  const play = useCallback((name: SfxName): void => {
    if (mutedRef.current) return;
    switch (name) {
      case 'tap':
        blip(660, 0.06, 'triangle', 0.05);
        break;
      case 'clack':
        noise(0.05, 0.14);
        blip(180, 0.06, 'square', 0.05);
        break;
      case 'light':
        blip(880, 0.05, 'sine', 0.06);
        blip(1320, 0.07, 'sine', 0.04, 0.04);
        break;
      case 'coin':
        blip(1046, 0.08, 'triangle', 0.07);
        blip(1568, 0.16, 'triangle', 0.07, 0.08);
        blip(2093, 0.2, 'sine', 0.04, 0.16);
        break;
      case 'toggle':
        blip(440, 0.05, 'square', 0.05);
        blip(660, 0.06, 'square', 0.04, 0.05);
        break;
      case 'badge':
        blip(784, 0.12, 'triangle', 0.06);
        blip(988, 0.12, 'triangle', 0.06, 0.1);
        blip(1318, 0.28, 'sine', 0.07, 0.2);
        break;
      case 'whoosh':
        noise(0.28, 0.09);
        break;
      default:
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setMuted = useCallback((muted: boolean): void => {
    mutedRef.current = muted;
  }, []);

  /* 언마운트 정리 */
  useEffect(
    () => () => {
      const audio = ctxRef.current;
      ctxRef.current = null;
      if (audio && audio.state !== 'closed') void audio.close();
    },
    [],
  );

  return { play, setMuted, muted: Boolean(options.muted) };
}
