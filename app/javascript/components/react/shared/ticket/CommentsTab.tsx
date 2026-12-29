import Editor from '@monaco-editor/react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MarkdownContent from '../MarkdownContent';
import type { Comment } from '../types';

export default function CommentsTab({
  comments,
  commentBody,
  setCommentBody,
  onSubmit,
  onDelete,
  isPending,
}: {
  comments?: Comment[];
  commentBody: string;
  setCommentBody: (s: string) => void;
  onSubmit: () => void;
  onDelete: (id: number) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 text-sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="space-y-2"
      >
        <div className="relative rounded-md border border-border overflow-hidden focus-within:ring-2 focus-within:ring-ring pr-2">
          {!commentBody && (
            <div className="pointer-events-none absolute left-[10px] top-2 text-sm text-muted-foreground z-10">
              {t('message.leaveAComment')}
            </div>
          )}
          <Editor
            height="120px"
            language="markdown"
            value={commentBody}
            onChange={(v) => setCommentBody(v ?? '')}
            options={{
              minimap: { enabled: false },
              lineNumbers: 'off',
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
              glyphMargin: false,
              folding: false,
              lineDecorationsWidth: 10,
              lineNumbersMinChars: 0,
            }}
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending || !commentBody.trim()}
            className="h-8 cursor-pointer rounded-md bg-primary px-3 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {t('action.comment')}
          </button>
        </div>
      </form>
      {(comments ?? []).map((c) => (
        <div key={c.id} className="rounded-md border">
          <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-2">
            <div className="flex items-center gap-2">
              {c.user.image && (
                <img
                  src={c.user.image}
                  width={20}
                  height={20}
                  className="rounded"
                  alt=""
                />
              )}
              <span className="font-medium">{c.user.username}</span>
              <span className="text-muted-foreground">
                {new Date(c.created_at).toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              className="text-destructive hover:text-destructive/80"
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="p-3">
            <MarkdownContent content={c.body} />
          </div>
        </div>
      ))}
    </div>
  );
}
