import { Check, Pencil } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import MarkdownEditor from '../editor/MarkdownEditor';
import MarkdownContent from '../MarkdownContent';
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
}: {
  ticket: Ticket;
  parent?: ReactNode;
  large?: boolean;
  title: FieldEdit;
  body: FieldEdit;
  onSave: (field: 'title' | 'body', value: string) => void;
  isSaving: boolean;
}) {
  const { t } = useTranslation();
  const size = large ? 'text-2xl' : 'text-xl';

  // Esc は編集をやめる。パネルは閉じない
  const cancelOnEscape = (edit: FieldEdit) => (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    edit.cancel();
  };

  return (
    <div className="space-y-4 min-w-0">
      {title.value === null ? (
        <h2 className={`font-semibold leading-snug break-words ${size}`}>
          {ticket.title}
          <button
            type="button"
            onClick={title.begin}
            aria-label={t('action.editTitle')}
            title={t('action.editTitle')}
            className="-my-1.5 ml-0.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md align-middle text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Pencil size={14} />
          </button>
        </h2>
      ) : (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSave('title', title.value ?? '');
          }}
        >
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
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {t('title.description')}
          </span>
          {body.value === null && ticket.body && (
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
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              onSave('body', body.value ?? '');
            }}
            onKeyDown={cancelOnEscape(body)}
          >
            <MarkdownEditor
              autoFocus
              placeholder={t('message.leaveADescription')}
              value={body.value}
              onChange={body.change}
            />
            <EditButtons isSaving={isSaving} onCancel={body.cancel} />
          </form>
        ) : ticket.body ? (
          <div className="break-words">
            <MarkdownContent content={ticket.body} />
          </div>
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
