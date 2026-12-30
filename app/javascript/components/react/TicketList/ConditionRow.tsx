import { ChevronDown, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
  type Choice,
  type Condition,
  type Field,
  MIN_TEXT,
  OPERATORS,
  type Operator,
} from './conditions';

interface Props {
  condition: Condition;
  choices: Choice[];
  onChange: (condition: Condition) => void;
  onRemove: () => void;
}

const boxClass =
  'inline-flex h-9 cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-background px-3 hover:bg-accent';

export default function ConditionRow({
  condition,
  choices,
  onChange,
  onRemove,
}: Props) {
  const { t } = useTranslation();
  const { field, op, values } = condition;
  const fieldName = t(`ticketList.fields.${field}`);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex h-9 w-32 shrink-0 items-center rounded-md border border-input bg-muted/50 px-3">
        {fieldName}
      </span>

      <Select
        label={t('ticketList.opLabel')}
        className="w-40 shrink-0"
        text={t(`ticketList.ops.${op}`)}
      >
        <DropdownMenuRadioGroup
          value={op}
          onValueChange={(next) =>
            onChange({ field, op: next as Operator, values })
          }
        >
          {OPERATORS[field as Field].map((o) => (
            <DropdownMenuRadioItem key={o} value={o}>
              {t(`ticketList.ops.${o}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </Select>

      {op === 'contains' && (
        <input
          type="text"
          value={values[0] ?? ''}
          aria-label={t('ticketList.valueLabel', { field: fieldName })}
          placeholder={t('ticketList.textPlaceholder')}
          minLength={MIN_TEXT}
          onChange={(e) =>
            onChange({ field, op, values: [e.target.value].filter(Boolean) })
          }
          className="h-9 min-w-48 flex-1 rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring"
        />
      )}
      {op === 'blank' && (
        <span className="flex-1 text-muted-foreground">
          {t('ticketList.noValue')}
        </span>
      )}
      {(op === 'in' || op === 'not_in') && (
        <Select
          label={t('ticketList.valueLabel', { field: fieldName })}
          className="min-w-48 flex-1"
          text={
            choices
              .filter((c) => values.includes(c.value))
              .map((c) => c.label)
              .join(t('ticketList.separator')) || t('ticketList.choose')
          }
        >
          {choices.length === 0 && (
            <p className="px-2 py-1.5 text-sm text-muted-foreground">
              {t('ticketList.noChoices')}
            </p>
          )}
          {choices.map((choice) => (
            <DropdownMenuCheckboxItem
              key={choice.value}
              checked={values.includes(choice.value)}
              // 続けて選べるように、閉じない
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={(checked) =>
                onChange({
                  field,
                  op,
                  values: checked
                    ? [...values, choice.value]
                    : values.filter((v) => v !== choice.value),
                })
              }
            >
              {choice.label}
            </DropdownMenuCheckboxItem>
          ))}
        </Select>
      )}

      <button
        type="button"
        onClick={onRemove}
        aria-label={t('ticketList.remove', { field: fieldName })}
        title={t('ticketList.remove', { field: fieldName })}
        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function Select({
  label,
  text,
  className,
  children,
}: {
  label: string;
  text: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${text}`}
        className={`${boxClass} ${className}`}
      >
        <span className="truncate">{text}</span>
        <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 min-w-40">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
