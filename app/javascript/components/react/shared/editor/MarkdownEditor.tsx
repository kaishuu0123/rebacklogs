import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SourceEditor from './SourceEditor';

// 見たままの編集は大きいので、使うときに読み込む
const WysiwygEditor = lazy(() => import('./WysiwygEditor'));

type Mode = 'wysiwyg' | 'source';
const STORAGE_KEY = 'rebacklogs.editorMode';

// 説明とコメントの入力欄。「見たまま」と「Markdown」を切り替える
export default function MarkdownEditor({
  value,
  onChange,
  placeholder,
  autoFocus = false,
  height = 240,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  height?: number;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>(() =>
    localStorage.getItem(STORAGE_KEY) === 'source' ? 'source' : 'wysiwyg',
  );

  const select = (next: Mode) => {
    localStorage.setItem(STORAGE_KEY, next);
    setMode(next);
  };

  const Field = mode === 'source' ? SourceEditor : WysiwygEditor;

  return (
    <div className="space-y-1">
      <div
        role="tablist"
        className="inline-flex rounded-lg bg-muted p-0.5 text-xs"
      >
        {(['wysiwyg', 'source'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => select(m)}
            className={`cursor-pointer rounded-md px-3 py-1 ${mode === m ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground'}`}
          >
            {m === 'wysiwyg' ? t('editor.wysiwyg') : 'Markdown'}
          </button>
        ))}
      </div>
      <div className="relative overflow-hidden rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
        {!value && (
          <div
            className={`pointer-events-none absolute left-3 z-10 text-muted-foreground ${mode === 'source' ? 'top-2' : 'top-11'}`}
          >
            {placeholder}
          </div>
        )}
        <Suspense fallback={<div style={{ height }} />}>
          <Field
            value={value}
            onChange={onChange}
            autoFocus={autoFocus}
            height={height}
          />
        </Suspense>
      </div>
    </div>
  );
}
