import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccess } from '../shared/access';
import type { Story } from '../shared/types';
import StoryListItem from './StoryListItem';
import { ticketNumberStyle } from './ticketNumberStyle';

interface Props {
  stories: Story[];
  projectId: string;
  searchKeyword: string;
  onOpenStoryModal: (storyId: number) => void;
  onNewStory: () => void;
  /** 追加中のストーリー。一覧の先頭に出す */
  newStoryRow: ReactNode;
  activeId: number | null;
}

export default function BacklogsCard({
  stories,
  projectId,
  searchKeyword,
  onOpenStoryModal,
  onNewStory,
  newStoryRow,
  activeId,
}: Props) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const { setNodeRef } = useDroppable({ id: 'sprint-null' });

  const filteredStories = searchKeyword
    ? stories.filter((s) => {
        const q = searchKeyword.toLowerCase();
        return (
          s.ticket_number_with_ticket_prefix.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          (s.tags ?? []).some((t) => t.name.toLowerCase().includes(q))
        );
      })
    : stories;

  return (
    <div
      className="rounded-md border bg-card shadow-card text-sm"
      style={ticketNumberStyle(stories)}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b py-2 pr-2 pl-3 md:py-[7px]">
        <h3 className="font-semibold">{t('title.productBacklogs')}</h3>
        {canWrite && (
          <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap max-md:hidden">
            <button
              type="button"
              onClick={onNewStory}
              className="inline-flex h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-primary px-2.5 text-[0.9375rem] text-primary hover:bg-primary/10"
            >
              <Plus size={14} /> {t('action.addStory')}
            </button>
          </div>
        )}
      </div>

      <ul
        ref={setNodeRef}
        className="divide-y [&>li:last-child]:rounded-b-[3px] [&>li:last-child]:border-b-0"
      >
        {newStoryRow}
        <SortableContext
          items={stories.map((s) => s.id)}
          strategy={verticalListSortingStrategy}
        >
          {filteredStories.map((story) => (
            <StoryListItem
              key={story.id}
              story={story}
              projectId={projectId}
              onOpenModal={onOpenStoryModal}
              isDraggingActive={activeId === story.id}
            />
          ))}
        </SortableContext>
        {stories.length === 0 && !newStoryRow && (
          <li className="flex flex-col items-center justify-center gap-1 px-3 py-6 text-xs text-muted-foreground border-2 border-dashed border-muted m-2 rounded-md">
            <span>{t('message.storyDoesNotExists')}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
