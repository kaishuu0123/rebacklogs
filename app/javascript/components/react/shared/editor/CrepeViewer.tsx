// 保存した本文を、入力欄と同じ Crepe の読み取り専用で表示する。
// 危険なリンク先は Milkdown が空にし、HTML は文字のまま出す
import { Crepe, CrepeFeature } from '@milkdown/crepe';
import { $remark, replaceAll } from '@milkdown/kit/utils';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import remarkBrTags from '../remarkBrTags';
import { crepeLocale } from './crepeLocale';
import '@milkdown/crepe/theme/common/style.css';
import '@milkdown/crepe/theme/frame.css';
import './crepeContent.css';

// 表の中などの <br> は、今の表示と同じく改行にする
const brTags = $remark('brTags', () => remarkBrTags);

export default function CrepeViewer({ content }: { content: string }) {
  const { i18n } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [crepe, setCrepe] = useState<Crepe | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;
  const shownRef = useRef(content);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 作るのは表示を開いたときだけ
  useEffect(() => {
    const root = document.createElement('div');
    rootRef.current?.append(root);
    let disposed = false;
    shownRef.current = contentRef.current;
    const instance = new Crepe({
      root,
      defaultValue: shownRef.current,
      locale: crepeLocale(i18n.language),
      features: {
        [CrepeFeature.TopBar]: false,
        [CrepeFeature.Toolbar]: false,
        [CrepeFeature.BlockEdit]: false,
        [CrepeFeature.LinkTooltip]: false,
        [CrepeFeature.Cursor]: false,
        [CrepeFeature.Placeholder]: false,
        [CrepeFeature.Latex]: false,
        [CrepeFeature.ImageBlock]: false,
      },
    });
    instance.editor.use(brTags);
    instance.setReadonly(true);
    const created = instance.create().then(() => {
      if (!disposed) setCrepe(instance);
    });
    return () => {
      disposed = true;
      created.then(() => instance.destroy());
      root.remove();
    };
  }, []);

  useEffect(() => {
    if (!crepe || content === shownRef.current) return;
    shownRef.current = content;
    crepe.editor.action(replaceAll(content, true));
  }, [crepe, content]);

  return <div ref={rootRef} className="crepe-view crepe-content" />;
}
