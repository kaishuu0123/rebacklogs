import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import ProjectCleanup from './ProjectCleanup';

interface Project {
  id: number;
  title: string;
  body: string | null;
  ticket_prefix: string | null;
  is_public: boolean;
  image: string | null;
  is_image_attached: boolean;
}

interface Props {
  projectId: string;
  archived: boolean;
}

export default function GeneralSettings({ projectId, archived }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: '',
    body: '',
    ticket_prefix: '',
    is_public: false,
  });
  const [file, setFile] = useState<File | null>(null);

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () =>
      api.get<Project>(`/projects/${projectId}`).then((r) => r.data),
  });

  useEffect(() => {
    if (project) {
      setForm({
        title: project.title,
        body: project.body ?? '',
        ticket_prefix: project.ticket_prefix ?? '',
        is_public: project.is_public,
      });
    }
  }, [project]);

  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const updateMutation = useMutation({
    mutationFn: async (data: typeof form) => {
      await api.patch(`/projects/${projectId}`, { project: data });
      if (!file) return;
      const formData = new FormData();
      formData.append('project[image]', file);
      await api.patch(`/projects/${projectId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      toast.success(t('message.updateProjectSettingsSuccess'));
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
    },
    // アイコンを断られたときは、サーバーが理由を返す
    onError: (error) =>
      toast.error(
        (isAxiosError(error) && error.response?.data?.base?.[0]) ||
          t('message.failedToUpdateProjectSettings'),
      ),
  });

  const deleteImageMutation = useMutation({
    mutationFn: () => api.delete(`/projects/${projectId}/delete_image`),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['project', projectId] }),
    onError: () => toast.error(t('message.failedToDeleteImage')),
  });

  const inputClass =
    'h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  const image = preview ?? project?.image;

  return (
    <div className="max-w-[47.5rem] space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate(form);
        }}
        className="sp-flat rounded-md border bg-card p-5 shadow-card"
      >
        <fieldset
          disabled={archived}
          className="min-w-0 space-y-4 disabled:opacity-60"
        >
          <div className="flex items-center gap-3.5">
            {image && (
              <img
                src={image}
                width={56}
                height={56}
                className="size-14 shrink-0 rounded-md object-cover"
                alt=""
              />
            )}
            <div className="space-y-1.5">
              <p className="text-sm font-medium">
                {t('settings.general.projectImage')}
              </p>
              <div className="flex gap-2">
                <label className="inline-flex h-8 cursor-pointer items-center rounded-md border border-input px-3.5 text-sm font-medium hover:bg-accent focus-within:ring-2 focus-within:ring-ring">
                  {t('settings.general.chooseImage')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
                {(file || project?.is_image_attached) && (
                  <button
                    type="button"
                    onClick={() =>
                      file ? setFile(null) : deleteImageMutation.mutate()
                    }
                    disabled={deleteImageMutation.isPending}
                    className="h-8 cursor-pointer rounded-md px-3 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50"
                  >
                    {t('settings.general.removeImage')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="project-title"
              className="block text-sm font-medium"
            >
              {t('settings.general.title')}
            </label>
            <input
              id="project-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="project-body" className="block text-sm font-medium">
              {t('settings.general.description')}
            </label>
            <textarea
              id="project-body"
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              rows={4}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="ticket-prefix"
              className="block text-sm font-medium"
            >
              {t('settings.general.ticketPrefix')}
            </label>
            <input
              id="ticket-prefix"
              type="text"
              value={form.ticket_prefix}
              onChange={(e) =>
                setForm({ ...form, ticket_prefix: e.target.value })
              }
              required
              aria-describedby="ticket-prefix-help"
              className={`${inputClass} max-w-36`}
            />
            <p
              id="ticket-prefix-help"
              className="text-xs text-muted-foreground"
            >
              {t('settings.general.ticketPrefixHelp', {
                prefix: form.ticket_prefix,
              })}
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <input
              id="is_public"
              type="checkbox"
              checked={form.is_public}
              onChange={(e) =>
                setForm({ ...form, is_public: e.target.checked })
              }
              aria-describedby="is_public-help"
              className="mt-0.5 size-4 shrink-0 rounded border-input"
            />
            <div className="space-y-1">
              <label htmlFor="is_public" className="block text-sm font-medium">
                {t('settings.general.isPublic')}
              </label>
              <p id="is_public-help" className="text-xs text-muted-foreground">
                {t('settings.general.isPublicHelp')}
              </p>
            </div>
          </div>

          <div className="sp-bottom-bar flex justify-end">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="h-9 cursor-pointer rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {t('action.save')}
            </button>
          </div>
        </fieldset>
      </form>

      {project && (
        <ProjectCleanup
          projectId={projectId}
          title={project.title}
          archived={archived}
        />
      )}
    </div>
  );
}
