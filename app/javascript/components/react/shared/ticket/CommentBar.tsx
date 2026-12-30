import { useContext, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import AttachButton from '../editor/AttachButton';
import { markdownFor, UploadContext } from '../editor/upload';

// スマホのコメント欄。画面の下に固定するので、1 行から始まる素の入力欄にする
export default function CommentBar({
  value,
  onChange,
  onSubmit,
  isPending,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const upload = useContext(UploadContext);
  // 送っている間に打った文字を消さないように、いまの値を持つ
  const latest = useRef(value);
  latest.current = value;

  const attach = async (files: File[]) => {
    for (const file of files) {
      const attachment = await upload?.(file);
      if (!attachment) continue;
      const before = latest.current;
      latest.current = `${before}${before && !before.endsWith('\n') ? '\n' : ''}${markdownFor(attachment)}\n`;
      onChange(latest.current);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="sticky bottom-0 z-10 mt-auto flex items-end gap-2 border-t bg-background px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
    >
      {upload && (
        <AttachButton
          onFiles={attach}
          className="size-11 rounded-lg border border-input"
        />
      )}
      <textarea
        rows={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={t('message.leaveAComment')}
        placeholder={t('message.leaveAComment')}
        // 16px より小さいと、iOS はフォーカスしたときに画面を拡大する
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2.5 text-base leading-snug focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <button
        type="submit"
        disabled={isPending || !value.trim()}
        className="h-11 shrink-0 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {t('action.send')}
      </button>
    </form>
  );
}
