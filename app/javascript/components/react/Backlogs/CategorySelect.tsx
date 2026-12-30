import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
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

function Swatch({ color }: { color?: string | null }) {
  return (
    <span
      className="size-3.5 shrink-0 rounded-sm border border-foreground/25"
      style={{ backgroundColor: color ?? '#ffffff' }}
    />
  );
}

// その場の編集で使う、カテゴリの選択。行に収まるように色の四角だけを出す。
// value が '' は指定なし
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
  const selected = categories.find((c) => String(c.id) === value);
  const label = `${t('ticket.category')}: ${selected?.title ?? '-'}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-0.5 rounded border border-border bg-background px-1 text-foreground"
        >
          <Swatch color={selected?.color} />
          <ChevronDown size={12} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          <DropdownMenuRadioItem value="">
            <span className="flex items-center gap-2">
              <Swatch />-
            </span>
          </DropdownMenuRadioItem>
          {categories.map((category) => (
            <DropdownMenuRadioItem
              key={category.id}
              value={String(category.id)}
            >
              <span className="flex items-center gap-2">
                <Swatch color={category.color} />
                {category.title}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
