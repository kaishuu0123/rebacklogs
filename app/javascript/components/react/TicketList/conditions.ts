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

type BaseField = (typeof FIELDS)[number];
// cf_<id> はカスタムフィールド
export type Field = BaseField | `cf_${number}`;
export type Operator =
  | 'contains'
  | 'in'
  | 'not_in'
  | 'blank'
  | 'eq'
  | 'gte'
  | 'lte';

const OPERATORS: Record<BaseField, Operator[]> = {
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

export interface CustomFieldOption {
  id: number;
  title: string;
  type: 'text' | 'number' | 'select' | 'date';
  options: string[];
}

export interface Options {
  statuses: (Choice & { done: boolean })[];
  categories: Choice[];
  assignees: Choice[];
  members: Choice[];
  sprints: (Choice & { closed: boolean })[];
  tags: Choice[];
  customFields: CustomFieldOption[];
}

export const customField = (field: string, options: Options) =>
  options.customFields.find((f) => `cf_${f.id}` === field);

export const allFields = (options: Options): Field[] => [
  ...FIELDS,
  ...options.customFields.map((f) => `cf_${f.id}` as const),
];

const CUSTOM_OPERATORS: Record<CustomFieldOption['type'], Operator[]> = {
  text: ['contains', 'blank'],
  select: ['in', 'not_in', 'blank'],
  number: ['eq', 'gte', 'lte', 'blank'],
  date: ['eq', 'gte', 'lte', 'blank'],
};

// 知らない項目なら空
export function operatorsFor(field: string, options: Options): Operator[] {
  if (field in OPERATORS) return OPERATORS[field as BaseField];
  const custom = customField(field, options);
  return custom ? CUSTOM_OPERATORS[custom.type] : [];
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

const isField = (value: string, options: Options): value is Field =>
  operatorsFor(value, options).length > 0;

export function readView(search: string, options: Options): View {
  const params = new URLSearchParams(search);
  const rows = new Map<Field, { op?: Operator; values: string[] }>();

  for (const [key, value] of params) {
    const match = key.match(/^c\[(\w+)\]\[(op|v)\](\[\])?$/);
    if (!match || !isField(match[1], options)) continue;
    const row = rows.get(match[1]) ?? { values: [] };
    if (match[2] === 'op') row.op = value as Operator;
    else row.values.push(value);
    rows.set(match[1], row);
  }

  const conditions: Condition[] = [];
  for (const [field, row] of rows) {
    if (row.op && operatorsFor(field, options).includes(row.op)) {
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
    return (c.values[0] ?? '') !== '';
  });
