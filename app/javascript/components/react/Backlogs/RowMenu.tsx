import { MoreHorizontal } from 'lucide-react';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useIsNarrow, useIsTouch } from '~/hooks/useMediaQuery';
import { useAccess } from '../shared/access';
import type { Sprint, Story } from '../shared/types';

export const MoveContext = createContext<{
  sprints: Sprint[];
  move: (storyId: number, sprintId: number | null) => void;
}>({ sprints: [], move: () => {} });

// 指で運べないときのための別の道。幅の狭い画面と、指で触る端末にだけ出す
export default function RowMenu({ story }: { story: Story }) {
  const { t } = useTranslation();
  const { canWrite } = useAccess();
  const { sprints, move } = useContext(MoveContext);
  const narrow = useIsNarrow();
  const touch = useIsTouch();
  if (!canWrite || !(narrow || touch)) return null;

  const targets = [
    ...sprints.map((s) => ({ id: s.id as number | null, label: s.title })),
    { id: null, label: t('title.productBacklogs') },
  ].filter(
    (target) =>
      // いまある場所は出さない
      target.id !==
      (sprints.find((s) => s.stories.some((x) => x.id === story.id))?.id ??
        null),
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-no-drag
        aria-label={t('action.rowMenu', {
          number: story.ticket_number_with_ticket_prefix,
        })}
        className="-my-1 -mr-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-black/5"
      >
        <MoreHorizontal size={16} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {t('action.chooseDestination')}
        </DropdownMenuLabel>
        {targets.map((target) => (
          <DropdownMenuItem
            key={String(target.id)}
            className="min-h-11"
            onSelect={() => move(story.id, target.id)}
          >
            {target.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
