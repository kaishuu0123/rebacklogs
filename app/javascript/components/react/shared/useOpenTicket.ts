import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TicketType } from './ticket/types';

export interface OpenTicket {
  type: TicketType;
  id: number;
  number: string; // PRJ-2
}

interface HistoryState {
  ticket?: OpenTicket | null;
  pushed?: boolean; // この画面で開いて、履歴を 1 つ積んだ
}

const urlFor = (ticket: OpenTicket | null) => {
  const url = new URL(window.location.href);
  if (ticket) url.searchParams.set('ticket', ticket.number);
  else url.searchParams.delete('ticket');
  return url;
};

const currentState = () => (window.history.state ?? {}) as HistoryState;

// 開いているチケットを URL の ?ticket= と合わせる
export function useOpenTicket(initial: OpenTicket | null | undefined) {
  const { t } = useTranslation();
  const [ticket, setTicket] = useState<OpenTicket | null>(initial ?? null);
  const ticketRef = useRef(ticket);
  ticketRef.current = ticket;
  const dirtyRef = useRef(false);
  const closingRef = useRef(false);

  useEffect(() => {
    // 直接開いたときも、戻る・進むで復元できるように覚えておく
    if (ticketRef.current) {
      window.history.replaceState(
        { ...currentState(), ticket: ticketRef.current },
        '',
      );
    }
  }, []);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const next = (e.state as HistoryState | null)?.ticket ?? null;
      const current = ticketRef.current;
      // 閉じる操作から戻ったときは、確認を済ませている
      if (closingRef.current) {
        closingRef.current = false;
      } else if (current && current.id !== next?.id && dirtyRef.current) {
        if (!window.confirm(t('message.confirmDiscardChanges'))) {
          window.history.pushState(
            { ticket: current, pushed: true },
            '',
            urlFor(current),
          );
          return;
        }
      }
      setTicket(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [t]);

  // 開けたら true。未保存の入力を残したい場合は false
  const openTicket = useCallback(
    (next: OpenTicket) => {
      const current = ticketRef.current;
      if (current?.id === next.id) return true;
      if (
        dirtyRef.current &&
        !window.confirm(t('message.confirmDiscardChanges'))
      )
        return false;
      dirtyRef.current = false;
      if (current) {
        // 戻るで閉じられるように、開いている間は履歴を増やさない
        window.history.replaceState(
          { ...currentState(), ticket: next },
          '',
          urlFor(next),
        );
      } else {
        window.history.pushState(
          { ticket: next, pushed: true },
          '',
          urlFor(next),
        );
      }
      ticketRef.current = next;
      setTicket(next);
      return true;
    },
    [t],
  );

  const closeTicket = useCallback(() => {
    // history.back() は非同期なので、2 回呼ばれても 1 つだけ戻る
    if (closingRef.current || !ticketRef.current) return;
    setTicket(null);
    if (currentState().pushed) {
      closingRef.current = true;
      window.history.back();
    } else {
      window.history.replaceState(
        { ...currentState(), ticket: null },
        '',
        urlFor(null),
      );
    }
  }, []);

  return { ticket, openTicket, closeTicket, dirtyRef };
}
