import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  KeyRoundIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  UserIcon,
  Users,
} from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ProjectSidebar from './ProjectSidebar';

export type CurrentUser = {
  username: string;
  email: string;
  imageUrl: string;
  isAdmin: boolean;
  settingsPath: string;
  profilePath: string;
  accessTokensPath: string;
  groupsPath: string;
  signOutPath: string;
};

export type MobileNav =
  | ComponentProps<typeof ProjectSidebar>
  | { admin: { label: string; path: string; current: boolean }[] };

const itemClass =
  'flex min-h-11 items-center gap-2 rounded-md px-3 hover:bg-accent';

function Item({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={itemClass}>
      {children}
    </a>
  );
}

// 幅の狭い画面の引き出しメニュー。サイドバーとユーザーメニューをまとめる
export default function MobileMenu({
  currentUser,
  rootPath,
  nav,
  onSignOut,
}: {
  currentUser: CurrentUser;
  rootPath: string;
  nav?: MobileNav | null;
  onSignOut: () => void;
}) {
  const { t } = useTranslation();
  const onProjectList = window.location.pathname === rootPath;

  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger
        aria-label={t('action.openMenu')}
        className="-ml-2 flex size-11 items-center justify-center rounded-md hover:bg-accent md:hidden"
      >
        <MenuIcon size={20} />
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[82vw] max-w-80 flex-col border-r bg-background text-sm"
        >
          <DialogPrimitive.Title className="sr-only">
            {t('action.menu')}
          </DialogPrimitive.Title>

          <div className="border-b p-2">
            <a
              href={rootPath}
              aria-current={onProjectList ? 'page' : undefined}
              className={`${itemClass} ${onProjectList ? 'bg-accent font-medium' : ''}`}
            >
              <LayoutGridIcon size={16} />
              {t('title.projectList')}
            </a>
          </div>

          {nav && 'project' in nav ? (
            <ProjectSidebar {...nav} drawer />
          ) : nav ? (
            <nav className="flex-1 overflow-y-auto p-2">
              {nav.admin.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  aria-current={item.current ? 'page' : undefined}
                  className={`${itemClass} ${item.current ? 'bg-accent font-medium' : ''}`}
                >
                  {item.label}
                </a>
              ))}
            </nav>
          ) : null}

          {/* 間に並べるものがない画面では、下に離さず上に詰める */}
          <div className={nav ? 'border-t p-2' : 'p-2'}>
            <div className="flex items-center gap-2 px-3 py-2">
              <img
                src={currentUser.imageUrl}
                width={32}
                className="rounded"
                alt=""
              />
              <div className="min-w-0">
                <p className="truncate">{currentUser.username}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {currentUser.email}
                </p>
              </div>
            </div>
            <div className="flex flex-col">
              <Item href={currentUser.profilePath}>
                <UserIcon size={14} />
                {t('settings.profile')}
              </Item>
              <Item href={currentUser.accessTokensPath}>
                <KeyRoundIcon size={14} />
                {t('settings.accessTokens')}
              </Item>
              <Item href={currentUser.groupsPath}>
                <Users size={14} />
                {t('settings.groups')}
              </Item>
              {currentUser.isAdmin && (
                <Item href={currentUser.settingsPath}>
                  <SettingsIcon size={14} />
                  {t('title.applicationSettings')}
                </Item>
              )}
              <button type="button" onClick={onSignOut} className={itemClass}>
                <LogOutIcon size={14} />
                {t('action.signOut')}
              </button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
