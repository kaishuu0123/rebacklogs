import { Paperclip } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import MarkdownContent from '../MarkdownContent';
import type { Task } from '../types';
import type { Ticket, TicketType } from './types';

export default function TicketView({
  ticket,
  ticketType,
}: {
  ticket: Ticket | undefined;
  ticketType: TicketType;
}) {
  const { t } = useTranslation();
  const taskTicket =
    ticketType === 'tasks' ? (ticket as Task | undefined) : null;
  const ticketPrefix = ticket?.ticket_number_with_ticket_prefix;
  const ticketURL = ticketPrefix
    ? `${window.location.origin}/${ticketPrefix}`
    : '';

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(t('action.copiedToClipboard')),
      () => toast.error(t('action.cannotCopiedToClipboard')),
    );
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex items-start justify-between gap-2 min-w-0 overflow-hidden">
        <h2 className="text-xl font-semibold truncate min-w-0">
          {ticket?.title}
        </h2>
        {ticketPrefix && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="shrink-0 h-6 cursor-pointer rounded border border-input px-2 text-sm text-foreground hover:bg-accent hover:text-foreground"
              >
                <Paperclip size={16} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() =>
                  copyToClipboard(`${ticketPrefix} ${ticket?.title}`)
                }
              >
                <div>
                  <div className="font-medium text-sm">{t('ticket.title')}</div>
                  <pre className="truncate text-sm text-muted-foreground">
                    {ticketPrefix} {ticket?.title}
                  </pre>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer"
                onClick={() => copyToClipboard(ticketURL)}
              >
                <div>
                  <div className="font-medium text-sm">URL</div>
                  <pre className="truncate text-sm text-muted-foreground">
                    {ticketURL}
                  </pre>
                </div>
              </DropdownMenuItem>
              {taskTicket?.story && (
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() =>
                    copyToClipboard(
                      `${taskTicket.story?.ticket_number_with_ticket_prefix ?? ''} ${taskTicket.story?.title ?? ''}\n  ${ticketPrefix} ${ticket?.title}`,
                    )
                  }
                >
                  <span className="text-sm">
                    {t('ticket.title')} ({t('message.withStory')})
                  </span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="min-h-[8rem]">
        <MarkdownContent content={ticket?.body} />
      </div>
    </div>
  );
}
