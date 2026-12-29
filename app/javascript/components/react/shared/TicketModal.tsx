import { X } from 'lucide-react';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '~/components/ui/dialog';
import TicketDetail, { type TicketDetailProps } from './ticket/TicketDetail';

export default function TicketModal(
  props: TicketDetailProps & {
    // ブラウザの戻るで閉じるときにも確認できるよう、呼び出し側と共有する
    dirtyRef?: { current: boolean };
  },
) {
  const { open, onClose, ticketType, ticketId } = props;
  const { t } = useTranslation();
  const isNew = ticketId === null;
  const ownDirtyRef = useRef(false);
  const dirtyRef = props.dirtyRef ?? ownDirtyRef;
  const handleDirtyChange = useCallback(
    (dirty: boolean) => {
      dirtyRef.current = dirty;
    },
    [dirtyRef],
  );

  const handleClose = () => {
    if (dirtyRef.current && !window.confirm(t('message.confirmDiscardChanges')))
      return;
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent
        hideCloseButton
        className="max-w-4xl max-h-[90vh] overflow-y-auto"
      >
        <DialogTitle className={isNew ? 'text-lg font-semibold' : 'sr-only'}>
          {isNew
            ? ticketType === 'stories'
              ? t('title.newStory')
              : t('title.newTask')
            : ticketType === 'stories'
              ? t('title.story')
              : t('title.task')}
        </DialogTitle>

        <TicketDetail
          {...props}
          onDirtyChange={handleDirtyChange}
          closeButton={
            <DialogClose className="h-6 w-6 cursor-pointer rounded-sm opacity-70 hover:opacity-100 flex items-center justify-center">
              <X size={16} />
            </DialogClose>
          }
        />
      </DialogContent>
    </Dialog>
  );
}
