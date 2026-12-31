import { Ellipsis, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useAccess } from '../access';
import type { Task } from '../types';
import type { Ticket, TicketType } from './types';

export default function TicketHeader({
  ticket,
  ticketType,
  ticketNumber,
  onDelete,
  full = false,
  leading,
  trailing,
}: {
  ticket: Ticket | undefined; // 読み込み中は undefined
  ticketType: TicketType;
  ticketNumber: string;
  onDelete: () => void;
  full?: boolean;
  // 全画面では、左に戻る入口とパンくずを出す
  leading?: ReactNode;
  trailing: ReactNode;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const story =
    ticketType === 'tasks' ? (ticket as Task | undefined)?.story : undefined;
  const title = `${ticketNumber} ${ticket?.title}`;
  const url = `${window.location.origin}/tickets/${ticketNumber}`;

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(t('action.copiedToClipboard')),
      () => toast.error(t('action.cannotCopiedToClipboard')),
    );
  };

  // 本文の入力欄のツールバーは、このヘッダーの下で止める
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = headerRef.current;
    const parent = header?.parentElement;
    if (!header || !parent) return;
    const tell = () =>
      parent.style.setProperty(
        '--sticky-header-height',
        `${header.offsetHeight}px`,
      );
    const observer = new ResizeObserver(tell);
    observer.observe(header);
    return () => {
      observer.disconnect();
      parent.style.removeProperty('--sticky-header-height');
    };
  }, []);

  return (
    <div
      ref={headerRef}
      className={`sticky top-0 z-20 flex items-center gap-1.5 border-b bg-background ${full ? 'px-4 py-2.5' : 'py-2 pr-2 pl-5'}`}
    >
      {full ? (
        leading
      ) : (
        <>
          <span className="text-[0.9375rem] text-muted-foreground">
            {ticketType === 'stories' ? t('title.story') : t('title.task')}
          </span>
          <span className="shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground">
            {ticketNumber}
          </span>
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-0.5 text-muted-foreground">
        {ticket && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t('action.actions')}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Ellipsis size={16} />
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
              {canWrite && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="flex items-center gap-1 text-destructive focus:text-destructive cursor-pointer"
                    onClick={onDelete}
                  >
                    <Trash2 size={16} /> {t('action.delete')}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {trailing}
      </div>
    </div>
  );
}
