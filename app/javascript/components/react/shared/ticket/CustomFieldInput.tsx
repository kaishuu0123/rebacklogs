import { ChevronsUpDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CustomField } from '../types';

const inputClass =
  'h-[34px] w-full min-w-0 rounded-lg border border-border bg-background px-2 text-[0.9375rem] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

// 打つ欄は離れたときに、選ぶ欄は選んだときに保存する。空は「消す」
export default function CustomFieldInput({
  field,
  initialValue,
  onSave,
}: {
  field: CustomField;
  initialValue: string;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => setValue(initialValue), [initialValue]);
  const id = `custom-field-${field.id}`;
  const save = () => {
    if (value !== initialValue) onSave(value);
  };

  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-xs text-muted-foreground">
        {field.title}
      </label>
      {field.field_type === 'select' ? (
        <div className="relative">
          <select
            id={id}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              onSave(e.target.value);
            }}
            // ほかの選ぶ欄と同じ見た目にする
            className={`${inputClass} cursor-pointer appearance-none bg-none! pr-7 disabled:cursor-default`}
          >
            <option value="">-</option>
            {/* 選べる値から外したあとも、入っている値は出す */}
            {initialValue && !field.options.includes(initialValue) && (
              <option value={initialValue}>{initialValue}</option>
            )}
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronsUpDown
            size={12}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground"
          />
        </div>
      ) : (
        <input
          id={id}
          type={field.field_type}
          step={field.field_type === 'number' ? 'any' : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          placeholder="–"
          className={inputClass}
        />
      )}
    </div>
  );
}
