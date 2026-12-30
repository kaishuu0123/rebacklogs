import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

// 幅の狭い画面(スマホの形)
export const useIsNarrow = () => useMediaQuery('(max-width: 767px)');
// 指で触る端末。幅ではなく、入力の種類で決める
export const useIsTouch = () => useMediaQuery('(pointer: coarse)');
