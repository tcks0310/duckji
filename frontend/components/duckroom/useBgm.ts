'use client';

/* =====================================================================
   BGM BGM — Web Audio 합성(파일 없이) 또는 오디오 파일(src)
   ---------------------------------------------------------------------
   · AudioContext/Audio는 사용자의 첫 제스처 이후에만 만듭니다 (자동재생 정책).
   · 저장된 설정이 'on'이면 화면을 처음 누르는 순간 조용히 시작합니다.
   · 재생 중 곡을 바꾸면 새 곡으로 이어서 재생합니다.
   ===================================================================== */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BgmTrack } from '../../data/duckroomData';

export interface BgmApi {
  playing: boolean;
  start: () => boolean;
  stop: () => void;
  toggle: () => void;
  requestAutoStart: () => void;
}

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

function midiToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function useBgm(track: BgmTrack | undefined, onChange?: (playing: boolean) => void): BgmApi {
  const [playing, setPlaying] = useState(false);
  const [autoStart, setAutoStart] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stepRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playingRef = useRef(false);
  const trackRef = useRef<BgmTrack | undefined>(track);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const tone = (freq: number, duration: number, type: OscillatorType, volume: number): void => {
    const ctx = ctxRef.current;
    const out = gainRef.current;
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  };

  const tick = (): void => {
    if (!playingRef.current) return;
    const current = trackRef.current;
    if (!current || current.melody.length === 0) return;
    const index = stepRef.current % current.melody.length;
    const note = current.melody[index];
    const seconds = current.stepMs / 1000;
    const loud = current.wave === 'square' || current.wave === 'sawtooth' ? 0.035 : 0.09;
    if (note > 0) tone(midiToFreq(note), seconds * 0.88, current.wave, loud);
    if (index % 2 === 0 && current.bass.length > 0) {
      const bass = current.bass[(index / 2) % current.bass.length | 0];
      if (bass > 0) tone(midiToFreq(bass), seconds * 1.15, 'sine', 0.09);
    }
    stepRef.current += 1;
    timerRef.current = setTimeout(tick, current.stepMs);
  };

  const stopSound = (): void => {
    clearTimer();
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const startSound = (): boolean => {
    if (typeof window === 'undefined') return false;
    const current = trackRef.current;
    if (!current) return false;

    if (current.src) {
      if (!audioRef.current) audioRef.current = new Audio();
      const audio = audioRef.current;
      audio.loop = true;
      audio.volume = 0.45;
      if (audio.src !== current.src) audio.src = current.src;
      void audio.play().catch(() => undefined);
      return true;
    }

    const Ctor = window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!Ctor) return false;
    if (!ctxRef.current) {
      const ctx = new Ctor();
      const out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = out;
    }
    if (ctxRef.current.state === 'suspended') void ctxRef.current.resume();
    stepRef.current = 0;
    clearTimer();
    tick();
    return true;
  };

  const start = useCallback((): boolean => {
    playingRef.current = true;
    const ok = startSound();
    if (!ok) {
      playingRef.current = false;
      return false;
    }
    setPlaying(true);
    onChangeRef.current?.(true);
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = useCallback((): void => {
    playingRef.current = false;
    stopSound();
    setPlaying(false);
    onChangeRef.current?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = useCallback((): void => {
    setAutoStart(false);
    if (playingRef.current) stop();
    else start();
  }, [start, stop]);

  const requestAutoStart = useCallback((): void => setAutoStart(true), []);

  /* 곡이 바뀌면 이어서 재생 */
  useEffect(() => {
    trackRef.current = track;
    if (playingRef.current) {
      stopSound();
      startSound();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  /* 저장된 설정이 on이면 첫 제스처에서 시작 */
  useEffect(() => {
    if (!autoStart || playing || typeof document === 'undefined') return;
    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest('[data-bgm-control]')) return;
      document.removeEventListener('pointerdown', handlePointerDown);
      setAutoStart(false);
      start();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [autoStart, playing, start]);

  /* 언마운트 정리 */
  useEffect(() => {
    return () => {
      playingRef.current = false;
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = null;
      if (audioRef.current) audioRef.current.pause();
      const ctx = ctxRef.current;
      ctxRef.current = null;
      gainRef.current = null;
      if (ctx && ctx.state !== 'closed') void ctx.close();
    };
  }, []);

  return { playing, start, stop, toggle, requestAutoStart };
}
