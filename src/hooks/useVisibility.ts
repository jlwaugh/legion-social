import { useCallback, useEffect, useRef, useState } from 'react';
import { VISIBILITY_ROOT_MARGIN } from '../constants';

let sharedObserver: IntersectionObserver | null = null;
const callbacks = new Map<Element, () => void>();

function getSharedObserver() {
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const callback = callbacks.get(entry.target);
            if (callback) {
              callback();
              callbacks.delete(entry.target);
              sharedObserver?.unobserve(entry.target);
            }
          }
        }
      },
      { rootMargin: VISIBILITY_ROOT_MARGIN },
    );
  }
  return sharedObserver;
}

export function useVisibility() {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<HTMLDivElement>(null);

  const onVisible = useCallback(() => setIsVisible(true), []);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || isVisible) return;

    const observer = getSharedObserver();
    callbacks.set(element, onVisible);
    observer.observe(element);

    return () => {
      callbacks.delete(element);
      observer.unobserve(element);
    };
  }, [onVisible, isVisible]);

  return { ref: elementRef, isVisible };
}
