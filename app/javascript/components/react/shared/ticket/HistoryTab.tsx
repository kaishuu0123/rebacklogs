import { ArrowDown, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { History } from '../types';

export default function HistoryTab({ histories }: { histories?: History[] }) {
  const { t } = useTranslation();
  if (!histories || histories.length === 0) {
    return (
      <div className="rounded border bg-muted/30 p-3 text-sm text-muted-foreground">
        {t('message.historyIsEmpty')}
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      {histories.map((h) => (
        <div key={h.id} className="rounded-md border p-3">
          <p className="font-medium">
            {t('ticket.updatedAt')}: {new Date(h.changed_at).toLocaleString()}
          </p>
          <p className="text-muted-foreground">
            {t('ticket.updatedBy')}: {h.changed_by}
          </p>
          {h.changes.map((change) => (
            <div key={change.attribute} className="mt-2">
              {change.attribute === 'body' ? (
                <div>
                  <p className="font-semibold">{change.attribute}</p>
                  <pre className="rounded bg-destructive/10 p-2 text-sm whitespace-pre-wrap break-words">
                    {change.before}
                  </pre>
                  <div className="flex justify-center py-1">
                    <ArrowDown size={16} className="text-muted-foreground" />
                  </div>
                  <pre className="rounded bg-green-50 p-2 text-sm whitespace-pre-wrap break-words">
                    {change.after}
                  </pre>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 break-all">
                  <span className="w-24 font-semibold">{change.attribute}</span>
                  <span className="rounded bg-destructive/10 px-1">
                    {change.before}
                  </span>
                  <ArrowRight size={16} className="text-muted-foreground" />
                  <span className="rounded bg-green-50 px-1">
                    {change.after}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
