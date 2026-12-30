import type { FormEvent, ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import MarkdownEditor from '../editor/MarkdownEditor';

// 新規作成の入力欄。既存のチケットは TicketView で項目ごとに直す
export default function TicketForm({
  form,
  setForm,
  titleRef,
  isCreating,
  onSubmit,
  onCancel,
  fields,
}: {
  form: { title: string; body: string };
  setForm: (form: { title: string; body: string }) => void;
  titleRef: RefObject<HTMLInputElement | null>;
  isCreating: boolean;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
  /** タイトルの下に入れる項目（担当者など） */
  fields?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid w-full gap-1.5">
        <Label htmlFor="ticket-title">{t('ticket.title')}</Label>
        <Input
          id="ticket-title"
          ref={titleRef}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder={t('ticket.titlePlaceholder')}
          required
        />
      </div>
      {fields}
      <div className="grid w-full gap-1.5">
        <Label>{t('ticket.body')}</Label>
        <MarkdownEditor
          placeholder={t('message.leaveADescription')}
          value={form.body}
          onChange={(body) => setForm({ ...form, body })}
        />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-8 cursor-pointer rounded-md border border-input px-3 text-sm font-medium text-foreground hover:bg-accent"
        >
          {t('action.cancel')}
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="h-8 cursor-pointer rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {t('action.create')}
        </button>
      </div>
    </form>
  );
}
