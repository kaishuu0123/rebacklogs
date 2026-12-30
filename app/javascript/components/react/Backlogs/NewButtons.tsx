import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../shared/access';
import { useCreateSprint } from './useCreateSprint';

const buttonClass =
  'flex h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-primary bg-background text-sm text-primary disabled:opacity-50';

// スマホでは、追加のボタンを画面の下に固定する
export default function NewButtons({
  projectId,
  onNewStory,
}: {
  projectId: string;
  onNewStory: () => void;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const createSprint = useCreateSprint(projectId);
  if (!canWrite) return null;

  return (
    <div className="sticky bottom-0 z-10 mt-4 flex gap-2 border-t bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button type="button" onClick={onNewStory} className={buttonClass}>
        <Plus size={16} /> {t('action.addStory')}
      </button>
      <button
        type="button"
        onClick={() => createSprint.mutate()}
        disabled={createSprint.isPending}
        className={buttonClass}
      >
        <Plus size={16} /> {t('action.addSprint')}
      </button>
    </div>
  );
}
