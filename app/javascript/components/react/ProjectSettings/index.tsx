import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import CustomFields from './CustomFields';
import GeneralSettings from './GeneralSettings';
import Members from './Members';
import TicketCategories from './TicketCategories';
import TicketStatuses from './TicketStatuses';

type Tab = 'general' | 'groups' | 'categories' | 'statuses' | 'fields';

interface Props {
  projectId: string;
  projectTitle: string;
  projectPath: string;
  activeTab?: string;
  archived?: boolean;
}

const queryClient = new QueryClient();

export default function ProjectSettings({
  activeTab = 'general',
  ...props
}: Props) {
  return (
    <QueryClientProvider client={queryClient}>
      <ProjectSettingsInner {...props} activeTab={activeTab as Tab} />
    </QueryClientProvider>
  );
}

function ProjectSettingsInner({
  projectId,
  activeTab,
  archived = false,
}: Omit<Props, 'activeTab'> & { activeTab: Tab }) {
  const { t } = useTranslation();

  const tabs: { id: Tab; label: string }[] = [
    { id: 'general', label: t('settings.tabs.general') },
    { id: 'groups', label: t('settings.members') },
    { id: 'categories', label: t('settings.tabs.categories') },
    { id: 'statuses', label: t('settings.tabs.statuses') },
    { id: 'fields', label: t('settings.tabs.fields') },
  ];

  const tabUrl = (id: Tab) => `${window.location.pathname}?tab=${id}`;

  return (
    <div className="px-6 py-4 max-md:px-4 max-md:pt-0">
      {/* スマホの画面名は、アプリのヘッダーに出す */}
      <div className="flex items-center gap-2 max-md:hidden">
        <h1 className="font-semibold">{t('settings.settings')}</h1>
      </div>

      <div className="mt-4 border-b max-md:mt-0">
        {/* 選んだタブの下線を枠に重ねる。タブ側でずらすと、縦のスクロールバーが出る */}
        <nav
          aria-label={t('settings.tabs.label')}
          className="-mb-px flex gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => (
            <a
              key={tab.id}
              href={tabUrl(tab.id)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-foreground font-medium'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="py-4">
        {activeTab === 'general' && (
          <GeneralSettings projectId={projectId} archived={archived} />
        )}
        {activeTab === 'groups' && <Members projectId={projectId} />}
        {/* アーカイブ中は、中の入力とボタンをまとめて使えなくする */}
        <fieldset disabled={archived} className="min-w-0 disabled:opacity-60">
          {activeTab === 'categories' && (
            <TicketCategories projectId={projectId} />
          )}
          {activeTab === 'statuses' && <TicketStatuses projectId={projectId} />}
          {activeTab === 'fields' && <CustomFields projectId={projectId} />}
        </fieldset>
      </div>
    </div>
  );
}
