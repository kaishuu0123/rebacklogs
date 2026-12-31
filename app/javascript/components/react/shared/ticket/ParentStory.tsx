import { useTranslation } from 'react-i18next';
import { categoryBadgeStyle } from '../colorUtils';
import { badgeGroupHover } from '../ticketBadge';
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
    <div className="-mt-2 flex min-w-0 items-center gap-2 text-[0.9375rem] text-muted-foreground">
      <span className="shrink-0 text-xs">{t('title.story')}</span>
      <button
        type="button"
        onClick={onOpen}
        className="group/ticket flex min-w-0 cursor-pointer items-center gap-2 text-left hover:underline"
      >
        <span
          className={`shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground ${badgeGroupHover}`}
        >
          {story.ticket_number_with_ticket_prefix}
        </span>
        <span className="truncate" title={story.title}>
          {story.title}
        </span>
      </button>
      {category && (
        <span
          className="shrink-0 rounded-md px-1.5 py-px text-xs font-medium"
          style={categoryBadgeStyle(category.color)}
        >
          {category.title}
        </span>
      )}
    </div>
  );
}
