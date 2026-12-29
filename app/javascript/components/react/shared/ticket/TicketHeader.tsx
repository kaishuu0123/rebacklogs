import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { categoryBadgeStyle } from '../colorUtils';
import type { Story } from '../types';
import type { Ticket, TicketType } from './types';

export default function TicketHeader({
  ticket,
  ticketType,
  isEdit,
  onEdit,
  onDelete,
  closeButton,
}: {
  ticket: Ticket;
  ticketType: TicketType;
  isEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  closeButton: ReactNode;
}) {
  const { t } = useTranslation();
  const storyTicket = ticketType === 'stories' ? (ticket as Story) : null;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-foreground">
        {ticket.ticket_number_with_ticket_prefix}
      </span>
      {ticketType === 'stories' && (
        <span className="rounded border border-border bg-background px-1.5 py-0.5 text-sm text-foreground">
          {t('title.story')}
        </span>
      )}
      {ticketType === 'stories' && storyTicket?.project_ticket_category && (
        <span
          className="rounded px-1.5 py-0.5 text-sm font-medium"
          style={categoryBadgeStyle(storyTicket.project_ticket_category.color)}
        >
          {storyTicket.project_ticket_category.title}
        </span>
      )}
      {ticketType === 'tasks' && (
        <span className="rounded border border-border bg-background px-1.5 py-0.5 text-sm text-foreground">
          {t('title.task')}
        </span>
      )}
      <div className="ml-auto flex items-center gap-3 text-muted-foreground">
        {ticket.created_user && (
          <span>
            {t('ticket.createdBy')} {ticket.created_user.username}
          </span>
        )}
        {ticket.last_updated_user && (
          <span>
            {t('ticket.updatedBy')} {ticket.last_updated_user.username}
          </span>
        )}
        {!isEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1 h-6 cursor-pointer rounded bg-primary px-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Pencil size={14} /> {t('action.edit')}
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex h-6 cursor-pointer items-center rounded border border-input px-2 hover:bg-accent hover:text-foreground"
            >
              <Ellipsis size={14} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="flex items-center gap-1 text-destructive focus:text-destructive cursor-pointer"
              onClick={onDelete}
            >
              <Trash2 size={16} /> {t('action.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {closeButton}
      </div>
    </div>
  );
}
