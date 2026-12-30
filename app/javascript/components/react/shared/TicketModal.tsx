import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog';
import TicketDetail from './ticket/TicketDetail';
import type { TicketType } from './ticket/types';

interface Props {
  open: boolean;
  onClose: () => void;
  projectId: string;
  ticketType: TicketType;
  storyId?: number | null; // for new task
  onSuccess?: () => void;
}

// 新規作成のモーダル。既存のチケットは TicketPanel で開く
export default function TicketModal({ open, onClose, ...props }: Props) {
  const { t } = useTranslation();
  const dirtyRef = useRef(false);
  const handleDraftChange = useCallback((draft: string | null) => {
    dirtyRef.current = draft !== null;
  }, []);

  const handleClose = () => {
    if (dirtyRef.current && !window.confirm(t('message.confirmDiscardChanges')))
      return;
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent
        hideCloseButton
        className="max-w-4xl max-h-[90dvh] overflow-y-auto max-md:w-[calc(100vw-1rem)] max-md:rounded-lg max-md:p-4"
      >
        <DialogTitle className="text-lg font-semibold">
          {props.ticketType === 'stories'
            ? t('title.newStory')
            : t('title.newTask')}
        </DialogTitle>

        <TicketDetail
          {...props}
          ticketId={null}
          onClose={onClose}
          onDraftChange={handleDraftChange}
        />
      </DialogContent>
    </Dialog>
  );
}
