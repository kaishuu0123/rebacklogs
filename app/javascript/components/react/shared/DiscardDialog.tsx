import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/dialog';
import { type DiscardRequest, onDiscardRequest } from './discard';

const button =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md border px-3.5 text-sm hover:bg-accent';

export default function DiscardDialog() {
  const { t } = useTranslation();
  const [request, setRequest] = useState<DiscardRequest | null>(null);

  useEffect(() => onDiscardRequest(setRequest), []);

  const answer = (discard: boolean) => {
    request?.resolve(discard);
    setRequest(null);
  };

  const copy = () => {
    navigator.clipboard.writeText(request?.text ?? '').then(
      () => toast.success(t('action.copiedToClipboard')),
      () => toast.error(t('action.cannotCopiedToClipboard')),
    );
  };

  return (
    <Dialog open={request !== null} onOpenChange={(o) => !o && answer(false)}>
      <DialogContent hideCloseButton className="max-w-[420px] gap-3.5 p-5">
        <DialogTitle className="text-base font-semibold">
          {t('message.discardTitle')}
        </DialogTitle>
        <DialogDescription className="text-sm leading-relaxed">
          {t('message.discardDescription')}
        </DialogDescription>
        <button type="button" onClick={copy} className={button}>
          <Copy size={16} /> {t('action.copyDraft')}
        </button>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => answer(false)}
            className={button}
          >
            {t('action.backToEdit')}
          </button>
          <button
            type="button"
            onClick={() => answer(true)}
            className={`${button} border-destructive/40 text-destructive`}
          >
            {t('action.discard')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
