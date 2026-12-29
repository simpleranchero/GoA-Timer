// src/hooks/useSwipe.ts
// Touch-only horizontal swipe detection with pointer events. Mouse/pen input is
// ignored. Pair with `touch-action: pan-y` on the element so vertical drags still
// scroll the page (the browser then fires pointercancel and we bail out).
import { useRef, useState } from 'react';

interface SwipeOptions {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  // Distance needed to count as a swipe: min(threshold, element width / 3).
  threshold?: number;
  // How far the element visually follows the finger.
  maxOffset?: number;
}

// Movement below this is still treated as a possible tap.
const AXIS_LOCK_PX = 8;

export function useSwipe({ onSwipeLeft, onSwipeRight, threshold = 40, maxOffset = 30 }: SwipeOptions) {
  const start = useRef<{ x: number; y: number; id: number; threshold: number } | null>(null);
  const axis = useRef<'x' | 'y' | null>(null);
  // Set after a horizontal swipe so the click the browser fires afterwards
  // (e.g. on the portrait) doesn't also count as a tap.
  const suppressClick = useRef(false);
  // Raw horizontal distance of the current drag.
  const [moveX, setMoveX] = useState(0);

  const reset = () => {
    start.current = null;
    axis.current = null;
    setMoveX(0);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    suppressClick.current = false;
    if (e.pointerType !== 'touch') return;
    const width = e.currentTarget.getBoundingClientRect().width;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, threshold: Math.min(threshold, width / 3) };
    axis.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.id) return;
    const moveX = e.clientX - s.x;
    const moveY = e.clientY - s.y;
    if (!axis.current) {
      if (Math.abs(moveX) < AXIS_LOCK_PX && Math.abs(moveY) < AXIS_LOCK_PX) return;
      axis.current = Math.abs(moveX) > Math.abs(moveY) ? 'x' : 'y';
      if (axis.current === 'x') e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (axis.current === 'x') setMoveX(moveX);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s || e.pointerId !== s.id) return;
    if (axis.current === 'x') {
      suppressClick.current = true;
      const moveX = e.clientX - s.x;
      if (moveX >= s.threshold) onSwipeRight();
      else if (moveX <= -s.threshold) onSwipeLeft();
    }
    reset();
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // -1..1 progress towards the swipe threshold, signed by direction.
  const progress = start.current ? Math.max(-1, Math.min(1, moveX / start.current.threshold)) : 0;

  return {
    dx: Math.max(-maxOffset, Math.min(maxOffset, moveX)),
    progress,
    dragging: axis.current === 'x',
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: reset, onClickCapture }
  };
}
