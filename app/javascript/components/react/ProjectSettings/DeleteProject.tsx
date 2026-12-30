import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '~/components/ui/dialog';
import api from '~/lib/api';

interface Props {
  projectId: string;
  title: string;
}

export default function DeleteProject({ projectId, title }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      api.delete(`/projects/${projectId}`, { data: { confirm_title: typed } }),
    onSuccess: () => window.location.assign('/'),
    onError: () => toast.error(t('settings.deleteProject.failed')),
  });

  const danger =
    'h-9 cursor-pointer rounded-md border border-destructive px-4 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:cursor-default disabled:opacity-50';

  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-4">
      <div className="mr-auto min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium">
          {t('settings.deleteProject.title')}
        </p>
        <p className="text-sm text-muted-foreground">
          {t('settings.deleteProject.lead')}
        </p>
      </div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setTyped('');
        }}
      >
        <DialogTrigger className={danger}>
          {t('settings.deleteProject.title')}
        </DialogTrigger>
        <DialogContent hideCloseButton className="max-w-md">
          <DialogTitle className="leading-snug">
            {t('settings.deleteProject.confirmTitle', { name: title })}
          </DialogTitle>
          <DialogDescription>
            {t('settings.deleteProject.lead')}
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed === title) mutation.mutate();
            }}
          >
            <label className="block space-y-2 text-sm">
              <span className="block">
                {t('settings.deleteProject.typeName', { name: title })}
              </span>
              <input
                type="text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
              >
                {t('settings.deleteProject.cancel')}
              </button>
              <button
                type="submit"
                disabled={typed !== title || mutation.isPending}
                className={danger}
              >
                {t('settings.deleteProject.submit')}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
