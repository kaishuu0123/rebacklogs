import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';

interface Item {
  id: number;
  title: string;
}

interface Props<T extends Item> {
  lead: string;
  addLabel: string;
  emptyLabel: string;
  columns: string[];
  items: T[];
  cells: (item: T) => ReactNode;
  // 並び順の保存先と、保存後に読み直すもの
  reorderUrl: string;
  queryKey: readonly unknown[];
  onAdd: () => void;
  onEdit: (item: T) => void;
  onDelete: (item: T) => void;
}

export default function SortableTable<T extends Item>({
  lead,
  addLabel,
  emptyLabel,
  columns,
  items,
  cells,
  reorderUrl,
  queryKey,
  onAdd,
  onEdit,
  onDelete,
}: Props<T>) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const reorderMutation = useMutation({
    mutationFn: (next: T[]) =>
      api.patch(reorderUrl, { ids: next.map((item) => item.id) }),
    // 離した位置のまま見せて、失敗したら読み直して戻す
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, next);
    },
    onError: () => toast.error(t('message.failedToReorder')),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((item) => item.id === active.id);
    const to = items.findIndex((item) => item.id === over.id);
    reorderMutation.mutate(arrayMove(items, from, to));
  };

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground">{lead}</p>
        <div className="sp-bottom-bar shrink-0">
          <button
            type="button"
            onClick={onAdd}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus size={16} aria-hidden="true" />
            {addLabel}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="w-10">
                  <span className="sr-only">{t('action.reorder')}</span>
                </th>
                {columns.map((column) => (
                  <th key={column} className="px-3 py-2 text-left font-medium">
                    {column}
                  </th>
                ))}
                <th className="w-24">
                  <span className="sr-only">{t('action.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              <SortableContext
                items={items.map((item) => item.id)}
                strategy={verticalListSortingStrategy}
              >
                {items.map((item) => (
                  <Row
                    key={item.id}
                    item={item}
                    onEdit={() => onEdit(item)}
                    onDelete={() => onDelete(item)}
                  >
                    {cells(item)}
                  </Row>
                ))}
              </SortableContext>
              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="px-4 py-6 text-center text-muted-foreground"
                  >
                    {emptyLabel}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DndContext>
      </div>
    </div>
  );
}

function Row({
  item,
  children,
  onEdit,
  onDelete,
}: {
  item: Item;
  children: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? 'relative z-10 bg-accent' : 'bg-background'}
    >
      <td className="pl-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={t('action.reorderItem', { name: item.title })}
          className="flex size-7 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      </td>
      {children}
      <td className="px-2 py-2">
        <div className="flex justify-end gap-1">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${t('action.edit')}: ${item.title}`}
            className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`${t('action.delete')}: ${item.title}`}
            className="flex size-7 cursor-pointer items-center justify-center rounded-md text-destructive hover:bg-destructive/10"
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
