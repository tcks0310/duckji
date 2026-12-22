'use client';

/* 상세 시트 모음 — 굿즈 자랑 · 미니어처 · 사진 · 덕메 · 사용법 */

import { useEffect, useState } from 'react';
import type {
  GoodsRecord,
  IlchonFriend,
  IlchonRequest,
  LikeKind,
  LikeState,
  MiniatureRecord,
  PhotoRecord,
  ViewerMode,
} from '../../data/duckroomData';
import { assetUrl, dateLabel, formatWon, hasLiked, relativeTime } from '../../data/duckroomData';
import { MINIATURE_STYLE_INFO } from '../../data/shopCatalog';
import { MinimiAvatar } from './MinimiAvatar';
import { Sheet } from './Sheet';

/* ------------------------------ 굿즈 자랑 ------------------------------ */

const COMMENT_MAX = 80;

interface GoodsSheetProps {
  viewer: ViewerMode;
  goods: GoodsRecord;
  imageSrc: string;
  comment: string;
  likes: LikeState;
  placed: boolean;
  onChangeComment: (text: string) => void;
  onToggleLike: (kind: LikeKind) => void;
  onMoveItem: () => void;
  onRemoveItem: () => void;
  onClose: () => void;
}

export function GoodsSheet({ viewer, goods, imageSrc, comment, likes, placed, onChangeComment, onToggleLike, onMoveItem, onRemoveItem, onClose }: GoodsSheetProps) {
  return (
    <Sheet title={viewer === 'owner' ? '내 굿즈 자랑' : '굿즈 구경'} onClose={onClose}>
      <div className="dk-detail-img">
        {goods.verified === false ? null : <span className="seal">✔ 정품 인증</span>}
        <img src={imageSrc} alt={goods.name} />
      </div>
      <h4 className="dk-detail-name">{goods.name}</h4>
      <div className="dk-tags">
        <span className="gold">{goods.series}</span>
        <span>{goods.option}</span>
        {goods.quantity > 1 ? <span>{goods.quantity}개</span> : null}
      </div>
      <dl className="dk-facts">
        <div>
          <dt>구매가</dt>
          <dd>{formatWon(goods.price)}원</dd>
        </div>
        <div>
          <dt>구매일</dt>
          <dd>{goods.purchasedAt}</dd>
        </div>
        {viewer === 'owner' ? (
          <div>
            <dt>주문번호</dt>
            <dd className="mono">{goods.orderNo}</dd>
          </div>
        ) : null}
        <div>
          <dt>구매 인증</dt>
          <dd className={goods.verified === false ? 'warn' : 'ok'}>{goods.verified === false ? '확인 필요' : goods.id.startsWith('artwork-') ? '3D 갤러리 구매 확인' : '덕지샵 구매 확인'}</dd>
        </div>
      </dl>

      {viewer === 'owner' ? (
        <label className="dk-field">
          <span>
            한줄 자랑 ({comment.length}/{COMMENT_MAX}) · 바로 저장돼요
          </span>
          <textarea maxLength={COMMENT_MAX} rows={2} value={comment} onChange={(event) => onChangeComment(event.target.value.slice(0, COMMENT_MAX))} placeholder="이 굿즈 자랑 한마디" />
        </label>
      ) : comment ? (
        <blockquote className="dk-quote">“{comment}”</blockquote>
      ) : null}

      <div className="dk-likes">
        <button type="button" className={hasLiked(likes, 'envy') ? 'on' : undefined} aria-pressed={hasLiked(likes, 'envy')} onClick={() => onToggleLike('envy')}>
          😲 부럽다! <b>{likes.envy}</b>
        </button>
        <button type="button" className={hasLiked(likes, 'god') ? 'on' : undefined} aria-pressed={hasLiked(likes, 'god')} onClick={() => onToggleLike('god')}>
          🔥 갓생덕후 <b>{likes.god}</b>
        </button>
      </div>

      {viewer === 'owner' && placed ? (
        <div className="dk-row">
          <button type="button" className="dk-btn" onClick={onMoveItem}>
            진열장에서 옮기기
          </button>
          <button type="button" className="dk-btn danger" onClick={onRemoveItem}>
            진열에서 내리기
          </button>
        </div>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------ 내가 만든 미니어처 ------------------------------ */

interface MiniSheetProps {
  viewer: ViewerMode;
  mini: MiniatureRecord;
  placed: boolean;
  onMoveItem: () => void;
  onTogglePlace: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function MiniSheet({ viewer, mini, placed, onMoveItem, onTogglePlace, onDelete, onClose }: MiniSheetProps) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet title="내가 만든 미니어처" onClose={onClose}>
      <div className="dk-detail-img">
        <span className="seal mine">내가 만든</span>
        <img src={mini.image} alt={mini.name} className={mini.style === 'pixel' ? 'pixelated' : undefined} />
      </div>
      <h4 className="dk-detail-name">{mini.name}</h4>
      <div className="dk-tags">
        <span className="gold">{MINIATURE_STYLE_INFO[mini.style].name}</span>
        <span>{dateLabel(mini.createdAt)}</span>
        <span>개인 소장용</span>
      </div>
      {mini.modelUrl ? (
        <p className="tiny">
          3D 모델:{' '}
          <a href={mini.modelUrl} target="_blank" rel="noreferrer">
            GLB 열기
          </a>
        </p>
      ) : null}
      {viewer === 'owner' ? (
        <div className="dk-row wrap">
          {placed ? (
            <button type="button" className="dk-btn" onClick={onMoveItem}>
              진열장에서 옮기기
            </button>
          ) : null}
          <button type="button" className={`dk-btn${placed ? '' : ' main'}`} onClick={onTogglePlace}>
            {placed ? '진열에서 내리기' : '진열장에 올리기'}
          </button>
          {confirm ? (
            <button type="button" className="dk-btn danger" onClick={onDelete}>
              정말 지우기
            </button>
          ) : (
            <button type="button" className="dk-btn danger" onClick={() => setConfirm(true)}>
              삭제
            </button>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------ 사진 상세 ------------------------------ */

interface PhotoSheetProps {
  viewer: ViewerMode;
  viewerName: string;
  photo: PhotoRecord;
  assetBasePath: string;
  onComment: (text: string) => void;
  onMakeMiniature: () => void;
  onDelete: () => void;
  onDeleteComment?: (commentId: string) => void;
  onReport?: (target: { kind: 'photo' | 'photo_comment'; id: string }) => void;
  onClose: () => void;
}

export function PhotoSheet({ viewer, viewerName, photo, assetBasePath, onComment, onMakeMiniature, onDelete, onDeleteComment, onReport, onClose }: PhotoSheetProps) {
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  return (
    <Sheet title={photo.title} onClose={onClose} size="lg">
      <div className="dk-photo-full">
        <img src={assetUrl(assetBasePath, photo.image)} alt={photo.title} />
      </div>
      <p className="dk-photo-cap">
        {photo.caption}
        <small>
          📁 {photo.folder} · {dateLabel(photo.createdAt)}
        </small>
      </p>
      {viewer === 'owner' ? (
        <div className="dk-row wrap">
          <button type="button" className="dk-btn main" onClick={onMakeMiniature}>
            🧸 이 사진으로 미니어처 만들기
          </button>
          {confirm ? (
            <button type="button" className="dk-btn danger" onClick={onDelete}>
              정말 지우기
            </button>
          ) : (
            <button type="button" className="dk-btn danger" onClick={() => setConfirm(true)}>
              사진 삭제
            </button>
          )}
        </div>
      ) : onReport ? (
        <div className="dk-row wrap">
          <button type="button" className="dk-btn sm" onClick={() => onReport({ kind: 'photo', id: photo.id })}>
            사진 신고
          </button>
        </div>
      ) : null}
      <h4 className="dk-h3">댓글 {photo.comments.length}</h4>
      <ul className="dk-comments">
        {photo.comments.map((comment) => (
          <li key={comment.id}>
            <b>{comment.name}</b> {comment.text}
            <time>{now ? relativeTime(comment.at, now) : ''}</time>
            {onDeleteComment && (viewer === 'owner' || comment.mine) ? (
              <button type="button" className="del" onClick={() => onDeleteComment(comment.id)} aria-label="댓글 지우기">
                ✕
              </button>
            ) : null}
            {onReport && !comment.mine ? (
              <button type="button" className="del" onClick={() => onReport({ kind: 'photo_comment', id: comment.id })} aria-label="댓글 신고">
                신고
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <form
        className="dk-review-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim()) return;
          onComment(text.trim().slice(0, 100));
          setText('');
        }}
      >
        <span className="who">{viewerName}</span>
        <input value={text} maxLength={100} onChange={(event) => setText(event.target.value)} placeholder="댓글 달기" aria-label="댓글" />
        <button type="submit" className="dk-btn sm main">
          등록
        </button>
      </form>
    </Sheet>
  );
}

/* ------------------------------ 덕메 관리 (주인) ------------------------------ */

interface IlchonSheetProps {
  friends: IlchonFriend[];
  requests: IlchonRequest[];
  onAccept: (request: IlchonRequest, myNameForThem: string, theirNameForMe: string) => void;
  onDecline: (requestId: string) => void;
  onVisit: (friendId: string) => void;
  onBreak: (friendId: string) => void;
  onClose: () => void;
}

export function IlchonSheet({ friends, requests, onAccept, onDecline, onVisit, onBreak, onClose }: IlchonSheetProps) {
  const [names, setNames] = useState<Record<string, { mine: string; theirs: string }>>({});
  const [breaking, setBreaking] = useState<string | null>(null);
  return (
    <Sheet title="👥 덕메 관리" onClose={onClose} size="lg">
      <h4 className="dk-h3">
        받은 덕메 신청 <small>{requests.length}건</small>
      </h4>
      {requests.length === 0 ? <p className="dk-empty">새 신청이 없어요.</p> : null}
      {requests.map((request) => {
        const value = names[request.id] ?? { mine: request.myNameForThem, theirs: request.theirNameForMe };
        return (
          <div key={request.id} className="dk-request">
            <div className="av">
              <MinimiAvatar look={request.look} animate={false} />
            </div>
            <div className="tx">
              <b>
                {request.fromName} <small>{request.fromHandle}</small>
              </b>
              <p>“{request.message}”</p>
              <div className="dk-row wrap">
                <label className="dk-field inline">
                  <span>내가 부를 덕메 호칭</span>
                  <input value={value.mine} maxLength={10} onChange={(event) => setNames({ ...names, [request.id]: { ...value, mine: event.target.value } })} />
                </label>
                <label className="dk-field inline">
                  <span>나를 부를 덕메 호칭</span>
                  <input value={value.theirs} maxLength={10} onChange={(event) => setNames({ ...names, [request.id]: { ...value, theirs: event.target.value } })} />
                </label>
              </div>
              <div className="dk-row">
                <button type="button" className="dk-btn sm main" onClick={() => onAccept(request, value.mine.trim() || '덕메', value.theirs.trim() || '덕메')}>
                  수락
                </button>
                <button type="button" className="dk-btn sm" onClick={() => onDecline(request.id)}>
                  거절
                </button>
              </div>
            </div>
          </div>
        );
      })}

      <h4 className="dk-h3">
        내 덕메 <small>{friends.length}명</small>
      </h4>
      <ul className="dk-friend-list">
        {friends.map((friend) => (
          <li key={friend.id}>
            <span className="av">
              <MinimiAvatar look={friend.look} animate={false} />
            </span>
            <div className="tx">
              <b>
                {friend.name} <small>({friend.ilchonName})</small>
              </b>
              <small>
                나는 “{friend.myIlchonName}” · {friend.since}부터
              </small>
            </div>
            <button type="button" className="dk-btn sm" onClick={() => onVisit(friend.id)}>
              🌊 놀러가기
            </button>
            {breaking === friend.id ? (
              <button type="button" className="dk-btn sm danger" onClick={() => onBreak(friend.id)}>
                정말 끊기
              </button>
            ) : (
              <button type="button" className="dk-link" onClick={() => setBreaking(friend.id)}>
                덕메 끊기
              </button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/* ------------------------------ 덕메 신청 (방문자) ------------------------------ */

const NAME_PRESETS: [string, string][] = [
  ['덕메', '덕메'],
  ['형', '동생'],
  ['선배', '후배'],
  ['덕질스승', '덕질제자'],
  ['베프', '베프'],
];

interface IlchonApplySheetProps {
  ownerName: string;
  onSubmit: (myNameForOwner: string, ownerNameForMe: string, message: string) => void;
  onClose: () => void;
}

export function IlchonApplySheet({ ownerName, onSubmit, onClose }: IlchonApplySheetProps) {
  const [mine, setMine] = useState('덕메');
  const [theirs, setTheirs] = useState('덕메');
  const [message, setMessage] = useState('굿즈 보고 반했어요! 덕메 맺어요 🙌');
  return (
    <Sheet
      title={`${ownerName}님께 덕메 신청`}
      onClose={onClose}
      footer={
        <button type="button" className="dk-btn main block" onClick={() => onSubmit(mine.trim() || '덕메', theirs.trim() || '덕메', message.trim().slice(0, 80))}>
          덕메 신청 보내기
        </button>
      }
    >
      <p className="dk-label">덕메 호칭 고르기</p>
      <div className="dk-chips">
        {NAME_PRESETS.map(([a, b]) => (
          <button
            key={`${a}-${b}`}
            type="button"
            className={mine === a && theirs === b ? 'on' : undefined}
            onClick={() => {
              setMine(a);
              setTheirs(b);
            }}
          >
            {a} ↔ {b}
          </button>
        ))}
      </div>
      <div className="dk-row wrap">
        <label className="dk-field inline">
          <span>내가 {ownerName}님을</span>
          <input value={mine} maxLength={10} onChange={(event) => setMine(event.target.value)} />
        </label>
        <label className="dk-field inline">
          <span>{ownerName}님이 나를</span>
          <input value={theirs} maxLength={10} onChange={(event) => setTheirs(event.target.value)} />
        </label>
      </div>
      <label className="dk-field">
        <span>한마디 ({message.length}/80)</span>
        <input value={message} maxLength={80} onChange={(event) => setMessage(event.target.value)} />
      </label>
    </Sheet>
  );
}

/* ------------------------------ 사용법 ------------------------------ */

const GUIDE: { title: string; body: string }[] = [
  { title: '진열장에 굿즈를 세워요', body: '[진열 꾸미기]를 누르면 내가 가진 굿즈가 아래에 모두 나와요. 원하는 칸에 끌어다 놓아요. 칸을 눌러 고른 뒤 다른 칸을 눌러도 옮겨져요. [자동 진열]은 큰 피규어를 좌대에, 나머지는 선반 아래부터 채워줘요.' },
  { title: '진열장과 조명을 바꿔요', body: '유리 장식장·블랙 미러·뮤지엄 좌대·피규어 스테이지 같은 진열장과 웜 다운라이트·LED·스포트라이트·RGB 네온 조명을 덕포인트로 사서 바로 적용해요. 칸이 모자라면 진열 칸을 늘려요 (최대 6칸).' },
  { title: '덕캐를 내 맘대로 꾸며요', body: '[덕캐] 탭에서 파츠를 입히고, 파츠마다 색을 바꾸고, 스티커를 원하는 곳에 붙여요. 색 바꾸기는 무료예요.' },
  { title: '사진으로 미니어처를 만들어요', body: '[굿즈] → [미니어처 공방]에서 굿즈 사진을 올리면 AI가 배경을 지우고 진열장에 세울 미니어처로 만들어줘요.' },
  { title: '스킨으로 분위기를 바꿔요', body: '[관리] → [스킨]에서 덕룸 전체 색을 바꿔요. 덕포인트는 1P = 1원이에요.' },
  { title: '덕메와 놀아요', body: '프로필 아래 [덕룸 투어]로 덕메의 진열장을 구경하고, 덕메 한마디를 남기거나 🎁 선물해요.' },
];

export function GuideSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet
      title="덕룸 사용법"
      onClose={onClose}
      footer={
        <button type="button" className="dk-btn main block" onClick={onClose}>
          알겠어요, 꾸미러 갈게요
        </button>
      }
    >
      <p className="dk-lead">내 굿즈를 진열장에 모셔두고, 덕캐와 함께 자랑하는 공간이에요.</p>
      <ol className="dk-guide">
        {GUIDE.map((step, index) => (
          <li key={step.title}>
            <i>{index + 1}</i>
            <div>
              <b>{step.title}</b>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}

