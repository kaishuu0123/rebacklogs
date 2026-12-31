import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Maximize2, Minimize2, X } from 'lucide-react';
import {
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useIsNarrow } from '~/hooks/useMediaQuery';
import DiscardDialog from './DiscardDialog';
import { askDiscard } from './discard';
import PanelResizer, { usePanelWidth } from './PanelResizer';
import TicketModal from './TicketModal';
import TicketDetail from './ticket/TicketDetail';
import type { OpenTicket } from './useOpenTicket';

interface Props {
  ticket: OpenTicket;
  onClose: () => void;
  onOpenTicket: (ticket: OpenTicket) => void;
  projectId: string;
  draftRef: { current: string | null };
  // 増えるたびに編集の状態にする（カードの鉛筆）
  editRequest?: number;
  onSuccess?: () => void;
  full: boolean;
  onExpand: () => void;
  onShrink: () => void;
  onBack: () => void;
  // 全画面の上に出す、戻る先とパンくず
  backLabel: string;
  crumbs: string[];
}

export default function TicketPanel({
  ticket,
  onClose,
  onOpenTicket,
  projectId,
  draftRef,
  editRequest = 0,
  onSuccess,
  full,
  onExpand,
  onShrink,
  onBack,
  backLabel,
  crumbs,
}: Props) {
  const { t } = useTranslation();
  // スマホは下からのシート。全画面は、画面全体を覆う
  const narrow = useIsNarrow();
  const queryClient = useQueryClient();
  const [width, setWidth] = usePanelWidth();
  // 幅を変えられるのは、PC で横に並んでいるときだけ
  const resizable = !narrow && !full;
  const panelRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [newTaskStoryId, setNewTaskStoryId] = useState<number | null>(null);

  const handleDraftChange = useCallback(
    (draft: string | null) => {
      draftRef.current = draft;
    },
    [draftRef],
  );

  const closeWithConfirm = useCallback(async () => {
    if (draftRef.current !== null) {
      if (!(await askDiscard(draftRef.current))) return;
      draftRef.current = null;
    }
    onClose();
  }, [draftRef, onClose]);

  // 開いたらパネルにフォーカスを移し、開いた元を覚えておく
  // biome-ignore lint/correctness/useExhaustiveDependencies: チケットが替わるたびに移す
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active && !panelRef.current?.contains(active)) {
      openerRef.current = active;
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [ticket.id]);

  // 閉じたら、開いた元に戻す
  useEffect(() => {
    const panel = panelRef.current;
    return () => {
      const active = document.activeElement;
      if (active === document.body || panel?.contains(active)) {
        openerRef.current?.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // メニューやポップオーバーを閉じる Esc は、そちらに任せる
      if (full || e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      const active = document.activeElement;
      if (active === document.body || panelRef.current?.contains(active)) {
        closeWithConfirm();
      }
    };
    // モーダルと違って画面のほかの場所を操作できるので、移動する前にも確かめる
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (draftRef.current !== null) e.preventDefault();
    };
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [closeWithConfirm, draftRef, full]);

  // ページの見出しが流れた分だけ伸ばし、いつも画面の下端まで届くようにする
  useEffect(() => {
    const fit = () => {
      const panel = panelRef.current;
      if (!panel) return;
      // 全画面はページごと流す。スマホの高さは CSS で決める
      if (full || narrow) {
        panel.style.height = '';
        return;
      }
      const top = Math.max(0, panel.getBoundingClientRect().top);
      panel.style.height = `${window.innerHeight - top}px`;
    };
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [full, narrow]);

  // 全画面は上から見せ、戻したら一覧の元の位置にする
  const listScrollRef = useRef(0);
  useLayoutEffect(() => {
    if (!full) return;
    listScrollRef.current = window.scrollY;
    window.scrollTo(0, 0);
    return () => window.scrollTo(0, listScrollRef.current);
  }, [full]);

  const typeLabel =
    ticket.type === 'stories' ? t('title.story') : t('title.task');

  const frame = narrow
    ? `fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-background text-sm focus:outline-none ${full ? 'top-0' : 'h-[88dvh] rounded-t-2xl border-t shadow-2xl'}`
    : full
      ? 'min-w-0 flex-1 bg-background text-sm focus:outline-none'
      : 'sticky top-0 shrink-0 overflow-y-auto border-l bg-background text-sm focus:outline-none';
  const crumbsAndBack = narrow ? (
    <>
      <button
        type="button"
        onClick={onBack}
        aria-label={backLabel}
        className="-my-1 -ml-2 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-foreground"
      >
        <ChevronLeft size={20} />
      </button>
      <span className="text-[0.9375rem] text-muted-foreground">
        {typeLabel}
      </span>
      <span className="shrink-0 font-mono text-[0.9375rem]">
        {ticket.number}
      </span>
    </>
  ) : (
    <>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input px-3 text-foreground hover:bg-accent"
      >
        <ChevronLeft size={14} /> {backLabel}
      </button>
      <nav className="flex min-w-0 items-center gap-2 text-muted-foreground">
        {crumbs.map((crumb) => (
          <Fragment key={crumb}>
            <span className="truncate">{crumb}</span>
            <span className="text-muted-foreground/40">/</span>
          </Fragment>
        ))}
        <span className="shrink-0 text-foreground">{ticket.number}</span>
      </nav>
    </>
  );

  return (
    <>
      {narrow && !full && (
        <button
          type="button"
          aria-label={t('action.close')}
          onClick={closeWithConfirm}
          className="fixed inset-0 z-30 bg-black/40"
        />
      )}
      {resizable && <PanelResizer width={width} onChange={setWidth} />}
      <aside
        ref={panelRef}
        style={resizable ? { width } : undefined}
        tabIndex={-1}
        aria-label={`${typeLabel} ${ticket.number}`}
        className={frame}
      >
        <TicketDetail
          key={`${ticket.type}-${ticket.id}`}
          projectId={projectId}
          ticketType={ticket.type}
          ticketId={ticket.id}
          ticketNumber={ticket.number}
          editRequest={editRequest}
          onClose={onClose}
          onSuccess={onSuccess}
          onDraftChange={handleDraftChange}
          onOpenTicket={onOpenTicket}
          onNewTask={setNewTaskStoryId}
          full={full}
          leading={full && crumbsAndBack}
          trailing={
            full && narrow ? null : full ? (
              <HeaderButton label={t('action.backToPanel')} onClick={onShrink}>
                <Minimize2 size={16} />
              </HeaderButton>
            ) : (
              <>
                <HeaderButton label={t('action.fullScreen')} onClick={onExpand}>
                  <Maximize2 size={16} />
                </HeaderButton>
                <HeaderButton
                  label={t('action.close')}
                  onClick={closeWithConfirm}
                >
                  <X size={16} />
                </HeaderButton>
              </>
            )
          }
        />
        <DiscardDialog />
        <TicketModal
          open={newTaskStoryId !== null}
          onClose={() => setNewTaskStoryId(null)}
          projectId={projectId}
          ticketType="tasks"
          storyId={newTaskStoryId}
          onSuccess={() => {
            queryClient.invalidateQueries({
              queryKey: ['stories', ticket.id, projectId],
            });
            onSuccess?.();
          }}
        />
      </aside>
    </>
  );
}

function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  );
}
