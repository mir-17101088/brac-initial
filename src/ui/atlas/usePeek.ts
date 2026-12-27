import { useCallback, useRef, useState } from 'react';

/**
 * On a full-screen map page: how many pixels of the panel, bottom bar included, must stay in view.
 * Put the ref on the block that has to be visible; it is measured again whenever it changes size.
 */
export function usePeek(): [(el: HTMLElement | null) => void, number] {
  const [peek, setPeek] = useState(220);
  const watch = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    watch.current?.disconnect();
    if (!el) return;
    const measure = () => {
      const bar = document.querySelector<HTMLElement>('[data-bar]')?.offsetHeight ?? 0;
      const top = el.closest('main')?.getBoundingClientRect().top ?? 0;
      setPeek(Math.ceil(Math.max(164, el.getBoundingClientRect().bottom - top + 14 + bar)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    watch.current = new ResizeObserver(measure);
    watch.current.observe(el);
  }, []);
  return [ref, peek];
}
