import { Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccess } from './access';

export default function ViewerBanner() {
  const { t } = useTranslation();
  const { canWrite, archived } = useAccess();
  if (canWrite || archived) return null;

  return (
    <p className="mx-5 mb-3 flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-[0.9375rem] text-muted-foreground">
      <Eye size={14} aria-hidden="true" /> {t('message.readOnly')}
    </p>
  );
}
