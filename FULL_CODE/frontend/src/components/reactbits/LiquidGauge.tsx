import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { gsap } from "gsap";

type LiquidGaugeProps = {
  value: number;
  tone?: string;
  size?: number;
  showValue?: boolean;
  ambient?: boolean;
};

/** The vertical midpoint of each wave stays at the measured fraction. */
export function LiquidGauge({ value, tone = "var(--mint)", size = 62, showValue = true, ambient = false }: LiquidGaugeProps) {
  const surface = useRef<SVGGElement>(null);
  const previousX = useRef<number | null>(null);
  const tilt = useRef<gsap.core.Tween | null>(null);
  const touchStart = useRef<number | null>(null);
  const touchDragged = useRef(false);
  useEffect(() => () => { tilt.current?.kill(); }, []);
  function stir(event: PointerEvent<HTMLSpanElement>) {
    if (!surface.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (event.pointerType === "touch" && touchStart.current !== null && Math.abs(event.clientX - touchStart.current) > 7) touchDragged.current = true;
    const delta = previousX.current === null ? 0 : event.clientX - previousX.current;
    previousX.current = event.clientX;
    const rect = event.currentTarget.getBoundingClientRect();
    const offset = (event.clientX - rect.left) / rect.width - .5;
    const rotation = Math.max(-12, Math.min(12, offset * 12 + delta * .65)) * Math.min(1, Math.max(0, Math.min(value, 1 - value)) * 10);
    tilt.current?.kill();
    tilt.current = gsap.to(surface.current, { rotation, svgOrigin: `50 ${100 - value * 100}`, duration: .22, ease: "power2.out" });
  }
  function settle() {
    previousX.current = null;
    touchStart.current = null;
    tilt.current?.kill();
    if (surface.current) tilt.current = gsap.to(surface.current, { rotation: 0, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .65, ease: "elastic.out(1,.45)" });
  }
  if (!Number.isFinite(value)) return showValue ? <span>—</span> : null;
  const level = Math.max(0, Math.min(value, 1)) * 100;
  // Taper the amplitude at both ends so an empty or full gauge stays exact.
  const amplitude = Math.min(4, level, 100 - level);
  const wave = `M-100 0 q25 ${-2 * amplitude} 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V108 H-100Z`;
  return (
    <span
      className={`liquid-gauge${ambient ? " is-flowing" : ""}`}
      style={{ "--liquid": tone, "--diameter": `${size}px` } as CSSProperties}
      aria-hidden={showValue ? undefined : true}
      onPointerEnter={stir} onPointerMove={stir}
      onPointerDown={event => {
        touchDragged.current = false;
        if (event.pointerType === "touch") {
          touchStart.current = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        stir(event);
      }}
      onClick={event => {
        if (touchDragged.current) {
          event.stopPropagation();
          touchDragged.current = false;
        }
      }}
      onPointerLeave={settle} onPointerUp={settle} onPointerCancel={settle}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g ref={surface}>
          <g transform={`translate(0 ${100 - level})`}>
            <path className="liquid-back" d={wave} />
            <path className="liquid-front" d={wave} />
          </g>
        </g>
      </svg>
      {showValue && <strong>{(value * 100).toFixed(1)}%</strong>}
    </span>
  );
}
