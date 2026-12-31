// 見たままの編集。Crepe(Milkdown の完成品の画面)を使う
import { Crepe, CrepeFeature } from '@milkdown/crepe';
import { editorViewCtx, remarkStringifyOptionsCtx } from '@milkdown/kit/core';
import { getMarkdown, insert, replaceAll } from '@milkdown/kit/utils';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toggleCodeBlock } from './crepeConfig';
import { crepeLocale } from './crepeLocale';
import type { InsertRef } from './MarkdownEditor';
import { preserveMarkdown } from './preserveMarkdown';
import '@milkdown/crepe/theme/common/style.css';
import '@milkdown/crepe/theme/frame.css';
import './crepeContent.css';
import './crepe.css';

// ツールバーに隠れたボタンがある側に目印を付ける(スマホはスクロールバーが出ない)
function watchToolbar(root: HTMLElement) {
  const bar = root.querySelector<HTMLElement>('.milkdown-top-bar');
  const inner = bar?.querySelector<HTMLElement>('.top-bar-inner');
  if (!bar || !inner) return () => {};
  const mark = () => {
    const rest = inner.scrollWidth - inner.clientWidth - inner.scrollLeft;
    bar.toggleAttribute('data-more-left', inner.scrollLeft > 1);
    bar.toggleAttribute('data-more-right', rest > 1);
  };
  inner.addEventListener('scroll', mark, { passive: true });
  const observer = new ResizeObserver(mark);
  observer.observe(inner);
  return () => {
    inner.removeEventListener('scroll', mark);
    observer.disconnect();
  };
}

export default function CrepeEditor({
  value,
  onChange,
  autoFocus,
  height,
  insertRef,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  autoFocus: boolean;
  height: number;
  insertRef: InsertRef;
  placeholder?: string;
}) {
  const { t, i18n } = useTranslation();
  const rootRef = useRef<HTMLDivElement>(null);
  const [crepe, setCrepe] = useState<Crepe | null>(null);
  const originalRef = useRef(value);
  const serializedRef = useRef('');
  const emittedRef = useRef(value);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 作るのは開いたときだけ
  useEffect(() => {
    const root = document.createElement('div');
    rootRef.current?.append(root);
    let ready = false;
    let disposed = false;
    let stopWatching = () => {};
    const instance = new Crepe({
      root,
      defaultValue: valueRef.current,
      features: {
        [CrepeFeature.TopBar]: true,
        [CrepeFeature.Toolbar]: false,
        [CrepeFeature.BlockEdit]: false,
        [CrepeFeature.Latex]: false,
        [CrepeFeature.ImageBlock]: false,
      },
      locale: crepeLocale(i18n.language),
      featureConfigs: {
        // 重ねて描くとツールバーの高さの分ずれるので、入力欄の中に出す
        [CrepeFeature.Placeholder]: { text: placeholder ?? '', mode: 'doc' },
        [CrepeFeature.TopBar]: {
          headingOptions: [
            { label: t('editor.paragraph'), level: null },
            ...[1, 2, 3].map((level) => ({
              label: t('editor.headingLevel', { level }),
              level,
            })),
          ],
          buildTopBar: (builder) => {
            const insert = builder.getGroup('insert').group;
            insert.items = insert.items.filter(
              (item) => item.key !== 'footnote',
            );
            for (const item of builder.getGroup('block').group.items) {
              if (item.key === 'code-block') item.onRun = toggleCodeBlock;
            }
          },
        },
      },
    });
    instance.editor.config((ctx) => {
      ctx.update(remarkStringifyOptionsCtx, (options) => ({
        ...options,
        bullet: '-' as const,
        rule: '-' as const,
        handlers: { ...options.handlers, break: () => '\n' },
      }));
    });
    instance.on((listener) => {
      listener.markdownUpdated((_ctx, markdown) => {
        if (!ready) return;
        const next = preserveMarkdown(
          originalRef.current,
          serializedRef.current,
          markdown,
        );
        emittedRef.current = next;
        onChangeRef.current(next);
      });
    });
    const created = instance.create().then(() => {
      if (disposed) return;
      originalRef.current = valueRef.current;
      serializedRef.current = instance.editor.action(getMarkdown());
      ready = true;
      setCrepe(instance);
      stopWatching = watchToolbar(root);
      if (autoFocus)
        instance.editor.action((ctx) => ctx.get(editorViewCtx).focus());
    });
    return () => {
      disposed = true;
      stopWatching();
      created.then(() => instance.destroy());
      root.remove();
    };
  }, []);

  useEffect(() => {
    if (!crepe || value === emittedRef.current) return;
    emittedRef.current = value;
    originalRef.current = value;
    serializedRef.current = '';
    crepe.editor.action(replaceAll(value, true));
    serializedRef.current = crepe.editor.action(getMarkdown());
  }, [crepe, value]);

  useEffect(() => {
    if (!crepe) return;
    insertRef.current = (markdown) => {
      crepe.editor.action(insert(markdown, true));
    };
  }, [crepe, insertRef]);

  return (
    <div
      ref={rootRef}
      style={{ minHeight: height }}
      className="wysiwyg crepe-content"
    />
  );
}
