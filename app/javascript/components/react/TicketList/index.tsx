import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ArrowDown, ArrowUp, Plus, User } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import { useProjectChannel } from '~/hooks/useProjectChannel';
import api from '~/lib/api';
import { type Access, AccessContext, useAccess } from '../shared/access';
import { categoryBadgeStyle } from '../shared/colorUtils';
import SyncIndicator from '../shared/SyncIndicator';
import TicketPanel from '../shared/TicketPanel';
import { badgeHover } from '../shared/ticketBadge';
import { type OpenTicket, useOpenTicket } from '../shared/useOpenTicket';
import ViewerBanner from '../shared/ViewerBanner';
import BulkBar from './BulkBar';
import ConditionRow from './ConditionRow';
import {
  allFields,
  applied,
  type Choice,
  type Condition,
  conditionParams,
  customField,
  type Field,
  type Options,
  operatorsFor,
  readView,
  type SortKey,
  type View,
  viewParams,
} from './conditions';
import TicketCards from './TicketCards';

interface Row {
  id: number;
  generation_number: number;
  type: 'stories' | 'tasks';
  number: string;
  title: string;
  category: { id: number; title: string; color: string | null } | null;
  status: { id: number; title: string } | null;
  assignee: { id: number; username: string } | null;
  sprint: { id: number; title: string; closed: boolean } | null;
}

interface Result {
  page: number;
  more: boolean;
  tickets: Row[];
}

interface Props {
  projectId: string;
  projectTitle: string;
  options: Options;
  initialTicket?: OpenTicket | null;
  access: Access;
}

const PER_PAGE = 50;
const COLUMNS: SortKey[] = [
  'number',
  'type',
  'title',
  'category',
  'status',
  'assignee',
  'sprint',
];

const queryClient = new QueryClient();

export default function TicketList(props: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <AccessContext.Provider value={props.access}>
        <TicketListContent {...props} />
      </AccessContext.Provider>
    </QueryClientProvider>
  );
}

// 打っている間は問い合わせない
function useDebounced(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function TicketListContent({
  projectId,
  projectTitle,
  options,
  initialTicket,
}: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { canWrite } = useAccess();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const narrow = useIsNarrow();
  // スマホでは、条件はふだん 1 行に畳む
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const { lastReceivedAt, connectionStatus } = useProjectChannel(projectId);
  const [view, setView] = useState<View>(() =>
    readView(window.location.search, options),
  );
  const viewRef = useRef(view);
  viewRef.current = view;
  const {
    ticket,
    full,
    openTicket,
    closeTicket,
    expand,
    shrink,
    backToList,
    draftRef,
  } = useOpenTicket(initialTicket);

  // 条件を URL に出す。パスと ?ticket= はそのまま
  const writeUrl = useCallback(() => {
    const url = new URL(window.location.href);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(c\[|all$|sort$|dir$|page$|unfinished_sprint$)/.test(key))
        url.searchParams.delete(key);
    }
    for (const [key, value] of viewParams(viewRef.current, options)) {
      url.searchParams.append(key, value);
    }
    window.history.replaceState(window.history.state, '', url);
  }, [options]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 条件が変わるたびに書く
  useEffect(writeUrl, [view, writeUrl]);

  // パネルを閉じて履歴を戻ると URL が開く前の条件になるので、書き直す
  useEffect(() => {
    const onPopState = () => setTimeout(writeUrl);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [writeUrl]);

  const search = conditionParams(applied(view.conditions));
  search.set('sort', view.sort);
  search.set('dir', view.dir);
  search.set('page', String(view.page));
  const query = useDebounced(search.toString(), 300);

  const { data, error, isFetching, refetch } = useQuery<Result>({
    queryKey: ['ticketList', projectId, query],
    // 前の問い合わせは中断する
    queryFn: ({ signal }) =>
      api
        .get<Result>(`/projects/${projectId}/tickets.json?${query}`, { signal })
        .then((r) => r.data),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // 条件や並びを変えたら、選んだものは捨てる
  // biome-ignore lint/correctness/useExhaustiveDependencies: 問い合わせが変わるたび
  useEffect(() => setSelectedIds([]), [query]);

  // 条件や並びを変えたら、1 ページ目に戻る
  const change = (next: Partial<View>) =>
    setView((current) => ({ ...current, page: 1, ...next }));
  const setConditions = (conditions: Condition[]) => change({ conditions });

  const choicesFor = (field: Field): Choice[] => {
    switch (field) {
      case 'type':
        return [
          { value: 'story', label: t('title.story') },
          { value: 'task', label: t('title.task') },
        ];
      case 'status':
        return options.statuses;
      case 'category':
        return options.categories;
      case 'assignee':
        return [
          { value: 'me', label: t('ticketList.me') },
          ...options.assignees,
        ];
      case 'sprint':
        return options.sprints;
      case 'tag':
        return options.tags;
      default:
        return (
          customField(field, options)?.options.map((value) => ({
            value,
            label: value,
          })) ?? []
        );
    }
  };

  const nameOf = (field: Field) =>
    customField(field, options)?.title ?? t(`ticketList.fields.${field}`);
  const operatorsOf = (field: Field) => operatorsFor(field, options);
  const fields = allFields(options);

  // 表の値を押すと、その値が条件に入る
  const addValue = (field: Field, value: string) => {
    const current = view.conditions.find((c) => c.field === field);
    const values =
      current?.op === 'in' && !current.values.includes(value)
        ? [...current.values, value]
        : [value];
    const next: Condition = { field, op: 'in', values };
    setConditions(
      current
        ? view.conditions.map((c) => (c.field === field ? next : c))
        : [...view.conditions, next],
    );
  };

  // 担当者 = 自分の行を 1 つ足すだけ。個人ごとの保存はしない
  const onlyMine = () => {
    const mine: Condition = { field: 'assignee', op: 'in', values: ['me'] };
    setConditions(
      view.conditions.some((c) => c.field === 'assignee')
        ? view.conditions.map((c) => (c.field === 'assignee' ? mine : c))
        : [...view.conditions, mine],
    );
  };

  const unused = fields.filter(
    (field) => !view.conditions.some((c) => c.field === field),
  );

  const select = (id: number, checked: boolean) =>
    setSelectedIds((ids) =>
      checked ? [...ids, id] : ids.filter((other) => other !== id),
    );

  const summary = view.conditions
    .filter((c) => applied([c]).length > 0)
    .map(({ field, op, values }) =>
      t(`ticketList.summary.${op}`, {
        field: nameOf(field),
        value: ['contains', 'eq', 'gte', 'lte'].includes(op)
          ? values[0]
          : choicesFor(field)
              .filter((c) => values.includes(c.value))
              .map((c) => c.label)
              .join(t('ticketList.separator')),
      }),
    );
  const collapsed = narrow && !conditionsOpen;

  const rows = data?.tickets ?? [];
  const selected = rows.filter((row) => selectedIds.includes(row.id));
  const from = ((data?.page ?? 1) - 1) * PER_PAGE + 1;
  const status = isAxiosError(error) ? error.response?.status : undefined;
  const errorText =
    status === 429
      ? t('ticketList.rateLimited')
      : status === 503
        ? t('ticketList.timeout')
        : t('ticketList.failed');

  return (
    <div className="flex items-start">
      <div
        className={`min-w-0 flex-1 text-sm ${ticket && full ? 'hidden' : ''}`}
      >
        {/* スマホの画面名は、アプリのヘッダーに出す */}
        <div className="sticky top-0 z-10 flex items-center gap-1.5 bg-background px-5 py-3.5 max-md:hidden">
          <a href={`/projects/${projectId}`} className="shrink-0">
            {projectTitle}
          </a>
          <span className="text-muted-foreground/40">/</span>
          <h1 className="font-medium">{t('title.ticketList')}</h1>
          <span className="ml-auto">
            <SyncIndicator
              connectionStatus={connectionStatus}
              lastReceivedAt={lastReceivedAt}
            />
          </span>
        </div>
        <ViewerBanner />

        <div
          className={`space-y-4 px-7 pb-8 max-md:px-4 max-md:pt-3 ${selected.length > 0 ? 'max-md:pb-24' : ''}`}
        >
          {collapsed && (
            <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  {t('ticketList.heading')}
                </p>
                <p className="break-words">
                  {summary.join(t('ticketList.separator')) ||
                    t('ticketList.noConditions')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConditionsOpen(true)}
                className="h-9 shrink-0 rounded-md border border-input bg-background px-3"
              >
                {t('ticketList.changeConditions')}
              </button>
            </div>
          )}
          <section
            aria-label={t('ticketList.heading')}
            hidden={collapsed}
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-muted-foreground">
                {t('ticketList.heading')}
              </h2>
              <button
                type="button"
                onClick={onlyMine}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 hover:bg-accent"
              >
                <User size={16} />
                {t('ticketList.mine')}
              </button>
            </div>
            {view.conditions.map((condition) => (
              <ConditionRow
                key={condition.field}
                condition={condition}
                choices={choicesFor(condition.field)}
                unused={unused}
                fields={fields}
                nameOf={nameOf}
                operatorsOf={operatorsOf}
                inputType={
                  ({ number: 'number', date: 'date' } as const)[
                    customField(condition.field, options)?.type as
                      | 'number'
                      | 'date'
                  ] ?? 'text'
                }
                onChange={(next) =>
                  setConditions(
                    view.conditions.map((c) =>
                      c.field === condition.field ? next : c,
                    ),
                  )
                }
                onRemove={() =>
                  setConditions(
                    view.conditions.filter((c) => c.field !== condition.field),
                  )
                }
              />
            ))}
            {unused.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 hover:bg-accent">
                  <Plus size={16} />
                  {t('ticketList.addCondition')}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-40">
                  {unused.map((field) => (
                    <DropdownMenuItem
                      key={field}
                      onSelect={() =>
                        setConditions([
                          ...view.conditions,
                          { field, op: operatorsOf(field)[0], values: [] },
                        ])
                      }
                    >
                      {nameOf(field)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {narrow && (
              <button
                type="button"
                onClick={() => setConditionsOpen(false)}
                className="h-9 w-full rounded-md border border-input"
              >
                {t('ticketList.closeConditions')}
              </button>
            )}
          </section>

          {canWrite && selected.length > 0 && (
            <BulkBar
              narrow={narrow}
              projectId={projectId}
              selected={selected}
              options={options}
              onClear={() => setSelectedIds([])}
              onChanged={() =>
                qc.invalidateQueries({
                  predicate: ({ queryKey }) =>
                    ['ticketList', 'stories', 'tasks'].includes(
                      queryKey[0] as string,
                    ),
                })
              }
            />
          )}

          {error ? (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-lg border border-destructive/40 px-4 py-3"
            >
              <span>{errorText}</span>
              <button
                type="button"
                onClick={() => refetch()}
                className="cursor-pointer underline"
              >
                {t('ticketList.retry')}
              </button>
            </div>
          ) : !data ? (
            <p className="text-muted-foreground">{t('ticketList.loading')}</p>
          ) : (
            <>
              {/* 表の見出しがないので、並び順は選択欄にする */}
              {narrow && (
                <div className="flex items-center justify-end gap-2">
                  <select
                    aria-label={t('ticketList.sort')}
                    value={view.sort}
                    onChange={(e) =>
                      change({ sort: e.target.value as SortKey })
                    }
                    className="h-9 rounded-md border border-input bg-background px-2"
                  >
                    {COLUMNS.map((column) => (
                      <option key={column} value={column}>
                        {column === 'number'
                          ? t('ticketList.number')
                          : t(`ticketList.fields.${column}`)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={t(`ticketList.dir.${view.dir}`)}
                    onClick={() =>
                      change({ dir: view.dir === 'asc' ? 'desc' : 'asc' })
                    }
                    className="inline-flex size-9 items-center justify-center rounded-md border border-input"
                  >
                    {view.dir === 'asc' ? (
                      <ArrowUp size={16} />
                    ) : (
                      <ArrowDown size={16} />
                    )}
                  </button>
                </div>
              )}
              <div
                className={`overflow-x-auto rounded-lg border shadow-card ${isFetching ? 'opacity-70' : ''}`}
              >
                {narrow ? (
                  <TicketCards
                    rows={rows}
                    openedId={ticket?.id ?? null}
                    selectedIds={canWrite ? selectedIds : null}
                    onSelect={select}
                    onOpen={({ type, id, number }) =>
                      openTicket({ type, id, number })
                    }
                  />
                ) : (
                  <table className="w-full">
                    <thead className="bg-muted/50 text-muted-foreground">
                      <tr>
                        {canWrite && (
                          <th className="w-0 py-2 pl-3">
                            <input
                              type="checkbox"
                              aria-label={t('ticketList.selectAll')}
                              checked={
                                rows.length > 0 &&
                                selected.length === rows.length
                              }
                              ref={(input) => {
                                if (input) {
                                  input.indeterminate =
                                    selected.length > 0 &&
                                    selected.length < rows.length;
                                }
                              }}
                              onChange={(e) =>
                                setSelectedIds(
                                  e.target.checked ? rows.map((r) => r.id) : [],
                                )
                              }
                              className="size-4 cursor-pointer align-middle accent-primary"
                            />
                          </th>
                        )}
                        {COLUMNS.map((column) => (
                          <th
                            key={column}
                            aria-sort={
                              view.sort === column
                                ? view.dir === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : undefined
                            }
                            className="whitespace-nowrap px-3 py-2 text-left font-normal"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                change({
                                  sort: column,
                                  dir:
                                    view.sort === column && view.dir === 'asc'
                                      ? 'desc'
                                      : 'asc',
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                            >
                              {column === 'number'
                                ? t('ticketList.number')
                                : t(`ticketList.fields.${column}`)}
                              {view.sort === column &&
                                (view.dir === 'asc' ? (
                                  <ArrowUp size={14} />
                                ) : (
                                  <ArrowDown size={14} />
                                ))}
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <TicketRow
                          key={row.id}
                          row={row}
                          selected={
                            ticket?.id === row.id ||
                            selectedIds.includes(row.id)
                          }
                          checked={
                            canWrite ? selectedIds.includes(row.id) : null
                          }
                          onCheck={(checked) => select(row.id, checked)}
                          onOpen={() =>
                            openTicket({
                              type: row.type,
                              id: row.id,
                              number: row.number,
                            })
                          }
                          onFilter={addValue}
                        />
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {rows.length === 0 && (
                <p className="rounded-lg border border-dashed px-4 py-5 text-center text-muted-foreground">
                  {t('ticketList.empty')}
                </p>
              )}
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span role="status">
                  {rows.length > 0 &&
                    (data.page === 1 && !data.more
                      ? t('ticketList.count', { count: rows.length })
                      : t('ticketList.range', {
                          from,
                          to: from + rows.length - 1,
                        }))}
                </span>
                {(data.page > 1 || data.more) && (
                  <span className="flex gap-2">
                    <PageButton
                      disabled={data.page <= 1}
                      onClick={() => change({ page: data.page - 1 })}
                    >
                      {t('ticketList.previous')}
                    </PageButton>
                    <PageButton
                      disabled={!data.more}
                      onClick={() => change({ page: data.page + 1 })}
                    >
                      {t('ticketList.next')}
                    </PageButton>
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {ticket && (
        <TicketPanel
          ticket={ticket}
          onClose={closeTicket}
          onOpenTicket={openTicket}
          full={full}
          onExpand={expand}
          onShrink={shrink}
          onBack={backToList}
          backLabel={t('action.backToTicketList')}
          crumbs={[projectTitle, t('title.ticketList')]}
          projectId={projectId}
          draftRef={draftRef}
          onSuccess={() =>
            qc.invalidateQueries({ queryKey: ['ticketList', projectId] })
          }
        />
      )}
    </div>
  );
}

function PageButton({
  disabled,
  onClick,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-8 cursor-pointer items-center rounded-md border border-input px-3 text-sm text-foreground hover:bg-accent disabled:cursor-default disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function TicketRow({
  row,
  selected,
  checked,
  onCheck,
  onOpen,
  onFilter,
}: {
  row: Row;
  selected: boolean;
  // 書けない人には、選ぶ欄を出さない（null）
  checked: boolean | null;
  onCheck: (checked: boolean) => void;
  onOpen: () => void;
  onFilter: (field: Field, value: string) => void;
}) {
  const { t } = useTranslation();
  const typeName = row.type === 'tasks' ? t('title.task') : t('title.story');
  const value = (field: Field, id: string, label: string) => (
    <button
      type="button"
      onClick={() => onFilter(field, id)}
      title={t('ticketList.addValue', { value: label })}
      className="cursor-pointer whitespace-nowrap rounded hover:underline"
    >
      {label}
    </button>
  );
  const none = <span className="text-muted-foreground">—</span>;

  return (
    <tr className={`border-t ${selected ? 'bg-muted' : 'hover:bg-muted/40'}`}>
      {checked !== null && (
        <td className="w-0 py-2 pl-3">
          <input
            type="checkbox"
            aria-label={t('ticketList.select', { number: row.number })}
            checked={checked}
            onChange={(e) => onCheck(e.target.checked)}
            className="size-4 cursor-pointer align-middle accent-primary"
          />
        </td>
      )}
      <td className="whitespace-nowrap px-3 py-2">
        <button
          type="button"
          onClick={onOpen}
          className={`cursor-pointer rounded-md border bg-background px-1.5 py-px font-mono text-xs text-muted-foreground ${badgeHover}`}
        >
          {row.number}
        </button>
      </td>
      <td className="px-3 py-2 md:py-2.5">
        {value('type', row.type === 'tasks' ? 'task' : 'story', typeName)}
      </td>
      <td className="w-full min-w-48 px-3 py-2 md:py-2.5">
        <button
          type="button"
          onClick={onOpen}
          className="cursor-pointer text-left hover:underline"
        >
          {row.title}
        </button>
      </td>
      <td className="px-3 py-2 md:py-2.5">
        {row.category ? (
          <button
            type="button"
            onClick={() => onFilter('category', String(row.category?.id))}
            title={t('ticketList.addValue', { value: row.category.title })}
            style={categoryBadgeStyle(row.category.color)}
            className="cursor-pointer whitespace-nowrap rounded-md px-1.5 py-px text-xs"
          >
            {row.category.title}
          </button>
        ) : (
          none
        )}
      </td>
      <td className="px-3 py-2 md:py-2.5">
        {row.status
          ? value('status', String(row.status.id), row.status.title)
          : none}
      </td>
      <td className="px-3 py-2 md:py-2.5">
        {row.assignee
          ? value('assignee', String(row.assignee.id), row.assignee.username)
          : none}
      </td>
      <td className="px-3 py-2 md:py-2.5">
        {row.sprint
          ? value('sprint', String(row.sprint.id), row.sprint.title)
          : none}
      </td>
    </tr>
  );
}
