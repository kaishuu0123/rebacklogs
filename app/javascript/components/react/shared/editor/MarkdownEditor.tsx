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
const WysiwygEditor = lazy(() => import('./WysiwygEditor'));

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
  screen = false,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  height?: number;
  // 画面全体を使う形。切り替えは横いっぱい、道具の列は下
  screen?: boolean;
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

  const Field = mode === 'source' ? SourceEditor : WysiwygEditor;

  return (
    <div className={screen ? 'flex min-h-0 flex-1 flex-col' : 'space-y-1'}>
      <div
        className={
          screen ? 'm-3 mb-1 flex shrink-0 gap-2' : 'flex items-center'
        }
      >
        <div
          role="tablist"
          className={`rounded-lg bg-muted p-0.5 ${screen ? 'grid flex-1 grid-cols-2 text-sm' : 'inline-flex text-xs'}`}
        >
          {(['wysiwyg', 'source'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => select(m)}
              className={`cursor-pointer rounded-md px-3 ${screen ? 'py-1.5' : 'py-1'} ${mode === m ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground'}`}
            >
              {m === 'wysiwyg' ? t('editor.wysiwyg') : 'Markdown'}
            </button>
          ))}
        </div>
        {upload && (
          <AttachButton
            onFiles={attach}
            className={
              screen
                ? 'size-11 rounded-lg border border-input'
                : 'ml-auto size-7 rounded-md hover:bg-accent'
            }
          />
        )}
      </div>
      <div
        onPasteCapture={(e) => takeFiles(e, e.clipboardData)}
        onDropCapture={(e) => takeFiles(e, e.dataTransfer)}
        className={`relative overflow-hidden bg-background ${screen ? 'flex min-h-0 flex-1 flex-col' : 'rounded-md border border-input focus-within:ring-1 focus-within:ring-ring'}`}
      >
        {!value && (
          <div
            className={`pointer-events-none absolute left-3 z-10 text-muted-foreground ${mode === 'source' || screen ? 'top-2' : 'top-11'}`}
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
            screen={screen}
            insertRef={insertRef}
          />
        </Suspense>
      </div>
      {upload && (
        <p
          aria-live="polite"
          className={`text-xs text-muted-foreground empty:hidden ${screen ? 'px-3 py-1' : ''}`}
        >
          {uploading > 0
            ? t('editor.uploading')
            : screen
              ? null
              : t('editor.attachHint')}
        </p>
      )}
    </div>
  );
}
