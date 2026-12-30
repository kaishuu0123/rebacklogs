import Editor from '@monaco-editor/react';

// Markdown をそのまま書く欄
export default function SourceEditor({
  value,
  onChange,
  autoFocus,
  height,
  screen = false,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus: boolean;
  height: number;
  screen?: boolean;
}) {
  return (
    <div className={screen ? 'min-h-0 flex-1 pr-2' : 'pr-2'}>
      <Editor
        height={screen ? '100%' : height}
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
