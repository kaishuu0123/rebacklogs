import type { ReactNode } from 'react';
import MarkdownContent from '../MarkdownContent';
import type { Ticket } from './types';

export default function TicketView({
  ticket,
  parent,
}: {
  ticket: Ticket;
  parent?: ReactNode;
}) {
  return (
    <div className="space-y-3 min-w-0">
      <h2 className="text-xl font-semibold break-words">{ticket.title}</h2>
      {parent}
      <div className="min-h-[5rem] break-words">
        <MarkdownContent content={ticket.body} />
      </div>
    </div>
  );
}
