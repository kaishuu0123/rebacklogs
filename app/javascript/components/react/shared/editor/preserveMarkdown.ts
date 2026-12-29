import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

const parser = unified().use(remarkParse).use(remarkGfm);

// トップレベルの塊（段落、リスト、表など）と、その前の空きに分ける
function split(markdown: string) {
  let end = 0;
  return parser.parse(markdown).children.map((node) => {
    const from = node.position?.start.offset ?? end;
    const to = node.position?.end.offset ?? from;
    const block = {
      gap: markdown.slice(end, from),
      text: markdown.slice(from, to),
    };
    end = to;
    return block;
  });
}

// 両方に同じ順で現れる塊の対応（next の添字 → base の添字）
function match(base: string[], next: string[]) {
  const length = Array.from({ length: base.length + 1 }, () =>
    new Array<number>(next.length + 1).fill(0),
  );
  for (let i = base.length - 1; i >= 0; i--) {
    for (let j = next.length - 1; j >= 0; j--) {
      length[i][j] =
        base[i] === next[j]
          ? length[i + 1][j + 1] + 1
          : Math.max(length[i + 1][j], length[i][j + 1]);
    }
  }
  const pairs = new Map<number, number>();
  for (let i = 0, j = 0; i < base.length && j < next.length; ) {
    if (base[i] === next[j]) pairs.set(j++, i++);
    else if (length[i + 1][j] >= length[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

/**
 * 見たままの編集は Markdown を書き直すので、触っていない塊は元の文字に戻す。
 * original は開いたときの文章、serialized はそれを編集の部品が書き出したもの、
 * next は編集後の書き出し
 */
export function preserveMarkdown(
  original: string,
  serialized: string,
  next: string,
) {
  if (next === serialized) return original;
  const trimmed = next.replace(/\n+$/, '');
  const originals = split(original);
  const bases = split(serialized);
  if (originals.length !== bases.length) return trimmed;

  const blocks = split(trimmed);
  const pairs = match(
    bases.map((b) => b.text),
    blocks.map((b) => b.text),
  );
  return blocks
    .map((block, j) => {
      const i = pairs.get(j);
      const text = i === undefined ? block.text : originals[i].text;
      if (j === 0) return text;
      const adjacent = i !== undefined && pairs.get(j - 1) === i - 1;
      return (adjacent ? originals[i].gap : block.gap) + text;
    })
    .join('');
}
