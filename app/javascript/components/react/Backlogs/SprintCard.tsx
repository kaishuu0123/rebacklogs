import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import SprintHeader from '../shared/SprintHeader';
import type { Sprint } from '../shared/types';
import StoryListItem from './StoryListItem';
import { ticketNumberStyle } from './ticketNumberStyle';

interface Props {
  sprint: Sprint;
  projectId: string;
  searchKeyword: string;
  onOpenStoryModal: (storyId: number) => void;
  activeId: number | null;
}

export default function SprintCard({
  sprint,
  projectId,
  searchKeyword,
  onOpenStoryModal,
  activeId,
}: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { setNodeRef } = useDroppable({ id: `sprint-${sprint.id}` });

  const filteredStories = searchKeyword
    ? sprint.stories.filter((s) => {
        const q = searchKeyword.toLowerCase();
        return (
          s.ticket_number_with_ticket_prefix.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          (s.tags ?? []).some((t) => t.name.toLowerCase().includes(q))
        );
      })
    : sprint.stories;

  return (
    <div
      className={`rounded-md border bg-card shadow-card text-sm ${sprint.closed ? 'opacity-70' : ''}`}
      style={ticketNumberStyle(sprint.stories)}
    >
      <SprintHeader
        sprint={sprint}
        projectId={projectId}
        onChanged={() =>
          queryClient.invalidateQueries({ queryKey: ['sprints', projectId] })
        }
      />

      <ul
        ref={setNodeRef}
        className={`divide-y [&>li:last-child]:rounded-b-[3px] [&>li:last-child]:border-b-0${filteredStories.length === 0 ? ' min-h-[48px]' : ''}`}
      >
        <SortableContext
          items={sprint.stories.map((s) => s.id)}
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
        {sprint.stories.length === 0 && (
          <li className="flex flex-col items-center justify-center gap-1 px-3 py-6 text-xs text-muted-foreground border-2 border-dashed border-muted m-2 rounded-md">
            <span>{t('message.storyDoesNotExistsInSprint')}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
