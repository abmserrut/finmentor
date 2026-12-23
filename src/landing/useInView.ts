import {useEffect, useRef, useState, type RefObject} from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = () => setReduced(query.matches);
    handleChange();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handleChange);
      return () => query.removeEventListener('change', handleChange);
    }
    query.addListener(handleChange);
    return () => query.removeListener(handleChange);
  }, []);

  return reduced;
}

export interface UseInViewResult<T extends Element> {
  ref: RefObject<T | null>;
  inView: boolean;
}

/**
 * Animates a numeric counter from its current value to target while active.
 * Returns the exact target immediately when reduced motion is enabled.
 */
export function useCountUp(
  target: number,
  active: boolean,
  reducedMotion: boolean,
  durationMs = 1400,
): number {
  const [value, setValue] = useState(() => (reducedMotion ? target : 0));
  const currentRef = useRef(reducedMotion ? target : 0);
  const rafRef = useRef(0);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = target;
      setValue(target);
      return;
    }
    if (!active) return;
    const from = currentRef.current;
    if (Math.abs(target - from) < 0.001) {
      setValue(target);
      return;
    }
    const startedAt = performance.now();
    const duration = Math.max(1, durationMs);
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setValue(next);
      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setValue(target);
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, [target, active, reducedMotion, durationMs]);

  return reducedMotion ? target : value;
}

/**
 * Pauses off-screen loops and reveals by observing a single element.
 * Falls back to visible when IntersectionObserver is unavailable.
 */
export function useInView<T extends Element>(
  rootMargin = '140px 0px',
  threshold = 0.08,
  initialInView = true,
  once = false,
): UseInViewResult<T> {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(initialInView);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      {rootMargin, threshold},
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin, threshold, once]);

  return {ref, inView};
}
