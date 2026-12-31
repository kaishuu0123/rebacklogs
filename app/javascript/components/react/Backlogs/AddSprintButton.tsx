import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../shared/access';
import { useCreateSprint } from './useCreateSprint';

// スプリントの並びの終わりに置く。スマホは画面の下のボタンから足す
export default function AddSprintButton({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const createSprint = useCreateSprint(projectId);

  if (!canWrite) return null;
  return (
    <button
      type="button"
      onClick={() => createSprint.mutate()}
      disabled={createSprint.isPending}
      className="flex h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-primary bg-card font-medium text-primary hover:bg-primary/10 disabled:opacity-50 max-md:hidden"
    >
      <Plus size={16} /> {t('action.addSprint')}
    </button>
  );
}
