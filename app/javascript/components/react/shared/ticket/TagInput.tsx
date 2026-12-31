import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover';
import type { Tag } from '../types';

export default function TagInput({
  tagInput,
  setTagInput,
  availableTags,
  tags,
  onAdd,
}: {
  tagInput: string;
  setTagInput: (v: string) => void;
  availableTags: Tag[];
  tags: string[];
  onAdd: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const filtered = availableTags.filter(
    (tag) =>
      !tags.some((t) => t.toLowerCase() === tag.name.toLowerCase()) &&
      tag.name.toLowerCase().includes(tagInput.toLowerCase()),
  );
  const canCreate =
    tagInput.trim().length > 0 &&
    !availableTags.some(
      (tag) => tag.name.toLowerCase() === tagInput.trim().toLowerCase(),
    ) &&
    !tags.some((t) => t.toLowerCase() === tagInput.trim().toLowerCase());

  const handleSelect = (name: string) => {
    onAdd(name);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <input
          type="text"
          value={tagInput}
          onChange={(e) => {
            setTagInput(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const name = tagInput.trim();
              if (!name) return;
              handleSelect(name);
            }
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder={t('message.tagInput')}
          className="h-[34px] w-full rounded-lg border border-border bg-background px-2 text-[0.9375rem] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </PopoverTrigger>
      {(filtered.length > 0 || canCreate) && (
        <PopoverContent
          className="w-40 p-1"
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="space-y-0.5">
            {filtered.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(tag.name)}
                className="w-full rounded px-2 py-1 text-left text-sm hover:bg-accent"
              >
                {tag.name}
              </button>
            ))}
            {canCreate && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(tagInput.trim())}
                className="w-full rounded px-2 py-1 text-left text-sm text-foreground hover:bg-accent"
              >
                + {t('action.create')} &ldquo;{tagInput.trim()}&rdquo;
              </button>
            )}
          </div>
        </PopoverContent>
      )}
    </Popover>
  );
}
