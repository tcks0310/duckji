'use client';
/* ==========================================================================
   CaptchaScreen.tsx — 4단계: 안심예매 보안문자
   6자리를 채우면 자동 제출. 틀리면 문제가 바뀌고 3초가 사라집니다.
   ========================================================================== */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CAPTCHA_CHARS, CAPTCHA_LENGTH, STAGE_TIPS } from './gameData';
import { drawCaptcha, randomCode } from './captcha';
import { useRaf, useTimers } from './hooks';
import { RichText, type Ui } from './ui';
import type { Concert } from './types';

export interface CaptchaScreenProps {
  concert: Concert;
  ui: Ui;
  onSuccess: (captchaMs: number, errors: number) => void;
  onTimeout: () => void;
  /** QA/개발용 훅 — 현재 문제와 자동 입력 함수를 노출합니다 (운영에서는 넘기지 마세요) */
  onDebugApi?: (api: { code: () => string; enter: (text: string) => void } | null) => void;
}

type MsgKind = '' | 'ok' | 'err';

export function CaptchaScreen({
  concert,
  ui,
  onSuccess,
  onTimeout,
  onDebugApi,
}: CaptchaScreenProps): React.ReactElement {
  const timers = useTimers();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [left, setLeft] = useState(concert.capTime);
  const [msg, setMsg] = useState('보이는 문자 6자리를 입력하세요');
  const [msgKind, setMsgKind] = useState<MsgKind>('');
  const [wrong, setWrong] = useState(false);
  const [hitKey, setHitKey] = useState<string | null>(null);

  const t0 = useRef(0);
  const deadline = useRef(0);
  const duration = useRef(concert.capTime * 1000);
  const done = useRef(false);
  const busy = useRef(false);
  const typedRef = useRef('');
  const codeRef = useRef('');
  const errorsRef = useRef(0);

  useEffect(() => {
    const now = performance.now();
    t0.current = now;
    duration.current = concert.capTime * 1000;
    deadline.current = now + duration.current;
    const c = randomCode(CAPTCHA_LENGTH, concert.rules.captchaNoise);
    codeRef.current = c;
    setCode(c);
  }, [concert.capTime]);

  // 코드가 바뀔 때마다 캔버스 다시 그리기 (폰트 로드 후 한 번 더)
  useEffect(() => {
    if (!code) return;
    drawCaptcha(canvasRef.current, code, concert.rules.captchaNoise);
    let cancelled = false;
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (fonts && 'ready' in fonts) {
      fonts.ready
        .then(() => {
          if (!cancelled && !done.current) drawCaptcha(canvasRef.current, codeRef.current, concert.rules.captchaNoise);
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const submit = useCallback(() => {
    if (done.current || busy.current) return;
    const val = typedRef.current;
    if (val.length < CAPTCHA_LENGTH) return;
    if (val === codeRef.current) {
      done.current = true;
      setMsgKind('ok');
      setMsg('인증 성공! 티켓을 발권합니다…');
      ui.sound.coin();
      ui.flash('green');
      ui.buzz(20);
      const ms = Math.round(performance.now() - t0.current);
      timers.later(() => onSuccess(ms, errorsRef.current), 700);
      return;
    }
    errorsRef.current += 1;
    setErrors(errorsRef.current);
    deadline.current -= 3000;
    busy.current = true;
    setWrong(true);
    ui.sound.error();
    ui.flash('red');
    ui.shake();
    ui.buzz([45, 35, 45]);
    setMsgKind('err');
    setMsg('보안문자가 일치하지 않습니다 — 새 문제로 바뀝니다 (−3초)');
    timers.later(() => {
      setWrong(false);
      busy.current = false;
      if (done.current) return;
      typedRef.current = '';
      setTyped('');
      const next = randomCode(CAPTCHA_LENGTH, concert.rules.captchaNoise);
      codeRef.current = next;
      setCode(next);
      setMsgKind('');
      setMsg(`새 보안문자입니다. 다시 입력하세요 (${errorsRef.current}회 실패)`);
      if (deadline.current - performance.now() <= 0) {
        done.current = true;
        ui.sound.fail();
        ui.flash('red');
        onTimeout();
      }
    }, 700);
  }, [onSuccess, onTimeout, timers, ui]);

  const typeKey = useCallback(
    (ch: string) => {
      if (done.current || busy.current) return;
      if (ch === 'DEL') {
        if (!typedRef.current.length) return;
        typedRef.current = typedRef.current.slice(0, -1);
        setTyped(typedRef.current);
        ui.sound.type();
        return;
      }
      if (typedRef.current.length >= CAPTCHA_LENGTH) return;
      typedRef.current += ch;
      setTyped(typedRef.current);
      ui.sound.type();
      setHitKey(ch);
      window.setTimeout(() => setHitKey((cur) => (cur === ch ? null : cur)), 90);
      if (typedRef.current.length === CAPTCHA_LENGTH) timers.later(submit, 140);
    },
    [submit, timers, ui.sound],
  );

  useRaf(() => {
    if (done.current) return;
    const remain = Math.max(0, deadline.current - performance.now());
    setLeft(remain / 1000);
    if (remain <= 0) {
      done.current = true;
      ui.sound.fail();
      ui.flash('red');
      onTimeout();
    }
  });

  // QA 훅 등록 (부모가 window.__duckjiTicketing 에 노출)
  useEffect(() => {
    if (!onDebugApi) return undefined;
    onDebugApi({
      code: () => codeRef.current,
      enter: (text: string) => {
        if (done.current || busy.current) return;
        typedRef.current = text.slice(0, CAPTCHA_LENGTH).toUpperCase();
        setTyped(typedRef.current);
        if (typedRef.current.length === CAPTCHA_LENGTH) timers.later(submit, 140);
      },
    });
    return () => onDebugApi(null);
  }, [onDebugApi, submit, timers]);

  // 물리 키보드 입력
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (done.current) return;
      if (/^[a-zA-Z0-9]$/.test(e.key)) {
        const ch = e.key.toUpperCase();
        if (!CAPTCHA_CHARS.includes(ch)) return;
        e.preventDefault();
        typeKey(ch);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        typeKey('DEL');
      } else if (e.key === 'Enter') {
        submit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [submit, typeKey]);

  const cells = Array.from({ length: CAPTCHA_LENGTH }, (_, i) => {
    const ch = typed[i] ?? '';
    const cls = `cell${ch ? ' filled' : ''}${i === typed.length && !done.current ? ' cursor' : ''}`;
    return (
      <div className={cls} key={i}>
        {ch}
      </div>
    );
  });

  return (
    <section className="screen screen--captcha active" id="screen-captcha" aria-label="4단계 보안문자">
      <div className="panel captcha-panel">
        <div className="p-head">
          <span className="live-dot" />
          <span>안심예매 · 보안문자</span>
          <span className="p-tag">자동 제출</span>
        </div>

        <div className={`cap-timer${left < 3 ? ' urgent' : ''}`}>
          <i style={{ transform: `scaleX(${Math.max(0, left / (duration.current / 1000 || 1))})` }} />
          <b data-testid="captcha-timer">{left.toFixed(1)}</b>
          <small>초</small>
        </div>

        <div className="cap-frame">
          <canvas ref={canvasRef} id="captchaCanvas" width={672} height={224} aria-label="보안문자 이미지" />
        </div>

        <div className={`cap-input${wrong ? ' wrong' : ''}`} data-testid="captcha-input">
          {cells}
        </div>
        <p className={`cap-msg${msgKind ? ` ${msgKind}` : ''}`} data-testid="captcha-msg">
          {msg}
        </p>

        <div className="keypad">
          {CAPTCHA_CHARS.split('').map((ch) => (
            <button
              type="button"
              key={ch}
              className={hitKey === ch ? 'hit' : undefined}
              data-key={ch}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                e.preventDefault();
                typeKey(ch);
              }}
              onClick={(e) => {
                if (e.detail === 0) typeKey(ch);
              }}
            >
              {ch}
            </button>
          ))}
          <button
            type="button"
            className="del"
            data-key="DEL"
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              e.preventDefault();
              typeKey('DEL');
            }}
            onClick={(e) => {
              if (e.detail === 0) typeKey('DEL');
            }}
          >
            ⌫ 지우기
          </button>
        </div>
      </div>

      <div className="stage-tip">
        <span className="st-i">4</span>
        <span>
          <RichText html={STAGE_TIPS.captcha ?? ''} />
        </span>
      </div>
    </section>
  );
}
