// 条件は { field, op, values } の並びで持ち、そのまま URL に出す。文字列の文法は持たない
export const FIELDS = [
  'title',
  'body',
  'type',
  'category',
  'status',
  'assignee',
  'sprint',
  'tag',
] as const;

export type Field = (typeof FIELDS)[number];
export type Operator = 'contains' | 'in' | 'not_in' | 'blank';

export const OPERATORS: Record<Field, Operator[]> = {
  title: ['contains'],
  body: ['contains'],
  type: ['in', 'not_in'],
  category: ['in', 'not_in', 'blank'],
  status: ['in', 'not_in'],
  assignee: ['in', 'not_in', 'blank'],
  sprint: ['in', 'not_in', 'blank'],
  tag: ['in', 'not_in', 'blank'],
};

export interface Condition {
  field: Field;
  op: Operator;
  values: string[];
}

export interface Choice {
  value: string;
  label: string;
}

export interface Options {
  statuses: (Choice & { done: boolean })[];
  categories: Choice[];
  assignees: Choice[];
  members: Choice[];
  sprints: (Choice & { closed: boolean })[];
  tags: Choice[];
}

export type SortKey =
  | 'number'
  | 'type'
  | 'title'
  | 'category'
  | 'status'
  | 'assignee'
  | 'sprint';

export interface View {
  conditions: Condition[];
  sort: SortKey;
  dir: 'asc' | 'desc';
  page: number;
}

export const MIN_TEXT = 2;

// 何も指定がないときは「完了でない」。隠さず、条件の行として出す
export function defaultConditions(options: Options): Condition[] {
  const done = options.statuses.filter((s) => s.done).map((s) => s.value);
  return done.length ? [{ field: 'status', op: 'not_in', values: done }] : [];
}

const isField = (value: string): value is Field =>
  (FIELDS as readonly string[]).includes(value);

export function readView(search: string, options: Options): View {
  const params = new URLSearchParams(search);
  const rows = new Map<Field, { op?: Operator; values: string[] }>();

  for (const [key, value] of params) {
    const match = key.match(/^c\[(\w+)\]\[(op|v)\](\[\])?$/);
    if (!match || !isField(match[1])) continue;
    const row = rows.get(match[1]) ?? { values: [] };
    if (match[2] === 'op') row.op = value as Operator;
    else row.values.push(value);
    rows.set(match[1], row);
  }

  const conditions: Condition[] = [];
  for (const [field, row] of rows) {
    if (row.op && OPERATORS[field].includes(row.op)) {
      conditions.push({ field, op: row.op, values: row.values });
    }
  }

  // Sprint のメニューの「未完了のチケットを見る」から来たとき
  const unfinished = params.get('unfinished_sprint');
  if (unfinished) {
    return {
      conditions: [
        { field: 'sprint', op: 'in', values: [unfinished] },
        ...defaultConditions(options),
      ],
      sort: 'number',
      dir: 'desc',
      page: 1,
    };
  }

  return {
    // all=1 は「条件をすべて外した」
    conditions:
      rows.size || params.has('all') ? conditions : defaultConditions(options),
    sort: (params.get('sort') as SortKey) || 'number',
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

export function conditionParams(conditions: Condition[]) {
  const params = new URLSearchParams();
  for (const { field, op, values } of conditions) {
    params.append(`c[${field}][op]`, op);
    for (const value of values) params.append(`c[${field}][v][]`, value);
  }
  return params;
}

export function viewParams(view: View, options: Options) {
  const isDefault =
    JSON.stringify(view.conditions) ===
    JSON.stringify(defaultConditions(options));
  const params = isDefault
    ? new URLSearchParams()
    : conditionParams(view.conditions);
  if (!isDefault && view.conditions.length === 0) params.set('all', '1');
  if (view.sort !== 'number') params.set('sort', view.sort);
  if (view.dir !== 'desc') params.set('dir', view.dir);
  if (view.page > 1) params.set('page', String(view.page));
  return params;
}

// サーバーに送る分。値がまだない行と、短すぎる文字は送らない
export const applied = (conditions: Condition[]) =>
  conditions.filter((c) => {
    if (c.op === 'blank') return true;
    if (c.op === 'contains') {
      return (c.values[0]?.trim().length ?? 0) >= MIN_TEXT;
    }
    return c.values.length > 0;
  });
