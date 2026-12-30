import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MarkdownEditor from '../editor/MarkdownEditor';

// キーボードが出ている間も、下の道具の列がその上に来るように、見えている範囲を追う
function useVisibleArea() {
  const read = () => ({
    top: window.visualViewport?.offsetTop ?? 0,
    height: window.visualViewport?.height ?? window.innerHeight,
  });
  const [area, setArea] = useState(read);
  // biome-ignore lint/correctness/useExhaustiveDependencies: 登録は開いたときだけ
  useEffect(() => {
    const update = () => setArea(read());
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
    };
  }, []);
  return area;
}

// スマホで説明を直すときは、画面全体を入力欄にする
export default function BodyEditScreen({
  value,
  onChange,
  onSave,
  onCancel,
  isSaving,
  notice,
}: {
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  isSaving: boolean;
  // ほかの人の変更とぶつかったときのお知らせ
  notice: ReactNode;
}) {
  const { t } = useTranslation();
  const area = useVisibleArea();
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSave();
      }}
      className="fixed inset-x-0 z-50 flex flex-col bg-background"
      style={area}
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b px-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-lg px-3"
        >
          {t('action.cancel')}
        </button>
        <span className="font-semibold">{t('action.editDescription')}</span>
        <button
          type="submit"
          disabled={isSaving}
          className="h-10 rounded-lg bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50"
        >
          {t('action.save')}
        </button>
      </div>
      {notice && (
        <div className="max-h-[45%] shrink-0 overflow-y-auto p-3">{notice}</div>
      )}
      <MarkdownEditor
        screen
        autoFocus
        placeholder={t('message.leaveADescription')}
        value={value}
        onChange={onChange}
      />
    </form>
  );
}
