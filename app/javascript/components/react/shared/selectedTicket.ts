import { createContext, useContext } from 'react';

// パネルで開いているチケット。一覧の行やカードに枠を付けるのに使う
export const SelectedTicketContext = createContext<number | null>(null);

export const useIsSelectedTicket = (id: number) =>
  useContext(SelectedTicketContext) === id;
