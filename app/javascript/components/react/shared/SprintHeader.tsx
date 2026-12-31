import { useMutation } from '@tanstack/react-query';
import { Ban, Check, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DateRangePicker } from '~/components/ui/date-range-picker';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useIsTouch } from '~/hooks/useMediaQuery';
import api from '~/lib/api';
import { useAccess } from './access';
import { ignoreComposingEnter } from './ime';
import KanbanIcon from './KanbanIcon';
import SprintMenu from './SprintMenu';
import { formatSprintPeriod, toDate } from './sprintPeriod';
import type { Sprint } from './types';

interface Props {
  sprint: Sprint;
  projectId: string;
  /** Sprint を変えたあとに、一覧を読み直すために呼ぶ */
  onChanged: () => void;
}

export default function SprintHeader({ sprint, projectId, onChanged }: Props) {
  const { t } = useTranslation();
  const [isEdit, setIsEdit] = useState(false);
  const [title, setTitle] = useState(sprint.title);
  const [dateRange, setDateRange] = useState({
    from: toDate(sprint.start_datetime),
    to: toDate(sprint.end_datetime),
  });
  const titleRef = useRef<HTMLInputElement>(null);
  const { canWrite } = useAccess();
  // 指で触る端末では、押し間違えないように「⋯」からだけ編集する
  const touch = useIsTouch();
  const canEditInline = canWrite && !touch;

  useEffect(() => {
    setTitle(sprint.title);
    setDateRange({
      from: toDate(sprint.start_datetime),
      to: toDate(sprint.end_datetime),
    });
  }, [sprint]);

  const updateMutation = useMutation({
    mutationFn: (data: object) =>
      api.put(`/projects/${projectId}/sprints/${sprint.id}`, data),
    onSuccess: onChanged,
    onError: () => toast.error(t('message.failedToUpdateSprint')),
  });

  const startEdit = () => {
    setIsEdit(true);
    setTimeout(() => titleRef.current?.focus(), 50);
  };

  const editDone = (save: boolean) => {
    setIsEdit(false);
    if (save) {
      updateMutation.mutate({
        title,
        start_datetime: dateRange.from || null,
        end_datetime: dateRange.to || null,
      });
    } else {
      setTitle(sprint.title);
      setDateRange({
        from: toDate(sprint.start_datetime),
        to: toDate(sprint.end_datetime),
      });
    }
  };

  const period = formatSprintPeriod(
    t,
    sprint.start_datetime,
    sprint.end_datetime,
  );

  if (isEdit) {
    return (
      <div className="border-b px-3 py-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editDone(true);
          }}
          onKeyDown={(e) => {
            ignoreComposingEnter(e);
            // カレンダーを閉じる Esc は、編集ごと取り消さない
            if (
              e.key === 'Escape' &&
              !e.defaultPrevented &&
              !e.nativeEvent.isComposing
            )
              editDone(false);
          }}
          className="space-y-2"
        >
          <input
            ref={titleRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="h-8 w-full rounded-md border border-input bg-background px-3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <DateRangePicker
            from={dateRange.from}
            to={dateRange.to}
            onChange={(from, to) => setDateRange({ from, to })}
          />
          <div className="flex justify-end gap-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1 h-7 cursor-pointer rounded bg-primary px-2 text-xs font-medium text-primary-foreground"
            >
              <Check size={14} /> {t('action.save')}
            </button>
            <button
              type="button"
              onClick={() => editDone(false)}
              className="inline-flex items-center gap-1 h-7 cursor-pointer rounded border border-input bg-background px-2 text-xs"
            >
              <Ban size={14} /> {t('action.cancel')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 border-b py-1.5 pr-1.5 pl-3 md:py-[3px]">
      <div className="flex min-w-0 items-center gap-2">
        <div className="group/title flex min-w-0 items-center gap-1">
          <h3 className="truncate font-semibold">
            {canEditInline ? (
              <button
                type="button"
                onClick={startEdit}
                className="max-w-full cursor-pointer truncate align-bottom"
              >
                {sprint.title}
              </button>
            ) : (
              sprint.title
            )}
          </h3>
          {canEditInline && (
            <button
              type="button"
              onClick={startEdit}
              aria-label={t('action.editSprint')}
              className="shrink-0 cursor-pointer opacity-0 transition-opacity group-hover/title:opacity-60 hover:!opacity-100 focus-visible:opacity-100"
            >
              <Pencil size={14} />
            </button>
          )}
        </div>
        {canEditInline ? (
          <DateRangePicker
            from={toDate(sprint.start_datetime)}
            to={toDate(sprint.end_datetime)}
            confirmLabel={t('action.save')}
            onChange={(from, to) =>
              updateMutation.mutate({
                start_datetime: from,
                end_datetime: to,
              })
            }
            trigger={
              <button
                type="button"
                title={t('action.editPeriod')}
                className="shrink-0 cursor-pointer rounded px-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {period}
              </button>
            }
          />
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">
            {period}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <a
                href={`/projects/${projectId}/sprints/${sprint.id}/kanban`}
                aria-label={t('action.viewKanban')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <KanbanIcon size={16} />
              </a>
            </TooltipTrigger>
            <TooltipContent>{t('action.viewKanban')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <SprintMenu
          sprint={sprint}
          projectId={projectId}
          onEdit={startEdit}
          onChanged={onChanged}
        />
      </div>
    </div>
  );
}
