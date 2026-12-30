import { type KeyboardEvent, type PointerEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

const STORAGE_KEY = 'rebacklogs.panelWidth';
export const DEFAULT_WIDTH = 460;
const MIN_WIDTH = 360;
const STEP = 24;

// 一覧のほうが見えなくならないように、画面の 6 割まで
const maxWidth = () => Math.max(MIN_WIDTH, Math.round(window.innerWidth * 0.6));
const clamp = (width: number) =>
  Math.min(maxWidth(), Math.max(MIN_WIDTH, Math.round(width)));

// 詳細パネルの幅。このブラウザに覚える
export function usePanelWidth() {
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return saved ? clamp(saved) : DEFAULT_WIDTH;
  });
  const change = (next: number) => {
    const value = clamp(next);
    localStorage.setItem(STORAGE_KEY, String(value));
    setWidth(value);
  };
  return [width, change] as const;
}

// パネルの左の端に置くつまみ。ドラッグか左右の矢印キーで変える
export default function PanelResizer({
  width,
  onChange,
}: {
  width: number;
  onChange: (width: number) => void;
}) {
  const { t } = useTranslation();

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    const startX = e.clientX;
    handle.setPointerCapture(e.pointerId);
    const move = (event: globalThis.PointerEvent) =>
      onChange(width + startX - event.clientX);
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('lostpointercapture', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', stop);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') onChange(width + STEP);
    else if (e.key === 'ArrowRight') onChange(width - STEP);
    else return;
    e.preventDefault();
  };

  return (
    <div className="relative z-20 w-0 shrink-0 self-stretch">
      {/* biome-ignore lint/a11y/useSemanticElements: 幅を変えるつまみは hr では作れない */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('action.resizePanel')}
        aria-valuenow={width}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={maxWidth()}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onDoubleClick={() => onChange(DEFAULT_WIDTH)}
        className="absolute inset-y-0 -left-1 w-2 cursor-col-resize touch-none hover:bg-ring/30 focus-visible:bg-ring/50 focus-visible:outline-none active:bg-ring/50"
      />
    </div>
  );
}
