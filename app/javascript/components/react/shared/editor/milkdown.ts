import {
  defaultValueCtx,
  Editor,
  editorViewCtx,
  remarkStringifyOptionsCtx,
  rootCtx,
} from '@milkdown/kit/core';
import { clipboard } from '@milkdown/kit/plugin/clipboard';
import { history } from '@milkdown/kit/plugin/history';
import {
  commonmark,
  wrapInBulletListCommand,
} from '@milkdown/kit/preset/commonmark';
import { gfm, remarkGFMPlugin } from '@milkdown/kit/preset/gfm';
import { Plugin } from '@milkdown/kit/prose/state';
import { $prose, callCommand, getMarkdown } from '@milkdown/kit/utils';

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

// 選んでいる項目をチェックリストにする。もう一度押すと、ふつうの箇条書きに戻す。
// 部品に命令がないので、箇条書きにしてから印を付ける
export function toggleTaskList(editor: Editor) {
  editor.action((ctx) => {
    const view = ctx.get(editorViewCtx);
    const listItems = () => {
      const found: { pos: number; checked: unknown }[] = [];
      const { from, to } = view.state.selection;
      view.state.doc.nodesBetween(from, to, (node, pos) => {
        if (node.type.name === 'list_item')
          found.push({ pos, checked: node.attrs.checked });
      });
      return found;
    };
    if (listItems().length === 0) callCommand(wrapInBulletListCommand.key)(ctx);

    const items = listItems();
    const remove = items.every((item) => item.checked != null);
    const { tr } = view.state;
    for (const { pos, checked } of items) {
      tr.setNodeAttribute(pos, 'checked', remove ? null : (checked ?? false));
    }
    view.dispatch(tr);
  });
}
