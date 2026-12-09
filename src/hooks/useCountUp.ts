import { useEffect, useState } from 'react';

/**
 * Smoothly animates a numeric KPI value from 0 (or previous value) to `target`.
 */
export function useCountUp(target: number, durationMs = 550): number {
  const [displayValue, setDisplayValue] = useState<number>(target);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplayValue(target);
      return;
    }

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || durationMs <= 0) {
      setDisplayValue(target);
      return;
    }

    let frameId = 0;
    const startVal = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs]);

  return displayValue;
}
