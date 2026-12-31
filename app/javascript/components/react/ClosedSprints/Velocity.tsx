import { useTranslation } from 'react-i18next';

export interface VelocityData {
  average: number | null;
  // 古いものから
  sprints: { id: number; title: string; points: number }[];
}

export default function Velocity({ average, sprints }: VelocityData) {
  const { t } = useTranslation();
  const max = Math.max(...sprints.map((s) => s.points), 1);

  return (
    <section className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-md border bg-card p-4 shadow-card">
      <div className="w-48 self-start max-md:w-full">
        <h2 className="text-[0.9375rem] text-muted-foreground">
          {t('velocity.title', { count: sprints.length })}
        </h2>
        <p className="mt-1">
          <span className="text-3xl font-semibold tabular-nums">
            {(average ?? 0).toFixed(1)}
          </span>{' '}
          <span className="text-xs text-muted-foreground">
            {t('velocity.unit')}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('velocity.lead')}
        </p>
      </div>
      <ul className="flex min-w-0 flex-1 basis-64 items-end justify-around gap-2">
        {sprints.map((sprint) => (
          <li
            key={sprint.id}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <span className="text-xs tabular-nums">{sprint.points}</span>
            <span
              aria-hidden="true"
              className="w-full max-w-14 rounded-t-sm bg-primary"
              style={{ height: `${Math.round((sprint.points / max) * 72)}px` }}
            />
            <span
              className="w-full truncate text-center text-xs text-muted-foreground"
              title={sprint.title}
            >
              {sprint.title}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
