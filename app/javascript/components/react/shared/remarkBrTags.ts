// 「見たまま」の編集は、空の行を <br /> と書き出す。表示でも改行にする。
// ほかの HTML はこれまで通り解釈しない
interface Node {
  type: string;
  value?: string;
  children?: Node[];
}

const BR = /^<br\s*\/?>$/i;

function convert(parent: Node) {
  parent.children = parent.children?.map((node) => {
    if (node.type !== 'html' || !BR.test(node.value?.trim() ?? '')) {
      convert(node);
      return node;
    }
    const br = { type: 'break' };
    // 塊として置かれた <br /> は、段落に入れて 1 行分の空きにする
    return ['root', 'blockquote', 'listItem'].includes(parent.type)
      ? { type: 'paragraph', children: [br] }
      : br;
  });
}

export default function remarkBrTags() {
  return (tree: unknown) => convert(tree as Node);
}
