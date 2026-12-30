import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CalendarCheck,
  DoorOpen,
  ListIcon,
  MoreHorizontal,
  Pencil,
  Search,
} from 'lucide-react';
import { useRef, useState } from 'react';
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
import { useAccess } from './access';
import type { Sprint, TicketStatus } from './types';

interface Props {
  sprint: Sprint;
  projectId: string;
  onEdit: () => void;
  /** クローズ、再開のあとに呼ぶ。closed は変えたあとの状態 */
  onChanged: (closed: boolean) => void;
  /** 見出しに出す場所がないとき（スマホ）に、メニューの中で出す期間 */
  period?: string;
  /** 渡すと、メニューに検索を出す */
  onSearch?: () => void;
}

export default function SprintMenu({
  sprint,
  projectId,
  onEdit,
  onChanged,
  period,
  onSearch,
}: Props) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // 検索を選んだときは、焦点を「⋯」に戻さず入力欄に渡す
  const searching = useRef(false);
  const cancelCloseRef = useRef<HTMLButtonElement>(null);
  const unfinished = sprint.stories.filter((s) => !s.is_done);

  // 確認の一覧に出すステータス名。確認を開いたときだけ取りに行く
  const { data: statuses = [] } = useQuery<TicketStatus[]>({
    queryKey: ['ticketStatuses', projectId],
    queryFn: () =>
      api
        .get<TicketStatus[]>(`/projects/${projectId}/project_ticket_statuses`)
        .then((r) => r.data),
    enabled: confirmClose,
  });

  const closeMutation = useMutation({
    mutationFn: () =>
      api.patch(`/projects/${projectId}/sprints/${sprint.id}`, {
        closed: true,
      }),
    onSuccess: () => {
      setConfirmClose(false);
      onChanged(true);
    },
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

  // 未完了のストーリーがあるときだけ、確認を出す
  const requestClose = () => {
    if (unfinished.length > 0) setConfirmClose(true);
    else closeMutation.mutate();
  };

  const totalCount = sprint.stories.length;
  const doneCount = totalCount - unfinished.length;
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
            ref={triggerRef}
            type="button"
            aria-label={t('action.actions')}
            className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <MoreHorizontal size={16} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-[15rem]"
          onCloseAutoFocus={(e) => {
            if (!searching.current) return;
            searching.current = false;
            e.preventDefault();
            onSearch?.();
          }}
        >
          {period && (
            <p className="px-2 pt-1.5 text-sm text-muted-foreground">
              {period}
            </p>
          )}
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
          {onSearch && (
            <DropdownMenuItem
              onSelect={() => {
                searching.current = true;
              }}
            >
              <Search size={14} />
              {t('title.search')}
            </DropdownMenuItem>
          )}
          {canWrite && (
            <DropdownMenuItem onClick={onEdit}>
              <Pencil size={14} />
              {t('action.editSprint')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <a
              href={`/projects/${projectId}/tickets?unfinished_sprint=${sprint.id}`}
            >
              <ListIcon size={14} />
              {t('action.viewUnfinished')}
            </a>
          </DropdownMenuItem>
          {canWrite &&
            (sprint.closed ? (
              <DropdownMenuItem onClick={() => setConfirmReopen(true)}>
                <DoorOpen size={14} />
                {t('action.openSprint')}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={requestClose}>
                <CalendarCheck size={14} />
                {t('action.closeSprint')}
              </DropdownMenuItem>
            ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmClose} onOpenChange={setConfirmClose}>
        <DialogContent
          hideCloseButton
          className="max-w-md"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelCloseRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="leading-snug">
              {t('message.closeSprintTitle', { title: sprint.title })}
            </DialogTitle>
            <DialogDescription>
              {t('message.closeSprintDescription', {
                count: unfinished.length,
                title: sprint.title,
              })}
            </DialogDescription>
          </DialogHeader>
          {/* 件数が多いときに、キーボードでも送れるように焦点を当てられる */}
          <ul
            // biome-ignore lint/a11y/noNoninteractiveTabindex: スクロールする領域
            tabIndex={0}
            className="max-h-64 min-w-0 divide-y overflow-y-auto rounded-md border text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {unfinished.map((story) => {
              const status = statuses.find(
                (s) => s.id === story.project_ticket_status_id,
              );
              return (
                <li
                  key={story.id}
                  className="flex items-center gap-2 px-2 py-2"
                >
                  <span className="shrink-0 rounded border border-border px-1 py-0.5 font-mono text-xs">
                    {story.ticket_number_with_ticket_prefix}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{story.title}</span>
                  {status && (
                    <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs">
                      {status.title}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              ref={cancelCloseRef}
              variant="outline"
              onClick={() => setConfirmClose(false)}
            >
              {t('action.cancel')}
            </Button>
            <Button
              onClick={() => closeMutation.mutate()}
              disabled={closeMutation.isPending}
            >
              {t('action.closeSprint')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
