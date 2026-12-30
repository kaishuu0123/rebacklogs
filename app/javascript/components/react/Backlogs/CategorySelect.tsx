import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import api from '~/lib/api';
import type { TicketCategory } from '../shared/types';

// その場の編集で使う、カテゴリの選択欄。value が '' は指定なし
export default function CategorySelect({
  projectId,
  value,
  onChange,
}: {
  projectId: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const { data: categories = [] } = useQuery<TicketCategory[]>({
    queryKey: ['ticketCategories', projectId],
    queryFn: () =>
      api
        .get<TicketCategory[]>(
          `/projects/${projectId}/project_ticket_categories`,
        )
        .then((r) => r.data),
  });

  return (
    <label className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <span className="shrink-0 max-md:sr-only">{t('ticket.category')}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 min-w-0 rounded border border-border bg-background pl-2 text-sm text-foreground"
      >
        <option value="">-</option>
        {categories.map((category) => (
          <option key={category.id} value={String(category.id)}>
            {category.title}
          </option>
        ))}
      </select>
    </label>
  );
}
