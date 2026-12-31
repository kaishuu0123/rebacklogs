import { useDroppable } from '@dnd-kit/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Sprint } from '../shared/types';

export const CHIP_PREFIX = 'chip-';
const VISIBLE = 2;

const sectionId = (sprintId: number | null) => `section-${sprintId}`;

export { sectionId };

function Chip({
  sprintId,
  label,
  dragging,
}: {
  sprintId: number | null;
  label: string;
  dragging: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${CHIP_PREFIX}${sprintId}`,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={() =>
        document
          .getElementById(sectionId(sprintId))
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      className={`h-10 min-w-0 flex-1 basis-20 truncate rounded-lg border px-2 text-[0.9375rem] ${
        isOver
          ? 'border-primary bg-primary text-primary-foreground'
          : dragging
            ? 'border-dashed border-primary bg-background'
            : 'border-input bg-background'
      }`}
    >
      {label}
    </button>
  );
}

// スマホの上の帯。押すとそこへ移り、運んでいる間は移動先になる
export default function MoveTargets({
  sprints,
  dragging,
}: {
  sprints: Sprint[];
  dragging: boolean;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  // 運んでいる間は、どれにも落とせるように全部出す
  const shown = expanded || dragging ? sprints : sprints.slice(0, VISIBLE);
  const rest = sprints.length - shown.length;

  return (
    <div className="flex w-full flex-wrap gap-1.5">
      {shown.map((sprint) => (
        <Chip
          key={sprint.id}
          sprintId={sprint.id}
          label={sprint.title}
          dragging={dragging}
        />
      ))}
      {rest > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="h-10 shrink-0 rounded-lg border border-input bg-background px-3 text-[0.9375rem]"
        >
          {t('action.moreSprints', { count: rest })}
        </button>
      )}
      <Chip sprintId={null} label={t('title.backlog')} dragging={dragging} />
    </div>
  );
}
