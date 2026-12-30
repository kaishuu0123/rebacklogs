import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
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
import type { CustomField } from '../shared/types';
import SortableTable from './SortableTable';

type Row = CustomField & { used_count: number };
type Form = Pick<CustomField, 'title' | 'field_type' | 'options'>;

const emptyForm: Form = { title: '', field_type: 'text', options: [] };
const types = ['text', 'number', 'select', 'date'] as const;

const inputClass =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

export default function CustomFields({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = ['customFields', projectId];
  const url = `/projects/${projectId}/custom_fields`;
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [option, setOption] = useState('');

  const { data: fields = [] } = useQuery({
    queryKey,
    queryFn: () => api.get<Row[]>(url).then((r) => r.data),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const saveMutation = useMutation({
    mutationFn: (data: Form) =>
      editingId === null
        ? api.post(url, data)
        : api.patch(`${url}/${editingId}`, data),
    onSuccess: () => {
      refresh();
      setOpen(false);
    },
    onError: () => toast.error(t('settings.fields.failedToSave')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`${url}/${id}`),
    onSuccess: refresh,
    onError: () => toast.error(t('settings.fields.failedToDelete')),
  });

  const openForm = (field?: Row) => {
    setEditingId(field?.id ?? null);
    setForm(
      field
        ? {
            title: field.title,
            field_type: field.field_type,
            options: field.options,
          }
        : emptyForm,
    );
    setOption('');
    setOpen(true);
  };

  const addOption = () => {
    const value = option.trim();
    if (value && !form.options.includes(value)) {
      setForm({ ...form, options: [...form.options, value] });
    }
    setOption('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // 打ちかけの値も入れる
    const value = option.trim();
    const options =
      value && !form.options.includes(value)
        ? [...form.options, value]
        : form.options;
    saveMutation.mutate({ ...form, options });
  };

  const handleDelete = (field: Row) => {
    const message =
      field.used_count > 0
        ? t('settings.fields.confirmDeleteUsed', {
            name: field.title,
            count: field.used_count,
          })
        : t('settings.fields.confirmDelete', { name: field.title });
    if (confirm(message)) deleteMutation.mutate(field.id);
  };

  return (
    <div className="space-y-6">
      <SortableTable
        lead={t('settings.fields.lead')}
        addLabel={t('settings.fields.add')}
        emptyLabel={t('settings.fields.empty')}
        columns={[
          t('settings.fields.name'),
          t('settings.fields.type'),
          t('settings.fields.options'),
        ]}
        items={fields}
        cells={(field) => (
          <>
            <td className="px-3 py-2">{field.title}</td>
            <td className="whitespace-nowrap px-3 py-2">
              {t(`settings.fields.types.${field.field_type}`)}
            </td>
            <td className="px-3 py-2">
              {field.options.length > 0 ? (
                <span className="flex flex-wrap gap-1">
                  {field.options.map((value) => (
                    <span
                      key={value}
                      className="rounded-full border px-2 text-xs"
                    >
                      {value}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
          </>
        )}
        reorderUrl={`${url}/reorder`}
        queryKey={queryKey}
        onAdd={() => openForm()}
        onEdit={openForm}
        onDelete={handleDelete}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId === null ? t('settings.fields.add') : t('action.edit')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-2 text-sm font-medium">
              <span className="block">{t('settings.fields.name')}</span>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                maxLength={100}
                className={`${inputClass} font-normal`}
              />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              <span className="block">{t('settings.fields.type')}</span>
              <select
                value={form.field_type}
                disabled={editingId !== null}
                onChange={(e) =>
                  setForm({
                    ...form,
                    field_type: e.target.value as Form['field_type'],
                  })
                }
                className={`${inputClass} font-normal`}
              >
                {types.map((type) => (
                  <option key={type} value={type}>
                    {t(`settings.fields.types.${type}`)}
                  </option>
                ))}
              </select>
            </label>
            {form.field_type === 'select' && (
              <div className="space-y-2 text-sm">
                <p className="font-medium">{t('settings.fields.options')}</p>
                {form.options.length > 0 && (
                  <ul className="flex flex-wrap gap-1">
                    {form.options.map((value) => (
                      <li
                        key={value}
                        className="flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-2.5"
                      >
                        {value}
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              options: form.options.filter((o) => o !== value),
                            })
                          }
                          aria-label={`${t('action.delete')}: ${value}`}
                          className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-accent"
                        >
                          <X size={12} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <input
                  type="text"
                  value={option}
                  onChange={(e) => setOption(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    addOption();
                  }}
                  aria-label={t('settings.fields.options')}
                  placeholder={t('settings.fields.optionPlaceholder')}
                  required={form.options.length === 0}
                  className={inputClass}
                />
              </div>
            )}
            <DialogFooter>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 cursor-pointer rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
              >
                {t('action.cancel')}
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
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
