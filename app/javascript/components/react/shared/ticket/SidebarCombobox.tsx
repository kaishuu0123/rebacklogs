import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover';
import { categoryBadgeStyle } from '../colorUtils';

type ComboboxOption = {
  value: string;
  label: string;
  color?: string;
  image?: string;
};

export default function SidebarCombobox({
  label,
  value,
  options,
  onChange,
  badge = false,
}: {
  label: string;
  value: string;
  options: ComboboxOption[];
  onChange: (val: string) => void;
  // 選んだ値を色付きのバッジで出す
  badge?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-[34px] w-full rounded-lg border border-border bg-background px-2 text-[0.9375rem] items-center justify-between text-left hover:bg-accent"
          >
            <span className="flex items-center gap-1.5 truncate">
              {selected?.color && !badge && (
                <span
                  className="inline-block h-3 w-3 shrink-0 rounded-sm border border-black/10"
                  style={{ backgroundColor: selected.color }}
                />
              )}
              {selected?.image && (
                <img src={selected.image} className="h-4 w-4 rounded" alt="" />
              )}
              <span
                className={
                  badge && selected?.color
                    ? 'truncate rounded-md px-1.5 text-xs leading-5'
                    : 'truncate'
                }
                style={
                  badge && selected?.color
                    ? categoryBadgeStyle(selected.color)
                    : undefined
                }
              >
                {selected?.label ?? '-'}
              </span>
            </span>
            <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-0" align="start">
          <Command>
            <CommandInput placeholder={t('title.search')} className="h-8" />
            <CommandList>
              <CommandEmpty className="py-3">
                {t('message.notFound')}
              </CommandEmpty>
              <CommandGroup>
                {options.map((o) => (
                  <CommandItem
                    key={o.value}
                    value={o.label}
                    onSelect={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                  >
                    {o.color && (
                      <span
                        className="inline-block h-3 w-3 shrink-0 rounded-sm border border-black/10"
                        style={{ backgroundColor: o.color }}
                      />
                    )}
                    {o.image && (
                      <img src={o.image} className="h-4 w-4 rounded" alt="" />
                    )}
                    <span className="truncate">{o.label}</span>
                    {o.value === value && (
                      <Check className="ml-auto h-3 w-3 shrink-0" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
