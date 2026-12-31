import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, GripVertical, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsTouch } from '~/hooks/useMediaQuery';
import { useAccess } from '../shared/access';
import { idealTextColor } from '../shared/colorUtils';
import { ignoreComposingEnter } from '../shared/ime';
import { showRejected } from '../shared/RejectedNotice';
import { selectedRing, useIsSelectedTicket } from '../shared/selectedTicket';
import { badgeHover } from '../shared/ticketBadge';
import { ConflictError, patchTicket } from '../shared/ticketUpdate';
import type { Story } from '../shared/types';
import CategorySelect, { useCategories } from './CategorySelect';
import RowMenu from './RowMenu';

interface RowUpdate {
  title: string;
  point: number | null;
  project_ticket_category_id: number | null;
  generation: number;
}

interface Props {
  story: Story;
  projectId: string;
  onOpenModal: (storyId: number) => void;
  isDraggingActive?: boolean;
}

export default function StoryListItem({
  story,
  projectId,
  onOpenModal,
  isDraggingActive = false,
}: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { canWrite } = useAccess();
  // 指で触る端末では、押しただけでは編集に入らない
  const touch = useIsTouch();
  const canEditInline = canWrite && !touch;
  const [isEdit, setIsEdit] = useState(false);
  const [title, setTitle] = useState(story.title);
  const [point, setPoint] = useState(
    story.point !== null && story.point !== undefined
      ? String(story.point)
      : '',
  );
  const savedCategory = story.project_ticket_category?.id?.toString() ?? '';
  const [categoryId, setCategoryId] = useState(savedCategory);
  const titleRef = useRef<HTMLInputElement>(null);
  const pointRef = useRef<HTMLInputElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: story.id, disabled: !canWrite });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  useEffect(() => {
    setTitle(story.title);
    setPoint(
      story.point !== null && story.point !== undefined
        ? String(story.point)
        : '',
    );
    setCategoryId(story.project_ticket_category?.id?.toString() ?? '');
  }, [story]);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
  const updateMutation = useMutation({
    mutationFn: ({ generation, ...data }: RowUpdate) =>
      patchTicket<Story>(projectId, 'stories', story.id, data, generation),
    onSuccess: refresh,
    onError: (error, update) => {
      if (error instanceof ConflictError) {
        showRejected(
          error.conflict,
          t('conflict.editRow', {
            title: update.title,
            point: update.point ?? '-',
          }),
          (generation) => updateMutation.mutate({ ...update, generation }),
        );
        refresh();
      } else {
        toast.error(t('message.failedToUpdateStory'));
      }
    },
  });
  // 編集を始めたときのバージョン
  const editGeneration = useRef(story.generation_number);
  const startEdit = () => {
    editGeneration.current = story.generation_number;
    setIsEdit(true);
  };

  const isSelected = useIsSelectedTicket(story.id);
  // 編集中は、選んでいるカテゴリの色を先に出す
  const categories = useCategories(projectId);
  const pickedColor = categories.find(
    (c) => String(c.id) === categoryId,
  )?.color;
  const catColor =
    (isEdit ? pickedColor : story.project_ticket_category?.color) ?? '#ffffff';
  const textStyle = { color: idealTextColor(catColor) };
  const bgStyle = { backgroundColor: catColor };

  const editDone = (save: boolean) => {
    setIsEdit(false);
    const nextPoint = point === '' ? null : Number.parseFloat(point);
    const changed =
      title !== story.title ||
      nextPoint !== story.point ||
      categoryId !== savedCategory;
    if (save && changed) {
      updateMutation.mutate({
        title,
        point: nextPoint,
        project_ticket_category_id: categoryId ? Number(categoryId) : null,
        generation: editGeneration.current,
      });
    } else {
      setTitle(story.title);
      setPoint(
        story.point !== null && story.point !== undefined
          ? String(story.point)
          : '',
      );
      setCategoryId(savedCategory);
    }
  };

  if (isDraggingActive) {
    return (
      <li
        ref={setNodeRef}
        style={style}
        className="list-none border-b border-dashed border-primary/40 bg-primary/5 px-2 py-1.5 min-h-[34px]"
      />
    );
  }

  return (
    <li
      ref={setNodeRef}
      style={{ ...style, ...bgStyle }}
      className={`flex min-h-9 md:min-h-[42px] flex-col justify-center list-none border-b border-border py-1 pr-2.5 pl-1.5 text-sm${canWrite && !isEdit ? ' cursor-grab active:cursor-grabbing' : ''}${isSelected ? ` ring-inset ${selectedRing}` : ''} pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]`}
      aria-current={isSelected || undefined}
      {...(canWrite ? attributes : undefined)}
      {...(canWrite && !isEdit ? listeners : undefined)}
    >
      {isEdit ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editDone(true);
          }}
          onKeyDown={ignoreComposingEnter}
        >
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground/40">
              <GripVertical size={12} />
            </span>
            <CategorySelect
              projectId={projectId}
              value={categoryId}
              onChange={setCategoryId}
            />
            <input
              ref={titleRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-0.5"
            />
            <input
              ref={pointRef}
              type="number"
              value={point}
              onChange={(e) => setPoint(e.target.value)}
              step={0.5}
              className="w-16 shrink-0 rounded border border-border bg-background px-2 py-0.5"
            />
          </div>
          <div className="mt-1 flex justify-end gap-1">
            <button
              type="submit"
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded bg-primary px-2 text-sm text-primary-foreground"
            >
              <Check size={16} /> {t('action.save')}
            </button>
            <button
              type="button"
              onClick={() => editDone(false)}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-border bg-background px-2 text-sm text-foreground"
            >
              <Ban size={16} /> {t('action.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-2" style={textStyle}>
          {canWrite && (
            <span
              data-drag-handle
              className="flex shrink-0 items-center justify-center text-muted-foreground/70 pointer-coarse:-my-1 pointer-coarse:-ml-1.5 pointer-coarse:size-8 pointer-coarse:touch-none"
            >
              <GripVertical size={12} />
            </span>
          )}
          <a
            href={`/tickets/${story.ticket_number_with_ticket_prefix}`}
            className={`min-w-[calc(var(--ticket-number-chars,0)*1ch+var(--spacing)*3+2px)] shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground ${badgeHover}`}
            data-no-drag
            onClick={(e) => {
              e.preventDefault();
              onOpenModal(story.id);
            }}
          >
            {story.ticket_number_with_ticket_prefix}
          </a>
          <span className="flex-1 min-w-0 group/title flex items-center gap-1">
            <button
              type="button"
              className="truncate font-medium cursor-pointer"
              data-no-drag
              onClick={() => {
                if (!canEditInline) return onOpenModal(story.id);
                startEdit();
                setTimeout(() => titleRef.current?.focus(), 50);
              }}
            >
              {story.is_done ? <s>{story.title}</s> : story.title}
            </button>
            {canEditInline && (
              <button
                type="button"
                className="shrink-0 cursor-pointer opacity-0 group-hover/title:opacity-60 hover:!opacity-100 transition-opacity"
                data-no-drag
                onClick={() => {
                  startEdit();
                  setTimeout(() => titleRef.current?.focus(), 50);
                }}
              >
                <Pencil size={14} />
              </button>
            )}
          </span>
          <button
            type="button"
            className="h-7 min-w-7 shrink-0 cursor-pointer rounded-md disabled:cursor-default"
            disabled={!canEditInline}
            data-no-drag
            onClick={() => {
              startEdit();
              setTimeout(() => pointRef.current?.focus(), 50);
            }}
          >
            {story.point !== null && story.point !== undefined
              ? Number(story.point).toFixed(1)
              : '-'}
          </button>
          <RowMenu story={story} />
        </div>
      )}
      {story.tags && story.tags.length > 0 && (
        // 上の余白とそろえる。左端は番号にそろえる(つかむ印の幅と間のぶんを空ける)
        <div
          className={`mt-0.5 mb-0.5 md:mb-1 flex flex-wrap gap-1${canWrite ? ' pl-[calc(12px+var(--spacing)*2)]' : ''}`}
        >
          {story.tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}
    </li>
  );
}
