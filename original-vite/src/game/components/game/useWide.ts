import { useSyncExternalStore } from 'react';

const query = '(min-width: 640px)';
function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}
function readWidth() { return window.matchMedia(query).matches; }
export function useWide() {
  return useSyncExternalStore(subscribe, readWidth, () => true);
}
