import { useTranslation } from 'react-i18next';

// 1 … 4 5 6 … 20 のように、今のページの前後と端だけを出す
const visiblePages = (page: number, last: number) =>
  Array.from({ length: last }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === last || Math.abs(n - page) <= 2,
  );

const box =
  'inline-flex h-8 min-w-10 max-md:h-11 max-md:min-w-12 items-center justify-center rounded-md border px-2';

export default function Pagination({
  page,
  perPage,
  total,
}: {
  page: number;
  perPage: number;
  total: number;
}) {
  const { t } = useTranslation();
  const last = Math.ceil(total / perPage);
  const href = (n: number) => `${window.location.pathname}?page=${n}`;

  const arrow = (to: number, label: string, mark: string) =>
    to < 1 || to > last ? (
      <span aria-hidden="true" className={`${box} text-muted-foreground/40`}>
        {mark}
      </span>
    ) : (
      <a
        href={href(to)}
        aria-label={label}
        className={`${box} hover:bg-accent`}
      >
        {mark}
      </a>
    );

  return (
    <nav
      aria-label={t('pagination.label')}
      className="mt-4 flex flex-wrap items-center gap-1.5 pb-4 max-md:justify-center"
    >
      {arrow(page - 1, t('pagination.previous'), '‹')}
      {visiblePages(page, last).map((n, i, list) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - list[i - 1] > 1 && (
            <span className="text-muted-foreground">…</span>
          )}
          <a
            href={href(n)}
            aria-current={n === page ? 'page' : undefined}
            className={`${box} ${
              n === page
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-accent'
            }`}
          >
            {n}
          </a>
        </span>
      ))}
      {arrow(page + 1, t('pagination.next'), '›')}
      <span className="ml-2 text-xs text-muted-foreground max-md:basis-full max-md:text-center">
        {t('pagination.closedSprints', { total, perPage })}
      </span>
    </nav>
  );
}
