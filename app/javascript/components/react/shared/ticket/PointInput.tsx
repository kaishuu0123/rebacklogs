import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type { TicketType } from './types';

export default function PointInput({
  projectId,
  ticketId,
  ticketType,
  initialPoint,
  onSuccess,
}: {
  projectId: string;
  ticketId: number;
  ticketType: TicketType;
  initialPoint: number | null;
  onSuccess: () => void;
}) {
  const { t } = useTranslation();
  const [point, setPoint] = useState<string>(
    initialPoint !== null ? String(initialPoint) : '',
  );

  useEffect(() => {
    setPoint(initialPoint !== null ? String(initialPoint) : '');
  }, [initialPoint]);

  const updatePoint = () => {
    const value = point === '' ? null : Number(point);
    api
      .patch(`/projects/${projectId}/${ticketType}/${ticketId}`, {
        point: value,
      })
      .then(onSuccess)
      .catch(() => toast.error(t('message.failedToUpdatePoint')));
  };

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{t('ticket.point')}</p>
      <input
        type="number"
        value={point}
        onChange={(e) => setPoint(e.target.value)}
        onBlur={updatePoint}
        onKeyDown={(e) =>
          e.key === 'Enter' && (e.target as HTMLInputElement).blur()
        }
        step={0.5}
        placeholder="–"
        className="h-[34px] w-full rounded-lg border border-border bg-background px-2 text-[13px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
    </div>
  );
}
