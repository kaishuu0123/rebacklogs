export interface DiscardRequest {
  text: string; // 失われる文章
  resolve: (discard: boolean) => void;
}

let listener: ((request: DiscardRequest) => void) | null = null;

export function onDiscardRequest(next: (request: DiscardRequest) => void) {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

// 編集中の文章を捨ててよいかを確かめる。捨ててよければ true
export function askDiscard(text: string) {
  return new Promise<boolean>((resolve) => {
    if (listener) listener({ text, resolve });
    else resolve(false);
  });
}
