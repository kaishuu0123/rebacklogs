import { Check, Pencil } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import { useAccess } from '../access';
import MarkdownEditor from '../editor/MarkdownEditor';
import MarkdownContent from '../MarkdownContent';
import { ConflictPanel, EditingNotice, type Who } from './ConflictViews';
import type { Ticket } from './types';
import type { FieldEdit } from './useFieldEdit';

export default function TicketView({
  ticket,
  parent,
  large = false,
  title,
  body,
  onSave,
  isSaving,
  latest,
}: {
  ticket: Ticket;
  parent?: ReactNode;
  large?: boolean;
  title: FieldEdit;
  body: FieldEdit;
  onSave: (field: 'title' | 'body', value: string) => void;
  isSaving: boolean;
  // いま届いている内容。isNewer は、そのバージョンのあとにほかの人の変更があるか
  latest: {
    isNewer: (generation: number) => boolean;
    values: Record<string, string>;
    who: Who;
  };
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const narrow = useIsNarrow();
  // 相手の変更を開いている欄
  const [seeing, setSeeing] = useState<'title' | 'body' | null>(null);
  const size = large ? 'text-2xl' : 'text-xl';

  const bodyFormRef = useRef<HTMLFormElement>(null);
  const editingBody = body.value !== null;
  useEffect(() => {
    if (narrow && editingBody) {
      bodyFormRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [narrow, editingBody]);

  // Esc は編集をやめる。パネルは閉じない
  const cancelOnEscape = (edit: FieldEdit) => (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    edit.cancel();
  };

  // 編集中の欄の上に出すもの。保存でぶつかったあとは差分、
  // その前に相手の変更が届いていれば、お知らせ
  const conflictAbove = (field: 'title' | 'body', edit: FieldEdit) => {
    if (edit.value === null) return null;
    const changedSince = (values: Record<string, string>) =>
      Object.keys(values)
        .filter((key) => key !== field && values[key] !== edit.base[key])
        .map((key) => ({
          attribute: key,
          before: edit.base[key],
          after: values[key],
        }));
    if (latest.isNewer(edit.generation)) {
      return (
        <EditingNotice
          open={seeing === field}
          onToggle={(open) => setSeeing(open ? field : null)}
          start={edit.start}
          theirs={latest.values[field]}
          who={latest.who}
          otherChanges={changedSince(latest.values)}
        />
      );
    }
    const { conflict } = edit;
    if (!conflict) return null;
    return (
      <ConflictPanel
        start={conflict.start}
        theirs={conflict.theirs}
        mine={edit.value}
        who={{ name: conflict.changed_by, at: conflict.changed_at }}
        otherChanges={(conflict.changes ?? []).filter(
          (c) => c.attribute !== field,
        )}
      />
    );
  };

  return (
    <div className="space-y-4 min-w-0">
      {title.value === null ? (
        <h2 className={`flex items-center font-semibold leading-snug ${size}`}>
          {/* 長い件名は折り返さず、横に送って読む */}
          <span className="kanban-scroll min-w-0 overflow-x-auto whitespace-nowrap">
            {ticket.title}
          </span>
          {canWrite && (
            <button
              type="button"
              onClick={title.begin}
              aria-label={t('action.editTitle')}
              title={t('action.editTitle')}
              className="-my-1.5 ml-0.5 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md align-middle text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Pencil size={14} />
            </button>
          )}
        </h2>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSave('title', title.value ?? '');
          }}
        >
          {conflictAbove('title', title)}
          <input
            // biome-ignore lint/a11y/noAutofocus: 鉛筆を押した先にフォーカスを移す
            autoFocus
            aria-label={t('ticket.title')}
            value={title.value}
            onChange={(e) => title.change(e.target.value)}
            onKeyDown={cancelOnEscape(title)}
            required
            className={`w-full rounded-md border border-input bg-background px-2 py-1 font-semibold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${size}`}
          />
          <EditButtons isSaving={isSaving} onCancel={title.cancel} />
        </form>
      )}
      {parent}
      <div className="space-y-1">
        <div className="flex items-center justify-between max-md:justify-start max-md:gap-2">
          <span className="text-xs text-muted-foreground">
            {t('title.description')}
          </span>
          {canWrite && body.value === null && ticket.body && (
            <button
              type="button"
              onClick={body.begin}
              className="-my-1.5 inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Pencil size={12} /> {t('action.editBody')}
            </button>
          )}
        </div>
        {body.value !== null ? (
          <form
            // スマホでは、キーボードが出ても欄が隠れないように上へ寄せる
            ref={bodyFormRef}
            className="scroll-mt-20 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              onSave('body', body.value ?? '');
            }}
            onKeyDown={cancelOnEscape(body)}
          >
            {conflictAbove('body', body)}
            <MarkdownEditor
              autoFocus
              placeholder={t('message.leaveADescription')}
              value={body.value}
              onChange={body.change}
              height={narrow ? 200 : 240}
            />
            <EditButtons isSaving={isSaving} onCancel={body.cancel} />
          </form>
        ) : ticket.body ? (
          <div className="break-words max-md:rounded-lg max-md:border max-md:p-3">
            <MarkdownContent content={ticket.body} />
          </div>
        ) : !canWrite ? (
          <p className="text-muted-foreground">{t('message.noDescription')}</p>
        ) : (
          <button
            type="button"
            onClick={body.begin}
            className="flex min-h-[72px] w-full cursor-pointer items-start rounded-lg border border-dashed border-muted-foreground/40 bg-muted/30 px-3 py-2.5 text-left text-muted-foreground hover:bg-muted/60"
          >
            {t('message.addDescription')}
          </button>
        )}
      </div>
    </div>
  );
}

function EditButtons({
  isSaving,
  onCancel,
}: {
  isSaving: boolean;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="h-8 cursor-pointer rounded-md border border-input px-3 font-medium hover:bg-accent"
      >
        {t('action.cancel')}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md bg-primary px-3 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        <Check size={14} /> {t('action.save')}
      </button>
    </div>
  );
}
