import { CheckIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { THEME_PREVIEWS, type ThemePreview } from '~/lib/theme-previews';
import { cn } from '~/lib/utils';

// 何も選ばないときの色(shadcn の初期の色)
const DEFAULT_PREVIEW = {
  key: '',
  primary: '#0a0a0a',
  accent: '#f5f5f5',
  secondary: '#e5e5e5',
  muted: '#fafafa',
  background: '#ffffff',
};

interface ThemePickerProps {
  currentTheme: string;
  inputName: string;
}

function ThemeCard({
  theme,
  selected,
  onSelect,
}: {
  theme: ThemePreview;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(theme.key)}
      aria-pressed={selected}
      className={cn(
        'group relative flex flex-col gap-2 rounded-lg border p-3 text-left transition-all hover:border-primary hover:shadow-sm',
        selected
          ? 'border-primary ring-2 ring-primary ring-offset-1'
          : 'border-border',
      )}
      style={{ backgroundColor: theme.background }}
    >
      {selected && (
        <div className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <CheckIcon className="h-2.5 w-2.5" />
        </div>
      )}

      {/* Color chips */}
      <div className="flex gap-1">
        <span
          className="h-5 w-5 rounded-full border border-black/10"
          style={{ backgroundColor: theme.primary }}
        />
        <span
          className="h-5 w-5 rounded-full border border-black/10"
          style={{ backgroundColor: theme.accent }}
        />
        <span
          className="h-5 w-5 rounded-full border border-black/10"
          style={{ backgroundColor: theme.secondary }}
        />
        <span
          className="h-5 w-5 rounded-full border border-black/10"
          style={{ backgroundColor: theme.muted }}
        />
      </div>

      <span
        className="text-xs font-medium leading-tight"
        style={{ color: theme.primary }}
      >
        {theme.label}
      </span>
    </button>
  );
}

// 最初から並べるもの。ほかは名前で探すか、すべてを開く
const MAIN_KEYS = [
  '',
  'modern-minimal',
  'violet-bloom',
  'claude',
  'catppuccin',
  'nature',
];

export default function ThemePicker({
  currentTheme,
  inputName,
}: ThemePickerProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(currentTheme || '');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const themes: ThemePreview[] = [
    { ...DEFAULT_PREVIEW, label: t('settings.theme.default') },
    ...THEME_PREVIEWS,
  ];
  const keyword = query.trim().toLowerCase();
  // 保存してあるテーマは、主なものでなくても並べる
  const shown = keyword
    ? themes.filter((theme) => theme.label.toLowerCase().includes(keyword))
    : showAll
      ? themes
      : [...MAIN_KEYS, currentTheme]
          .filter((key, i, keys) => keys.indexOf(key) === i)
          .flatMap((key) => themes.filter((theme) => theme.key === key));

  return (
    <div className="space-y-3">
      <input type="hidden" name={inputName} value={selected} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('settings.theme.title')}</h2>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // Enter で設定が保存されないようにする
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          placeholder={t('settings.theme.search')}
          aria-label={t('settings.theme.search')}
          className="h-9 w-56 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {shown.map((theme) => (
          <ThemeCard
            key={theme.key}
            theme={theme}
            selected={selected === theme.key}
            onSelect={setSelected}
          />
        ))}
      </div>
      {shown.length === 0 && (
        <p className="text-muted-foreground">{t('settings.theme.notFound')}</p>
      )}

      {!keyword && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          className="cursor-pointer text-sm underline text-muted-foreground hover:text-foreground"
        >
          {showAll
            ? t('settings.theme.showLess')
            : t('settings.theme.showAll', { count: themes.length })}
        </button>
      )}
    </div>
  );
}
