import type { TFunction } from 'i18next';

export const toDate = (d: string | null) => (d ? d.substring(0, 10) : null);

export function formatSprintPeriod(
  t: TFunction,
  start: string | null,
  end: string | null,
) {
  return start
    ? t('message.sprintPeriod', { from: toDate(start), to: toDate(end) ?? '' })
    : t('message.noPeriodSpecified');
}
