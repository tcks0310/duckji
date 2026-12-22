'use client';

/* 방명록 — 덕캐 아바타 · 비밀글 · 주인장 답글  */

import { useEffect, useState } from 'react';
import type { AvatarLook, GuestbookEntry, ViewerMode } from '../../data/duckroomData';
import { characterImageUrl, josa, relativeTime } from '../../data/duckroomData';
import { MinimiAvatar } from './MinimiAvatar';

interface GuestbookPaneProps {
  viewer: ViewerMode;
  viewerName: string;
  viewerLook: AvatarLook;
  entries: GuestbookEntry[];
  assetBasePath: string;
  onPost: (text: string, secret: boolean) => void;
  onDelete: (id: string) => void;
  onReport?: (id: string) => void;
  onReply: (id: string, text: string) => void;
}

export function GuestbookPane({ viewer, viewerName, viewerLook, entries, assetBasePath, onPost, onDelete, onReply, onReport }: GuestbookPaneProps) {
  const [text, setText] = useState('');
  const [secret, setSecret] = useState(false);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);

  const submit = (): void => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onPost(trimmed.slice(0, 300), secret);
    setText('');
    setSecret(false);
  };

  return (
    <section className="dk-pane">
      <header className="dk-pane-head">
        <h2>
          방명록 <small>{entries.length}</small>
        </h2>
      </header>

      {viewer === 'visitor' ? (
        <div className="dk-gb-write">
          <div className="av">
            <MinimiAvatar look={viewerLook} animate={false} />
          </div>
          <div className="in">
            <textarea value={text} maxLength={300} rows={3} onChange={(event) => setText(event.target.value)} placeholder={`${josa(viewerName, '으로/로')} 방명록 남기기`} aria-label="방명록 내용" />
            <div className="dk-row">
              <label className="dk-check">
                <input type="checkbox" checked={secret} onChange={(event) => setSecret(event.target.checked)} />
                🔒 비밀로 하기
              </label>
              <span className="tiny">{text.length}/300</span>
              <button type="button" className="dk-btn main sm" onClick={submit} disabled={!text.trim()}>
                남기기
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="dk-hint">방문자가 남긴 글에 주인장 답글을 달 수 있어요. 비밀글은 나와 작성자만 볼 수 있어요.</p>
      )}

      <ol className="dk-gb-list">
        {entries.map((entry, index) => {
          const hidden = entry.secret && viewer !== 'owner' && !entry.mine;
          const timeLabel = entry.relativeLabel ?? (now ? relativeTime(entry.createdAt, now) : '');
          return (
            <li key={entry.id} className="dk-gb">
              <header>
                <span className="no">No.{entries.length - index}</span>
                <b>{entry.name}</b>
                {entry.ilchonName ? <small>({entry.ilchonName})</small> : null}
                {entry.secret ? <em className="lock">🔒 비밀글</em> : null}
                <time>{timeLabel}</time>
                {viewer === 'owner' || entry.mine ? (
                  <button type="button" className="del" onClick={() => onDelete(entry.id)} aria-label="방명록 지우기">
                    삭제
                  </button>
                ) : null}
                {onReport && !entry.mine ? (
                  <button type="button" className="del" onClick={() => onReport(entry.id)} aria-label="방명록 신고">
                    신고
                  </button>
                ) : null}
              </header>
              <div className="body">
                <div className="av">
                  {entry.look ? (
                    <MinimiAvatar look={entry.look} animate={false} />
                  ) : entry.avatarImage ? (
                    <img src={characterImageUrl(assetBasePath, entry.avatarImage)} alt="" loading="lazy" />
                  ) : (
                    <span>{entry.name.charAt(0)}</span>
                  )}
                </div>
                <div className="tx">
                  <p className={hidden ? 'secret' : undefined}>{hidden ? '비밀글이에요. 방 주인과 작성자만 볼 수 있어요.' : entry.text}</p>
                  {entry.reply && !hidden ? (
                    <div className="reply">
                      <b>↳ 주인장</b> {entry.reply.text}
                    </div>
                  ) : null}
                  {viewer === 'owner' ? (
                    replyFor === entry.id ? (
                      <form
                        className="dk-reply-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (!reply.trim()) return;
                          onReply(entry.id, reply.trim().slice(0, 120));
                          setReply('');
                          setReplyFor(null);
                        }}
                      >
                        <input value={reply} maxLength={120} onChange={(event) => setReply(event.target.value)} placeholder="답글" aria-label="주인장 답글" autoFocus />
                        <button type="submit" className="dk-btn sm main">
                          등록
                        </button>
                        <button type="button" className="dk-btn sm" onClick={() => setReplyFor(null)}>
                          취소
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="dk-link"
                        onClick={() => {
                          setReplyFor(entry.id);
                          setReply(entry.reply?.text ?? '');
                        }}
                      >
                        {entry.reply ? '답글 고치기' : '답글 달기'}
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
