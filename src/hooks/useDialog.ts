import {useEffect, useRef, type RefObject} from 'react';

interface UseDialogOptions<T extends HTMLElement> {
  dialogRef: RefObject<T | null>;
  isOpen: boolean;
  onClose: () => void;
  closeOnEscape?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

let openDialogCount = 0;
let previousBodyOverflow = '';
let previousDocumentOverflow = '';
let previousMainInert = false;
let lockedMainContent: HTMLElement | null = null;
const openDialogs: HTMLElement[] = [];

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  'iframe',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    if (element.tabIndex < 0 || element.closest('[inert], [aria-hidden="true"]')) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none' && element.getClientRects().length > 0;
  });
}

function lockPage(dialog: HTMLElement): void {
  openDialogCount += 1;
  openDialogs.push(dialog);
  if (openDialogCount !== 1) return;

  previousBodyOverflow = document.body.style.overflow;
  previousDocumentOverflow = document.documentElement.style.overflow;
  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';

  lockedMainContent = document.getElementById('app-content');
  if (lockedMainContent) {
    previousMainInert = lockedMainContent.inert;
    lockedMainContent.inert = true;
  }
}

function unlockPage(dialog: HTMLElement): void {
  const index = openDialogs.lastIndexOf(dialog);
  if (index !== -1) openDialogs.splice(index, 1);
  openDialogCount = Math.max(0, openDialogCount - 1);
  if (openDialogCount !== 0) return;

  document.body.style.overflow = previousBodyOverflow;
  document.documentElement.style.overflow = previousDocumentOverflow;
  if (lockedMainContent) lockedMainContent.inert = previousMainInert;
  lockedMainContent = null;
}

export function useDialog<T extends HTMLElement>({
  dialogRef,
  isOpen,
  onClose,
  closeOnEscape = true,
  initialFocusRef,
}: UseDialogOptions<T>): void {
  const onCloseRef = useRef(onClose);
  const closeOnEscapeRef = useRef(closeOnEscape);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeOnEscapeRef.current = closeOnEscape;
  }, [onClose, closeOnEscape]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return undefined;

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const originalTabIndex = dialog.getAttribute('tabindex');
    lockPage(dialog);

    const focusInitialElement = () => {
      const target = initialFocusRef?.current ?? getFocusableElements(dialog)[0];
      if (target) {
        target.focus();
      } else {
        dialog.tabIndex = -1;
        dialog.focus();
      }
    };
    const focusTimer = window.setTimeout(focusInitialElement, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;

      if (event.key === 'Escape' && closeOnEscapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && (activeIndex === 0 || activeIndex === -1)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeIndex === focusable.length - 1 || activeIndex === -1)) {
        event.preventDefault();
        first.focus();
      }
    };

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;
      if (event.key !== 'Escape' || !closeOnEscapeRef.current) return;
      event.preventDefault();
      onCloseRef.current();
    };

    dialog.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      dialog.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
      unlockPage(dialog);

      if (originalTabIndex === null) dialog.removeAttribute('tabindex');
      else dialog.setAttribute('tabindex', originalTabIndex);

      const topDialog = openDialogs[openDialogs.length - 1];
      if (topDialog && !topDialog.contains(previouslyFocused)) {
        const nextFocus = getFocusableElements(topDialog)[0];
        if (nextFocus) nextFocus.focus();
        else topDialog.focus();
      } else if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      } else {
        document.getElementById('main-content')?.focus();
      }
    };
  }, [dialogRef, initialFocusRef, isOpen]);
}
