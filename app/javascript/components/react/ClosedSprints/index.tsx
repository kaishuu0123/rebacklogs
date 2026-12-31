import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '~/lib/api';
import { type Access, AccessContext } from '../shared/access';
import { categoryBadgeStyle } from '../shared/colorUtils';
import SprintHeader from '../shared/SprintHeader';
import {
  SelectedTicketContext,
  selectedRing,
  useIsSelectedTicket,
} from '../shared/selectedTicket';
import TicketPanel from '../shared/TicketPanel';
import { badgeHover } from '../shared/ticketBadge';
import type { Sprint, Story } from '../shared/types';
import { type OpenTicket, useOpenTicket } from '../shared/useOpenTicket';
import Pagination from './Pagination';
import Velocity, { type VelocityData } from './Velocity';

const queryClient = new QueryClient();

interface Result {
  sprints: Sprint[];
  total: number;
  page: number;
  per_page: number;
  velocity: VelocityData;
}

interface Props {
  projectId: string;
  projectTitle: string;
  projectPath: string;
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
  projectTitle,
  projectPath,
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

  // ページ送りはリンクで画面ごと読み直すので、URL は最初に一度だけ読む
  const [requestedPage] = useState(
    () => new URLSearchParams(window.location.search).get('page') ?? '1',
  );
  const { data } = useQuery<Result>({
    queryKey: ['closedSprints', projectId, requestedPage],
    queryFn: () =>
      api
        .get<Result>(`/projects/${projectId}/api/closed_sprints`, {
          params: { page: requestedPage },
        })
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
          className={`@container min-w-0 flex-1 px-7 mt-4 text-sm max-md:px-3 ${ticket && full ? 'hidden' : ''}`}
        >
          <div className="max-w-[55rem]">
            {/* スマホの画面名は、アプリのヘッダーに出す */}
            <div className="flex items-center gap-2 max-md:hidden">
              <a
                href={projectPath}
                className="text-muted-foreground hover:text-foreground"
              >
                {projectTitle}
              </a>
              <span className="text-muted-foreground/40">/</span>
              <h1 className="text-base font-semibold">
                {t('title.closedSprints')}
              </h1>
            </div>

            {data && data.total === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed px-4 py-8 text-center text-muted-foreground">
                <p>{t('message.noClosedSprints')}</p>
                <p className="mt-1 text-xs">{t('message.howToCloseSprint')}</p>
              </div>
            ) : (
              <div className="mt-4 space-y-4 max-md:mt-0">
                {data && data.velocity.average !== null && (
                  <Velocity {...data.velocity} />
                )}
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

            {data && data.total > data.per_page && (
              <Pagination
                page={data.page}
                perPage={data.per_page}
                total={data.total}
              />
            )}
          </div>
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

      <ul className="divide-y [&>li:last-child]:rounded-b-[3px]">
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
  const { t } = useTranslation();
  const catColor = story.project_ticket_category?.color ?? null;
  const isSelected = useIsSelectedTicket(story.id);

  return (
    <li
      aria-current={isSelected || undefined}
      className={`flex min-h-9 max-md:min-h-11 items-center gap-2 border-background py-1 md:py-1.5 pr-2.5 pl-3${isSelected ? ` ring-inset ${selectedRing}` : ''}`}
      style={{ backgroundColor: catColor ?? undefined }}
    >
      <button
        type="button"
        onClick={() => onOpen(story.id)}
        className={`shrink-0 cursor-pointer rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground ${badgeHover}`}
      >
        {story.ticket_number_with_ticket_prefix}
      </button>
      {story.project_ticket_category && (
        <span
          className="shrink-0 rounded-md px-1.5 py-px text-xs font-medium max-md:hidden"
          style={categoryBadgeStyle(catColor)}
        >
          {story.project_ticket_category.title}
        </span>
      )}
      <span className="flex-1 truncate text-sm font-medium">
        {story.is_done ? <s>{story.title}</s> : story.title}
      </span>
      <span
        className={`shrink-0 rounded-full border px-2 py-px text-xs text-muted-foreground ${
          story.is_done
            ? 'border-transparent bg-background/70'
            : 'border-dashed border-muted-foreground/40'
        }`}
      >
        {story.is_done ? t('title.storyDone') : t('title.storyNotDone')}
      </span>
      <span className="shrink-0 text-sm text-muted-foreground">
        {Number(story.point ?? 0).toFixed(1)} pt
      </span>
    </li>
  );
}
