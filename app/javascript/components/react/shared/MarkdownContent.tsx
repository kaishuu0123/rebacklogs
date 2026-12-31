import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';

// 表示も、読み取り専用の Crepe で描く(入力欄と見た目を揃える)
const CrepeViewer = lazy(() => import('./editor/CrepeViewer'));

interface Props {
  content: string | null | undefined;
}

export default function MarkdownContent({ content }: Props) {
  const { t } = useTranslation();

  if (!content) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('message.noDescription')}
      </p>
    );
  }

  return (
    <Suspense fallback={<div className="whitespace-pre-wrap">{content}</div>}>
      <CrepeViewer content={content} />
    </Suspense>
  );
}
