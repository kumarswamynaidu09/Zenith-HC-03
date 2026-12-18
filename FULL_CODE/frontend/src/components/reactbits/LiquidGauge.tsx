import type { CSSProperties } from "react";

type LiquidGaugeProps = {
  value: number;
  tone?: string;
  size?: number;
  showValue?: boolean;
  ambient?: boolean;
};

/** The vertical midpoint of each wave stays at the measured fraction. */
export function LiquidGauge({ value, tone = "var(--mint)", size = 62, showValue = true, ambient = false }: LiquidGaugeProps) {
  if (!Number.isFinite(value)) return showValue ? <span>—</span> : null;
  const level = Math.max(0, Math.min(value, 1)) * 100;
  // Taper the amplitude at both ends so an empty or full gauge stays exact.
  const amplitude = Math.min(4, level, 100 - level);
  const wave = `M0 0 q25 ${-2 * amplitude} 50 0 t50 0 t50 0 t50 0 V108 H0Z`;
  return (
    <span
      className={`liquid-gauge${ambient ? " is-flowing" : ""}`}
      style={{ "--liquid": tone, "--diameter": `${size}px` } as CSSProperties}
      aria-hidden={showValue ? undefined : true}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g transform={`translate(0 ${100 - level})`}>
          <path className="liquid-back" d={wave} />
          <path className="liquid-front" d={wave} />
        </g>
      </svg>
      {showValue && <strong>{(value * 100).toFixed(1)}%</strong>}
    </span>
  );
}
