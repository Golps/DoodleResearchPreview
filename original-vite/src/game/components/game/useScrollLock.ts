import { useEffect } from 'react';

export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return undefined;
    const root = document.documentElement;
    const original = root.style.getPropertyValue('overflow');
    const priority = root.style.getPropertyPriority('overflow');
    root.style.setProperty('overflow', 'hidden');
    return () => {
      if (original) root.style.setProperty('overflow', original, priority);
      else root.style.removeProperty('overflow');
    };
  }, [locked]);
}
