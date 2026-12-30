import {
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { PointerEvent, TouchEvent } from 'react';

const within = (target: EventTarget | null, selector: string) =>
  target instanceof Element && target.closest(selector) !== null;

// マウスとトラックパッドはどこでもつかめる。ボタンやリンク([data-no-drag])からは始めない。
// mousedown ではなく pointerdown で始める(Mac のトラックパッドで軽く触れてのドラッグのため)。
// 指とペンは、下の TouchDrag が受け持つ
class MouseDrag extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: ({ nativeEvent }: PointerEvent) =>
        nativeEvent.pointerType === 'mouse' &&
        nativeEvent.button === 0 &&
        !within(nativeEvent.target, '[data-no-drag]'),
    },
  ];
}

// 指は、つまみ([data-drag-handle])ならすぐつかめる。それ以外は長押し。
// 短いと、画面を送るつもりの指でつかんでしまう。
// 同じイベントのセンサーを 2 つ登録すると後のほうだけが残るので、1 つにまとめる
class TouchDrag extends TouchSensor {
  constructor(props: ConstructorParameters<typeof TouchSensor>[0]) {
    const handle = within(props.event.target, '[data-drag-handle]');
    super({
      ...props,
      options: {
        ...props.options,
        activationConstraint: handle
          ? { distance: 3 }
          : { delay: 250, tolerance: 8 },
      },
    });
  }

  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: ({ nativeEvent }: TouchEvent) =>
        !within(nativeEvent.target, 'input, textarea'),
    },
  ];
}

export function useDragSensors() {
  return useSensors(
    useSensor(MouseDrag, { activationConstraint: { distance: 5 } }),
    useSensor(TouchDrag),
  );
}
