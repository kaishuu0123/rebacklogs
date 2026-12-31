// Crepe の部品の文言(ボタンの名前や入力欄の案内)。直すときは locales/*.json の crepe
import type { CrepeLocale } from '@milkdown/crepe';
import i18n from '~/lib/i18n';

export const crepeLocale = (language: string): Partial<CrepeLocale> => {
  const groups = i18n.t('crepe', {
    lng: language,
    returnObjects: true,
  }) as Record<string, Record<string, string>>;
  return Object.fromEntries(
    Object.entries(groups).flatMap(([group, texts]) =>
      Object.entries(texts).map(([name, text]) => [`${group}.${name}`, text]),
    ),
  );
};
