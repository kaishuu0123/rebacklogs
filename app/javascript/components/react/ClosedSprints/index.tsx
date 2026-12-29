import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import api from '~/lib/api';
import { type Access, AccessContext } from '../shared/access';
import { categoryBadgeStyle } from '../shared/colorUtils';
import SprintHeader from '../shared/SprintHeader';
import {
  SelectedTicketContext,
  useIsSelectedTicket,
} from '../shared/selectedTicket';
import TicketPanel from '../shared/TicketPanel';
import type { BacklogsData, Sprint, Story } from '../shared/types';
import { type OpenTicket, useOpenTicket } from '../shared/useOpenTicket';

const queryClient = new QueryClient();

interface Props {
  projectId: string;
  initialTicket?: OpenTicket | null;
  initialFull?: boolean;
  listPath?: string | null;
  access: Access;
}

export default function ClosedSprints(props: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AccessContext.Provider value={props.access}>
        <ClosedSprintsInner {...props} />
      </AccessContext.Provider>
    </QueryClientProvider>
  );
}

function ClosedSprintsInner({
  projectId,
  initialTicket,
  initialFull,
  listPath,
}: Props) {
  const { t } = useTranslation();
  const {
    ticket,
    full,
    openTicket,
    closeTicket,
    expand,
    shrink,
    backToList,
    draftRef,
  } = useOpenTicket(initialTicket, { initialFull, listPath });

  const { data } = useQuery<BacklogsData>({
    queryKey: ['closedSprints', projectId],
    queryFn: () =>
      api
        .get<BacklogsData>(`/projects/${projectId}/api/closed_sprints`)
        .then((r) => r.data),
  });

  const sprints = data?.sprints ?? [];

  const openStoryModal = (storyId: number) => {
    const story = sprints
      .flatMap((s) => s.stories)
      .find((s) => s.id === storyId);
    if (!story) return;
    openTicket({
      type: 'stories',
      id: storyId,
      number: story.ticket_number_with_ticket_prefix,
    });
  };

  return (
    <SelectedTicketContext.Provider value={ticket?.id ?? null}>
      <div className="flex items-start">
        <div
          className={`@container min-w-0 flex-1 px-5 mt-3.5 text-sm ${ticket && full ? 'hidden' : ''}`}
        >
          {sprints.length === 0 ? (
            <div className="mx-auto mt-8 flex max-w-md items-center justify-center rounded-xl border border-dashed bg-muted/20 p-8 text-muted-foreground">
              {t('message.noClosedSprints')}
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 @[35rem]:grid-cols-2">
              {sprints.map((sprint) => (
                <ClosedSprintCard
                  key={sprint.id}
                  sprint={sprint}
                  projectId={projectId}
                  onOpenStory={openStoryModal}
                />
              ))}
            </div>
          )}
        </div>
        {ticket && (
          <TicketPanel
            ticket={ticket}
            onClose={closeTicket}
            onOpenTicket={openTicket}
            full={full}
            onExpand={expand}
            onShrink={shrink}
            onBack={backToList}
            backLabel={t('action.backToClosedSprints')}
            crumbs={[t('title.closedSprints')]}
            projectId={projectId}
            draftRef={draftRef}
          />
        )}
      </div>
    </SelectedTicketContext.Provider>
  );
}

function ClosedSprintCard({
  sprint,
  projectId,
  onOpenStory,
}: {
  sprint: Sprint;
  projectId: string;
  onOpenStory: (id: number) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return (
    <div className="rounded-md border bg-card shadow-card">
      <SprintHeader
        sprint={sprint}
        projectId={projectId}
        onChanged={() =>
          queryClient.invalidateQueries({
            queryKey: ['closedSprints', projectId],
          })
        }
      />

      <ul className="divide-y">
        {sprint.stories.map((story) => (
          <StoryRow key={story.id} story={story} onOpen={onOpenStory} />
        ))}
        {sprint.stories.length === 0 && (
          <li className="px-3 py-3 text-sm text-muted-foreground">
            {t('message.noStories')}
          </li>
        )}
      </ul>
    </div>
  );
}

function StoryRow({
  story,
  onOpen,
}: {
  story: Story;
  onOpen: (id: number) => void;
}) {
  const catColor = story.project_ticket_category?.color ?? null;
  const isSelected = useIsSelectedTicket(story.id);

  return (
    <li
      aria-current={isSelected || undefined}
      className={`flex min-h-9 items-center gap-2 border-background py-1 pr-2.5 pl-3${isSelected ? ' ring-2 ring-inset ring-primary' : ''}`}
      style={{ backgroundColor: catColor ?? undefined }}
    >
      <button
        type="button"
        onClick={() => onOpen(story.id)}
        className="shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground hover:bg-muted/50"
      >
        {story.ticket_number_with_ticket_prefix}
      </button>
      {story.project_ticket_category && (
        <span
          className="shrink-0 rounded-md px-1.5 py-px text-xs font-medium"
          style={categoryBadgeStyle(catColor)}
        >
          {story.project_ticket_category.title}
        </span>
      )}
      <span className="flex-1 truncate text-sm font-medium">
        {story.is_done ? <s>{story.title}</s> : story.title}
      </span>
      <span className="shrink-0 text-sm text-muted-foreground">
        {Number(story.point ?? 0).toFixed(1)} pt
      </span>
    </li>
  );
}
