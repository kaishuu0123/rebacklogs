import Editor from '@monaco-editor/react';
import { Check } from 'lucide-react';
import type { FormEvent, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';

export default function TicketForm({
  form,
  setForm,
  titleRef,
  isNew,
  isCreating,
  onSubmit,
  onCancel,
}: {
  form: { title: string; body: string };
  setForm: (form: { title: string; body: string }) => void;
  titleRef: RefObject<HTMLInputElement | null>;
  isNew: boolean;
  isCreating: boolean;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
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
      <div className="grid w-full gap-1.5">
        <Label>{t('ticket.body')}</Label>
        <div className="relative rounded-md border border-input overflow-hidden focus-within:ring-1 focus-within:ring-ring pr-2">
          {!form.body && (
            <div className="pointer-events-none absolute left-[10px] top-2 text-sm text-muted-foreground z-10">
              {t('message.leaveADescription')}
            </div>
          )}
          <Editor
            height="240px"
            language="markdown"
            value={form.body}
            onChange={(v) => setForm({ ...form, body: v ?? '' })}
            options={{
              minimap: { enabled: false },
              lineNumbers: 'off',
              glyphMargin: false,
              folding: false,
              lineDecorationsWidth: 10,
              lineNumbersMinChars: 0,
              wordWrap: 'on',
              tabSize: 2,
              insertSpaces: true,
              scrollBeyondLastLine: false,
              renderLineHighlight: 'none',
              overviewRulerLanes: 0,
              scrollbar: {
                vertical: 'hidden',
                alwaysConsumeMouseWheel: false,
              },
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 13,
              lineHeight: 20,
              padding: { top: 8, bottom: 8 },
            }}
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        {isNew ? (
          <>
            <button
              type="button"
              onClick={onCancel}
              className="h-8 cursor-pointer rounded-md border border-input px-3 text-sm font-medium text-foreground hover:bg-accent hover:text-foreground"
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
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onCancel}
              className="h-8 cursor-pointer rounded-md border border-input px-3 text-sm font-medium text-foreground hover:bg-accent hover:text-foreground"
            >
              {t('action.cancel')}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 h-8 cursor-pointer rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Check size={14} /> {t('action.saveChanges')}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
