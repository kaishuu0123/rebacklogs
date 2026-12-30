import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { idealTextColor } from '../shared/colorUtils';
import ColorPicker from './ColorPicker';
import SortableTable from './SortableTable';

interface Category {
  id: number;
  title: string;
  color: string | null;
}

interface CategoryForm {
  title: string;
  color: string;
}

const emptyForm: CategoryForm = { title: '', color: '#e2e3e5' };

interface Props {
  projectId: string;
}

export default function TicketCategories({ projectId }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyForm);

  const { data: categories = [] } = useQuery({
    queryKey: ['ticketCategories', projectId],
    queryFn: () =>
      api
        .get<Category[]>(`/projects/${projectId}/project_ticket_categories`)
        .then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: CategoryForm) =>
      api.post(`/projects/${projectId}/project_ticket_categories`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['ticketCategories', projectId],
      });
      closeDialog();
    },
    onError: () => toast.error(t('message.failedToCreateCategory')),
  });

  const updateMutation = useMutation({
    mutationFn: (data: CategoryForm & { id: number }) =>
      api.patch(
        `/projects/${projectId}/project_ticket_categories/${data.id}`,
        data,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['ticketCategories', projectId],
      });
      closeDialog();
    },
    onError: () => toast.error(t('message.failedToUpdateCategory')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      api.delete(`/projects/${projectId}/project_ticket_categories/${id}`),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['ticketCategories', projectId],
      }),
    onError: () => toast.error(t('message.failedToDeleteCategory')),
  });

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = async (category: Category) => {
    setEditingId(category.id);
    setForm({
      title: category.title,
      color: category.color ?? '#e2e3e5',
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
        lead={t('settings.categoryLead')}
        addLabel={t('action.addCategory')}
        emptyLabel={t('message.noCategoriesYet')}
        columns={[
          t('category.title'),
          t('category.preview'),
          t('category.color'),
        ]}
        items={categories}
        cells={(cat) => (
          <>
            <td className="px-3 py-2">{cat.title}</td>
            <td className="px-3 py-2">
              <span
                className="rounded-md border px-1.5 py-0.5 text-xs"
                style={{
                  backgroundColor: cat.color ?? undefined,
                  color: idealTextColor(cat.color),
                }}
              >
                {cat.title}
              </span>
            </td>
            <td className="px-3 py-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block size-4 rounded-sm border border-input"
                  style={{ backgroundColor: cat.color ?? undefined }}
                />
                <span className="font-mono text-xs uppercase">{cat.color}</span>
              </div>
            </td>
          </>
        )}
        reorderUrl={`/projects/${projectId}/project_ticket_categories/reorder`}
        queryKey={['ticketCategories', projectId]}
        onAdd={openNew}
        onEdit={openEdit}
        onDelete={(cat) => deleteMutation.mutate(cat.id)}
      />

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? t('action.edit') : t('action.addCategory')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="cat-title" className="text-sm font-medium">
                {t('category.title')}
              </label>
              <input
                id="cat-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                className={inputClass}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="cat-color" className="text-sm font-medium">
                {t('category.color')}
              </label>
              <div
                className="mt-1 mb-2 rounded-md px-3 py-2 text-sm border border-input"
                style={{ backgroundColor: form.color }}
              >
                <span
                  style={{
                    color: idealTextColor(form.color),
                  }}
                >
                  Preview
                </span>
              </div>
              <ColorPicker
                value={form.color}
                onChange={(c) => setForm({ ...form, color: c })}
              />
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
