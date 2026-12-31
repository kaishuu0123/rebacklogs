import { Copy, Info, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { type DiffLine, lineDiff } from '../lineDiff';
import type { HistoryChange } from '../types';

export interface Who {
  name: string | null;
  at: string | null;
}

// 保存でぶつかったとき。相手の変更と自分の変更を並べる
export function ConflictPanel({
  start,
  theirs,
  mine,
  who,
  otherChanges,
}: {
  start: string;
  theirs: string;
  mine: string;
  who: Who;
  otherChanges: HistoryChange[];
}) {
  const { t } = useTranslation();
  return (
    <div className="@container space-y-3">
      <div
        role="alert"
        className="flex gap-2.5 rounded-lg bg-destructive/10 px-3 py-2.5 text-[0.9375rem] leading-relaxed"
      >
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-destructive" />
        <p>
          <strong className="font-semibold">{t('conflict.notSaved')}</strong>
          {t('conflict.moveLines')}
        </p>
      </div>
      {theirs !== start && (
        <div className="grid items-start gap-3 @lg:grid-cols-2">
          <DiffColumn
            title={t('conflict.theirs')}
            who={who}
            lines={lineDiff(start, theirs)}
            text={theirs}
            copyLabel={t('conflict.copyTheirs')}
          />
          <DiffColumn
            title={t('conflict.mine')}
            lines={lineDiff(start, mine)}
            text={mine}
            copyLabel={t('conflict.copyMine')}
          />
        </div>
      )}
      <OtherChanges changes={otherChanges} />
    </div>
  );
}

// 編集している最中に、相手の変更が届いたとき。知らせるだけで、画面は切り替えない
export function EditingNotice({
  open,
  onToggle,
  start,
  theirs,
  who,
  otherChanges,
}: {
  open: boolean;
  onToggle: (open: boolean) => void;
  start: string;
  theirs: string;
  who: Who;
  otherChanges: HistoryChange[];
}) {
  const { t } = useTranslation();
  if (!open) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-lg bg-primary/10 px-3 py-2 text-[0.9375rem]"
      >
        <Info size={16} className="shrink-0" />
        <span className="flex-1">{t('conflict.changedWhileEditing')}</span>
        <button
          type="button"
          onClick={() => onToggle(true)}
          className="h-[30px] shrink-0 cursor-pointer rounded-md border border-input bg-background px-2.5 hover:bg-accent"
        >
          {t('conflict.seeTheirs')}
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <DiffColumn
        title={t('conflict.theirs')}
        who={who}
        lines={lineDiff(start, theirs)}
        text={theirs}
        copyLabel={t('conflict.copyTheirs')}
        action={
          <button
            type="button"
            aria-label={t('conflict.closeTheirs')}
            onClick={() => onToggle(false)}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-accent"
          >
            <X size={16} />
          </button>
        }
      />
      <OtherChanges changes={otherChanges} />
    </div>
  );
}

const LINE_STYLES: Record<DiffLine['type'], [string, string]> = {
  same: ['text-muted-foreground', ''],
  removed: ['bg-red-100 text-red-800', '−'],
  added: ['bg-green-100 text-green-900', '＋'],
};

function DiffColumn({
  title,
  who,
  lines,
  text,
  copyLabel,
  action,
}: {
  title: string;
  who?: Who;
  lines: DiffLine[];
  text: string;
  copyLabel: string;
  action?: ReactNode;
}) {
  const { t, i18n } = useTranslation();

  const copy = () =>
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(t('action.copiedToClipboard')))
      .catch(() => toast.error(t('action.cannotCopiedToClipboard')));

  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-border">
      <div className="flex items-center gap-2 border-b border-border bg-muted/50 py-1.5 pr-1.5 pl-2.5">
        <h3 className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">
          {title}
          {who?.name && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {who.name}
              {who.at && ` · ${relativeTime(who.at, i18n.language)}`}
            </span>
          )}
        </h3>
        <button
          type="button"
          aria-label={copyLabel}
          onClick={copy}
          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-input bg-background px-2 text-xs hover:bg-accent"
        >
          <Copy size={14} /> {t('conflict.copyAll')}
        </button>
        {action}
      </div>
      <div className="max-h-60 overflow-y-auto py-1.5">
        {lines.map((line, index) => {
          const [style, mark] = LINE_STYLES[line.type];
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: 同じ行が何度も出る。並びは変わらない
              key={index}
              className={`flex gap-1.5 px-2 py-0.5 text-[0.9375rem] leading-relaxed ${style}`}
            >
              <span aria-hidden="true" className="w-3.5 shrink-0">
                {mark}
              </span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                {line.text}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function OtherChanges({ changes }: { changes: HistoryChange[] }) {
  const { t } = useTranslation();
  if (changes.length === 0) return null;
  return (
    <div className="space-y-1 text-[0.9375rem]">
      <p>{t('conflict.otherChanges')}</p>
      {changes.map((change) => (
        <p key={change.attribute} className="break-words">
          {t(`field.${change.attribute}`)}{' '}
          {change.attribute === 'body' ||
          change.attribute === 'sort_order' ? null : (
            <>
              <Pill>{change.before}</Pill> → <Pill>{change.after}</Pill>
            </>
          )}
        </p>
      ))}
    </div>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border bg-background px-2 py-px text-xs">
      {children ?? '-'}
    </span>
  );
}

function relativeTime(at: string, language: string) {
  const minutes = Math.round((new Date(at).getTime() - Date.now()) / 60000);
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  if (minutes > -60) return format.format(minutes, 'minute');
  if (minutes > -60 * 24)
    return format.format(Math.round(minutes / 60), 'hour');
  return format.format(Math.round(minutes / 60 / 24), 'day');
}
