// Crepe のツールバーから使う操作

import { editorViewCtx } from '@milkdown/kit/core';
import type { Ctx } from '@milkdown/kit/ctx';

// 選んだ文字だけを 1 つのコードブロックにする。コードブロックの中なら本文に戻す
export function toggleCodeBlock(ctx: Ctx) {
  const view = ctx.get(editorViewCtx);
  const { state } = view;
  const { $from, from, to, empty } = state.selection;
  const { code_block: codeBlock, paragraph } = state.schema.nodes;

  if ($from.parent.type === codeBlock) {
    view.dispatch(state.tr.setBlockType(from, to, paragraph));
  } else if (empty) {
    view.dispatch(state.tr.setBlockType(from, to, codeBlock));
  } else {
    const text = state.doc.textBetween(from, to, '\n', (node) =>
      node.type.name === 'hardbreak' ? '\n' : '',
    );
    const block = codeBlock.create(null, text ? state.schema.text(text) : null);
    // 切り出した前後の空白は残さない(保存すると &#x20; になる)
    const before = state.doc.textBetween(
      Math.max(from - 1, $from.start()),
      from,
    );
    const { $to } = state.selection;
    const after = state.doc.textBetween(to, Math.min(to + 1, $to.end()));
    view.dispatch(
      state.tr
        .replaceRangeWith(
          before === ' ' ? from - 1 : from,
          after === ' ' ? to + 1 : to,
          block,
        )
        .scrollIntoView(),
    );
  }
  view.focus();
}
