import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  tone?: 'accent' | 'danger';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmActionModal({
  open,
  title = 'Ви точно хочете це зробити?',
  description,
  confirmLabel = 'Так, підтвердити',
  cancelLabel = 'Скасувати',
  busy = false,
  tone = 'accent',
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sv-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="sv-modal-card w-full max-w-md p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                tone === 'danger'
                  ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger)]'
                  : 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <h3
                id="confirm-action-title"
                className="font-display text-base font-extrabold text-[var(--ink)] leading-snug"
              >
                {title}
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Закрити"
            className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`${
              tone === 'danger' ? 'min-btn-danger' : 'min-btn-primary'
            } px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-50`}
          >
            {busy ? 'Виконання...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
