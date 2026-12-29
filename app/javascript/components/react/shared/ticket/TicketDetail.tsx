import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MessageCircle } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type {
  Story,
  Tag,
  Task,
  TicketCategory,
  TicketStatus,
  User,
} from '../types';
import CommentsTab from './CommentsTab';
import HistoryTab from './HistoryTab';
import TicketFields from './TicketFields';
import TicketForm from './TicketForm';
import TicketHeader from './TicketHeader';
import TicketTags from './TicketTags';
import TicketView from './TicketView';
import type { Ticket, TicketType } from './types';

export interface TicketDetailProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  ticketType: TicketType;
  ticketId: number | null;
  storyId?: number | null; // for new task
  initialEdit?: boolean;
  onSuccess?: () => void;
}

export default function TicketDetail({
  open,
  onClose,
  projectId,
  ticketType,
  ticketId,
  storyId,
  initialEdit,
  onSuccess,
  onDirtyChange,
  closeButton,
}: TicketDetailProps & {
  // 閉じる操作は枠の側にあるので、未保存の入力があるかを知らせる
  onDirtyChange: (dirty: boolean) => void;
  closeButton: ReactNode;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isNew = ticketId === null;
  const [isEdit, setIsEdit] = useState(isNew);
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const [form, setForm] = useState({ title: '', body: '' });
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newStatusId, setNewStatusId] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (open) {
      setIsEdit(isNew || (initialEdit ?? false));
      setTab('comments');
      setCommentBody('');
      if (isNew) {
        setForm({ title: '', body: '' });
        setTags([]);
        setNewCategoryId('');
        setNewAssigneeId('');
        setNewStatusId('');
      }
    }
  }, [open, isNew, initialEdit]);

  const { data: ticket } = useQuery<Ticket>({
    queryKey: [ticketType, ticketId, projectId],
    queryFn: () =>
      api
        .get<Ticket>(`/projects/${projectId}/${ticketType}/${ticketId}`)
        .then((r) => r.data),
    enabled: open && !isNew,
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
      return (
        form.title !== (ticket?.title ?? '') ||
        form.body !== (ticket?.body ?? '')
      );
    })();

  useEffect(() => {
    onDirtyChange(isDirty);
    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  const handleCancelEdit = () => {
    if (isDirty && !window.confirm(t('message.confirmDiscardChanges'))) return;
    if (isNew) onClose();
    else setIsEdit(false);
  };

  // Sync form when ticket loads
  useEffect(() => {
    if (ticket) {
      setForm({ title: ticket.title, body: ticket.body ?? '' });
      setTags(ticket.tags?.map((t) => t.name) ?? []);
    }
  }, [ticket]);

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
    enabled: open,
  });

  const { data: statuses = [] } = useQuery<TicketStatus[]>({
    queryKey: ['ticketStatuses', projectId],
    queryFn: () =>
      api
        .get<TicketStatus[]>(`/projects/${projectId}/project_ticket_statuses`)
        .then((r) => r.data),
    enabled: open,
  });

  const { data: categories = [] } = useQuery<TicketCategory[]>({
    queryKey: ['ticketCategories', projectId],
    queryFn: () =>
      api
        .get<TicketCategory[]>(
          `/projects/${projectId}/project_ticket_categories`,
        )
        .then((r) => r.data),
    enabled: open && ticketType === 'stories',
  });

  const { data: availableTags = [] } = useQuery<Tag[]>({
    queryKey: ['projectTags', projectId],
    queryFn: () =>
      api.get<Tag[]>(`/projects/${projectId}/project_tags`).then((r) => r.data),
    enabled: open && !isNew,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: [ticketType, ticketId, projectId],
    });
    queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    queryClient.invalidateQueries({ queryKey: ['kanban', projectId] });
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

  return (
    <>
      {/* Ticket number + category badge */}
      {!isNew && displayTicket && (
        <TicketHeader
          ticket={displayTicket}
          ticketType={ticketType}
          isEdit={isEdit}
          onEdit={() => setIsEdit(true)}
          onDelete={handleDelete}
          closeButton={closeButton}
        />
      )}

      <div className="flex gap-4 min-w-0">
        {/* Main content */}
        <div className="flex-1 min-w-0 space-y-4 text-sm">
          {isEdit ? (
            <TicketForm
              form={form}
              setForm={setForm}
              titleRef={titleRef}
              isNew={isNew}
              isCreating={createMutation.isPending}
              onSubmit={handleSubmit}
              onCancel={handleCancelEdit}
            />
          ) : (
            <TicketView
              ticket={displayTicket ?? undefined}
              ticketType={ticketType}
            />
          )}

          {/* Related tasks (story only) */}
          {!isNew && storyTicket?.tasks && storyTicket.tasks.length > 0 && (
            <div className="space-y-1">
              <hr />
              <div className="py-2 font-medium text-muted-foreground">
                {t('title.relatedTasks')}
              </div>
              {storyTicket.tasks.map((task) => (
                <div key={task.id} className="flex items-center gap-2">
                  <span className="rounded border border-border bg-background px-1 py-0.5 font-mono text-foreground">
                    {task.ticket_number_with_ticket_prefix}
                  </span>
                  <span>{task.title}</span>
                  <span className="ml-auto text-muted-foreground">
                    {task.project_ticket_status?.title}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Tabs (comments + history) */}
          {!isNew && (
            <div>
              <hr />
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
          )}
        </div>

        {/* Sidebar */}
        <TicketFields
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
      </div>
    </>
  );
}
