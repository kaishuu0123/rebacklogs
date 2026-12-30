import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ChevronDown, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import api from '~/lib/api';
import type { Options } from './conditions';

interface Props {
  projectId: string;
  selected: {
    id: number;
    generation_number: number;
    type: 'stories' | 'tasks';
  }[];
  options: Options;
  onClear: () => void;
  onChanged: () => void;
}

type Change =
  | { sprint_id: string }
  | { project_ticket_status_id: string }
  | { assignee_id: string };

export default function BulkBar({
  projectId,
  selected,
  options,
  onClear,
  onChanged,
}: Props) {
  const { t } = useTranslation();
  const hasTask = selected.some((row) => row.type === 'tasks');

  const mutation = useMutation({
    mutationFn: (change: Change) =>
      api
        .patch<{ updated: number }>(`/projects/${projectId}/tickets/bulk`, {
          tickets: selected.map(({ id, generation_number }) => ({
            id,
            generation_number,
          })),
          ...change,
        })
        .then((r) => r.data),
    onSuccess: ({ updated }) => {
      toast.success(t('ticketList.updated', { count: updated }));
      onClear();
      onChanged();
    },
    onError: (error) => {
      const data = isAxiosError(error) ? error.response?.data : undefined;
      toast.error(
        data?.error === 'conflict'
          ? t('ticketList.conflict', {
              numbers: data.numbers.join(t('ticketList.separator')),
            })
          : t('ticketList.updateFailed'),
      );
      // 選んだまま読み直すので、そのままやり直せる
      onChanged();
    },
  });

  return (
    <div className="rounded-lg border bg-muted/50 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="mr-auto">
          {t('ticketList.selected', { count: selected.length })}
        </span>
        <Menu
          label={t('ticketList.toSprint')}
          disabled={hasTask || mutation.isPending}
          describedBy={hasTask ? 'bulk-task-note' : undefined}
        >
          {options.sprints
            .filter((s) => !s.closed)
            .map((s) => (
              <DropdownMenuItem
                key={s.value}
                onSelect={() => mutation.mutate({ sprint_id: s.value })}
              >
                {s.label}
              </DropdownMenuItem>
            ))}
          <DropdownMenuItem onSelect={() => mutation.mutate({ sprint_id: '' })}>
            {t('ticketList.backlog')}
          </DropdownMenuItem>
        </Menu>
        <Menu label={t('ticketList.toStatus')} disabled={mutation.isPending}>
          {options.statuses.map((s) => (
            <DropdownMenuItem
              key={s.value}
              onSelect={() =>
                mutation.mutate({ project_ticket_status_id: s.value })
              }
            >
              {s.label}
            </DropdownMenuItem>
          ))}
        </Menu>
        <Menu label={t('ticketList.toAssignee')} disabled={mutation.isPending}>
          {options.members.map((m) => (
            <DropdownMenuItem
              key={m.value}
              onSelect={() => mutation.mutate({ assignee_id: m.value })}
            >
              {m.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem
            onSelect={() => mutation.mutate({ assignee_id: '' })}
          >
            {t('ticketList.nobody')}
          </DropdownMenuItem>
        </Menu>
        <button
          type="button"
          onClick={onClear}
          aria-label={t('ticketList.clear')}
          title={t('ticketList.clear')}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X size={16} />
        </button>
      </div>
      {hasTask && (
        <p
          id="bulk-task-note"
          className="mt-1 text-right text-xs text-muted-foreground"
        >
          {t('ticketList.tasksCannotMove')}
        </p>
      )}
    </div>
  );
}

function Menu({
  label,
  disabled,
  describedBy,
  children,
}: {
  label: string;
  disabled: boolean;
  describedBy?: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-describedby={describedBy}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 hover:bg-accent disabled:cursor-default disabled:opacity-50"
      >
        {label}
        <ChevronDown size={14} className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
