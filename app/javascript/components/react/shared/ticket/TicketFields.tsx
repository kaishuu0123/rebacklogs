import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../access';
import type {
  CustomField,
  Story,
  TicketCategory,
  TicketStatus,
  User,
} from '../types';
import CustomFieldInput from './CustomFieldInput';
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
  tagSection,
  customFields,
  onUpdateCustom,
}: {
  // grid はパネル（2 列）、stack は全画面の右の欄、column は新規作成のモーダル
  layout: 'grid' | 'stack' | 'column';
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
  onUpdate: (data: Record<string, number | null>) => void;
  tagSection: ReactNode;
  customFields: CustomField[];
  onUpdateCustom: (field: CustomField, value: string) => void;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  // メンバーの一覧が取れない人にも、いまの担当者は出す
  const current = ticket?.assignee;
  const people =
    current && !assignees.some((u) => u.id === current.id)
      ? [...assignees, current]
      : assignees;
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
        ...people.map((u) => ({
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
    // 閲覧者には、項目を選べないようにまとめて無効にする
    <fieldset
      disabled={!canWrite}
      className={
        layout === 'column'
          ? 'w-44 shrink-0 space-y-2.5 rounded-[10px] bg-muted/30 p-3 text-sm'
          : `grid ${layout === 'grid' ? 'grid-cols-2' : 'grid-cols-1'} items-start gap-2.5 rounded-[10px] bg-muted/30 p-3 disabled:[&_button]:cursor-default disabled:[&_button_svg]:hidden`
      }
    >
      {/* Category (story only) */}
      {ticketType === 'stories' && (
        <SidebarCombobox
          label={t('ticket.category')}
          badge={layout !== 'column'}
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

      {layout !== 'column' ? (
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
      {ticketType === 'stories' && !isNew && (
        <PointInput
          initialPoint={storyTicket?.point ?? null}
          onSave={(point) => onUpdate({ point })}
        />
      )}
      {!isNew &&
        customFields.map((field) => (
          <CustomFieldInput
            key={`${ticketId}-${field.id}`}
            field={field}
            initialValue={ticket?.custom_values?.[field.id] ?? ''}
            onSave={(value) => onUpdateCustom(field, value)}
          />
        ))}
      {/* Tags */}
      {!isNew && <div className="col-span-full">{tagSection}</div>}
    </fieldset>
  );
}
