import {
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  useDroppable,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import { useProjectChannel } from '~/hooks/useProjectChannel';
import api from '~/lib/api';
import { type Access, AccessContext, useAccess } from '../shared/access';
import { categoryBadgeStyle } from '../shared/colorUtils';
import { useDragSensors } from '../shared/dragSensors';
import { showRejected } from '../shared/RejectedNotice';
import SprintEditDialog from '../shared/SprintEditDialog';
import SprintMenu from '../shared/SprintMenu';
import SyncIndicator from '../shared/SyncIndicator';
import {
  SelectedTicketContext,
  selectedRing,
  useIsSelectedTicket,
} from '../shared/selectedTicket';
import { formatSprintPeriod } from '../shared/sprintPeriod';
import TicketModal from '../shared/TicketModal';
import TicketPanel from '../shared/TicketPanel';
import { badgeGroupHover } from '../shared/ticketBadge';
import { ConflictError, patchTicket } from '../shared/ticketUpdate';
import type { Story, Task, TicketStatus, User } from '../shared/types';
import { type OpenTicket, useOpenTicket } from '../shared/useOpenTicket';
import ViewerBanner from '../shared/ViewerBanner';
import NewTaskBar from './NewTaskBar';
import TaskCard, { TaskCardBody } from './TaskCard';

const queryClient = new QueryClient();

// ステータスの列の最小の幅(px)。列がこれより細くなるときは横に送る
const MIN_COLUMN_WIDTH = 220;

// データが届くまでの空の値は、同じものを使う。描くたびに作ると、
// これを見ている useEffect が毎回動いて、描き直しが止まらなくなる
const NO_STORIES: Story[] = [];

interface TaskMove {
  taskId: number;
  storyId: number;
  statusId: number | null;
  newIndex: number;
  generation: number;
}

interface Props {
  projectId: string;
  projectTitle: string;
  sprintId: string;
  sprintTitle: string;
  startDatetime: string | null;
  endDatetime: string | null;
  closed: boolean;
  isPublic: boolean;
  initialTicket?: OpenTicket | null;
  initialFull?: boolean;
  listPath?: string | null;
  access: Access;
}

export default function Kanban(props: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AccessContext.Provider value={props.access}>
        <KanbanInner {...props} />
      </AccessContext.Provider>
    </QueryClientProvider>
  );
}

function KanbanInner({
  projectId,
  projectTitle,
  sprintId,
  sprintTitle,
  startDatetime,
  endDatetime,
  closed,
  isPublic,
  initialTicket,
  initialFull,
  listPath,
}: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { lastReceivedAt, connectionStatus } = useProjectChannel(projectId);
  const [searchKeyword, setSearchKeyword] = useState('');
  // スマホでは、「⋯」で選んだときだけ検索の欄を出す
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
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
  const [editRequest, setEditRequest] = useState({ id: 0, count: 0 });
  const [newTaskStoryId, setNewTaskStoryId] = useState<number | null>(null);
  const [activeTaskId, setActiveTaskId] = useState<number | null>(null);
  const [localStories, setLocalStories] = useState<Story[]>([]);
  const mutatingCount = useRef(0);
  const [isMutating, setIsMutating] = useState(false);
  const [sprint, setSprint] = useState({
    id: Number(sprintId),
    title: sprintTitle,
    start_datetime: startDatetime,
    end_datetime: endDatetime,
    closed,
  });
  const [sprintEditOpen, setSprintEditOpen] = useState(false);

  const sensors = useDragSensors();
  const narrow = useIsNarrow();
  // スマホで、いま左端に見えている列
  const [column, setColumn] = useState(0);

  const { data: stories = NO_STORIES, isSuccess: storiesLoaded } = useQuery<
    Story[]
  >({
    queryKey: ['kanban', projectId, sprintId],
    queryFn: () =>
      api
        .get<Story[]>(`/projects/${projectId}/sprints/${sprintId}/kanban/api`)
        .then((r) => r.data),
  });

  const { data: statuses = [] } = useQuery<TicketStatus[]>({
    queryKey: ['ticketStatuses', projectId],
    queryFn: () =>
      api
        .get<TicketStatus[]>(`/projects/${projectId}/project_ticket_statuses`)
        .then((r) => r.data),
  });

  const { data: assignees = [] } = useQuery<User[]>({
    queryKey: ['assignees', projectId],
    queryFn: () =>
      api.get<User[]>(`/projects/${projectId}/users`).then((r) => r.data),
  });

  const describeMove = (move: TaskMove) =>
    t('conflict.moveTask', {
      story: stories.find((s) => s.id === move.storyId)
        ?.ticket_number_with_ticket_prefix,
      status: statuses.find((s) => s.id === move.statusId)?.title ?? '-',
      position: move.newIndex + 1,
    });

  const updateTaskMutation = useMutation({
    mutationFn: (data: TaskMove) =>
      patchTicket<Task>(
        projectId,
        'tasks',
        data.taskId,
        {
          story_id: data.storyId,
          project_ticket_status_id: data.statusId,
          row_order_position: data.newIndex,
        },
        data.generation,
      ),
    onMutate: () => {
      mutatingCount.current += 1;
      setIsMutating(true);
    },
    onSuccess: async () => {
      try {
        await qc.invalidateQueries({
          queryKey: ['kanban', projectId, sprintId],
        });
      } finally {
        mutatingCount.current -= 1;
        if (mutatingCount.current === 0) setIsMutating(false);
      }
    },
    onError: async (error, move) => {
      if (error instanceof ConflictError) {
        showRejected(error.conflict, describeMove(move), (generation) =>
          updateTaskMutation.mutate({ ...move, generation }),
        );
        // 読み直してから戻さないと、古い並びが一瞬出る
        await qc.invalidateQueries({
          queryKey: ['kanban', projectId, sprintId],
        });
      } else {
        toast.error(t('message.failedToMoveTask'));
      }
      mutatingCount.current -= 1;
      if (mutatingCount.current === 0) setIsMutating(false);
    },
  });

  useEffect(() => {
    if (activeTaskId === null && !isMutating) setLocalStories(stories);
  }, [stories, activeTaskId, isMutating]);

  const filteredStories = searchKeyword
    ? localStories.filter((story) => {
        const q = searchKeyword.toLowerCase();
        return (
          story.ticket_number_with_ticket_prefix.toLowerCase().includes(q) ||
          story.title.toLowerCase().includes(q) ||
          (story.tags ?? []).some((t) => t.name.toLowerCase().includes(q)) ||
          (story.tasks ?? []).some(
            (task) =>
              task.ticket_number_with_ticket_prefix.toLowerCase().includes(q) ||
              task.title.toLowerCase().includes(q) ||
              (task.assignee?.username.toLowerCase().includes(q) ?? false),
          )
        );
      })
    : localStories;

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = Number(active.id);
    const overId = String(over.id);

    setLocalStories((prev) => {
      // Find source task and its story
      let sourceStoryId = -1;
      let sourceTask: Task | undefined;
      let sourceStatusId: number | null = null;
      for (const story of prev) {
        const task = (story.tasks ?? []).find((t) => t.id === activeId);
        if (task) {
          sourceStoryId = story.id;
          sourceTask = task;
          sourceStatusId = task.project_ticket_status_id;
          break;
        }
      }
      if (!sourceTask) return prev;

      let targetStoryId: number;
      let targetStatusId: number | null;
      let insertIndex: number;

      if (overId.startsWith('droppable-')) {
        const parts = overId.replace('droppable-', '').split('-');
        targetStoryId = Number(parts[0]);
        targetStatusId = parts[1] === 'null' ? null : Number(parts[1]);
        const targetStory = prev.find((s) => s.id === targetStoryId);
        insertIndex = (targetStory?.tasks ?? []).filter(
          (t) =>
            t.project_ticket_status_id === targetStatusId && t.id !== activeId,
        ).length;
      } else {
        const overTaskId = Number(overId);
        if (overTaskId === activeId) return prev;
        let targetStory: Story | undefined;
        let overTask: Task | undefined;
        for (const story of prev) {
          const task = (story.tasks ?? []).find((t) => t.id === overTaskId);
          if (task) {
            targetStory = story;
            overTask = task;
            break;
          }
        }
        if (!targetStory || !overTask) return prev;
        targetStoryId = targetStory.id;
        targetStatusId = overTask.project_ticket_status_id;
        // Same container — use arrayMove
        if (
          sourceStoryId === targetStoryId &&
          sourceStatusId === targetStatusId
        ) {
          const cellTasks = (targetStory.tasks ?? []).filter(
            (t) => t.project_ticket_status_id === targetStatusId,
          );
          const oldIdx = cellTasks.findIndex((t) => t.id === activeId);
          const newIdx = cellTasks.findIndex((t) => t.id === overTaskId);
          if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return prev;
          const reordered = arrayMove(cellTasks, oldIdx, newIdx);
          const otherTasks = (targetStory.tasks ?? []).filter(
            (t) => t.project_ticket_status_id !== targetStatusId,
          );
          return prev.map((s) =>
            s.id === targetStoryId
              ? { ...s, tasks: [...otherTasks, ...reordered] }
              : s,
          );
        }
        const tasksInCell = (targetStory.tasks ?? []).filter(
          (t) =>
            t.project_ticket_status_id === targetStatusId && t.id !== activeId,
        );
        insertIndex = tasksInCell.findIndex((t) => t.id === overTaskId);
        if (insertIndex === -1) insertIndex = tasksInCell.length;
      }

      // Same container — no move needed (droppable case)
      if (sourceStoryId === targetStoryId && sourceStatusId === targetStatusId)
        return prev;

      const movedTask = {
        ...sourceTask,
        project_ticket_status_id: targetStatusId,
        story_id: targetStoryId,
      };

      return prev.map((story) => {
        if (story.id === sourceStoryId && story.id === targetStoryId) {
          // Same story, cross-status
          const without = (story.tasks ?? []).filter((t) => t.id !== activeId);
          const inTarget = without.filter(
            (t) => t.project_ticket_status_id === targetStatusId,
          );
          const others = without.filter(
            (t) => t.project_ticket_status_id !== targetStatusId,
          );
          inTarget.splice(insertIndex, 0, movedTask);
          return { ...story, tasks: [...others, ...inTarget] };
        }
        if (story.id === sourceStoryId) {
          return {
            ...story,
            tasks: (story.tasks ?? []).filter((t) => t.id !== activeId),
          };
        }
        if (story.id === targetStoryId) {
          const without = (story.tasks ?? []).filter((t) => t.id !== activeId);
          const inTarget = without.filter(
            (t) => t.project_ticket_status_id === targetStatusId,
          );
          const others = without.filter(
            (t) => t.project_ticket_status_id !== targetStatusId,
          );
          inTarget.splice(insertIndex, 0, movedTask);
          return { ...story, tasks: [...others, ...inTarget] };
        }
        return story;
      });
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active } = event;
    setActiveTaskId(null);

    const activeId = Number(active.id);
    for (const story of localStories) {
      const task = (story.tasks ?? []).find((t) => t.id === activeId);
      if (task) {
        const tasksInCell = (story.tasks ?? []).filter(
          (t) => t.project_ticket_status_id === task.project_ticket_status_id,
        );
        const newIndex = tasksInCell.findIndex((t) => t.id === activeId);
        // 元の場所に戻しただけなら、何も送らない
        const original = stories
          .find((s) => s.id === story.id)
          ?.tasks?.filter(
            (t) => t.project_ticket_status_id === task.project_ticket_status_id,
          );
        if (original?.[newIndex]?.id === activeId) return;
        updateTaskMutation.mutate({
          generation: task.generation_number,
          taskId: activeId,
          storyId: story.id,
          statusId: task.project_ticket_status_id,
          newIndex,
        });
        return;
      }
    }
  };

  // Use snapshot from drag start for DragOverlay (task data doesn't need to move)
  const allTasks = stories.flatMap((s) => s.tasks ?? []);
  const activeTask = activeTaskId
    ? allTasks.find((t) => t.id === activeTaskId)
    : undefined;

  const openById = (type: OpenTicket['type'], id: number) => {
    const found = (
      type === 'stories' ? stories : stories.flatMap((s) => s.tasks ?? [])
    ).find((t) => t.id === id);
    if (!found) return Promise.resolve(false);
    return openTicket({
      type,
      id,
      number: found.ticket_number_with_ticket_prefix,
    });
  };

  const hiddenWhenNarrow = ticket ? 'max-2xl:hidden' : '';

  const handleBoardScroll = (board: HTMLElement) => {
    const cell = board.querySelector<HTMLElement>('[data-cell]');
    if (!cell) return;
    // 8 は列のあいだの幅(gap-2)
    setColumn(Math.round(board.scrollLeft / (cell.offsetWidth + 8)));
  };

  const storyRows = filteredStories.map((story) => (
    <StoryRows
      key={story.id}
      narrow={narrow}
      story={story}
      statuses={statuses}
      projectId={projectId}
      assignees={assignees}
      onOpenTaskModal={(taskId) => {
        setEditRequest({ id: 0, count: 0 });
        openById('tasks', taskId);
      }}
      onOpenTaskModalAsEdit={(taskId) => {
        openById('tasks', taskId).then((opened) => {
          if (!opened) return;
          setEditRequest((prev) => ({
            id: taskId,
            count: prev.count + 1,
          }));
        });
      }}
      onNewTask={setNewTaskStoryId}
      onOpenStoryModal={(storyId) => openById('stories', storyId)}
    />
  ));

  return (
    <SelectedTicketContext.Provider value={ticket?.id ?? null}>
      <div className="flex items-start">
        <div
          className={`min-w-0 flex-1 text-sm max-md:flex max-md:min-h-[calc(100dvh-var(--header-height))] max-md:flex-col ${ticket && full ? 'hidden' : ''}`}
        >
          {/* Top bar */}
          <div className="sticky top-0 z-10 bg-background">
            <div className="flex items-center gap-2 px-7 py-4 max-md:px-4 max-md:py-2">
              <div
                className={`flex min-w-0 items-center gap-1.5 text-sm ${ticket ? 'max-xl:shrink-0' : ''}`}
              >
                {/* パネルを開いて狭いときは、サイドバーにもある情報を隠して 1 行に収める */}
                <a
                  href={`/projects/${projectId}`}
                  className={`shrink-0 text-foreground hover:text-foreground max-md:hidden ${hiddenWhenNarrow}`}
                >
                  {t('title.backlogs')}
                </a>
                <span
                  className={`text-muted-foreground/40 max-md:hidden ${hiddenWhenNarrow}`}
                >
                  /
                </span>
                <h1
                  className={`truncate text-lg font-semibold max-md:text-[17px] ${ticket ? 'max-xl:max-w-32' : ''}`}
                >
                  {sprint.title}
                </h1>
                <span
                  className={`ml-1 shrink-0 text-[0.9375rem] text-muted-foreground max-md:hidden ${hiddenWhenNarrow}`}
                >
                  {formatSprintPeriod(
                    t,
                    sprint.start_datetime,
                    sprint.end_datetime,
                  )}
                </span>
                {isPublic && (
                  <span className="ml-1 shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-sm text-blue-800 max-md:hidden">
                    {t('title.is_public')}
                  </span>
                )}
              </div>
              <div className="ml-auto flex min-w-0 items-center gap-3">
                <SyncIndicator
                  lastReceivedAt={lastReceivedAt}
                  connectionStatus={connectionStatus}
                />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder={t('title.search')}
                  className="h-8 w-52 min-w-24 max-md:hidden shrink rounded-md border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                {/* 集計がそろう前に開けないように、ストーリーを読み込んでから出す */}
                {storiesLoaded && (
                  <SprintMenu
                    sprint={{ ...sprint, stories }}
                    projectId={projectId}
                    period={
                      narrow
                        ? formatSprintPeriod(
                            t,
                            sprint.start_datetime,
                            sprint.end_datetime,
                          )
                        : undefined
                    }
                    onSearch={
                      narrow
                        ? () => {
                            setSearchOpen(true);
                            setTimeout(() => searchRef.current?.focus(), 0);
                          }
                        : undefined
                    }
                    onEdit={() => setSprintEditOpen(true)}
                    onChanged={(nowClosed) => {
                      if (nowClosed) {
                        window.location.assign(`/projects/${projectId}`);
                      } else {
                        // 再開したときは、サイドバーにも出るように読み込み直す
                        window.location.reload();
                      }
                    }}
                  />
                )}
              </div>
            </div>
            {narrow && (searchOpen || searchKeyword !== '') && (
              <div className="flex items-center gap-1 px-4 pb-2">
                <input
                  ref={searchRef}
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  aria-label={t('title.search')}
                  placeholder={t('title.search')}
                  className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
                <button
                  type="button"
                  aria-label={t('action.close')}
                  onClick={() => {
                    setSearchKeyword('');
                    setSearchOpen(false);
                  }}
                  className="flex size-9 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
                >
                  <X size={18} />
                </button>
              </div>
            )}
            {narrow && (
              <div aria-hidden="true" className="flex gap-1 px-4 pt-0.5 pb-2">
                {statuses.map((status, i) => (
                  <span
                    key={status.id}
                    className={`h-[3px] flex-1 rounded-sm ${i === column ? 'bg-foreground' : 'bg-border'}`}
                  />
                ))}
              </div>
            )}
          </div>

          <ViewerBanner />

          {/* Kanban table */}
          <DndContext
            sensors={sensors}
            // 既定の速さだと一瞬で端の列まで送られて、途中の列で止められない
            autoScroll={narrow ? { acceleration: 2.5 } : true}
            onDragStart={(e) => setActiveTaskId(Number(e.active.id))}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            {narrow ? (
              // ます目だけを横に送り、1 列ずつ止める。
              // 運んでいる間は止める位置をなくさないと、端まで運んでも送れない
              <div
                className={`overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] [scroll-padding-inline:1rem] ${activeTaskId === null ? 'snap-x snap-mandatory' : ''}`}
                onScroll={(e) => handleBoardScroll(e.currentTarget)}
              >
                <div className="flex w-max flex-col gap-4">{storyRows}</div>
              </div>
            ) : (
              <div className="px-5 pb-3">
                {/* 盤面の中で縦横に送る。横のスクロールバーと見出しの行が、いつも画面内にある。
              7.75rem はアプリのヘッダー、上のバー、下の余白の合計 */}
                <div className="kanban-scroll max-h-[calc(100vh-7.75rem)] overflow-auto rounded-lg border">
                  <table
                    className="w-full border-collapse text-sm"
                    style={{
                      tableLayout: 'fixed',
                      minWidth: statuses.length * MIN_COLUMN_WIDTH,
                    }}
                  >
                    <thead>
                      <tr>
                        {statuses.map((status) => (
                          <th
                            key={status.id}
                            className="sticky top-0 z-10 bg-[color-mix(in_oklab,var(--muted)_30%,var(--background))] px-3 py-[9px] md:py-1.5 text-left text-[0.9375rem] font-medium text-muted-foreground shadow-[inset_-1px_-1px_0_var(--border)] last:shadow-[inset_0_-1px_0_var(--border)]"
                          >
                            {status.title}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    {storyRows}
                  </table>
                </div>
              </div>
            )}

            <DragOverlay dropAnimation={null}>
              {activeTask && (
                <div className="cursor-grabbing rounded-md border bg-card shadow-xl opacity-95">
                  <TaskCardBody
                    task={activeTask}
                    number={
                      <span className="shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-muted-foreground">
                        {activeTask.ticket_number_with_ticket_prefix}
                      </span>
                    }
                  />
                </div>
              )}
            </DragOverlay>
          </DndContext>

          {narrow && (
            <NewTaskBar stories={stories} onNewTask={setNewTaskStoryId} />
          )}

          <SprintEditDialog
            open={sprintEditOpen}
            onOpenChange={setSprintEditOpen}
            sprint={sprint}
            projectId={projectId}
            onSaved={(saved) => setSprint((prev) => ({ ...prev, ...saved }))}
          />

          <TicketModal
            open={newTaskStoryId !== null}
            onClose={() => setNewTaskStoryId(null)}
            projectId={projectId}
            ticketType="tasks"
            storyId={newTaskStoryId}
            onSuccess={() =>
              qc.invalidateQueries({
                queryKey: ['kanban', projectId, sprintId],
              })
            }
          />
        </div>
        {ticket && (
          <TicketPanel
            ticket={ticket}
            onClose={() => {
              setEditRequest({ id: 0, count: 0 });
              closeTicket();
            }}
            onOpenTicket={openTicket}
            full={full}
            onExpand={expand}
            onShrink={shrink}
            onBack={backToList}
            backLabel={t('action.backToSprint', { name: sprint.title })}
            crumbs={[projectTitle, sprint.title]}
            projectId={projectId}
            draftRef={draftRef}
            editRequest={editRequest.id === ticket.id ? editRequest.count : 0}
            onSuccess={() =>
              qc.invalidateQueries({
                queryKey: ['kanban', projectId, sprintId],
              })
            }
          />
        )}
      </div>
    </SelectedTicketContext.Provider>
  );
}

function StoryRows({
  narrow,
  story,
  statuses,
  projectId,
  assignees,
  onOpenTaskModal,
  onOpenTaskModalAsEdit,
  onNewTask,
  onOpenStoryModal,
}: {
  narrow: boolean;
  story: Story;
  statuses: TicketStatus[];
  projectId: string;
  assignees: User[];
  onOpenTaskModal: (taskId: number) => void;
  onOpenTaskModalAsEdit: (taskId: number) => void;
  onNewTask: (storyId: number) => void;
  onOpenStoryModal: (storyId: number) => void;
}) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const isSelected = useIsSelectedTicket(story.id);
  const catColor = story.project_ticket_category?.color ?? null;
  const catBadgeStyle = catColor ? categoryBadgeStyle(catColor) : {};

  const cells = statuses.map((status) => (
    <DroppableCell
      key={status.id}
      narrow={narrow}
      storyId={story.id}
      status={status}
      tasks={(story.tasks ?? []).filter(
        (t) => t.project_ticket_status_id === status.id,
      )}
      projectId={projectId}
      assignees={assignees}
      onOpenTaskModal={onOpenTaskModal}
      onOpenTaskModalAsEdit={onOpenTaskModalAsEdit}
    />
  ));

  if (narrow) {
    return (
      <div className="flex flex-col gap-1.5">
        {/* 見出しの行は、横に送っても動かない */}
        <div
          className="sticky left-0 flex min-h-11 w-[calc(100vw-2rem)] items-center gap-1.5 rounded-lg border bg-background px-2.5"
          style={{ boxShadow: `inset 3px 0 0 ${catColor ?? 'transparent'}` }}
        >
          <button
            type="button"
            onClick={() => onOpenStoryModal(story.id)}
            className="group/ticket flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
          >
            <span
              className={`shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground ${badgeGroupHover}`}
            >
              {story.ticket_number_with_ticket_prefix}
            </span>
            {story.project_ticket_category && (
              <span
                className="shrink-0 rounded-md px-1.5 py-px text-xs"
                style={catBadgeStyle}
              >
                {story.project_ticket_category.title}
              </span>
            )}
            <span className="truncate text-sm font-medium">
              {story.is_done ? <s>{story.title}</s> : story.title}
            </span>
          </button>
          {canWrite && (
            <button
              type="button"
              aria-label={t('action.addTaskTo', {
                number: story.ticket_number_with_ticket_prefix,
              })}
              onClick={() => onNewTask(story.id)}
              className="-mr-1.5 flex size-9 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
            >
              <Plus size={18} />
            </button>
          )}
        </div>
        <div className="flex gap-2">{cells}</div>
      </div>
    );
  }

  return (
    <tbody>
      {/* Story header row */}
      <tr>
        <td
          colSpan={statuses.length || 1}
          className="h-10 border-b py-1 pr-3 pl-3 md:h-9 md:py-0.5"
          // カテゴリ色の帯。border だと、固定した見出しの行の上に重なって描かれる
          style={{ boxShadow: `inset 3px 0 0 ${catColor ?? 'transparent'}` }}
        >
          <div className="flex items-center gap-1.5">
            {canWrite && (
              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onNewTask(story.id)}
                      className="flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border hover:bg-accent"
                    >
                      <Plus size={12} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t('action.addTask')}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <button
              type="button"
              onClick={() => onOpenStoryModal(story.id)}
              className={`group/ticket flex cursor-pointer items-center gap-1.5 rounded text-left${isSelected ? ` ${selectedRing} ring-offset-2` : ''}`}
              aria-current={isSelected || undefined}
            >
              <span
                className={`shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground ${badgeGroupHover}`}
              >
                {story.ticket_number_with_ticket_prefix}
              </span>
              {story.project_ticket_category && (
                <span
                  className="rounded-md px-1.5 py-px text-xs"
                  style={catBadgeStyle}
                >
                  {story.project_ticket_category.title}
                </span>
              )}
              <span className="text-sm font-medium">
                {story.is_done ? <s>{story.title}</s> : story.title}
              </span>
            </button>
            <div className="ml-auto flex flex-wrap gap-1">
              {(story.tags ?? []).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          </div>
        </td>
      </tr>
      {/* Tasks row */}
      <tr className="border-b">{cells}</tr>
    </tbody>
  );
}

function DroppableCell({
  narrow,
  storyId,
  status,
  tasks,
  projectId,
  assignees,
  onOpenTaskModal,
  onOpenTaskModalAsEdit,
}: {
  narrow: boolean;
  storyId: number;
  status: TicketStatus;
  tasks: Task[];
  projectId: string;
  assignees: User[];
  onOpenTaskModal: (taskId: number) => void;
  onOpenTaskModalAsEdit: (taskId: number) => void;
}) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({
    id: `droppable-${storyId}-${status.id}`,
  });

  const cards = (
    <SortableContext
      items={tasks.map((t) => t.id)}
      strategy={verticalListSortingStrategy}
    >
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          projectId={projectId}
          assignees={assignees}
          onOpenModal={(_, taskId) => onOpenTaskModal(taskId)}
          onOpenModalAsEdit={(_, taskId) => onOpenTaskModalAsEdit(taskId)}
        />
      ))}
    </SortableContext>
  );

  if (narrow) {
    return (
      <div
        ref={setNodeRef}
        data-cell
        className={`flex min-h-28 w-[min(300px,calc(100vw-5.625rem))] shrink-0 snap-start flex-col rounded-lg border px-2.5 pt-2 ${isOver ? 'bg-primary/5' : 'bg-background'}`}
      >
        <span className="mb-2 text-xs font-semibold text-muted-foreground">
          {status.title}
        </span>
        {cards}
        {tasks.length === 0 && (
          <span className="m-auto pb-2 text-xs text-muted-foreground">
            {t('title.noTasks')}
          </span>
        )}
      </div>
    );
  }

  return (
    <td
      ref={setNodeRef}
      className={`border-r px-2 pt-2 md:pt-1.5 align-top last:border-r-0 ${
        isOver ? 'bg-primary/5' : 'bg-background'
      }`}
    >
      {/* 行の高さはカードに合わせる。空でも落とせる高さは残す */}
      <div className="min-h-[134px] md:min-h-[72px]">{cards}</div>
    </td>
  );
}
