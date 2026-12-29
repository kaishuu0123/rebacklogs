import { useMutation } from '@tanstack/react-query';
import { CalendarCheck, DoorOpen, MoreHorizontal, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import api from '~/lib/api';
import type { Sprint } from './types';

interface Props {
  sprint: Sprint;
  projectId: string;
  onEdit: () => void;
  /** クローズ、再開のあとに呼ぶ。closed は変えたあとの状態 */
  onChanged: (closed: boolean) => void;
}

export default function SprintMenu({
  sprint,
  projectId,
  onEdit,
  onChanged,
}: Props) {
  const { t } = useTranslation();
  const [confirmReopen, setConfirmReopen] = useState(false);

  const closeMutation = useMutation({
    mutationFn: () =>
      api.patch(`/projects/${projectId}/sprints/${sprint.id}`, {
        closed: true,
      }),
    onSuccess: () => onChanged(true),
    onError: () => toast.error(t('message.failedToCloseSprint')),
  });

  const openMutation = useMutation({
    mutationFn: () =>
      api.patch(`/projects/${projectId}/sprints/${sprint.id}`, {
        closed: false,
      }),
    onSuccess: () => {
      setConfirmReopen(false);
      onChanged(false);
    },
    onError: () => toast.error(t('message.failedToOpenSprint')),
  });

  const doneCount = sprint.stories.filter((s) => s.is_done).length;
  const totalCount = sprint.stories.length;
  const progressPct = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
  const totalPoints = sprint.stories.reduce(
    (acc, s) => acc + (s.point ?? 0),
    0,
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t('action.actions')}
            className="shrink-0 inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <MoreHorizontal size={16} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[15rem]">
          {/* 集計は読むだけの行なので、DropdownMenuItem にしない */}
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 px-2 py-1.5 text-sm">
            <dt className="text-muted-foreground">{t('title.progress')}</dt>
            <dd className="text-right font-medium">
              {t('message.doneRatio', {
                done: doneCount,
                total: totalCount,
                percent: Math.round(progressPct),
              })}
            </dd>
            <dt className="text-muted-foreground">
              {t('title.totalStoryPoints')}
            </dt>
            <dd className="text-right font-medium">{totalPoints.toFixed(1)}</dd>
          </dl>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onEdit}>
            <Pencil size={14} />
            {t('action.editSprint')}
          </DropdownMenuItem>
          {sprint.closed ? (
            <DropdownMenuItem onClick={() => setConfirmReopen(true)}>
              <DoorOpen size={14} />
              {t('action.openSprint')}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => closeMutation.mutate()}>
              <CalendarCheck size={14} />
              {t('action.closeSprint')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmReopen} onOpenChange={setConfirmReopen}>
        <DialogContent hideCloseButton className="max-w-md">
          <DialogHeader>
            <DialogTitle className="leading-snug">
              {t('message.reopenSprintTitle', { title: sprint.title })}
            </DialogTitle>
            <DialogDescription>
              {t('message.reopenSprintDescription')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setConfirmReopen(false)}>
              {t('action.cancel')}
            </Button>
            <Button
              onClick={() => openMutation.mutate()}
              disabled={openMutation.isPending}
            >
              {t('action.openSprint')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
