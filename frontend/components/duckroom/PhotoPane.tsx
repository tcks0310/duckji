'use client';

/* 사진첩 — 폴더별 사진 · 올리기 · 댓글 · 미니어처로 만들기 */

import { useState } from 'react';
import type { PhotoRecord, ViewerMode } from '../../data/duckroomData';
import { assetUrl, dateLabel } from '../../data/duckroomData';

interface PhotoPaneProps {
  viewer: ViewerMode;
  photos: PhotoRecord[];
  folders: string[];
  assetBasePath: string;
  uploading: boolean;
  onUpload: (file: File, title: string, folder: string) => void;
  onOpen: (photoId: string) => void;
}

export function PhotoPane({ viewer, photos, folders, assetBasePath, uploading, onUpload, onOpen }: PhotoPaneProps) {
  const [folder, setFolder] = useState<string>('전체');
  const [pending, setPending] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [uploadFolder, setUploadFolder] = useState(folders[0] ?? '일상');

  const list = photos.filter((photo) => folder === '전체' || photo.folder === folder).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section className="dk-pane">
      <header className="dk-pane-head row">
        <h2>사진첩</h2>
        {viewer === 'owner' ? (
          <label className="dk-btn sm main file">
            📷 사진 올리기
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                setPending(file);
                setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 30));
              }}
            />
          </label>
        ) : null}
      </header>

      {pending ? (
        <div className="dk-upload-form">
          <p className="dk-label">
            올릴 사진 · <b>{pending.name}</b>
          </p>
          <div className="dk-row wrap">
            <label className="dk-field inline grow">
              <span>제목</span>
              <input value={title} maxLength={30} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="dk-field inline">
              <span>폴더</span>
              <select value={uploadFolder} onChange={(event) => setUploadFolder(event.target.value)}>
                {folders.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="dk-row">
            <button type="button" className="dk-btn" onClick={() => setPending(null)} disabled={uploading}>
              취소
            </button>
            <button
              type="button"
              className="dk-btn main"
              disabled={uploading}
              onClick={() => {
                onUpload(pending, title.trim() || '제목 없음', uploadFolder);
                setPending(null);
              }}
            >
              {uploading ? '올리는 중…' : '올리기'}
            </button>
          </div>
        </div>
      ) : null}

      <div className="dk-chips scroll" role="tablist" aria-label="폴더">
        {['전체', ...folders].map((name) => {
          const count = name === '전체' ? photos.length : photos.filter((photo) => photo.folder === name).length;
          return (
            <button key={name} type="button" role="tab" aria-selected={folder === name} className={folder === name ? 'on' : undefined} onClick={() => setFolder(name)}>
              📁 {name} <small>{count}</small>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <p className="dk-empty">이 폴더에는 사진이 없어요.</p>
      ) : (
        <div className="dk-photo-grid">
          {list.map((photo) => (
            <button key={photo.id} type="button" className="dk-photo" onClick={() => onOpen(photo.id)}>
              <span className="img">
                <img src={assetUrl(assetBasePath, photo.image)} alt={photo.title} loading="lazy" />
              </span>
              <b>{photo.title}</b>
              <small>
                {dateLabel(photo.createdAt)}
                {photo.comments.length > 0 ? ` · 💬 ${photo.comments.length}` : ''}
              </small>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
