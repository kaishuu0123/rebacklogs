import { createContext } from 'react';
import type { Attachment } from '../ticket/types';

// ファイルを送る。失敗したら知らせて null
export type Upload = (
  file: File,
  onProgress?: (percent: number) => void,
) => Promise<Attachment | null>;

// 入力欄にファイルを貼れる場所でだけ渡す。null なら貼れない
export const UploadContext = createContext<Upload | null>(null);

// 本文に入れる形。画像はその場に出し、ほかはリンクにする
export function markdownFor({ filename, url, content_type }: Attachment) {
  const label = filename.replace(/[[\]\\]/g, '\\$&');
  // かっこが対になっていないと、リンクがそこで切れる
  const href = url.replace(/\(/g, '%28').replace(/\)/g, '%29');
  const image = /^image\/(png|jpe?g|gif|webp)$/.test(content_type);
  return `${image ? '!' : ''}[${label}](${href})`;
}
