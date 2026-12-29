import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  remarkStringifyOptionsCtx,
  rootCtx,
} from '@milkdown/kit/core';
import { clipboard } from '@milkdown/kit/plugin/clipboard';
import { history } from '@milkdown/kit/plugin/history';
import { commonmark } from '@milkdown/kit/preset/commonmark';
import { gfm, remarkGFMPlugin } from '@milkdown/kit/preset/gfm';
import { Plugin } from '@milkdown/kit/prose/state';
import { $prose, getMarkdown } from '@milkdown/kit/utils';

// チェックリストの印を押したら、完了を切り替える
const toggleTask = $prose(
  () =>
    new Plugin({
      props: {
        handleClick(view, _pos, event) {
          const item = (event.target as HTMLElement).closest(
            'li[data-item-type="task"]',
          );
          // 印は項目の左の外に描いている
          if (!item || event.clientX >= item.getBoundingClientRect().left)
            return false;
          const pos = view.posAtDOM(item, 0) - 1;
          const node = view.state.doc.nodeAt(pos);
          if (!node) return false;
          view.dispatch(
            view.state.tr.setNodeMarkup(pos, undefined, {
              ...node.attrs,
              checked: !node.attrs.checked,
            }),
          );
          return true;
        },
      },
    }),
);

export function createEditor(
  root: HTMLElement,
  markdown: string,
  onUpdate: (serialize: () => string) => void,
) {
  const watch = $prose(
    (ctx) =>
      new Plugin({
        view: () => ({
          update(view, previous) {
            if (!view.state.doc.eq(previous.doc))
              onUpdate(() => getMarkdown()(ctx));
          },
        }),
      }),
  );

  return Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, markdown);
      // 書き出す形を、手で書くときの形に寄せる
      ctx.update(remarkStringifyOptionsCtx, (options) => ({
        ...options,
        bullet: '-' as const,
        rule: '-' as const,
        handlers: { ...options.handlers, break: () => '\n' },
      }));
      ctx.set(remarkGFMPlugin.options.key, { tablePipeAlign: false });
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(clipboard)
    .use(toggleTask)
    .use(watch)
    .create();
}

export const focusEditor = (editor: Editor) =>
  editor.action((ctx) => ctx.get(editorViewCtx).focus());
