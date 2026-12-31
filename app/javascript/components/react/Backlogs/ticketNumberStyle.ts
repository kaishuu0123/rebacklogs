import type { CSSProperties } from 'react';
import type { Story } from '../shared/types';

// 番号の欄は、同じカード(スプリント、プロダクトバックログ)の中でいちばん長いものに揃える。
// 桁が違うと、件名の頭がずれるため
export const ticketNumberStyle = (stories: Story[]) =>
  ({
    '--ticket-number-chars': Math.max(
      0,
      ...stories.map((s) => s.ticket_number_with_ticket_prefix.length),
    ),
  }) as CSSProperties;
