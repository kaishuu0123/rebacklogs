import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import api from '~/lib/api';
import type { TicketCategory } from '../shared/types';

export function useCategories(projectId: string) {
  const { data = [] } = useQuery<TicketCategory[]>({
    queryKey: ['ticketCategories', projectId],
    queryFn: () =>
      api
        .get<TicketCategory[]>(
          `/projects/${projectId}/project_ticket_categories`,
        )
        .then((r) => r.data),
  });
  return data;
}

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
  const categories = useCategories(projectId);

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={t('ticket.category')}
      className="h-6 w-24 shrink-0 rounded border border-border bg-background pl-2 text-sm text-foreground"
    >
      <option value="">-</option>
      {categories.map((category) => (
        <option key={category.id} value={String(category.id)}>
          {category.title}
        </option>
      ))}
    </select>
  );
}
