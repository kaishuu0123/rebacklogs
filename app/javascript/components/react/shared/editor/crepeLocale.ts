// Crepe の部品の文言(ボタンの名前や入力欄の案内)。既定は英語
import type { CrepeLocale } from '@milkdown/crepe';

const ja: Partial<CrepeLocale> = {
  'common.confirm': '決定',
  'format.bold': '太字',
  'format.italic': '斜体',
  'format.strikethrough': '取り消し線',
  'format.inlineCode': '文中のコード',
  'format.link': 'リンク',
  'block.paragraph': '本文',
  'block.quote': '引用',
  'block.divider': '区切り線',
  'block.bulletList': '箇条書き',
  'block.orderedList': '番号つきリスト',
  'block.taskList': 'チェックリスト',
  'block.table': '表',
  'block.codeBlock': 'コードブロック',
  'link.placeholder': 'リンクを貼り付け',
  'link.copy': 'リンクをコピー',
  'link.edit': 'リンクを編集',
  'link.remove': 'リンクを削除',
  'code.searchLanguage': '言語を検索',
  'code.noResult': '該当なし',
  'code.noLanguage': 'テキスト',
  'code.copy': 'コピー',
  'table.addRow': '行を追加',
  'table.addColumn': '列を追加',
  'table.deleteRow': '行を削除',
  'table.deleteColumn': '列を削除',
  'table.alignLeft': '左に寄せる',
  'table.alignCenter': '中央に寄せる',
  'table.alignRight': '右に寄せる',
};

export const crepeLocale = (language: string) =>
  language.startsWith('ja') ? ja : {};
