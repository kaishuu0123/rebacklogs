import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MessageCircle, Plus } from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type {
  Story,
  StoryTask,
  Tag,
  Task,
  TicketCategory,
  TicketStatus,
  User,
} from '../types';
import type { OpenTicket } from '../useOpenTicket';
import CommentsTab from './CommentsTab';
import HistoryTab from './HistoryTab';
import ParentStory from './ParentStory';
import TicketFields from './TicketFields';
import TicketForm from './TicketForm';
import TicketHeader from './TicketHeader';
import TicketTags from './TicketTags';
import TicketView from './TicketView';
import type { Ticket, TicketType } from './types';

interface Props {
  projectId: string;
  ticketType: TicketType;
  ticketId: number | null; // null は新規作成
  ticketNumber?: string;
  storyId?: number | null; // for new task
  editRequest?: number;
  onClose: () => void;
  onSuccess?: () => void;
  // 閉じる操作は枠の側にあるので、未保存の入力があるかを知らせる
  onDirtyChange: (dirty: boolean) => void;
  full?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  onOpenTicket?: (ticket: OpenTicket) => void;
  onNewTask?: (storyId: number) => void;
}

export default function TicketDetail({
  projectId,
  ticketType,
  ticketId,
  ticketNumber,
  storyId,
  editRequest = 0,
  onClose,
  onSuccess,
  onDirtyChange,
  full = false,
  leading,
  trailing,
  onOpenTicket,
  onNewTask,
}: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isNew = ticketId === null;
  const [isEdit, setIsEdit] = useState(isNew);
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const [form, setForm] = useState({ title: '', body: '' });
  // 編集を始めたときの内容。ここから変わっていたら未保存
  const [baseline, setBaseline] = useState({ title: '', body: '' });
  const editingRef = useRef(isEdit);
  editingRef.current = isEdit;
  const loadedRef = useRef(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newStatusId, setNewStatusId] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  const { data: ticket, isError } = useQuery<Ticket>({
    queryKey: [ticketType, ticketId, projectId],
    queryFn: () =>
      api
        .get<Ticket>(`/projects/${projectId}/${ticketType}/${ticketId}`)
        .then((r) => r.data),
    enabled: !isNew,
  });

  const isDirty =
    isEdit &&
    (() => {
      if (isNew)
        return (
          form.title.trim() !== '' ||
          form.body.trim() !== '' ||
          tags.length > 0 ||
          newCategoryId !== '' ||
          newAssigneeId !== '' ||
          newStatusId !== ''
        );
      return form.title !== baseline.title || form.body !== baseline.body;
    })();

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const resetForm = useCallback((source: Ticket) => {
    const next = { title: source.title, body: source.body ?? '' };
    setForm(next);
    setBaseline(next);
  }, []);

  const startEdit = () => {
    if (ticket) resetForm(ticket);
    setIsEdit(true);
  };

  useEffect(() => {
    if (editRequest) setIsEdit(true);
  }, [editRequest]);

  const handleCancelEdit = () => {
    if (isDirty && !window.confirm(t('message.confirmDiscardChanges'))) return;
    if (isNew) onClose();
    else setIsEdit(false);
  };

  // Sync form when ticket loads
  useEffect(() => {
    if (!ticket) return;
    // 左の一覧を操作すると読み直しが起きるので、編集中の入力は上書きしない
    if (!editingRef.current || !loadedRef.current) resetForm(ticket);
    loadedRef.current = true;
    setTags(ticket.tags?.map((t) => t.name) ?? []);
  }, [ticket, resetForm]);

  // Focus title on edit
  useEffect(() => {
    if (isEdit) {
      setTimeout(() => titleRef.current?.focus(), 50);
    }
  }, [isEdit]);

  const { data: assignees = [] } = useQuery<User[]>({
    queryKey: ['assignees', projectId],
    queryFn: () =>
      api.get<User[]>(`/projects/${projectId}/users`).then((r) => r.data),
  });

  const { data: statuses = [] } = useQuery<TicketStatus[]>({
    queryKey: ['ticketStatuses', projectId],
    queryFn: () =>
      api
        .get<TicketStatus[]>(`/projects/${projectId}/project_ticket_statuses`)
        .then((r) => r.data),
  });

  const { data: categories = [] } = useQuery<TicketCategory[]>({
    queryKey: ['ticketCategories', projectId],
    queryFn: () =>
      api
        .get<TicketCategory[]>(
          `/projects/${projectId}/project_ticket_categories`,
        )
        .then((r) => r.data),
    enabled: ticketType === 'stories',
  });

  const { data: availableTags = [] } = useQuery<Tag[]>({
    queryKey: ['projectTags', projectId],
    queryFn: () =>
      api.get<Tag[]>(`/projects/${projectId}/project_tags`).then((r) => r.data),
    enabled: !isNew,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: [ticketType, ticketId, projectId],
    });
    queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    queryClient.invalidateQueries({ queryKey: ['kanban', projectId] });
    queryClient.invalidateQueries({ queryKey: ['closedSprints', projectId] });
    onSuccess?.();
  };

  const createMutation = useMutation({
    mutationFn: (data: object) =>
      api.post(`/projects/${projectId}/${ticketType}`, data),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: () => toast.error(t('message.failedToCreate')),
  });

  const updateMutation = useMutation({
    mutationFn: (data: object) =>
      api.patch(`/projects/${projectId}/${ticketType}/${ticketId}`, data),
    onSuccess: () => {
      invalidate();
      setIsEdit(false);
    },
    onError: () => toast.error(t('message.failedToUpdate')),
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      api.delete(`/projects/${projectId}/${ticketType}/${ticketId}`),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: () => toast.error(t('message.failedToDelete')),
  });

  const updateFieldMutation = useMutation({
    mutationFn: (data: object) =>
      api.patch(`/projects/${projectId}/${ticketType}/${ticketId}`, data),
    onSuccess: () => invalidate(),
    onError: () => toast.error(t('message.failedToUpdate')),
  });

  const createCommentMutation = useMutation({
    mutationFn: (body: string) =>
      api.post(`/projects/${projectId}/${ticketType}/${ticketId}/comments`, {
        ticket_id: ticketId,
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [ticketType, ticketId, projectId],
      });
      setCommentBody('');
    },
    onError: () => toast.error(t('message.failedToAddComment')),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) =>
      api.delete(
        `/projects/${projectId}/${ticketType}/${ticketId}/comments/${commentId}`,
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: [ticketType, ticketId, projectId],
      }),
    onError: () => toast.error(t('message.failedToDeleteComment')),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      ...form,
      tags: tags.map((name) => ({ name })),
    };
    if (isNew && ticketType === 'tasks' && storyId) {
      payload.story_id = storyId;
    }
    if (isNew) {
      if (newCategoryId)
        payload.project_ticket_category_id = Number(newCategoryId);
      if (newAssigneeId) payload.assignee_id = Number(newAssigneeId);
      if (newStatusId) payload.project_ticket_status_id = Number(newStatusId);
      createMutation.mutate(payload);
    } else {
      updateMutation.mutate(payload);
    }
  };

  const saveTags = (nextTags: string[]) => {
    if (isNew) return;
    updateFieldMutation.mutate({ tags: nextTags.map((name) => ({ name })) });
  };

  const handleRemoveTag = (name: string) => {
    const nextTags = tags.filter((t) => t !== name);
    setTags(nextTags);
    saveTags(nextTags);
  };

  const handleAddTag = (name: string) => {
    if (!tags.some((t) => t.toLowerCase() === name.toLowerCase())) {
      const nextTags = [...tags, name];
      setTags(nextTags);
      saveTags(nextTags);
    }
    setTagInput('');
  };

  const handleDelete = () => {
    if (confirm(t('message.areYouSure'))) deleteMutation.mutate();
  };

  const displayTicket = isNew ? null : (ticket as Story | Task | undefined);
  const storyTicket =
    ticketType === 'stories' ? (displayTicket as Story | undefined) : null;
  const taskTicket =
    ticketType === 'tasks' ? (displayTicket as Task | undefined) : null;

  const editForm = (
    <TicketForm
      form={form}
      setForm={setForm}
      titleRef={titleRef}
      isNew={isNew}
      isCreating={createMutation.isPending}
      onSubmit={handleSubmit}
      onCancel={handleCancelEdit}
    />
  );

  const fields = (
    <TicketFields
      layout={isNew ? 'column' : full ? 'stack' : 'grid'}
      projectId={projectId}
      ticketId={ticketId}
      ticketType={ticketType}
      ticket={displayTicket}
      newFields={{
        categoryId: newCategoryId,
        assigneeId: newAssigneeId,
        statusId: newStatusId,
      }}
      setNewCategoryId={setNewCategoryId}
      setNewAssigneeId={setNewAssigneeId}
      setNewStatusId={setNewStatusId}
      categories={categories}
      assignees={assignees}
      statuses={statuses}
      onUpdate={(data) => updateFieldMutation.mutate(data)}
      onPointSaved={invalidate}
      tagSection={
        <TicketTags
          tags={tags}
          tagInput={tagInput}
          setTagInput={setTagInput}
          availableTags={availableTags}
          onRemove={handleRemoveTag}
          onAdd={handleAddTag}
        />
      }
    />
  );

  if (isNew) {
    return (
      <div className="flex gap-4 min-w-0">
        <div className="flex-1 min-w-0 space-y-4 text-sm">{editForm}</div>
        {fields}
      </div>
    );
  }

  const header = (
    <TicketHeader
      ticket={displayTicket ?? undefined}
      ticketType={ticketType}
      ticketNumber={ticketNumber ?? ''}
      isEdit={isEdit}
      onEdit={startEdit}
      onDelete={handleDelete}
      full={full}
      leading={leading}
      trailing={trailing}
    />
  );

  if (!displayTicket) {
    return (
      <>
        {header}
        {isError && (
          <p className="p-4 text-muted-foreground">{t('message.notFound')}</p>
        )}
      </>
    );
  }

  const parent = taskTicket?.story;

  return (
    <>
      {header}
      {/* 全画面は左に本文、右に項目。パネルは縦に並べる */}
      <div
        className={
          full
            ? 'mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)_280px] grid-rows-[auto_1fr] items-start gap-x-8 gap-y-5 p-6'
            : 'flex flex-col gap-4 p-4'
        }
      >
        <div className="min-w-0 space-y-4">
          {full && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">
                {ticketType === 'stories' ? t('title.story') : t('title.task')}
              </span>
              <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono">
                {ticketNumber}
              </span>
            </div>
          )}
          {isEdit ? (
            editForm
          ) : (
            <TicketView
              ticket={displayTicket}
              large={full}
              parent={
                parent && (
                  <ParentStory
                    story={parent}
                    onOpen={() =>
                      onOpenTicket?.({
                        type: 'stories',
                        id: parent.id,
                        number: parent.ticket_number_with_ticket_prefix,
                      })
                    }
                  />
                )
              }
            />
          )}

          {storyTicket && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-muted-foreground">
                  {t('title.relatedTasks')}
                </span>
                <button
                  type="button"
                  onClick={() => onNewTask?.(storyTicket.id)}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 hover:bg-accent"
                >
                  <Plus size={14} /> {t('action.addTask')}
                </button>
              </div>
              <ul
                className={
                  full
                    ? 'divide-y overflow-hidden rounded-md border shadow-card empty:hidden'
                    : 'space-y-1'
                }
              >
                {(storyTicket.tasks as unknown as StoryTask[])?.map((task) => (
                  <li
                    key={task.id}
                    className={`flex items-center gap-2 ${full ? 'min-h-10 px-2.5' : ''}`}
                  >
                    <span className="shrink-0 rounded border border-border bg-background px-1 py-0.5 font-mono text-foreground">
                      {task.ticket_number_with_ticket_prefix}
                    </span>
                    <span className="min-w-0 flex-1 break-words">
                      {task.title}
                    </span>
                    {full && task.assignee && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {task.assignee}
                      </span>
                    )}
                    {task.project_ticket_status && (
                      <span
                        className={
                          full
                            ? 'shrink-0 rounded-full border px-2 text-xs'
                            : 'shrink-0 text-muted-foreground'
                        }
                      >
                        {task.project_ticket_status}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className={full ? 'col-start-2 row-span-2 row-start-1' : ''}>
          {fields}
        </div>

        <div className="min-w-0 space-y-4">
          {/* Tabs (comments + history) */}
          <div>
            <div className="flex gap-2 border-b">
              <button
                type="button"
                onClick={() => setTab('comments')}
                className={`inline-flex items-center gap-1 px-3 py-2 font-medium ${tab === 'comments' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground'}`}
              >
                <MessageCircle size={16} /> {t('tab.comment')}
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`inline-flex items-center gap-1 px-3 py-2 text-sm font-medium ${tab === 'history' ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground'}`}
              >
                <Clock size={16} /> {t('tab.history')}
              </button>
            </div>
            <div className="mt-3">
              {tab === 'comments' && (
                <CommentsTab
                  comments={displayTicket?.comments}
                  commentBody={commentBody}
                  setCommentBody={setCommentBody}
                  onSubmit={() => {
                    if (commentBody.trim()) {
                      createCommentMutation.mutate(commentBody.trim());
                    }
                  }}
                  onDelete={(id) => deleteCommentMutation.mutate(id)}
                  isPending={createCommentMutation.isPending}
                />
              )}
              {tab === 'history' && (
                <HistoryTab histories={displayTicket?.histories} />
              )}
            </div>
          </div>

          <div className="space-y-0.5 text-xs text-muted-foreground">
            {displayTicket.created_user && (
              <p>
                {t('ticket.createdBy')} {displayTicket.created_user.username}
              </p>
            )}
            {displayTicket.last_updated_user && (
              <p>
                {t('ticket.updatedBy')}{' '}
                {displayTicket.last_updated_user.username}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
