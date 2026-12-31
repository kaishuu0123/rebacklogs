import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Plus } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import api from '~/lib/api';
import { useAccess } from '../access';
import { UploadContext } from '../editor/upload';
import { showRejected } from '../RejectedNotice';
import { ConflictError, latestGeneration, patchTicket } from '../ticketUpdate';
import type {
  CustomField,
  Story,
  StoryTask,
  Tag,
  Task,
  TicketCategory,
  TicketStatus,
  User,
} from '../types';
import type { OpenTicket } from '../useOpenTicket';
import Attachments from './Attachments';
import CommentBar from './CommentBar';
import CommentsTab from './CommentsTab';
import HistoryTab from './HistoryTab';
import ParentStory from './ParentStory';
import TicketFields from './TicketFields';
import TicketForm from './TicketForm';
import TicketHeader from './TicketHeader';
import TicketTags from './TicketTags';
import TicketView from './TicketView';
import type { Ticket, TicketType } from './types';
import { useFieldEdit } from './useFieldEdit';
import { useUpload } from './useUpload';

interface Props {
  projectId: string;
  ticketType: TicketType;
  ticketId: number | null; // null は新規作成
  ticketNumber?: string;
  storyId?: number | null; // for new task
  editRequest?: number;
  onClose: () => void;
  onSuccess?: () => void;
  // 閉じる操作は枠の側にあるので、未保存の文章を知らせる。なければ null
  onDraftChange: (draft: string | null) => void;
  full?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  onOpenTicket?: (ticket: OpenTicket) => void;
  onNewTask?: (storyId: number) => void;
}

interface TextUpdate {
  field: 'title' | 'body';
  value: string;
  generation: number;
}

// 相手が何を変えたかを出すための、項目の写し(名前で持つ)
function snapshotOf(ticket?: Ticket): Record<string, string> {
  if (!ticket) return {};
  const story = ticket as Partial<Story>;
  return {
    title: ticket.title,
    body: ticket.body ?? '',
    status: ticket.project_ticket_status?.title ?? '-',
    assignee: ticket.assignee?.username ?? '-',
    category: story.project_ticket_category?.title ?? '-',
    point: story.point != null ? String(story.point) : '-',
  };
}

interface FieldUpdate {
  data: object;
  generation: number;
  operation: string;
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
  onDraftChange,
  full = false,
  leading,
  trailing,
  onOpenTicket,
  onNewTask,
}: Props) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const queryClient = useQueryClient();
  const isNew = ticketId === null;
  const narrow = useIsNarrow();
  // 2 列に並べる全画面は PC だけ。スマホの全画面は 1 列
  const wide = full && !narrow;
  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const [form, setForm] = useState({ title: '', body: '' }); // 新規作成の入力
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

  const upload = useUpload(
    projectId,
    ticketType,
    ticketId,
    ticket?.attachment_max_bytes ?? 0,
  );

  // 画面が持つバージョン。自分の保存のぶんは進めておく
  const generation =
    ticket && ticketId !== null
      ? latestGeneration(ticketId, ticket.generation_number)
      : 0;
  const snapshot = snapshotOf(ticket);
  const titleEdit = useFieldEdit(ticket?.title ?? '', generation, snapshot);
  const bodyEdit = useFieldEdit(ticket?.body ?? '', generation, snapshot);

  const newDraft =
    isNew &&
    (form.title.trim() !== '' ||
      form.body.trim() !== '' ||
      tags.length > 0 ||
      newCategoryId !== '' ||
      newAssigneeId !== '' ||
      newStatusId !== '')
      ? `${form.title}\n\n${form.body}`
      : null;
  const editDrafts = [titleEdit.draft, bodyEdit.draft].filter(
    (d) => d !== null,
  );
  const draft = isNew
    ? newDraft
    : editDrafts.length > 0
      ? editDrafts.join('\n\n')
      : null;

  useEffect(() => {
    onDraftChange(draft);
    return () => onDraftChange(null);
  }, [draft, onDraftChange]);

  useEffect(() => {
    if (ticket) setTags(ticket.tags?.map((t) => t.name) ?? []);
  }, [ticket]);

  // カードの鉛筆。チケットを読み込んでから、タイトルの編集を始める
  const handledEditRequest = useRef(0);
  useEffect(() => {
    if (!ticket || handledEditRequest.current === editRequest) return;
    handledEditRequest.current = editRequest;
    if (editRequest) titleEdit.begin();
  }, [ticket, editRequest, titleEdit]);

  useEffect(() => {
    if (isNew) setTimeout(() => titleRef.current?.focus(), 50);
  }, [isNew]);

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

  const { data: customFields = [] } = useQuery<CustomField[]>({
    queryKey: ['customFields', projectId],
    queryFn: () =>
      api
        .get<CustomField[]>(`/projects/${projectId}/custom_fields`)
        .then((r) => r.data),
  });

  const { data: availableTags = [] } = useQuery<Tag[]>({
    queryKey: ['projectTags', projectId],
    queryFn: () =>
      api.get<Tag[]>(`/projects/${projectId}/project_tags`).then((r) => r.data),
    enabled: !isNew,
  });

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: ['sprints', projectId] });
    queryClient.invalidateQueries({ queryKey: ['kanban', projectId] });
    queryClient.invalidateQueries({ queryKey: ['closedSprints', projectId] });
    onSuccess?.();
  };

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: [ticketType, ticketId, projectId],
    });
    invalidateLists();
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

  // タイトルか説明の保存。返ってきた内容をすぐ出してから、編集を終える
  const updateMutation = useMutation({
    mutationFn: ({ field, value, generation }: TextUpdate) =>
      patchTicket<Ticket>(
        projectId,
        ticketType,
        ticketId as number,
        { [field]: value },
        generation,
      ),
    onSuccess: (data, { field }) => {
      queryClient.setQueryData([ticketType, ticketId, projectId], data);
      invalidate();
      if (field === 'title') titleEdit.close();
      else bodyEdit.close();
    },
    onError: (error, { field }) => {
      if (error instanceof ConflictError) {
        const theirs = error.conflict.current[field] ?? '';
        (field === 'title' ? titleEdit : bodyEdit).collide(
          error.conflict,
          theirs,
        );
        invalidate();
      } else {
        toast.error(t('message.failedToUpdate'));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      api.delete(`/projects/${projectId}/${ticketType}/${ticketId}`),
    onSuccess: () => {
      // 消したチケット自身は読み直さない(404 になる)
      invalidateLists();
      onClose();
    },
    onError: (error) => {
      const hasTasks =
        isAxiosError(error) && error.response?.data?.error === 'has_tasks';
      toast.error(
        t(
          hasTasks
            ? 'message.cannotDeleteStoryWithTasks'
            : 'message.failedToDelete',
        ),
      );
    },
  });

  // 保存ボタンのない操作は、保存できたことを知らせる。続けて操作しても 1 つにまとめる
  const notifySaved = () =>
    toast.success(t('message.saved'), { id: 'ticket-saved', duration: 2000 });

  // タグは 1 件ずつ足し引きする。バージョンでは比べない
  const updateTagsMutation = useMutation({
    mutationFn: ({ name, remove }: { name: string; remove: boolean }) => {
      const url = `/projects/${projectId}/${ticketType}/${ticketId}/tags`;
      return remove
        ? api.delete(url, { data: { name } })
        : api.post(url, { name });
    },
    onSuccess: () => {
      notifySaved();
      invalidate();
    },
    onError: () => toast.error(t('message.failedToUpdate')),
  });

  const updateFieldMutation = useMutation({
    mutationFn: ({ data, generation }: FieldUpdate) =>
      patchTicket<Ticket>(
        projectId,
        ticketType,
        ticketId as number,
        data,
        generation,
      ),
    onSuccess: (data) => {
      for (const edit of [titleEdit, bodyEdit]) {
        edit.advance(data.id, data.generation_number, snapshotOf(data));
      }
      notifySaved();
      invalidate();
    },
    onError: (error, update) => {
      if (error instanceof ConflictError) {
        showRejected(error.conflict, update.operation, (generation) =>
          updateFieldMutation.mutate({ ...update, generation }),
        );
        invalidate();
      } else {
        toast.error(t('message.failedToUpdate'));
      }
    },
  });

  // ぶつかったときのお知らせに出す、操作の内容
  const describeUpdate = (data: Record<string, number | null>) => {
    const [key, value] = Object.entries(data)[0];
    const [field, name] = {
      project_ticket_status_id: [
        'status',
        statuses.find((s) => s.id === value)?.title,
      ],
      project_ticket_category_id: [
        'category',
        categories.find((c) => c.id === value)?.title,
      ],
      assignee_id: [
        'assignee',
        assignees.find((u) => u.id === value)?.username,
      ],
    }[key] ?? [key, value];
    return t('conflict.setField', {
      field: t(`field.${field}`),
      value: name ?? '-',
    });
  };

  const updateField = (data: Record<string, number | null>) => {
    if (!ticket) return;
    updateFieldMutation.mutate({
      data,
      generation: ticket.generation_number,
      operation: describeUpdate(data),
    });
  };

  const updateCustomField = (field: CustomField, value: string) => {
    if (!ticket) return;
    updateFieldMutation.mutate({
      data: { custom_values: { [field.id]: value } },
      generation: ticket.generation_number,
      operation: t('conflict.setField', {
        field: field.title,
        value: value || '-',
      }),
    });
  };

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

  const submitComment = () => {
    if (commentBody.trim()) createCommentMutation.mutate(commentBody.trim());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      ...form,
      tags: tags.map((name) => ({ name })),
    };
    if (ticketType === 'tasks' && storyId) payload.story_id = storyId;
    if (newCategoryId)
      payload.project_ticket_category_id = Number(newCategoryId);
    if (newAssigneeId) payload.assignee_id = Number(newAssigneeId);
    if (newStatusId) payload.project_ticket_status_id = Number(newStatusId);
    createMutation.mutate(payload);
  };

  const handleRemoveTag = (name: string) => {
    setTags(tags.filter((t) => t !== name));
    if (!isNew) updateTagsMutation.mutate({ name, remove: true });
  };

  const handleAddTag = (name: string) => {
    if (!tags.some((t) => t.toLowerCase() === name.toLowerCase())) {
      setTags([...tags, name]);
      if (!isNew) updateTagsMutation.mutate({ name, remove: false });
    }
    setTagInput('');
  };

  const handleDelete = () => {
    if (confirm(t('message.areYouSure'))) deleteMutation.mutate();
  };

  const displayTicket = isNew ? null : ticket;
  const storyTicket =
    ticketType === 'stories' ? (displayTicket as Story | undefined) : null;
  const taskTicket =
    ticketType === 'tasks' ? (displayTicket as Task | undefined) : null;

  const fields = (
    <TicketFields
      layout={isNew && !narrow ? 'column' : wide ? 'stack' : 'grid'}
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
      onUpdate={updateField}
      customFields={customFields}
      onUpdateCustom={updateCustomField}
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
        <div className="flex-1 min-w-0 space-y-4 text-sm">
          <TicketForm
            form={form}
            setForm={setForm}
            titleRef={titleRef}
            isCreating={createMutation.isPending}
            onSubmit={handleSubmit}
            onCancel={onClose}
            // 幅が狭いと横に並ばないので、タイトルと説明の間に入れる
            fields={narrow ? fields : null}
          />
        </div>
        {!narrow && fields}
      </div>
    );
  }

  const header = (
    <TicketHeader
      ticket={displayTicket ?? undefined}
      ticketType={ticketType}
      ticketNumber={ticketNumber ?? ''}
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
  // 最後に変えた人。お知らせに名前と時刻を出す
  const lastHistory =
    displayTicket.histories?.[displayTicket.histories.length - 1];

  return (
    <UploadContext.Provider value={canWrite ? upload : null}>
      {header}
      {/* 全画面は左に本文、右に項目。パネルは縦に並べる */}
      <div
        className={
          wide
            ? 'mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,1fr)_280px] grid-rows-[auto_1fr] items-start gap-x-8 gap-y-[18px] p-6'
            : 'flex flex-col gap-4 px-7 py-5 max-md:px-4 max-md:py-4'
        }
      >
        <div className="min-w-0 space-y-4">
          {wide && (
            <div className="flex items-center gap-1.5">
              <span className="text-[0.9375rem] text-muted-foreground">
                {ticketType === 'stories' ? t('title.story') : t('title.task')}
              </span>
              <span className="shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground">
                {ticketNumber}
              </span>
            </div>
          )}
          <TicketView
            ticket={displayTicket}
            large={wide}
            title={titleEdit}
            body={bodyEdit}
            onSave={(field, value) =>
              updateMutation.mutate({
                field,
                value,
                generation: (field === 'title' ? titleEdit : bodyEdit)
                  .generation,
              })
            }
            latest={{
              isNewer: (since) =>
                generation > latestGeneration(displayTicket.id, since),
              values: snapshot,
              who: {
                name: lastHistory?.changed_by ?? null,
                at: lastHistory?.changed_at ?? null,
              },
            }}
            isSaving={updateMutation.isPending}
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

          <Attachments
            key={displayTicket.id}
            projectId={projectId}
            ticketType={ticketType}
            ticketId={displayTicket.id}
            attachments={displayTicket.attachments ?? []}
            maxBytes={displayTicket.attachment_max_bytes}
            canWrite={canWrite}
          />

          {storyTicket && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium text-muted-foreground">
                  {t('title.relatedTasks')}
                </span>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => onNewTask?.(storyTicket.id)}
                    className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 hover:bg-accent"
                  >
                    <Plus size={14} /> {t('action.addTask')}
                  </button>
                )}
              </div>
              <ul
                className={
                  wide
                    ? 'divide-y overflow-hidden rounded-md border shadow-card empty:hidden'
                    : 'space-y-1'
                }
              >
                {(storyTicket.tasks as unknown as StoryTask[])?.map((task) => (
                  <li
                    key={task.id}
                    className={`flex items-center gap-2 ${wide ? 'min-h-10 px-2.5 text-[0.9375rem]' : 'min-h-8'}`}
                  >
                    <span className="shrink-0 rounded-md border border-border bg-background px-1.5 py-px font-mono text-xs text-foreground">
                      {task.ticket_number_with_ticket_prefix}
                    </span>
                    <span className="min-w-0 flex-1 break-words">
                      {task.title}
                    </span>
                    {wide && task.assignee && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {task.assignee}
                      </span>
                    )}
                    {task.project_ticket_status && (
                      <span
                        className={
                          wide
                            ? 'shrink-0 rounded-full border px-2 text-xs'
                            : 'shrink-0 text-xs text-muted-foreground'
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

        <div className={wide ? 'col-start-2 row-span-2 row-start-1' : ''}>
          {fields}
        </div>

        <div className="min-w-0 space-y-4">
          {/* Tabs (comments + history) */}
          <div>
            <div role="tablist" className="flex border-b">
              {(['comments', 'history'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={tab === name}
                  onClick={() => setTab(name)}
                  className={`h-[38px] cursor-pointer px-3.5 ${tab === name ? 'font-semibold shadow-[inset_0_-2px_0_var(--primary)]' : 'text-muted-foreground'}`}
                >
                  {name === 'comments' ? t('tab.comment') : t('tab.history')}
                </button>
              ))}
            </div>
            <div className="mt-3">
              {tab === 'comments' && (
                <CommentsTab
                  comments={displayTicket?.comments}
                  commentBody={commentBody}
                  setCommentBody={setCommentBody}
                  onSubmit={submitComment}
                  hideForm={narrow}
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
      {narrow && canWrite && tab === 'comments' && bodyEdit.value === null && (
        <CommentBar
          value={commentBody}
          onChange={setCommentBody}
          onSubmit={submitComment}
          isPending={createCommentMutation.isPending}
        />
      )}
    </UploadContext.Provider>
  );
}
