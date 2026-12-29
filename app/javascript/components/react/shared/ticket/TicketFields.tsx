import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Story, Task, TicketCategory, TicketStatus, User } from '../types';
import PointInput from './PointInput';
import SidebarCombobox from './SidebarCombobox';
import type { Ticket, TicketType } from './types';

export interface NewFields {
  categoryId: string;
  assigneeId: string;
  statusId: string;
}

export default function TicketFields({
  projectId,
  ticketId,
  ticketType,
  ticket,
  newFields,
  setNewCategoryId,
  setNewAssigneeId,
  setNewStatusId,
  categories,
  assignees,
  statuses,
  onUpdate,
  onPointSaved,
  tagSection,
}: {
  projectId: string;
  ticketId: number | null;
  ticketType: TicketType;
  ticket: Ticket | null | undefined;
  newFields: NewFields;
  setNewCategoryId: (v: string) => void;
  setNewAssigneeId: (v: string) => void;
  setNewStatusId: (v: string) => void;
  categories: TicketCategory[];
  assignees: User[];
  statuses: TicketStatus[];
  onUpdate: (data: object) => void;
  onPointSaved: () => void;
  tagSection: ReactNode;
}) {
  const { t } = useTranslation();
  const isNew = ticketId === null;
  const storyTicket =
    ticketType === 'stories' ? (ticket as Story | undefined) : null;
  const taskTicket =
    ticketType === 'tasks' ? (ticket as Task | undefined) : null;
  return (
    <div className="w-44 shrink-0 space-y-3 rounded-lg bg-muted/30 p-3 text-sm">
      {/* Story link (task only) */}
      {!isNew && taskTicket?.story && (
        <div className="space-y-1">
          <p className="font-medium">{t('title.story')}:</p>
          <a
            href={`/${taskTicket.story.ticket_number_with_ticket_prefix}`}
            className="block truncate rounded border-b border-border text-foreground hover:text-foreground"
          >
            <span className="mr-1 rounded border border-border bg-background px-1 font-mono text-sm text-foreground">
              {taskTicket.story.ticket_number_with_ticket_prefix}
            </span>
            {taskTicket.story.title}
          </a>
        </div>
      )}

      {/* Category (story only) */}
      {ticketType === 'stories' && (
        <SidebarCombobox
          label={t('ticket.category')}
          value={
            isNew
              ? newFields.categoryId
              : (storyTicket?.project_ticket_category_id?.toString() ?? '')
          }
          options={[
            { value: '', label: '-' },
            ...categories.map((c) => ({
              value: c.id.toString(),
              label: c.title,
              color: c.color ?? undefined,
            })),
          ]}
          onChange={(val) =>
            isNew
              ? setNewCategoryId(val)
              : onUpdate({
                  project_ticket_category_id: val ? Number(val) : null,
                })
          }
        />
      )}

      {/* Assignee */}
      <SidebarCombobox
        label={t('ticket.assignee')}
        value={
          isNew ? newFields.assigneeId : (ticket?.assignee_id?.toString() ?? '')
        }
        options={[
          { value: '', label: t('title.unassigned') },
          ...assignees.map((u) => ({
            value: u.id.toString(),
            label: u.username,
            image: u.image ?? undefined,
          })),
        ]}
        onChange={(val) =>
          isNew
            ? setNewAssigneeId(val)
            : onUpdate({
                assignee_id: val ? Number(val) : null,
              })
        }
      />

      {/* Status */}
      <SidebarCombobox
        label={t('ticket.status')}
        value={
          isNew
            ? newFields.statusId
            : (ticket?.project_ticket_status_id?.toString() ?? '')
        }
        options={[
          { value: '', label: '-' },
          ...statuses.map((s) => ({
            value: s.id.toString(),
            label: s.title,
          })),
        ]}
        onChange={(val) =>
          isNew
            ? setNewStatusId(val)
            : onUpdate({
                project_ticket_status_id: val ? Number(val) : null,
              })
        }
      />

      {/* Point (story only) */}
      {ticketType === 'stories' && !isNew && ticketId !== null && (
        <PointInput
          projectId={projectId}
          ticketId={ticketId}
          ticketType={ticketType}
          initialPoint={storyTicket?.point ?? null}
          onSuccess={onPointSaved}
        />
      )}
      {/* Tags */}
      {!isNew && tagSection}
    </div>
  );
}
