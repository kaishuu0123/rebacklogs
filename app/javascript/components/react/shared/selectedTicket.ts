import { createContext, useContext } from 'react';

// パネルで開いているチケット。一覧の行やカードに枠を付けるのに使う
export const SelectedTicketContext = createContext<number | null>(null);

export const useIsSelectedTicket = (id: number) =>
  useContext(SelectedTicketContext) === id;

// 枠は目印になれば足りるので、テーマの色を薄くして使う
export const selectedRing = 'ring-2 ring-primary/30';
