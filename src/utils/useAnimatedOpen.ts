import { useEffect, useState } from 'react';

/**
 * Manages mount/unmount lifecycle alongside visible CSS transition state
 * so conditional panels smoothly fade/slide both in and out without
 * blocking pointer events during fade-out.
 */
export function useAnimatedOpen(open: boolean, exitDurationMs = 200) {
  const [shouldRender, setShouldRender] = useState(open);
  const [isVisible, setIsVisible] = useState(open);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [open, exitDurationMs]);

  return { shouldRender, isVisible };
}
