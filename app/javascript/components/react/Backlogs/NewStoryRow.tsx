import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, GripVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import { ignoreComposingEnter } from '../shared/ime';
import CategorySelect, { useCategories } from './CategorySelect';

interface Props {
  projectId: string;
  /** 追加のボタンを押すたびに変わる。入力中にもう一度押したら、ここへ戻す */
  focusSignal: number;
  onClose: () => void;
}

// 追加中のストーリー。保存するまではサーバーに作らない
export default function NewStoryRow({
  projectId,
  focusSignal,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [point, setPoint] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: focusSignal が変わったら入力欄へ戻す
  useEffect(() => {
    titleRef.current?.focus();
    titleRef.current?.scrollIntoView({ block: 'nearest' });
  }, [focusSignal]);

  // 選んだカテゴリの色を、保存する前から行に出す
  const color = useCategories(projectId).find(
    (c) => String(c.id) === categoryId,
  )?.color;

  const create = useMutation({
    mutationFn: () =>
      api.post(`/projects/${projectId}/stories.json`, {
        project_id: projectId,
        title: title.trim(),
        point: point === '' ? null : Number.parseFloat(point),
        project_ticket_category_id: categoryId ? Number(categoryId) : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['sprints', projectId],
      });
      onClose();
    },
    onError: () => toast.error(t('message.failedToCreateStory')),
  });

  return (
    <li
      className="scroll-mb-24 scroll-mt-28 list-none bg-muted/40 py-1.5 pr-2.5 pl-1.5"
      style={{ backgroundColor: color ?? undefined }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && !create.isPending) create.mutate();
        }}
        onKeyDown={(e) => {
          ignoreComposingEnter(e);
          // カテゴリのメニューを閉じる Esc は、追加ごと取り消さない
          if (
            e.key === 'Escape' &&
            !e.defaultPrevented &&
            !e.nativeEvent.isComposing
          )
            onClose();
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground/40">
            <GripVertical size={12} />
          </span>
          <CategorySelect
            projectId={projectId}
            value={categoryId}
            onChange={setCategoryId}
          />
          <input
            ref={titleRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={t('ticket.title')}
            placeholder={t('ticket.title')}
            className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-0.5"
          />
          <input
            type="number"
            value={point}
            onChange={(e) => setPoint(e.target.value)}
            step={0.5}
            aria-label={t('ticket.point')}
            placeholder={t('ticket.point')}
            className="w-16 shrink-0 rounded border border-border bg-background px-2 py-0.5 placeholder:text-xs"
          />
          <button
            type="submit"
            disabled={!title.trim() || create.isPending}
            aria-label={t('action.save')}
            title={t('action.save')}
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded bg-primary text-primary-foreground disabled:cursor-default disabled:opacity-50"
          >
            <Check size={16} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('action.cancel')}
            title={t('action.cancel')}
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border border-border bg-background text-foreground"
          >
            <Ban size={14} />
          </button>
        </div>
      </form>
    </li>
  );
}
