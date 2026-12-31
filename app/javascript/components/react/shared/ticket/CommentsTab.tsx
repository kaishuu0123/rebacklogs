import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../access';
import MarkdownEditor from '../editor/MarkdownEditor';
import MarkdownContent from '../MarkdownContent';
import type { Comment } from '../types';

export default function CommentsTab({
  comments,
  commentBody,
  setCommentBody,
  onSubmit,
  onDelete,
  isPending,
  hideForm = false,
}: {
  comments?: Comment[];
  commentBody: string;
  setCommentBody: (s: string) => void;
  onSubmit: () => void;
  onDelete: (id: number) => void;
  isPending: boolean;
  // スマホでは入力欄を画面の下に出すので、ここには置かない
  hideForm?: boolean;
}) {
  const { t } = useTranslation();
  const { canWrite, canAdmin, userId } = useAccess();
  return (
    <div className="space-y-3 text-sm">
      {hideForm && !comments?.length && (
        <p className="text-[0.9375rem] text-muted-foreground">
          {t('title.noComments')}
        </p>
      )}
      {canWrite && !hideForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="space-y-2"
        >
          <MarkdownEditor
            height={64}
            placeholder={t('message.leaveAComment')}
            value={commentBody}
            onChange={setCommentBody}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isPending || !commentBody.trim()}
              className="h-9 cursor-pointer rounded-lg bg-primary px-3.5 text-[0.9375rem] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {t('action.comment')}
            </button>
          </div>
        </form>
      )}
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
            {(canAdmin || (canWrite && c.user.id === userId)) && (
              <button
                type="button"
                onClick={() => {
                  if (confirm(t('message.areYouSure'))) onDelete(c.id);
                }}
                aria-label={t('action.delete')}
                className="text-destructive hover:text-destructive/80"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
          <div className="p-3">
            <MarkdownContent content={c.body} />
          </div>
        </div>
      ))}
    </div>
  );
}
