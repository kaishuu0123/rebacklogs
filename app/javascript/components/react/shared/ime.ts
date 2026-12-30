import type { KeyboardEvent } from 'react';

// 日本語の変換を確定する Enter で、フォームを送らない
// (Safari は確定の Enter を keyCode 229 で伝える)
export const ignoreComposingEnter = (e: KeyboardEvent) => {
  if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
    e.preventDefault();
  }
};
