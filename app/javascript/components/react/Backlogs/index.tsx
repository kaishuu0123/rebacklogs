import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  rectIntersection,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import { useProjectChannel } from '~/hooks/useProjectChannel';
import api from '~/lib/api';
import { type Access, AccessContext } from '../shared/access';
import { useDragSensors } from '../shared/dragSensors';
import { showRejected } from '../shared/RejectedNotice';
import SyncIndicator from '../shared/SyncIndicator';
import { SelectedTicketContext } from '../shared/selectedTicket';
import TicketPanel from '../shared/TicketPanel';
import { ConflictError, patchTicket } from '../shared/ticketUpdate';
import type { BacklogsData, Story } from '../shared/types';
import { type OpenTicket, useOpenTicket } from '../shared/useOpenTicket';
import ViewerBanner from '../shared/ViewerBanner';
import AddSprintButton from './AddSprintButton';
import BacklogsCard from './BacklogsCard';
import MoveTargets, { CHIP_PREFIX, sectionId } from './MoveTargets';
import NewButtons from './NewButtons';
import NewStoryRow from './NewStoryRow';
import { MoveContext } from './RowMenu';
import SprintCard from './SprintCard';

const queryClient = new QueryClient();

// データが届くまでの空の値は、同じものを使う。描くたびに作ると、
// これを見ている useEffect が毎回動いて、描き直しが止まらなくなる
const NO_SPRINTS: BacklogsData['sprints'] = [];
const NO_BACKLOG_STORIES: BacklogsData['storiesInBacklogs'] = [];

interface Props {
  projectId: string;
  projectTitle: string;
  isPublic: boolean;
  initialTicket?: OpenTicket | null;
  initialFull?: boolean;
  listPath?: string | null;
  access: Access;
}

export default function Backlogs(props: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AccessContext.Provider value={props.access}>
        <BacklogsInner {...props} />
      </AccessContext.Provider>
    </QueryClientProvider>
  );
}

type Layout = 'DEFAULT' | 'HORIZONTAL';
type LocalStory = Story & { localSprintId: number | null };

// 上の帯に指があれば帯を優先する。帯は小さく、重なりの大きさでは行に負ける
const collisionDetection: CollisionDetection = (args) => {
  const isChip = (id: unknown) => String(id).startsWith(CHIP_PREFIX);
  const chips = pointerWithin(args).filter(({ id }) => isChip(id));
  if (chips.length > 0) return chips;
  return rectIntersection({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      ({ id }) => !isChip(id),
    ),
  });
};

function BacklogsInner({
  projectId,
  projectTitle,
  isPublic,
  initialTicket,
  initialFull,
  listPath,
}: Props) {
  const { t } = useTranslation();
  const { lastReceivedAt, connectionStatus } = useProjectChannel(projectId);
  const qc = useQueryClient();
  const [searchKeyword, setSearchKeyword] = useState('');
  const [layout, setLayout] = useState<Layout>('DEFAULT');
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
  // 0 は追加していない。ボタンを押すたびに増やして、入力欄へ戻す
  const [newStory, setNewStory] = useState(0);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [localStories, setLocalStories] = useState<LocalStory[]>([]);
  const isMutating = useRef(false);
  const [resync, setResync] = useState(0);
  // 別の枠へ移した直後。枠の高さが変わって、元の枠に指が乗ったことになり、
  // 行ったり来たりが止まらなくなるのを防ぐ
  const justMoved = useRef(false);
  const holdAfterMove = () => {
    justMoved.current = true;
    requestAnimationFrame(() => {
      justMoved.current = false;
    });
  };

  const sensors = useDragSensors();
  const narrow = useIsNarrow();

  const { data } = useQuery<BacklogsData>({
    queryKey: ['sprints', projectId],
    queryFn: () =>
      api
        .get<BacklogsData>(`/projects/${projectId}/sprints`)
        .then((r) => r.data),
  });

  const sprints = data?.sprints ?? NO_SPRINTS;
  const storiesInBacklogs = data?.storiesInBacklogs ?? NO_BACKLOG_STORIES;

  // Sync local state from server (skip during active drag or pending mutation)
  // biome-ignore lint/correctness/useExhaustiveDependencies: resync はサーバーの並びに戻すための合図
  useEffect(() => {
    if (activeId || isMutating.current) return;
    setLocalStories([
      ...sprints.flatMap((s) =>
        s.stories.map((story) => ({ ...story, localSprintId: s.id })),
      ),
      ...storiesInBacklogs.map((story) => ({
        ...story,
        localSprintId: null,
      })),
    ]);
  }, [sprints, storiesInBacklogs, activeId, resync]);

  // Derive ordered stories per sprint/backlog from local state
  const localSprintsStories = (sprintId: number) =>
    localStories.filter((s) => s.localSprintId === sprintId);
  const localBacklogStories = localStories.filter(
    (s) => s.localSprintId === null,
  );

  const openStoryModal = (storyId: number) => {
    const story = localStories.find((s) => s.id === storyId);
    if (!story) return;
    openTicket({
      type: 'stories',
      id: storyId,
      number: story.ticket_number_with_ticket_prefix,
    });
  };

  const sectionOf = (sprintId: number | null) => ({
    id: sectionId(sprintId),
    // 上に固定した帯の下に出るようにする
    className: 'scroll-mt-28',
  });

  const openNewStory = () => setNewStory((n) => n + 1);
  const newStoryRow = newStory > 0 && (
    <NewStoryRow
      projectId={projectId}
      focusSignal={newStory}
      onClose={() => setNewStory(0)}
    />
  );

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || justMoved.current) return;

    const activeStoryId = Number(active.id);
    const overId = String(over.id);

    const activeIdx = localStories.findIndex((s) => s.id === activeStoryId);
    if (activeIdx === -1) return;

    if (overId.startsWith('sprint-')) {
      // Dropped over a container
      const sprintIdStr = overId.replace('sprint-', '');
      const targetSprintId =
        sprintIdStr === 'null' ? null : Number(sprintIdStr);

      if (localStories[activeIdx].localSprintId === targetSprintId) return;
      holdAfterMove();

      setLocalStories((prev) => {
        const next = [...prev];
        next[activeIdx] = { ...next[activeIdx], localSprintId: targetSprintId };
        return next;
      });
    } else {
      // Dropped over another story
      const overStoryId = Number(over.id);
      const overIdx = localStories.findIndex((s) => s.id === overStoryId);
      if (overIdx === -1 || activeIdx === overIdx) return;

      const targetSprintId = localStories[overIdx].localSprintId;
      if (localStories[activeIdx].localSprintId !== targetSprintId) {
        holdAfterMove();
      }

      setLocalStories((prev) => {
        const next = prev.map((s, i) =>
          i === activeIdx ? { ...s, localSprintId: targetSprintId } : s,
        );
        return arrayMove(next, activeIdx, overIdx);
      });
    }
  };

  // 指を離した場所から、入れる枠と位置を決める
  const dropPlace = (story: LocalStory, overId: string) => {
    const inSection = (sprintId: number | null) =>
      localStories.filter((s) => s.localSprintId === sprintId);
    const endOf = (sprintId: number | null) => ({
      sprintId,
      index: inSection(sprintId).filter((s) => s.id !== story.id).length,
    });
    const toSprintId = (value: string) =>
      value === 'null' ? null : Number(value);

    // 上の帯に落としたら、その先の一番後ろに入れる
    if (overId.startsWith(CHIP_PREFIX)) {
      return endOf(toSprintId(overId.slice(CHIP_PREFIX.length)));
    }
    // 移した直後は途中の移動を受け付けないので、枠がずれていたら合わせる
    const overStory = localStories.find((s) => s.id === Number(overId));
    if (overStory && overStory.localSprintId !== story.localSprintId) {
      const sprintId = overStory.localSprintId;
      return { sprintId, index: inSection(sprintId).indexOf(overStory) };
    }
    if (overId.startsWith('sprint-')) {
      const sprintId = toSprintId(overId.slice('sprint-'.length));
      if (sprintId !== story.localSprintId) return endOf(sprintId);
    }
    return {
      sprintId: story.localSprintId,
      index: inSection(story.localSprintId).indexOf(story),
    };
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    const storyId = Number(active.id);
    isMutating.current = true;
    setActiveId(null);
    setDragWidth(null);

    const story = localStories.find((s) => s.id === storyId);
    if (!story) {
      isMutating.current = false;
      return;
    }

    const { sprintId: targetSprintId, index: newIndex } = dropPlace(
      story,
      String(over?.id ?? ''),
    );

    // 元の場所に戻しただけなら、何も送らない
    const original = targetSprintId
      ? sprints.find((s) => s.id === targetSprintId)?.stories
      : storiesInBacklogs;
    if (original?.[newIndex]?.id === storyId) {
      isMutating.current = false;
      return;
    }

    await moveStory(
      story,
      { sprint_id: targetSprintId, row_order_position: newIndex },
      story.generation_number,
    );
    isMutating.current = false;
    // 反映されなかったときも、画面をサーバーの並びに戻す
    setResync((n) => n + 1);
  };

  const moveStory = async (
    story: LocalStory,
    move: { sprint_id: number | null; row_order_position: number },
    generation: number,
  ) => {
    try {
      await patchTicket<Story>(
        projectId,
        'stories',
        story.id,
        move,
        generation,
      );
    } catch (error) {
      if (error instanceof ConflictError) {
        const place =
          sprints.find((s) => s.id === move.sprint_id)?.title ??
          t('title.productBacklogs');
        showRejected(
          error.conflict,
          t('conflict.moveStory', {
            place,
            position: move.row_order_position + 1,
          }),
          (next) => moveStory(story, move, next),
        );
      } else {
        toast.error(t('message.failedToMoveStory'));
      }
    }
    await qc.invalidateQueries({ queryKey: ['sprints', projectId] });
  };

  // 行の「⋯」から移す。移した先の一番後ろに入れる
  const moveFromMenu = async (storyId: number, sprintId: number | null) => {
    const story = localStories.find((s) => s.id === storyId);
    if (!story) return;
    const position = localStories.filter(
      (s) => s.localSprintId === sprintId,
    ).length;
    await moveStory(
      story,
      { sprint_id: sprintId, row_order_position: position },
      story.generation_number,
    );
    setResync((n) => n + 1);
  };

  const activeStory = localStories.find((s) => s.id === activeId);

  // 番号の欄は画面の中でいちばん長いものに揃える(桁が違うと、件名の頭がずれる)
  const ticketNumberChars = Math.max(
    0,
    ...localStories.map((s) => s.ticket_number_with_ticket_prefix.length),
  );

  return (
    <SelectedTicketContext.Provider value={ticket?.id ?? null}>
      <MoveContext.Provider value={{ sprints, move: moveFromMenu }}>
        <div className="flex items-start">
          <div
            className={`min-w-0 flex-1 text-sm ${ticket && full ? 'hidden' : ''}`}
            style={
              { '--ticket-number-chars': ticketNumberChars } as CSSProperties
            }
          >
            <DndContext
              sensors={sensors}
              collisionDetection={collisionDetection}
              measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
              onDragStart={(e) => {
                setActiveId(Number(e.active.id));
                setDragWidth(e.active.rect.current.initial?.width ?? null);
              }}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background px-3 py-2 md:px-7 md:py-4">
                <div className="flex min-w-0 items-center gap-1.5 text-sm">
                  <span className="shrink-0 text-muted-foreground max-md:hidden">
                    {projectTitle}
                  </span>
                  <span className="text-muted-foreground/40 max-md:hidden">
                    /
                  </span>
                  <h1 className="truncate text-lg font-semibold">
                    {t('title.masterBacklogs')}
                  </h1>
                  {isPublic && (
                    <span className="ml-1 shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-xs text-blue-800">
                      {t('title.is_public')}
                    </span>
                  )}
                </div>
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                  <SyncIndicator
                    lastReceivedAt={lastReceivedAt}
                    connectionStatus={connectionStatus}
                  />
                  <input
                    type="text"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    placeholder={t('title.search')}
                    className="h-8 w-[150px] md:w-[190px] rounded-lg border border-border bg-background px-2.5 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <div className="flex h-8 overflow-hidden rounded-lg border border-input max-md:hidden">
                    {(['DEFAULT', 'HORIZONTAL'] as Layout[]).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLayout(l)}
                        className={`cursor-pointer px-2.5 text-[0.9375rem] ${
                          layout === l
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-background text-foreground hover:bg-accent'
                        }`}
                      >
                        {l === 'DEFAULT'
                          ? t('title.default')
                          : t('title.horizontal')}
                      </button>
                    ))}
                  </div>
                </div>
                {narrow && (
                  <MoveTargets sprints={sprints} dragging={activeId !== null} />
                )}
              </div>
              <ViewerBanner />
              <div className="space-y-4 px-3 md:space-y-5 md:px-6">
                {layout === 'HORIZONTAL' && !narrow ? (
                  <div className="flex gap-6 overflow-x-auto pb-4">
                    <div className="min-w-[380px]">
                      <BacklogsCard
                        stories={localBacklogStories}
                        projectId={projectId}
                        searchKeyword={searchKeyword}
                        onOpenStoryModal={openStoryModal}
                        onNewStory={openNewStory}
                        newStoryRow={newStoryRow}
                        activeId={activeId}
                      />
                    </div>
                    {sprints.map((sprint) => (
                      <div key={sprint.id} className="min-w-[380px]">
                        <SprintCard
                          sprint={{
                            ...sprint,
                            stories: localSprintsStories(sprint.id),
                          }}
                          projectId={projectId}
                          searchKeyword={searchKeyword}
                          onOpenStoryModal={openStoryModal}
                          activeId={activeId}
                        />
                      </div>
                    ))}
                    <div className="min-w-[380px] space-y-3">
                      {sprints.length === 0 && (
                        <div className="flex items-center justify-center gap-1 rounded-md border border-dashed bg-muted/20 p-6 text-muted-foreground">
                          <Info size={16} /> {t('message.sprintDoesNotExists')}
                        </div>
                      )}
                      <AddSprintButton projectId={projectId} />
                    </div>
                  </div>
                ) : (
                  <div className="@container">
                    <div className="grid grid-cols-1 items-start gap-3 @[35rem]:grid-cols-2">
                      <div className="space-y-3">
                        {sprints.length > 0 ? (
                          sprints.map((sprint) => (
                            <div key={sprint.id} {...sectionOf(sprint.id)}>
                              <SprintCard
                                sprint={{
                                  ...sprint,
                                  stories: localSprintsStories(sprint.id),
                                }}
                                projectId={projectId}
                                searchKeyword={searchKeyword}
                                onOpenStoryModal={openStoryModal}
                                activeId={activeId}
                              />
                            </div>
                          ))
                        ) : (
                          <div className="inline-flex items-center gap-1 rounded-md border border-dashed bg-muted/20 p-6 text-xs text-muted-foreground">
                            <Info size={16} />{' '}
                            {t('message.sprintDoesNotExists')}
                          </div>
                        )}
                        {/* カードの続きに見えないように、少し離す */}
                        <div className="pt-1">
                          <AddSprintButton projectId={projectId} />
                        </div>
                      </div>
                      <div {...sectionOf(null)}>
                        <BacklogsCard
                          stories={localBacklogStories}
                          projectId={projectId}
                          searchKeyword={searchKeyword}
                          onOpenStoryModal={openStoryModal}
                          onNewStory={openNewStory}
                          newStoryRow={newStoryRow}
                          activeId={activeId}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <DragOverlay dropAnimation={null}>
                  {activeStory && (
                    <div
                      style={{ width: dragWidth ?? undefined }}
                      className="flex items-center gap-2 rounded-md border-2 border-primary bg-white px-2 py-1.5 shadow-lg opacity-90 cursor-grabbing overflow-hidden"
                    >
                      <span className="shrink-0 rounded border border-border bg-background px-1 py-0.5 font-mono text-xs text-foreground">
                        {activeStory.ticket_number_with_ticket_prefix}
                      </span>
                      <span className="font-medium text-gray-900 truncate">
                        {activeStory.title}
                      </span>
                    </div>
                  )}
                </DragOverlay>
              </div>
            </DndContext>
            {narrow && (
              <NewButtons projectId={projectId} onNewStory={openNewStory} />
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
              backLabel={t('action.backToBacklog')}
              crumbs={[projectTitle, t('title.backlog')]}
              projectId={projectId}
              draftRef={draftRef}
              onSuccess={() =>
                qc.invalidateQueries({ queryKey: ['sprints', projectId] })
              }
            />
          )}
        </div>
      </MoveContext.Provider>
    </SelectedTicketContext.Provider>
  );
}
