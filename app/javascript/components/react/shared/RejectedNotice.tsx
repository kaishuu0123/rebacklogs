import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { Conflict } from './ticketUpdate';

// 文章以外の操作がぶつかったとき。操作は反映せず、やろうとした内容を残す。
// 閉じるまで消えない
export function showRejected(
  conflict: Conflict,
  operation: string,
  retry: (generation: number) => void,
) {
  toast.custom(
    (id) => (
      <RejectedNotice
        conflict={conflict}
        operation={operation}
        onClose={() => toast.dismiss(id)}
        onRetry={() => {
          toast.dismiss(id);
          retry(conflict.current.generation_number);
        }}
      />
    ),
    { duration: Number.POSITIVE_INFINITY },
  );
}

function RejectedNotice({
  conflict,
  operation,
  onClose,
  onRetry,
}: {
  conflict: Conflict;
  operation: string;
  onClose: () => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const changed = conflict.changes?.map((c) => t(`field.${c.attribute}`));
  return (
    <div
      role="alert"
      className="flex w-[var(--width)] flex-col gap-2.5 rounded-xl border border-border bg-popover p-3.5 text-[0.9375rem] text-popover-foreground shadow-lg"
    >
      <div className="flex gap-2.5">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-destructive" />
        <p className="leading-relaxed">
          <strong className="font-semibold">{conflict.ticket_number}</strong>{' '}
          {t('conflict.rejected')}
          {changed && changed.length > 0 && (
            <span className="block text-muted-foreground">
              {t('conflict.changedFields', {
                fields: changed.join(t('conflict.separator')),
              })}
            </span>
          )}
        </p>
      </div>
      <p className="break-words rounded-lg bg-muted px-2.5 py-2">
        <span className="text-muted-foreground">
          {t('conflict.yourOperation')}
        </span>
        {operation}
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-8 cursor-pointer rounded-md border border-input px-3 hover:bg-accent"
        >
          {t('action.close')}
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 cursor-pointer rounded-md bg-primary px-3 font-medium text-primary-foreground hover:bg-primary/90"
        >
          {t('action.retry')}
        </button>
      </div>
    </div>
  );
}
