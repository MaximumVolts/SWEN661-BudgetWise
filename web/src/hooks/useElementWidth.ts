import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

/**
 * An element's width in CSS pixels, kept up to date as the layout changes (window resized, the
 * sidebar collapsing). Charts draw at their real size with it, so their text never scales down.
 */
export function useElementWidth<T extends HTMLElement>(fallback = 320): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth || fallback);
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || fallback));
    observer.observe(el);
    return () => observer.disconnect();
  }, [fallback]);
  return [ref, width];
}
