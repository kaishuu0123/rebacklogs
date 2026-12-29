import Editor from '@monaco-editor/react';
import { useTranslation } from 'react-i18next';

// 説明の入力欄
export default function BodyEditor({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="relative rounded-md border border-input overflow-hidden focus-within:ring-1 focus-within:ring-ring pr-2">
      {!value && (
        <div className="pointer-events-none absolute left-[10px] top-2 text-sm text-muted-foreground z-10">
          {t('message.leaveADescription')}
        </div>
      )}
      <Editor
        height="240px"
        language="markdown"
        value={value}
        onChange={(v) => onChange(v ?? '')}
        onMount={(editor) => {
          if (autoFocus) editor.focus();
        }}
        options={{
          minimap: { enabled: false },
          lineNumbers: 'off',
          glyphMargin: false,
          folding: false,
          lineDecorationsWidth: 10,
          lineNumbersMinChars: 0,
          wordWrap: 'on',
          tabSize: 2,
          insertSpaces: true,
          scrollBeyondLastLine: false,
          renderLineHighlight: 'none',
          overviewRulerLanes: 0,
          scrollbar: { vertical: 'hidden', alwaysConsumeMouseWheel: false },
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: 13,
          lineHeight: 20,
          padding: { top: 8, bottom: 8 },
        }}
      />
    </div>
  );
}
