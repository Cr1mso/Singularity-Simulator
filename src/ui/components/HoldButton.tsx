// A − or + button you can hold down: it steps once on press, then keeps stepping (faster the longer you hold)
// until you let go. Keyboard presses still step once. Pass actions that read the newest game state
// (update((g) => ...)), since the button keeps firing the latest onStep while it's held.
import { useEffect, useRef, type ButtonHTMLAttributes } from "react";

const FIRST_DELAY = 350; // ms before repeating starts
const START_EVERY = 110; // ms between repeats at first
const FASTEST = 30; // ms between repeats at full speed

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & { onStep: () => void };

export function HoldButton({ onStep, disabled, className, ...rest }: Props) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  const repeat = (every: number) => {
    timer.current = window.setTimeout(() => {
      step.current();
      repeat(Math.max(FASTEST, every * 0.85));
    }, every);
  };
  return (
    <button
      {...rest}
      type="button"
      className={className ?? "step-btn"}
      disabled={disabled}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        step.current();
        stop();
        timer.current = window.setTimeout(() => repeat(START_EVERY), FIRST_DELAY);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // a pointer press already stepped; a click from the keyboard (detail 0) steps once
        if (e.detail === 0) step.current();
      }}
    />
  );
}
