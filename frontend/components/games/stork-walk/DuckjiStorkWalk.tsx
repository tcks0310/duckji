"use client";

/* ============================================================================
 * 《덕지 황새 걷기》 — duckji.com (Next.js App Router / React 19 / TypeScript) 용
 * 실전 래퍼 컴포넌트
 *
 * · standalone/ 의 바닐라 게임(index.html · style.css · game.js · assets/)을
 *   iframe 으로 격리해 그대로 띄운다. (전역 CSS·id 충돌 없음)
 * · 두 가지 마운트 방식:
 *     mode="iframe" (기본) — 호스팅된 /game-files/stork-walk/index.html 을 iframe src 로 로드
 *     mode="inline"        — index.html·style.css·game.js 를 fetch 해서 같은 출처의
 *                            srcdoc iframe 에 인라인 주입 (별도 페이지 라우트 불필요)
 * · postMessage 브리지(DUCKJI_STORK_*)를 대신 처리하고,
 *     onReady / onGameStart / onGameOver / onScoreSubmit / onScoreSubmitted
 *   콜백으로 DP·랭킹 API 와 바로 연결할 수 있다.
 * · onScoreSubmit 은 runId 로 판당 1회만 호출되며, 결과에 따라
 *   "덕포인트 +N 적립!" 토스트를 띄운다 (showScoreToast).
 *
 * 같은 폴더의 types.ts · index.ts 와 함께 복사한다.
 * ========================================================================== */

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";

import { STORK_CHARACTER_INFO, STORK_BRIDGE_VERSION } from "./types";
import type {
  DuckjiStorkWalkHandle,
  DuckjiStorkWalkProps,
  StorkBridgeCommand,
  StorkBridgeError,
  StorkCharacter,
  StorkGameOverResult,
  StorkGameState,
  StorkReadyInfo,
  StorkScoreSubmitResponse,
  StorkStageNumber,
  StorkStartInfo,
  StorkSubmitOutcome,
  StorkTitleInfo,
} from "./types";

/* =============================== 상수 =============================== */

const DEFAULT_SRC = "/game-files/stork-walk/index.html";
const DEFAULT_BASE_PATH = "/game-files/stork-walk/";
const TOAST_MS = 4000;
const MESSAGE_PREFIX = "DUCKJI_STORK_";
const COMMAND_TYPE = "DUCKJI_STORK_COMMAND";

/* =============================== 작은 헬퍼 =============================== */

type ToastKind = "pending" | "success" | "error";
type ToastState = { kind: ToastKind; text: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}
function toCharacter(value: unknown): StorkCharacter {
  return value === "ducksoon" || value === "ducksuri" || value === "duckji" ? value : "duckji";
}
function toState(value: unknown): StorkGameState {
  return value === "playing" || value === "falling" || value === "over" || value === "title"
    ? value
    : "title";
}
function toStage(value: unknown): StorkStageNumber {
  const n = Math.round(num(value, 1));
  return n <= 1 ? 1 : n === 2 ? 2 : n === 3 ? 3 : 4;
}
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
function ensureTrailingSlash(path: string): string {
  return path.endsWith("/") ? path : `${path}/`;
}

function parseReady(data: Record<string, unknown>): StorkReadyInfo {
  const character = toCharacter(data.character);
  return {
    version: str(data.version, STORK_BRIDGE_VERSION),
    state: toState(data.state),
    best: round1(num(data.best)),
    plays: Math.max(0, Math.round(num(data.plays))),
    character,
    characterName: str(data.characterName, STORK_CHARACTER_INFO[character].name),
    soundOn: data.soundOn !== false,
  };
}

function parseStart(data: Record<string, unknown>): StorkStartInfo {
  const character = toCharacter(data.character);
  return {
    version: str(data.version, STORK_BRIDGE_VERSION),
    character,
    characterName: str(data.characterName, STORK_CHARACTER_INFO[character].name),
    plays: Math.max(0, Math.round(num(data.plays))),
    best: round1(num(data.best)),
    runId: str(data.runId, ""),
    startedAt: typeof data.startedAt === "string" ? data.startedAt : null,
  };
}

function parseGameOver(data: Record<string, unknown>): StorkGameOverResult {
  const character = toCharacter(data.character);
  const distance = round1(Math.max(0, num(data.distance)));
  const plays = Math.max(0, Math.round(num(data.plays)));
  const stage = toStage(data.stage);
  const startedAt = typeof data.startedAt === "string" ? data.startedAt : null;
  return {
    version: str(data.version, STORK_BRIDGE_VERSION),
    distance,
    title: str(data.title, "아기 황새"),
    character,
    characterName: str(data.characterName, STORK_CHARACTER_INFO[character].name),
    isNewBest: data.isNewBest === true,
    plays,
    best: round1(num(data.best, distance)),
    stage,
    stageName: str(data.stageName, ""),
    runId: str(data.runId, `stork-${plays}-${Math.round(distance * 10)}`),
    startedAt,
    playedAt: str(data.playedAt, new Date().toISOString()),
    durationMs: typeof data.durationMs === "number" && Number.isFinite(data.durationMs)
      ? Math.max(0, data.durationMs)
      : null,
  };
}

function parseTitle(data: Record<string, unknown>): StorkTitleInfo {
  const character = toCharacter(data.character);
  return {
    version: str(data.version, STORK_BRIDGE_VERSION),
    character,
    characterName: str(data.characterName, STORK_CHARACTER_INFO[character].name),
    best: round1(num(data.best)),
    plays: Math.max(0, Math.round(num(data.plays))),
  };
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`${url} — HTTP ${res.status}`);
  return res.text();
}

/**
 * inline 모드: index.html 의 <link href="style.css"> · <script src="game.js"> 를
 * 인라인으로 치환하고 <base href> 를 넣어 assets/ 가 상대 경로로 로드되게 한다.
 */
function buildInlineDocument(html: string, css: string, js: string, absBase: string): string {
  const safeCss = css.replace(/<\/style/gi, "<\\/style");
  const safeJs = js.replace(/<\/script/gi, "<\\/script");
  let doc = html;

  const linkRe = /<link\b[^>]*href=["'](?:\.\/)?style\.css["'][^>]*>/i;
  const scriptRe = /<script\b[^>]*src=["'](?:\.\/)?game\.js["'][^>]*>\s*<\/script>/i;

  doc = linkRe.test(doc)
    ? doc.replace(linkRe, () => `<style>\n${safeCss}\n</style>`)
    : doc.replace(/<\/head>/i, () => `<style>\n${safeCss}\n</style>\n</head>`);

  doc = scriptRe.test(doc)
    ? doc.replace(scriptRe, () => `<script>\n${safeJs}\n</script>`)
    : doc.replace(/<\/body>/i, () => `<script>\n${safeJs}\n</script>\n</body>`);

  doc = doc.replace(/<head(\b[^>]*)>/i, (match) => `${match}\n<base href="${absBase}">`);
  return doc;
}

function toastStyle(kind: ToastKind): CSSProperties {
  const background =
    kind === "error"
      ? "linear-gradient(180deg,#5a1620,#3a0d14)"
      : kind === "pending"
        ? "linear-gradient(180deg,#2c1740,#1a0c28)"
        : "linear-gradient(180deg,#3b2a08,#221804)";
  const border = kind === "error" ? "#e6473a" : "#f5c542";
  return {
    position: "absolute",
    right: 12,
    bottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
    zIndex: 5,
    pointerEvents: "none",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "8px 14px",
    borderRadius: 999,
    maxWidth: "calc(100% - 24px)",
    background,
    border: `1px solid ${border}`,
    color: "#fff8e7",
    fontFamily: "var(--font-body, Pretendard, Jua, system-ui, sans-serif)",
    fontSize: 13,
    fontWeight: 700,
    lineHeight: 1.2,
    boxShadow: "0 6px 18px rgba(0,0,0,.45)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };
}

const placeholderStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  padding: 24,
  textAlign: "center",
  color: "#fff8e7",
  background: "radial-gradient(125% 85% at 50% 0%, #3b1559 0%, #240d34 42%, #11061a 100%)",
  fontFamily: "var(--font-body, Pretendard, Jua, system-ui, sans-serif)",
  fontSize: 14,
  fontWeight: 700,
  lineHeight: 1.5,
};

const retryButtonStyle: CSSProperties = {
  marginTop: 4,
  padding: "9px 16px",
  borderRadius: 10,
  border: "1.5px solid #f5c542",
  background: "linear-gradient(180deg,#3c1b60,#261038)",
  color: "#fff8e7",
  font: "inherit",
  fontWeight: 800,
  cursor: "pointer",
};

/* =============================== 컴포넌트 =============================== */

export const DuckjiStorkWalk = forwardRef<DuckjiStorkWalkHandle, DuckjiStorkWalkProps>(
  function DuckjiStorkWalk(props, ref) {
    const {
      src,
      basePath,
      mode = "iframe",
      title = "덕지 황새 걷기",
      className,
      style,
      allowedOrigin,
      initialCharacter,
      initialSoundEnabled,
      showScoreToast = true,
      onReady,
      onGameStart,
      onGameOver,
      onScoreSubmit,
      onScoreSubmitted,
      onError,
      onMessage,
    } = props;

    const wrapId = useId();
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const readyRef = useRef(false);
    const lastResultRef = useRef<StorkGameOverResult | null>(null);
    const submittedRunsRef = useRef<Set<string>>(new Set());
    const initialAppliedRef = useRef<{ character?: boolean; sound?: boolean }>({});

    /* 최신 콜백을 항상 바라보기 위한 ref (리스너를 다시 붙이지 않아도 된다) */
    const cbRef = useRef({
      onReady,
      onGameStart,
      onGameOver,
      onScoreSubmit,
      onScoreSubmitted,
      onError,
      onMessage,
    });
    useEffect(() => {
      cbRef.current = { onReady, onGameStart, onGameOver, onScoreSubmit, onScoreSubmitted, onError, onMessage };
    });

    const [ready, setReady] = useState(false);
    const [toast, setToast] = useState<ToastState | null>(null);
    const [srcDoc, setSrcDoc] = useState<string | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [reloadNonce, setReloadNonce] = useState(0);

    /* ---------- 주소 계산 ---------- */

    const resolvedSrc = src ?? DEFAULT_SRC;

    const iframeSrc = useMemo(() => {
      if (mode !== "iframe") return undefined;
      const origin = allowedOrigin && allowedOrigin !== "*" ? allowedOrigin : "";
      if (!origin) return resolvedSrc;
      if (resolvedSrc.includes("parentOrigin=")) return resolvedSrc;
      const sep = resolvedSrc.includes("?") ? "&" : "?";
      return `${resolvedSrc}${sep}parentOrigin=${encodeURIComponent(origin)}`;
    }, [mode, resolvedSrc, allowedOrigin]);

    const resolvedBasePath = useMemo(() => {
      if (basePath) return ensureTrailingSlash(basePath);
      if (src) {
        const cut = src.split(/[?#]/)[0];
        const idx = cut.lastIndexOf("/");
        if (idx >= 0) return cut.slice(0, idx + 1);
      }
      return DEFAULT_BASE_PATH;
    }, [basePath, src]);

    /* ---------- inline 모드: 소스 fetch → srcdoc ---------- */

    useEffect(() => {
      if (mode !== "inline") {
        setSrcDoc(null);
        setLoadError(null);
        return;
      }
      let cancelled = false;
      setSrcDoc(null);
      setLoadError(null);
      const base = resolvedBasePath;
      void (async () => {
        try {
          const [html, css, js] = await Promise.all([
            fetchText(`${base}index.html`),
            fetchText(`${base}style.css`),
            fetchText(`${base}game.js`),
          ]);
          if (cancelled) return;
          let absBase = base;
          try {
            absBase = new URL(base, window.location.href).href;
          } catch {
            /* base 가 이미 절대 주소면 그대로 사용 */
          }
          setSrcDoc(buildInlineDocument(html, css, js, absBase));
        } catch (err) {
          if (cancelled) return;
          const message = err instanceof Error ? err.message : String(err);
          setLoadError(message);
          const error: StorkBridgeError = { code: "inline_fetch_failed", message };
          cbRef.current.onError?.(error);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [mode, resolvedBasePath, reloadNonce]);

    /* ---------- 부모 → 게임 명령 ---------- */

    const postCommand = useCallback(
      (command: StorkBridgeCommand) => {
        const win = iframeRef.current?.contentWindow;
        if (!win) return;
        const target = allowedOrigin && allowedOrigin !== "*" ? allowedOrigin : "*";
        try {
          win.postMessage(command, target);
        } catch {
          /* iframe 이 아직 없거나 닫혔으면 그냥 무시 */
        }
      },
      [allowedOrigin],
    );

    const applyInitialProps = useCallback(() => {
      if (initialCharacter && !initialAppliedRef.current.character) {
        initialAppliedRef.current.character = true;
        postCommand({ type: COMMAND_TYPE, command: "setCharacter", character: initialCharacter });
      }
      if (typeof initialSoundEnabled === "boolean" && !initialAppliedRef.current.sound) {
        initialAppliedRef.current.sound = true;
        postCommand({ type: COMMAND_TYPE, command: "setSound", enabled: initialSoundEnabled });
      }
    }, [initialCharacter, initialSoundEnabled, postCommand]);

    /* ---------- 점수 제출 (runId 멱등) ---------- */

    const submitScore = useCallback(async (result: StorkGameOverResult) => {
      const handler = cbRef.current.onScoreSubmit;
      if (!handler) return;
      if (submittedRunsRef.current.has(result.runId)) return;
      submittedRunsRef.current.add(result.runId);
      setToast({ kind: "pending", text: "기록 저장 중…" });
      try {
        const raw = await handler(result);
        const response: StorkScoreSubmitResponse | undefined =
          raw && typeof raw === "object" ? (raw as StorkScoreSubmitResponse) : undefined;
        const dp =
          response && typeof response.dp === "number" && Number.isFinite(response.dp) ? response.dp : null;
        const awarded = !response || response.awarded !== false;

        let text = "기록이 저장되었어요";
        if (dp !== null && dp > 0 && awarded) {
          text = `덕포인트 +${dp.toLocaleString("ko-KR")} 적립!`;
        } else if (response && typeof response.message === "string" && response.message) {
          text = response.message;
        }
        setToast({ kind: "success", text });
        const outcome: StorkSubmitOutcome = { result, status: "submitted", response };
        cbRef.current.onScoreSubmitted?.(outcome);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        submittedRunsRef.current.delete(result.runId); // 수동 재시도 가능하도록 잠금 해제
        setToast({ kind: "error", text: "기록 저장에 실패했어요. 잠시 후 다시 시도해 주세요." });
        const outcome: StorkSubmitOutcome = { result, status: "error", error: message };
        cbRef.current.onScoreSubmitted?.(outcome);
      }
    }, []);

    useEffect(() => {
      if (!toast || toast.kind === "pending") return;
      const timer = setTimeout(() => setToast(null), TOAST_MS);
      return () => clearTimeout(timer);
    }, [toast]);

    /* ---------- 게임 → 부모 메시지 ---------- */

    const handleMessage = useCallback(
      (event: MessageEvent) => {
        const frame = iframeRef.current;
        if (!frame || event.source !== frame.contentWindow) return;
        if (allowedOrigin && allowedOrigin !== "*" && event.origin !== allowedOrigin) return;

        const data: unknown = event.data;
        if (!isRecord(data) || typeof data.type !== "string") return;
        if (!data.type.startsWith(MESSAGE_PREFIX)) return;

        if (data.type === "DUCKJI_STORK_READY") {
          const info = parseReady(data);
          readyRef.current = true;
          setReady(true);
          cbRef.current.onReady?.(info);
          cbRef.current.onMessage?.({ ...info, type: "DUCKJI_STORK_READY" });
          applyInitialProps();
          return;
        }

        if (data.type === "DUCKJI_STORK_START") {
          const info = parseStart(data);
          cbRef.current.onGameStart?.(info);
          cbRef.current.onMessage?.({ ...info, type: "DUCKJI_STORK_START" });
          return;
        }

        if (data.type === "DUCKJI_STORK_GAMEOVER") {
          const result = parseGameOver(data);
          lastResultRef.current = result;
          cbRef.current.onGameOver?.(result);
          cbRef.current.onMessage?.({ ...result, type: "DUCKJI_STORK_GAMEOVER" });
          void submitScore(result);
          return;
        }

        if (data.type === "DUCKJI_STORK_TITLE") {
          const info = parseTitle(data);
          cbRef.current.onMessage?.({ ...info, type: "DUCKJI_STORK_TITLE" });
        }
      },
      [allowedOrigin, applyInitialProps, submitScore],
    );

    useEffect(() => {
      window.addEventListener("message", handleMessage);
      return () => window.removeEventListener("message", handleMessage);
    }, [handleMessage]);

    const handleFrameLoad = useCallback(() => {
      // READY 를 놓쳤을 수 있으니 로드 직후 부모가 먼저 상태를 물어본다.
      postCommand({ type: COMMAND_TYPE, command: "sync" });
    }, [postCommand]);

    /* ---------- ref 핸들 ---------- */

    useImperativeHandle(
      ref,
      (): DuckjiStorkWalkHandle => ({
        start: () => postCommand({ type: COMMAND_TYPE, command: "start" }),
        restart: () => postCommand({ type: COMMAND_TYPE, command: "restart" }),
        goHome: () => postCommand({ type: COMMAND_TYPE, command: "home" }),
        setCharacter: (character) =>
          postCommand({ type: COMMAND_TYPE, command: "setCharacter", character }),
        setSound: (enabled) => postCommand({ type: COMMAND_TYPE, command: "setSound", enabled }),
        openHowto: () => postCommand({ type: COMMAND_TYPE, command: "openHowto" }),
        closeHowto: () => postCommand({ type: COMMAND_TYPE, command: "closeHowto" }),
        sync: () => postCommand({ type: COMMAND_TYPE, command: "sync" }),
        getLastResult: () => lastResultRef.current,
        retrySubmit: () => {
          const last = lastResultRef.current;
          if (!last) return;
          submittedRunsRef.current.delete(last.runId);
          void submitScore(last);
        },
        isReady: () => readyRef.current,
        reload: () => setReloadNonce((n) => n + 1),
      }),
      [postCommand, submitScore],
    );

    /* ---------- 렌더 ---------- */

    const containerStyle: CSSProperties = {
      position: "relative",
      width: "100%",
      height: "var(--duckji-stork-height, 100dvh)",
      minHeight: "var(--duckji-stork-min-height, 420px)",
      background: "#190922",
      overflow: "hidden",
      ...style,
    };

    const showFrame = mode === "iframe" ? !loadError : !!srcDoc && !loadError;

    return (
      <div
        id={wrapId}
        className={className}
        style={containerStyle}
        data-duckji-stork-walk=""
        data-mode={mode}
        data-ready={ready ? "true" : "false"}
      >
        {showFrame ? (
          <iframe
            ref={iframeRef}
            key={`${mode}-${reloadNonce}`}
            title={title}
            src={mode === "iframe" ? iframeSrc : undefined}
            srcDoc={mode === "inline" ? (srcDoc ?? undefined) : undefined}
            onLoad={handleFrameLoad}
            allow="autoplay; fullscreen"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              border: 0,
              display: "block",
              background: "#190922",
            }}
          />
        ) : loadError ? (
          <div role="alert" style={placeholderStyle}>
            <strong>게임을 불러오지 못했어요.</strong>
            <span>{loadError}</span>
            <button type="button" onClick={() => setReloadNonce((n) => n + 1)} style={retryButtonStyle}>
              다시 불러오기
            </button>
          </div>
        ) : (
          <div role="status" style={placeholderStyle}>
            게임을 불러오는 중…
          </div>
        )}

        {showScoreToast && toast ? (
          <div role="status" aria-live="polite" style={toastStyle(toast.kind)}>
            {toast.text}
          </div>
        ) : null}
      </div>
    );
  },
);

DuckjiStorkWalk.displayName = "DuckjiStorkWalk";

export default DuckjiStorkWalk;
