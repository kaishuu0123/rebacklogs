import { useTranslation } from 'react-i18next';
import DeleteProject from './DeleteProject';

interface Props {
  projectId: string;
  title: string;
  archived: boolean;
}

// プロジェクトの整理:アーカイブと削除
export default function ProjectCleanup({ projectId, title, archived }: Props) {
  const { t } = useTranslation();
  const token =
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
      ?.content ?? '';
  const label = t(
    archived ? 'settings.cleanup.unarchive' : 'settings.cleanup.archive',
  );

  return (
    <section className="divide-y rounded-md border bg-card shadow-card">
      <h3 className="px-5 py-3 text-base font-semibold">
        {t('settings.cleanup.title')}
      </h3>
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <div className="mr-auto min-w-0 flex-1 basis-60">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">
            {t(
              archived
                ? 'settings.cleanup.unarchiveLead'
                : 'settings.cleanup.archiveLead',
            )}
          </p>
        </div>
        {/* 画面全体の表示が変わるので、ふつうのフォームで送って開き直す */}
        <form
          method="post"
          action={`/projects/${projectId}/${archived ? 'unarchive' : 'archive'}`}
        >
          <input type="hidden" name="_method" value="patch" />
          <input type="hidden" name="authenticity_token" value={token} />
          <button
            type="submit"
            className="h-9 cursor-pointer rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
          >
            {label}
          </button>
        </form>
      </div>
      <DeleteProject projectId={projectId} title={title} />
    </section>
  );
}
