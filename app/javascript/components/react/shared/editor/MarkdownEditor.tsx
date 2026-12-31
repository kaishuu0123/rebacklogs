import {
  type ClipboardEvent,
  type DragEvent,
  lazy,
  Suspense,
  useContext,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import AttachButton from './AttachButton';
import SourceEditor from './SourceEditor';
import { markdownFor, UploadContext } from './upload';

// 見たままの編集は大きいので、使うときに読み込む
const CrepeEditor = lazy(() => import('./CrepeEditor'));

type Mode = 'wysiwyg' | 'source';
const STORAGE_KEY = 'rebacklogs.editorMode';

// 入力位置に Markdown を入れる。入力欄の部品が中身を渡す
export type InsertRef = { current: ((markdown: string) => void) | null };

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

  const upload = useContext(UploadContext);
  const insertRef: InsertRef = useRef(null);
  const [uploading, setUploading] = useState(0);

  const attach = async (files: File[]) => {
    if (!upload) return;
    for (const file of files) {
      setUploading((n) => n + 1);
      const attachment = await upload(file);
      setUploading((n) => n - 1);
      if (attachment) insertRef.current?.(markdownFor(attachment));
    }
  };

  // 入力欄の部品より先に受け取る。文章を含む貼り付けは、今までどおり文章にする
  const takeFiles = (e: ClipboardEvent | DragEvent, data: DataTransfer) => {
    if (!upload || data.files.length === 0 || data.getData('text/plain'))
      return;
    e.preventDefault();
    e.stopPropagation();
    attach(Array.from(data.files));
  };

  const select = (next: Mode) => {
    localStorage.setItem(STORAGE_KEY, next);
    setMode(next);
  };

  const Field = mode === 'source' ? SourceEditor : CrepeEditor;

  return (
    <div className="space-y-1">
      <div className="flex items-center">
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
              className={`cursor-pointer rounded-md px-3 py-1 max-md:py-2 ${mode === m ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground'}`}
            >
              {m === 'wysiwyg' ? t('editor.wysiwyg') : 'Markdown'}
            </button>
          ))}
        </div>
        {upload && (
          <AttachButton
            onFiles={attach}
            className="ml-auto size-7 rounded-md hover:bg-accent max-md:size-9"
          />
        )}
      </div>
      <div
        onPasteCapture={(e) => takeFiles(e, e.clipboardData)}
        onDropCapture={(e) => takeFiles(e, e.dataTransfer)}
        className={`relative ${mode === 'source' ? 'overflow-hidden' : ''} rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring`}
      >
        {!value && mode === 'source' && (
          <div className="pointer-events-none absolute top-2 left-3 z-10 text-muted-foreground">
            {placeholder}
          </div>
        )}
        <Suspense fallback={<div style={{ height }} />}>
          <Field
            value={value}
            onChange={onChange}
            autoFocus={autoFocus}
            height={height}
            insertRef={insertRef}
            placeholder={placeholder}
          />
        </Suspense>
      </div>
      {upload && (
        <p
          aria-live="polite"
          className={`text-xs text-muted-foreground empty:hidden ${uploading > 0 ? '' : 'max-md:hidden'}`}
        >
          {uploading > 0 ? t('editor.uploading') : t('editor.attachHint')}
        </p>
      )}
    </div>
  );
}
