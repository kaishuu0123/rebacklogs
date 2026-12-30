import { Paperclip } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

export default function AttachButton({
  onFiles,
  className,
}: {
  onFiles: (files: File[]) => void;
  className: string;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label={t('editor.attach')}
        title={t('editor.attach')}
        // 本文の入力位置を保つ
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => input.current?.click()}
        className={`inline-flex shrink-0 cursor-pointer items-center justify-center ${className}`}
      >
        <Paperclip size={16} />
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </>
  );
}
