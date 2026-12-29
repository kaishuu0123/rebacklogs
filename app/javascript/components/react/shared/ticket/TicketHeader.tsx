import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import type { Task } from '../types';
import type { Ticket, TicketType } from './types';

export default function TicketHeader({
  ticket,
  ticketType,
  ticketNumber,
  isEdit,
  onEdit,
  onDelete,
  full = false,
  leading,
  trailing,
}: {
  ticket: Ticket | undefined; // 読み込み中は undefined
  ticketType: TicketType;
  ticketNumber: string;
  isEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  full?: boolean;
  // 全画面では、左に戻る入口とパンくずを出す
  leading?: ReactNode;
  trailing: ReactNode;
}) {
  const { t } = useTranslation();
  const story =
    ticketType === 'tasks' ? (ticket as Task | undefined)?.story : undefined;
  const title = `${ticketNumber} ${ticket?.title}`;
  const url = `${window.location.origin}/${ticketNumber}`;

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(t('action.copiedToClipboard')),
      () => toast.error(t('action.cannotCopiedToClipboard')),
    );
  };

  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 border-b bg-background px-4 py-3">
      {full ? (
        leading
      ) : (
        <>
          <span className="text-muted-foreground">
            {ticketType === 'stories' ? t('title.story') : t('title.task')}
          </span>
          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono">
            {ticketNumber}
          </span>
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground">
        {ticket && !isEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1 h-6 cursor-pointer rounded bg-primary px-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Pencil size={14} /> {t('action.edit')}
          </button>
        )}
        {ticket && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t('action.actions')}
                className="inline-flex h-6 cursor-pointer items-center rounded border border-input px-2 hover:bg-accent hover:text-foreground"
              >
                <Ellipsis size={14} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => copy(title)}
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm">{t('ticket.title')}</div>
                  <pre className="truncate text-sm text-muted-foreground">
                    {title}
                  </pre>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => copy(url)}
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm">URL</div>
                  <pre className="truncate text-sm text-muted-foreground">
                    {url}
                  </pre>
                </div>
              </DropdownMenuItem>
              {story && (
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() =>
                    copy(
                      `${story.ticket_number_with_ticket_prefix} ${story.title}\n  ${title}`,
                    )
                  }
                >
                  {t('ticket.title')} ({t('message.withStory')})
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="flex items-center gap-1 text-destructive focus:text-destructive cursor-pointer"
                onClick={onDelete}
              >
                <Trash2 size={16} /> {t('action.delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {trailing}
      </div>
    </div>
  );
}
