import {
  KeyRoundIcon,
  LogOutIcon,
  PaletteIcon,
  SettingsIcon,
  UserIcon,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover';
import { THEME_PREVIEWS } from '~/lib/theme-previews';
import { getDemoTheme, setDemoTheme } from '~/lib/theme-utils';
import { cn } from '~/lib/utils';
import MobileMenu, { type CurrentUser, type MobileNav } from './MobileMenu';
import AppIcon from './shared/AppIcon';

type Props = {
  currentUser?: CurrentUser;
  signInPath: string;
  rootPath: string;
  demoMode?: boolean;
  siteName: string;
  hideSignIn?: boolean;
  nav?: MobileNav | null;
  // 幅の狭い画面で、製品名の代わりに出す画面名
  title?: string | null;
};

function DemoThemePicker() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(getDemoTheme);
  const [open, setOpen] = useState(false);

  const handleSelect = (key: string) => {
    setSelected(key);
    setDemoTheme(key);
    setOpen(false);
  };

  const currentTheme = THEME_PREVIEWS.find((t) => t.key === selected);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <PaletteIcon size={14} />
          {currentTheme ? (
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/10"
                style={{ backgroundColor: currentTheme.primary }}
              />
              {currentTheme.label}
            </span>
          ) : (
            <span>{t('settings.theme.default')}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          {t('settings.theme.demoLabel', {
            defaultValue: 'Preview theme (saved locally)',
          })}
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {/* Default option */}
          <button
            type="button"
            onClick={() => handleSelect('')}
            className={cn(
              'flex flex-col items-center gap-1 rounded-md border p-1.5 text-center transition-all hover:border-primary',
              selected === ''
                ? 'border-primary ring-1 ring-primary'
                : 'border-border',
            )}
          >
            <span className="flex gap-0.5">
              <span className="h-3.5 w-3.5 rounded-full border border-black/10 bg-zinc-900" />
            </span>
            <span className="text-[10px] leading-tight">Default</span>
          </button>

          {THEME_PREVIEWS.map((theme) => (
            <button
              key={theme.key}
              type="button"
              onClick={() => handleSelect(theme.key)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-md border p-1.5 text-center transition-all hover:border-primary',
                selected === theme.key
                  ? 'border-primary ring-1 ring-primary'
                  : 'border-border',
              )}
              style={{ backgroundColor: theme.background }}
            >
              <span className="flex gap-0.5">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: theme.primary }}
                />
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: theme.accent }}
                />
              </span>
              <span
                className="line-clamp-1 text-[10px] leading-tight"
                style={{ color: theme.primary }}
              >
                {theme.label}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function signOut(signOutPath: string) {
  const csrfToken =
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
      ?.content ?? '';
  const form = document.createElement('form');
  form.method = 'post';
  form.action = signOutPath;
  const methodInput = document.createElement('input');
  methodInput.type = 'hidden';
  methodInput.name = '_method';
  methodInput.value = 'delete';
  const csrfInput = document.createElement('input');
  csrfInput.type = 'hidden';
  csrfInput.name = 'authenticity_token';
  csrfInput.value = csrfToken;
  form.append(methodInput, csrfInput);
  document.body.appendChild(form);
  form.submit();
}

export default function Header({
  currentUser,
  signInPath,
  rootPath,
  demoMode,
  hideSignIn,
  siteName,
  nav,
  title,
}: Props) {
  const { t } = useTranslation();
  return (
    <header className="h-(--header-height) border-b">
      <nav className="flex h-full items-center justify-between px-4">
        <div className="flex min-h-11 min-w-0 items-center gap-1 md:min-h-0">
          {currentUser && (
            <MobileMenu
              currentUser={currentUser}
              rootPath={rootPath}
              nav={nav}
              onSignOut={() => signOut(currentUser.signOutPath)}
            />
          )}
          {title && (
            <span className="truncate font-semibold md:hidden">{title}</span>
          )}
          <a
            href={rootPath}
            className={`flex items-center gap-2 font-bold tracking-tight ${title ? 'max-md:hidden' : ''}`}
          >
            <AppIcon />
            {siteName}
          </a>
        </div>

        {!currentUser && !hideSignIn && (
          <Button variant="ghost" size="sm" className="md:hidden" asChild>
            <a href={signInPath}>{t('action.signIn')}</a>
          </Button>
        )}

        <ul className="hidden md:flex items-center gap-1">
          {demoMode && (
            <li>
              <DemoThemePicker />
            </li>
          )}

          {currentUser?.isAdmin && (
            <li>
              <Button variant="ghost" size="sm" asChild>
                <a href={currentUser.settingsPath}>
                  <SettingsIcon size={14} />
                  {t('action.settings')}
                </a>
              </Button>
            </li>
          )}

          <li>
            {currentUser ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <img
                      src={currentUser.imageUrl}
                      width={24}
                      className="rounded"
                      alt={currentUser.username}
                    />
                    <span>{currentUser.username}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-60">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <img
                      src={currentUser.imageUrl}
                      width={32}
                      className="rounded"
                      alt=""
                    />
                    <div className="min-w-0 text-sm">
                      <p className="truncate">{currentUser.username}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {currentUser.email}
                      </p>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <a href={currentUser.profilePath}>
                      <UserIcon size={14} />
                      {t('settings.profile')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={currentUser.accessTokensPath}>
                      <KeyRoundIcon size={14} />
                      {t('settings.accessTokens')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={currentUser.groupsPath}>
                      <Users size={14} />
                      {t('settings.groups')}
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => signOut(currentUser.signOutPath)}
                  >
                    <LogOutIcon size={14} />
                    {t('action.signOut')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !hideSignIn ? (
              <Button variant="ghost" size="sm" asChild>
                <a href={signInPath}>{t('action.signIn')}</a>
              </Button>
            ) : null}
          </li>
        </ul>
      </nav>
    </header>
  );
}
