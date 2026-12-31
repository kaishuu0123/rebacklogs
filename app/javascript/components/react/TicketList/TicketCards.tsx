import { useTranslation } from 'react-i18next';
import { categoryBadgeStyle } from '../shared/colorUtils';

export interface CardRow {
  id: number;
  type: 'stories' | 'tasks';
  number: string;
  title: string;
  category: { title: string; color: string | null } | null;
  status: { title: string } | null;
  assignee: { username: string } | null;
  sprint: { title: string } | null;
}

// スマホは表の代わりにカードを並べる。どこを押しても開く
export default function TicketCards({
  rows,
  openedId,
  selectedIds,
  onSelect,
  onOpen,
}: {
  rows: CardRow[];
  openedId: number | null;
  // 書けない人には、選ぶ欄を出さない（null）
  selectedIds: number[] | null;
  onSelect: (id: number, checked: boolean) => void;
  onOpen: (row: CardRow) => void;
}) {
  const { t } = useTranslation();
  return (
    <ul className="divide-y">
      {rows.map((row) => (
        <li
          key={row.id}
          className={`flex ${openedId === row.id || selectedIds?.includes(row.id) ? 'bg-muted' : ''}`}
        >
          {selectedIds && (
            <label className="flex w-11 shrink-0 items-start justify-center pt-3.5">
              <input
                type="checkbox"
                aria-label={t('ticketList.select', { number: row.number })}
                checked={selectedIds.includes(row.id)}
                onChange={(e) => onSelect(row.id, e.target.checked)}
                className="size-5 accent-primary"
              />
            </label>
          )}
          <button
            type="button"
            onClick={() => onOpen(row)}
            className={`min-w-0 flex-1 py-3 pr-3 text-left ${selectedIds ? '' : 'pl-3'}`}
          >
            <span className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 rounded-md border bg-background px-1.5 py-px font-mono text-xs">
                {row.number}
              </span>
              <span className="line-clamp-2 wrap-anywhere">{row.title}</span>
            </span>
            <span className="mt-1.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-xs text-muted-foreground">
              {row.category && (
                <span
                  className="rounded-md px-1.5 py-px"
                  style={categoryBadgeStyle(row.category.color)}
                >
                  {row.category.title}
                </span>
              )}
              <span className="truncate">
                {[
                  row.type === 'tasks' ? t('title.task') : null,
                  row.status?.title,
                  row.assignee?.username ?? t('title.unassigned'),
                  row.sprint?.title ?? t('title.backlog'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
