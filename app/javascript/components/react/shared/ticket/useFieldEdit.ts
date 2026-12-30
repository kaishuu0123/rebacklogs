import { useState } from 'react';
import { askDiscard } from '../discard';
import { type Conflict, latestGeneration } from '../ticketUpdate';

interface Edit {
  value: string;
  start: string;
  // 編集を始めたとき(ぶつかったあとは、相手のバージョン)の番号と内容
  generation: number;
  base: Record<string, string>;
  // 保存でぶつかったときの、相手の内容
  conflict: (Conflict & { theirs: string; start: string }) | null;
}

// 1 つの項目の編集。読み直しが起きても、入力中の文章は変えない
export function useFieldEdit(
  current: string,
  generation: number,
  base: Record<string, string>,
) {
  const [edit, setEdit] = useState<Edit | null>(null);
  const dirty = edit !== null && edit.value !== edit.start;

  return {
    value: edit?.value ?? null,
    draft: dirty ? edit.value : null,
    start: edit?.start ?? '',
    generation: edit?.generation ?? generation,
    base: edit?.base ?? base,
    conflict: edit?.conflict ?? null,
    begin: () =>
      setEdit(
        (e) =>
          e ?? {
            value: current,
            start: current,
            generation,
            base,
            conflict: null,
          },
      ),
    change: (value: string) => setEdit((e) => e && { ...e, value }),
    // 編集中に自分でほかの項目を変えたとき。相手の変更として出さないようにする
    advance: (ticketId: number, to: number, base: Record<string, string>) =>
      setEdit((e) =>
        e && latestGeneration(ticketId, e.generation) === to
          ? { ...e, generation: to, base }
          : e,
      ),
    // 相手のバージョンを覚えて、次の保存はそのバージョンに対して行う
    collide: (conflict: Conflict, theirs: string) =>
      setEdit(
        (e) =>
          e && {
            ...e,
            generation: conflict.current.generation_number,
            start: theirs,
            conflict: { ...conflict, theirs, start: e.start },
          },
      ),
    close: () => setEdit(null),
    cancel: async () => {
      if (dirty && !(await askDiscard(edit.value))) return;
      setEdit(null);
    },
  };
}

export type FieldEdit = ReturnType<typeof useFieldEdit>;
