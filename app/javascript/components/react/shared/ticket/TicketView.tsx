import type { ReactNode } from 'react';
import MarkdownContent from '../MarkdownContent';
import type { Ticket } from './types';

export default function TicketView({
  ticket,
  parent,
  large = false,
}: {
  ticket: Ticket;
  parent?: ReactNode;
  large?: boolean;
}) {
  return (
    <div className="space-y-3 min-w-0">
      <h2
        className={`font-semibold break-words ${large ? 'text-2xl' : 'text-xl'}`}
      >
        {ticket.title}
      </h2>
      {parent}
      <div className="min-h-[5rem] break-words">
        <MarkdownContent content={ticket.body} />
      </div>
    </div>
  );
}
