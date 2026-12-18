import { useEffect, useRef } from "react";
import { animate, spring } from "animejs";

export function PebbleFace({ color }: { color: string }) {
  return (
    <span className={`pebble-character pebble-${color}`} aria-hidden="true">
      <span className="pebble-body">
        <span className="pebble-face">
          <i className="pebble-eye" /><i className="pebble-eye" />
          <i className="pebble-smile" />
        </span>
      </span>
    </span>
  );
}

export function usePebbleBounce() {
  const animation = useRef<ReturnType<typeof animate> | null>(null);

  useEffect(() => () => { animation.current?.revert(); }, []);

  return (control: HTMLElement) => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const body = control.querySelector<HTMLElement>(".pebble-body");
    if (!body) return;
    animation.current?.revert();
    animation.current = animate(body, {
      scaleX: [1.13, 1], scaleY: [.88, 1], y: [6, 0],
      ease: spring({ mass: .7, stiffness: 255, damping: 15 }),
    });
  };
}
