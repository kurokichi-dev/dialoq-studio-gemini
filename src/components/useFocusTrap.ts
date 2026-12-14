import { useEffect, useRef, type RefObject } from 'react';

/**
 * Focus trap bersama untuk drawer/modal/popover modal Ruang Rekaman.
 *
 * - Saat aktif: fokus pindah ke [data-autofocus] (atau elemen fokusabel
 *   pertama), Tab/Shift+Tab berputar di dalam, Escape menutup.
 * - Saat nonaktif: fokus kembali ke pemicu yang tercatat saat dibuka;
 *   bila pemicu sudah tidak ada di DOM (mis. proyeknya baru dihapus),
 *   fokus jatuh ke lapisan di bawahnya, bukan hilang ke <body>.
 * - Lapisan bertumpuk (konfirmasi di atas drawer) dikelola lewat stack:
 *   hanya lapisan teratas yang menangani Tab/Escape.
 */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), audio[controls], [tabindex]:not([tabindex="-1"])';

interface TrapLayer {
  id: symbol;
  container: () => HTMLElement | null;
}

const stack: TrapLayer[] = [];

function focusableIn(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.getClientRects().length > 0 && !el.hasAttribute('hidden')
  );
}

export function useFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const layer: TrapLayer = { id: Symbol('focus-trap'), container: () => containerRef.current };
    stack.push(layer);
    const trigger =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const initial =
      container.querySelector<HTMLElement>('[data-autofocus]') ??
      focusableIn(container)[0] ??
      container;
    initial.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== layer) return;
      if (event.key === 'Escape') {
        // Kolom rename inline menangani Escape sendiri (batal edit saja).
        if (event.target instanceof HTMLElement && event.target.hasAttribute('data-local-escape')) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusableIn(container);
      if (items.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !container.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !container.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const index = stack.indexOf(layer);
      if (index >= 0) stack.splice(index, 1);
      if (trigger && trigger.isConnected) {
        trigger.focus();
      } else {
        const below = stack[stack.length - 1]?.container();
        if (below) (focusableIn(below)[0] ?? below).focus();
      }
    };
    // containerRef stabil; onClose dibaca lewat ref supaya trap tidak
    // dipasang ulang tiap render (itu akan mencuri fokus berulang kali).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
