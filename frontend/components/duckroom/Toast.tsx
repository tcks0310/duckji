'use client';

interface ToastProps {
  message: string;
  visible: boolean;
}

export function Toast({ message, visible }: ToastProps) {
  return (
    <div className={`dk-toast${visible ? ' on' : ''}`} role="status" aria-live="polite">
      {message}
    </div>
  );
}
