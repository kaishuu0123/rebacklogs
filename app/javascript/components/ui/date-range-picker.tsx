import { format, parseISO } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import type { DateRange } from 'react-day-picker';
import { enUS, ja } from 'react-day-picker/locale';
import { useTranslation } from 'react-i18next';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import { cn } from '~/lib/utils';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

interface DateRangePickerProps {
  from: string | null; // YYYY-MM-DD
  to: string | null; // YYYY-MM-DD
  /** 下のボタンを押したときだけ呼ぶ */
  onChange: (from: string | null, to: string | null) => void;
  /** 決定ボタンの文言。押すとそのまま保存する場所では「保存」にする */
  confirmLabel?: string;
  /** 開くボタンを差し替える */
  trigger?: ReactElement;
  placeholder?: string;
  className?: string;
}

const toIso = (date: Date) => format(date, 'yyyy-MM-dd');
const show = (date: string) => format(parseISO(date), 'yyyy/MM/dd');

export function DateRangePicker({
  from,
  to,
  onChange,
  confirmLabel,
  trigger,
  placeholder = '–',
  className,
}: DateRangePickerProps) {
  const { t, i18n } = useTranslation();
  const narrow = useIsNarrow();
  const [open, setOpen] = useState(false);
  // 開いているあいだの選びかけ。閉じるだけなら捨てる
  const [draft, setDraft] = useState({ from, to });

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft({ from, to });
    setOpen(next);
  };

  // 1 回目で開始日、2 回目で終了日。そろったあとに押すと、選び直しになる
  const pick = (date: Date) => {
    const day = toIso(date);
    setDraft((current) =>
      !current.from || current.to || day < current.from
        ? { from: day, to: null }
        : { from: current.from, to: day },
    );
  };

  const selected: DateRange | undefined = draft.from
    ? {
        from: parseISO(draft.from),
        to: draft.to ? parseISO(draft.to) : undefined,
      }
    : undefined;

  const rangeLabel = (start: string | null, end: string | null) =>
    start ? `${show(start)} – ${end ? show(end) : ''}`.trimEnd() : placeholder;

  const confirm = () => {
    onChange(draft.from, draft.to);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className={cn(
              'flex h-8 items-center gap-2 rounded-md border border-input bg-background px-3 text-sm hover:bg-accent',
              !from && 'text-muted-foreground',
              className,
            )}
          >
            <CalendarIcon className="h-4 w-4 shrink-0 opacity-60" />
            <span>{rangeLabel(from, to)}</span>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="max-h-(--radix-popover-content-available-height) w-auto overflow-y-auto p-0"
        align="start"
      >
        <Calendar
          mode="range"
          selected={selected}
          onSelect={(_range, date) => pick(date)}
          defaultMonth={selected?.from}
          numberOfMonths={narrow ? 1 : 2}
          // となりの月の日は出さない(2 か月並べると、同じ日が 2 つ見える)
          showOutsideDays={false}
          locale={i18n.language.startsWith('ja') ? ja : enUS}
        />
        <div className="sticky bottom-0 space-y-2 border-t bg-popover p-2">
          <p className="text-center text-sm tabular-nums">
            {rangeLabel(draft.from, draft.to)}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDraft({ from: null, to: null })}
              disabled={!draft.from}
              className="mr-auto h-7 cursor-pointer rounded px-2 text-xs text-muted-foreground hover:bg-accent disabled:invisible"
            >
              {t('action.clearPeriod')}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-7 cursor-pointer rounded border border-input bg-background px-2 text-xs"
            >
              {t('action.cancel')}
            </button>
            <button
              type="button"
              onClick={confirm}
              className="h-7 cursor-pointer rounded bg-primary px-3 text-xs font-medium text-primary-foreground"
            >
              {confirmLabel ?? t('action.confirmPeriod')}
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
