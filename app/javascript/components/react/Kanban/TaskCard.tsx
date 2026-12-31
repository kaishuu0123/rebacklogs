import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsNarrow, useIsTouch } from '~/hooks/useMediaQuery';
import { useAccess } from '../shared/access';
import { selectedRing, useIsSelectedTicket } from '../shared/selectedTicket';
import { badgeHover } from '../shared/ticketBadge';
import type { Task, User } from '../shared/types';

interface Props {
  task: Task;
  projectId: string;
  onOpenModal: (storyId: number, taskId: number) => void;
  onOpenModalAsEdit: (storyId: number, taskId: number) => void;
  assignees: User[];
}

export default function TaskCard({
  task,
  onOpenModal,
  onOpenModalAsEdit,
}: Props) {
  const { t } = useTranslation();
  const isSelected = useIsSelectedTicket(task.id);
  const { canWrite } = useAccess();
  const narrow = useIsNarrow();
  const touch = useIsTouch();
  // 指で触るときは、カードのどこを押しても開く
  const tapToOpen = narrow || touch;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: !canWrite });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="mb-2 rounded-md border-2 border-dashed border-primary/30 bg-primary/5"
      >
        <div className="invisible">
          <TaskCardBody
            task={task}
            number={
              <span className={numberClass}>
                {task.ticket_number_with_ticket_prefix}
              </span>
            }
          />
        </div>
      </div>
    );
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 指で押すための近道。キーボードでは番号のボタンから開く
    // biome-ignore lint/a11y/noStaticElementInteractions: 指で押すための近道。キーボードでは番号のボタンから開く
    <div
      ref={setNodeRef}
      style={style}
      onClick={
        tapToOpen ? () => onOpenModal(task.story_id, task.id) : undefined
      }
      {...(canWrite ? { ...attributes, ...listeners } : {})}
      className={`group/card relative mb-2 pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none] rounded-md border bg-card shadow-[0_2px_6px_rgba(0,0,0,0.08)]${canWrite ? ' cursor-grab' : ''}${isSelected ? ` ${selectedRing}` : ''}`}
      aria-current={isSelected || undefined}
    >
      <TaskCardBody
        task={task}
        number={
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(task.story_id, task.id);
            }}
            data-no-drag
            className={`cursor-pointer ${numberClass} ${badgeHover}`}
          >
            {task.ticket_number_with_ticket_prefix}
          </button>
        }
      />
      {canWrite && (
        <button
          type="button"
          aria-label={t('action.editTitle')}
          onClick={(e) => {
            e.stopPropagation();
            onOpenModalAsEdit(task.story_id, task.id);
          }}
          data-no-drag
          className="absolute top-3 right-3 cursor-pointer pointer-coarse:hidden opacity-0 transition-opacity group-hover/card:opacity-40 hover:!opacity-100 focus-visible:opacity-100"
        >
          <Pencil size={14} />
        </button>
      )}
    </div>
  );
}

const numberClass =
  'shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-[0.75rem] max-md:text-[0.8125rem] text-muted-foreground';

// カードの中身。ドラッグ中の写しでも使う
export function TaskCardBody({
  task,
  number,
}: {
  task: Task;
  number: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-2 p-3 md:gap-1 md:px-2.5 md:py-2 text-xs max-md:text-sm">
      {number}
      {/* 長い件名は 3 行まで。全文は重ねると出て、開いても読める */}
      <div
        className="w-full line-clamp-3 leading-snug break-words"
        title={task.title}
      >
        {task.is_done ? <s>{task.title}</s> : task.title}
      </div>
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {task.tags.map((tag) => (
            <span key={tag.id} className={numberClass}>
              {tag.name}
            </span>
          ))}
        </div>
      )}
      {task.assignee ? (
        <span className="flex items-center gap-1.5 text-xs font-medium">
          {task.assignee.image && (
            <img
              src={task.assignee.image}
              alt=""
              width={16}
              height={16}
              className="rounded-full"
            />
          )}
          {task.assignee.username}
        </span>
      ) : (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden="true"
            className="h-4 w-4 rounded-full border border-dashed border-muted-foreground/60"
          />
          {t('title.unassigned')}
        </span>
      )}
    </div>
  );
}
