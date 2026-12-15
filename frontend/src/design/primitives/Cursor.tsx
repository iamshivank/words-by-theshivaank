import { useEffect, useRef } from 'react';
import { useMediaQuery } from '@/lib/useMediaQuery';

const INTERACTIVE =
  'a, button, [role="button"], [role="tab"], [role="option"], [role="switch"], [role="menuitem"], label, summary, select, [data-cursor="link"]';
const NATIVE =
  'input, textarea, select, [contenteditable="true"], [data-cursor="text"], :disabled, [aria-disabled="true"]';
const PEN = 'h1, h2, h3, h4, blockquote';
const READING = 'p, .prose-words, figcaption, [data-cursor="read"]';

/** Keep the hotspot fixed while the shape changes. Native editing and touch take priority. */
export function Cursor() {
  const enabled = useMediaQuery('(hover: hover) and (pointer: fine)');
  const rootRef = useRef<HTMLDivElement>(null);
  const blotsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = rootRef.current;
    const blots = blotsRef.current;
    if (!enabled || !cursor || !blots) return;

    const html = document.documentElement;

    let x = -100;
    let y = -100;
    let frame = 0;

    const paint = () => {
      frame = 0;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const setState = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      const state = el?.closest(NATIVE)
        ? 'text'
        : el?.closest('[data-cursor="search"]')
          ? 'search'
          : el?.closest(INTERACTIVE) || el?.closest(PEN)
            ? 'link'
            : el?.closest(READING)
              ? 'read'
              : 'idle';
      if (cursor.dataset.state !== state) cursor.dataset.state = state;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') {
        onLeave();
        return;
      }
      if (cursor.dataset.visible !== 'true') {
        html.classList.add('has-custom-cursor');
        cursor.dataset.visible = 'true';
        setState(event.target);
      }
      x = event.clientX;
      y = event.clientY;

      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onOver = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') setState(event.target);
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      cursor.dataset.pressed = 'true';
      if (
        !(event.target instanceof Element) ||
        !event.target.closest(INTERACTIVE) ||
        cursor.dataset.state === 'text'
      )
        return;
      const blot = document.createElement('span');
      blot.className = 'ink-blot';
      blot.style.left = `${event.clientX}px`;
      blot.style.top = `${event.clientY}px`;
      blots.appendChild(blot);
      window.setTimeout(() => {
        blot.remove();
      }, 900);
    };
    const onUp = () => {
      cursor.dataset.pressed = 'false';
    };
    const onLeave = () => {
      html.classList.remove('has-custom-cursor');
      onUp();
      cursor.dataset.visible = 'false';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onOver, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointercancel', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      html.classList.remove('has-custom-cursor');
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onOver);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointercancel', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div ref={blotsRef} aria-hidden className="ink-blots" />
      <div ref={rootRef} aria-hidden className="ink-cursor" data-state="idle" data-visible="false">
        <span className="ink-cursor__ring" />
        <span className="ink-cursor__dot" />
        <svg className="ink-cursor__pen" width="24" height="34" viewBox="0 0 24 34" fill="none">
          {/* Nib, drawn pointing up with its tip at (12, 1); CSS turns it to point down-left. */}
          <path
            className="ink-cursor__nib"
            pathLength={1}
            d="M12 1 L18.6 13.2 Q20.4 16.8 18.2 20.4 L16.4 24.5 L7.6 24.5 L5.8 20.4 Q3.6 16.8 5.4 13.2 Z"
          />
          <path className="ink-cursor__slit" pathLength={1} d="M12 2.5 L12 12.4" />
          <circle className="ink-cursor__vent" cx="12" cy="14.6" r="1.5" />
          <path
            className="ink-cursor__grip"
            pathLength={1}
            d="M7.6 24.5 L16.4 24.5 L15.6 33 L8.4 33 Z"
          />
        </svg>
        <span className="ink-cursor__drop" />
        <svg
          className="ink-cursor__shape ink-cursor__beam"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M8 3h2q2 0 2 2v14q0 2-2 2H8 M16 3h-2q-2 0-2 2 M16 21h-2q-2 0-2-2" />
        </svg>
        <svg
          className="ink-cursor__shape ink-cursor__search"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </svg>
      </div>
    </>
  );
}
