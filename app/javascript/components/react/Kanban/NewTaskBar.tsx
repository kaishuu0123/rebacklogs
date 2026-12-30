import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useAccess } from '../shared/access';
import type { Story } from '../shared/types';

const buttonClass =
  'flex h-11 w-full items-center justify-center gap-1 rounded-lg border border-primary bg-background text-sm font-medium text-primary';

// スマホでは、Task の追加を画面の下に固定する。ストーリーが複数あれば、どれに足すかを選ぶ
export default function NewTaskBar({
  stories,
  onNewTask,
}: {
  stories: Story[];
  onNewTask: (storyId: number) => void;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  if (!canWrite || stories.length === 0) return null;

  const label = (
    <>
      <Plus size={16} /> {t('action.addTask')}
    </>
  );

  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t bg-background px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
      {stories.length === 1 ? (
        <button
          type="button"
          onClick={() => onNewTask(stories[0].id)}
          className={buttonClass}
        >
          {label}
        </button>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonClass}>
            {label}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            className="max-h-[50dvh] w-[calc(100vw-1.5rem)] overflow-y-auto"
          >
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              {t('action.chooseStory')}
            </DropdownMenuLabel>
            {stories.map((story) => (
              <DropdownMenuItem
                key={story.id}
                className="min-h-11 gap-2"
                onSelect={() => onNewTask(story.id)}
              >
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {story.ticket_number_with_ticket_prefix}
                </span>
                <span className="truncate">{story.title}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
