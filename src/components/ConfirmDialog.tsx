import { useRef } from 'react';
import { useI18n } from '../utils/i18nContext';
import { useFocusTrap } from './useFocusTrap';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Konfirmasi destruktif kecil — lapisan trap teratas di atas drawer. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(true, panelRef, onClose);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-room-950/75" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative w-full max-w-sm rounded-2xl border border-room-700 bg-room-900 p-5 shadow-2xl shadow-black/60"
      >
        <h2 className="text-base font-semibold tracking-tight text-room-50">{title}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-room-300">{description}</p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border border-room-700 bg-room-800 px-4 text-sm font-semibold text-room-100 transition-colors hover:bg-room-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-300"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl bg-rose-400 px-4 text-sm font-bold text-room-950 transition-colors hover:bg-rose-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
