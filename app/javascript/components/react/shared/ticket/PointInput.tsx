import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function PointInput({
  initialPoint,
  onSave,
}: {
  initialPoint: number | null;
  onSave: (point: number | null) => void;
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
    if (value !== initialPoint) onSave(value);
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
        className="h-[34px] w-full rounded-lg border border-border bg-background px-2 text-[0.9375rem] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
    </div>
  );
}
