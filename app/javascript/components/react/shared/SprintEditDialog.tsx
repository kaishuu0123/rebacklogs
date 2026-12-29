import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { DateRangePicker } from '~/components/ui/date-range-picker';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import { Input } from '~/components/ui/input';
import api from '~/lib/api';
import { toDate } from './sprintPeriod';
import type { Sprint } from './types';

type SprintAttributes = Pick<
  Sprint,
  'id' | 'title' | 'start_datetime' | 'end_datetime'
>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sprint: SprintAttributes;
  projectId: string;
  onSaved: (sprint: SprintAttributes) => void;
}

export default function SprintEditDialog({
  open,
  onOpenChange,
  sprint,
  projectId,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(sprint.title);
  const [from, setFrom] = useState(toDate(sprint.start_datetime));
  const [to, setTo] = useState(toDate(sprint.end_datetime));

  // 開くたびに、いまの値から始める(キャンセルした入力は残さない)
  useEffect(() => {
    if (!open) return;
    setTitle(sprint.title);
    setFrom(toDate(sprint.start_datetime));
    setTo(toDate(sprint.end_datetime));
  }, [open, sprint]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api
        .put<SprintAttributes>(`/projects/${projectId}/sprints/${sprint.id}`, {
          title,
          start_datetime: from,
          end_datetime: to,
        })
        .then((r) => r.data),
    onSuccess: (saved) => {
      onSaved(saved);
      onOpenChange(false);
    },
    onError: () => toast.error(t('message.failedToUpdateSprint')),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        aria-describedby={undefined}
        className="max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{t('action.editSprint')}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-3"
        >
          <Input
            aria-label={t('ticket.title')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <DateRangePicker
            from={from}
            to={to}
            onChange={(newFrom, newTo) => {
              setFrom(newFrom);
              setTo(newTo);
            }}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {t('action.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
