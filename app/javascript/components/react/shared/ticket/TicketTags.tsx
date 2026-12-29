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
            className="flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 text-sm"
          >
            {name}
            {canWrite && (
              <button
                type="button"
                onClick={() => onRemove(name)}
                className="text-foreground hover:text-foreground"
              >
                ×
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
