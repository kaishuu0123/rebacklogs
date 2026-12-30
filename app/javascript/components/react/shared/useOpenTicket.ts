import { useCallback, useEffect, useRef, useState } from 'react';
import { askDiscard } from './discard';
import type { TicketType } from './ticket/types';

export interface OpenTicket {
  type: TicketType;
  id: number;
  number: string; // PRJ-2
}

interface HistoryState {
  ticket?: OpenTicket | null;
  pushed?: boolean; // この画面で開いて、履歴を 1 つ積んだ
  full?: boolean; // 全画面で開いている
  expanded?: boolean; // パネルから広げた（戻ればパネルになる）
}

// パネルは一覧の URL に ?ticket=、全画面はチケットの URL
const urlFor = (ticket: OpenTicket | null, full: boolean, listPath: string) => {
  const url = new URL(window.location.href);
  url.pathname = ticket && full ? `/tickets/${ticket.number}` : listPath;
  if (ticket && !full) url.searchParams.set('ticket', ticket.number);
  else url.searchParams.delete('ticket');
  return url;
};

const currentState = () => (window.history.state ?? {}) as HistoryState;

// 開いているチケットと、その見せ方（パネルか全画面か）を URL と合わせる
export function useOpenTicket(
  initial: OpenTicket | null | undefined,
  options: { initialFull?: boolean; listPath?: string | null } = {},
) {
  const [ticket, setTicket] = useState<OpenTicket | null>(initial ?? null);
  const [full, setFull] = useState(Boolean(options.initialFull));
  const ticketRef = useRef(ticket);
  ticketRef.current = ticket;
  const fullRef = useRef(full);
  fullRef.current = full;
  // /tickets/PRJ-2 を直接開いたときは、一覧の URL をサーバーから受け取る
  const [listPath] = useState(
    () => options.listPath ?? window.location.pathname,
  );
  // 編集中で保存していない文章。なければ null
  const draftRef = useRef<string | null>(null);
  const closingRef = useRef(false);

  const confirmDiscard = useCallback(async () => {
    if (draftRef.current === null) return true;
    if (!(await askDiscard(draftRef.current))) return false;
    draftRef.current = null;
    return true;
  }, []);

  const show = useCallback((next: OpenTicket | null, nextFull: boolean) => {
    ticketRef.current = next;
    fullRef.current = nextFull;
    setTicket(next);
    setFull(nextFull);
  }, []);

  useEffect(() => {
    // 直接開いたときも、戻る・進むで復元できるように覚えておく
    if (ticketRef.current) {
      window.history.replaceState(
        {
          ...currentState(),
          ticket: ticketRef.current,
          full: fullRef.current,
        },
        '',
      );
    }
  }, []);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = (e.state ?? {}) as HistoryState;
      const next = state.ticket ?? null;
      const current = ticketRef.current;
      // 閉じる操作から戻ったときは、確認を済ませている
      if (closingRef.current) {
        closingRef.current = false;
      } else if (
        current &&
        current.id !== next?.id &&
        draftRef.current !== null
      ) {
        // いったん元に戻してから聞き、捨てるなら改めて戻る
        const wasFull = fullRef.current;
        window.history.pushState(
          { ticket: current, pushed: true, full: wasFull },
          '',
          urlFor(current, wasFull, listPath),
        );
        confirmDiscard().then((ok) => ok && window.history.back());
        return;
      }
      show(next, Boolean(next && state.full));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [confirmDiscard, show, listPath]);

  // 開けたら true。未保存の入力を残したい場合は false
  const openTicket = useCallback(
    async (next: OpenTicket) => {
      if (ticketRef.current?.id === next.id) return true;
      // 捨てる文章がなければ、待たずに開く
      if (draftRef.current !== null && !(await confirmDiscard())) return false;
      const current = ticketRef.current;
      const nextFull = Boolean(current) && fullRef.current;
      const url = urlFor(next, nextFull, listPath);
      if (current) {
        // 戻るで閉じられるように、開いている間は履歴を増やさない
        window.history.replaceState(
          { ...currentState(), ticket: next },
          '',
          url,
        );
      } else {
        window.history.pushState(
          { ticket: next, pushed: true, full: false },
          '',
          url,
        );
      }
      show(next, nextFull);
      return true;
    },
    [confirmDiscard, show, listPath],
  );

  const closeTicket = useCallback(() => {
    // history.back() は非同期なので、2 回呼ばれても 1 つだけ戻る
    if (closingRef.current || !ticketRef.current) return;
    const wasFull = fullRef.current;
    show(null, false);
    if (currentState().pushed && !wasFull) {
      closingRef.current = true;
      window.history.back();
    } else {
      window.history.replaceState(
        { ...currentState(), ticket: null, full: false },
        '',
        urlFor(null, false, listPath),
      );
    }
  }, [show, listPath]);

  // 同じチケットのまま見せ方を変えるので、入力中の内容は残る
  const expand = useCallback(() => {
    const current = ticketRef.current;
    if (!current || fullRef.current) return;
    window.history.pushState(
      { ticket: current, pushed: true, full: true, expanded: true },
      '',
      urlFor(current, true, listPath),
    );
    show(current, true);
  }, [show, listPath]);

  const shrink = useCallback(() => {
    const current = ticketRef.current;
    if (!current || !fullRef.current) return;
    if (currentState().expanded) {
      window.history.back();
      return;
    }
    window.history.replaceState(
      { ticket: current, full: false },
      '',
      urlFor(current, false, listPath),
    );
    show(current, false);
  }, [show, listPath]);

  // 全画面から一覧へ。ブラウザの戻るで全画面に戻れるように、履歴を積む
  const backToList = useCallback(async () => {
    if (draftRef.current !== null && !(await confirmDiscard())) return;
    window.history.pushState(
      { ticket: null, full: false },
      '',
      urlFor(null, false, listPath),
    );
    show(null, false);
  }, [confirmDiscard, show, listPath]);

  return {
    ticket,
    full,
    openTicket,
    closeTicket,
    expand,
    shrink,
    backToList,
    draftRef,
  };
}
