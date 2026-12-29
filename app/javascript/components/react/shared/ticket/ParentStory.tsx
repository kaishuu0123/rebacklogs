import { useTranslation } from 'react-i18next';
import { categoryBadgeStyle } from '../colorUtils';
import type { Task } from '../types';

export default function ParentStory({
  story,
  onOpen,
}: {
  story: NonNullable<Task['story']>;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const category = story.project_ticket_category;
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0 text-muted-foreground">{t('title.story')}</span>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left hover:underline"
      >
        <span className="shrink-0 rounded border border-border bg-background px-1 font-mono">
          {story.ticket_number_with_ticket_prefix}
        </span>
        <span className="truncate" title={story.title}>
          {story.title}
        </span>
      </button>
      {category && (
        <span
          className="shrink-0 rounded px-1.5 py-0.5 font-medium"
          style={categoryBadgeStyle(category.color)}
        >
          {category.title}
        </span>
      )}
    </div>
  );
}
