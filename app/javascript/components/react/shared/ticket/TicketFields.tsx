import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Story, TicketCategory, TicketStatus, User } from '../types';
import PointInput from './PointInput';
import SidebarCombobox from './SidebarCombobox';
import type { Ticket, TicketType } from './types';

export interface NewFields {
  categoryId: string;
  assigneeId: string;
  statusId: string;
}

export default function TicketFields({
  layout,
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
  // grid はパネル（2 列）、column は新規作成のモーダル（右の 1 列）
  layout: 'grid' | 'column';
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
  const assigneeField = (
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
  );
  const statusField = (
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
  );

  return (
    <div
      className={
        layout === 'grid'
          ? 'grid grid-cols-2 items-start gap-3 rounded-lg bg-muted/30 p-3'
          : 'w-44 shrink-0 space-y-3 rounded-lg bg-muted/30 p-3 text-sm'
      }
    >
      {/* Category (story only) */}
      {ticketType === 'stories' && (
        <SidebarCombobox
          label={t('ticket.category')}
          badge={layout === 'grid'}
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

      {layout === 'grid' ? (
        <>
          {statusField}
          {assigneeField}
        </>
      ) : (
        <>
          {assigneeField}
          {statusField}
        </>
      )}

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
      {!isNew && <div className="col-span-2">{tagSection}</div>}
    </div>
  );
}
