import { useState } from 'react';
import { askDiscard } from '../discard';

// 1 つの項目の編集。読み直しが起きても、入力中の文章は変えない
export function useFieldEdit(current: string) {
  const [edit, setEdit] = useState<{ value: string; start: string } | null>(
    null,
  );
  const dirty = edit !== null && edit.value !== edit.start;

  return {
    value: edit?.value ?? null,
    draft: dirty ? edit.value : null,
    begin: () => setEdit((e) => e ?? { value: current, start: current }),
    change: (value: string) => setEdit((e) => e && { ...e, value }),
    close: () => setEdit(null),
    cancel: async () => {
      if (dirty && !(await askDiscard(edit.value))) return;
      setEdit(null);
    },
  };
}

export type FieldEdit = ReturnType<typeof useFieldEdit>;
