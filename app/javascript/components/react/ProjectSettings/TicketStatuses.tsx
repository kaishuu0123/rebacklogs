import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog';
import api from '~/lib/api';
import SortableTable from './SortableTable';

interface TicketStatus {
  id: number;
  title: string;
  is_done: boolean;
}

interface StatusForm {
  title: string;
  is_done: boolean;
}

const emptyForm: StatusForm = { title: '', is_done: false };

interface Props {
  projectId: string;
}

export default function TicketStatuses({ projectId }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<StatusForm>(emptyForm);

  const { data: statuses = [] } = useQuery({
    queryKey: ['ticketStatuses', projectId],
    queryFn: () =>
      api
        .get<TicketStatus[]>(`/projects/${projectId}/project_ticket_statuses`)
        .then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: StatusForm) =>
      api.post(`/projects/${projectId}/project_ticket_statuses`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['ticketStatuses', projectId],
      });
      closeDialog();
    },
    onError: () => toast.error(t('message.failedToCreateStatus')),
  });

  const updateMutation = useMutation({
    mutationFn: (data: StatusForm & { id: number }) =>
      api.patch(
        `/projects/${projectId}/project_ticket_statuses/${data.id}`,
        data,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['ticketStatuses', projectId],
      });
      closeDialog();
    },
    onError: () => toast.error(t('message.failedToUpdateStatus')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      api.delete(`/projects/${projectId}/project_ticket_statuses/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['ticketStatuses', projectId],
      }),
    onError: (error) => {
      const inUse =
        isAxiosError(error) && error.response?.data?.error === 'in_use';
      toast.error(
        t(
          inUse
            ? 'message.cannotDeleteStatusInUse'
            : 'message.failedToDeleteStatus',
        ),
      );
    },
  });

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (status: TicketStatus) => {
    setEditingId(status.id);
    setForm({
      title: status.title,
      is_done: status.is_done,
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId !== null) {
      updateMutation.mutate({ ...form, id: editingId });
    } else {
      createMutation.mutate(form);
    }
  };

  const inputClass =
    'h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div className="space-y-6">
      <SortableTable
        lead={t('settings.statusLead')}
        addLabel={t('action.addStatus')}
        emptyLabel={t('message.noStatusesYet')}
        columns={[t('status.title'), t('status.is_done')]}
        items={statuses}
        cells={(status) => (
          <>
            <td className="px-3 py-2">{status.title}</td>
            <td className="px-3 py-2">
              <input
                type="checkbox"
                checked={status.is_done}
                onChange={(e) =>
                  updateMutation.mutate({
                    id: status.id,
                    title: status.title,
                    is_done: e.target.checked,
                  })
                }
                aria-label={`${t('status.is_done')}: ${status.title}`}
                className="size-4 cursor-pointer rounded border-input accent-primary"
              />
            </td>
          </>
        )}
        reorderUrl={`/projects/${projectId}/project_ticket_statuses/reorder`}
        queryKey={['ticketStatuses', projectId]}
        onAdd={openNew}
        onEdit={openEdit}
        onDelete={(status) => deleteMutation.mutate(status.id)}
      />

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? t('action.edit') : t('action.addStatus')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="status-title" className="text-sm font-medium">
                {t('status.title')}
              </label>
              <input
                id="status-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                className={inputClass}
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="is_done"
                type="checkbox"
                checked={form.is_done}
                onChange={(e) =>
                  setForm({ ...form, is_done: e.target.checked })
                }
                className="h-4 w-4 rounded border-input"
              />
              <label htmlFor="is_done" className="text-sm font-medium">
                {t('status.is_done')}
              </label>
            </div>
            <DialogFooter>
              <button
                type="button"
                onClick={closeDialog}
                className="h-9 rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
              >
                {t('action.cancel')}
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="h-9 cursor-pointer rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {t('action.save')}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
