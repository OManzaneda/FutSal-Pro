import { useCallback, useEffect, useRef } from 'react';

/**
 * Prevents rubber-band overscroll bounce on touch devices (iOS Safari, Android Chrome, WebViews)
 * at the top/bottom edges of a scroll container while keeping smooth native scrolling inside.
 */
export function useNoBounceScroll<T extends HTMLElement = HTMLDivElement>() {
  const nodeRef = useRef<T | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const attach = useCallback((el: T | null) => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    nodeRef.current = el;
    if (!el) return;

    let startY = 0;
    let startX = 0;

    const findScrollable = (target: EventTarget | null): HTMLElement => {
      let cur = target instanceof HTMLElement ? target : el;
      while (cur && cur !== el) {
        const style = window.getComputedStyle(cur);
        const canScrollY =
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          cur.scrollHeight > cur.clientHeight + 1;
        if (canScrollY) return cur;
        cur = cur.parentElement as HTMLElement;
      }
      return el;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const currentY = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const deltaY = currentY - startY;
      const deltaX = currentX - startX;

      // Ignore horizontal swipes
      if (Math.abs(deltaX) > Math.abs(deltaY)) return;

      const scroller = findScrollable(e.target);
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;

      if (maxScroll <= 1) {
        if (e.cancelable) e.preventDefault();
        return;
      }

      const atTop = scroller.scrollTop <= 0;
      const atBottom = scroller.scrollTop >= maxScroll - 1;

      if ((atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        if (e.cancelable) e.preventDefault();
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });

    cleanupRef.current = () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, []);

  return attach;
}
