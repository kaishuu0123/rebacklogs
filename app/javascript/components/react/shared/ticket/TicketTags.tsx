import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../access';
import type { Tag } from '../types';
import TagInput from './TagInput';

export default function TicketTags({
  tags,
  tagInput,
  setTagInput,
  availableTags,
  onAdd,
  onRemove,
}: {
  tags: string[];
  tagInput: string;
  setTagInput: (v: string) => void;
  availableTags: Tag[];
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{t('title.tag')}</p>
      <div className="flex flex-wrap gap-1">
        {tags.map((name) => (
          <span
            key={name}
            className="flex items-stretch overflow-hidden rounded-md border border-border bg-background font-mono text-xs"
          >
            <span className="px-1.5 py-0.5">{name}</span>
            {canWrite && (
              // 区切り線を入れて、タグの名前とは別の、押せる部分に見せる
              <button
                type="button"
                onClick={() => onRemove(name)}
                aria-label={t('action.removeTag', { name })}
                title={t('action.removeTag', { name })}
                className="flex w-6 cursor-pointer items-center justify-center border-l border-border text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <X size={12} aria-hidden />
              </button>
            )}
          </span>
        ))}
      </div>
      {canWrite && (
        <TagInput
          tagInput={tagInput}
          setTagInput={setTagInput}
          availableTags={availableTags}
          tags={tags}
          onAdd={onAdd}
        />
      )}
    </div>
  );
}
