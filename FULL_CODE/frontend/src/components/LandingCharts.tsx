const HISTOGRAM_BARS = [16, 26, 44, 62, 78, 56, 42, 30, 22, 14, 10];

const SHAP_ILLUSTRATIVE = [
  { label: "Previous admissions", pct: "74%", dir: "raises estimate", color: "var(--chart-red)" },
  { label: "Length of stay", pct: "54%", dir: "raises estimate", color: "var(--warn)" },
  { label: "Laboratory values", pct: "38%", dir: "raises estimate", color: "var(--chart-teal)" },
  { label: "Planned follow-up", pct: "26%", dir: "lowers estimate", color: "var(--mint)" },
];

const FAIRNESS_GROUPS = [
  { label: "Age", shades: ["var(--chart-blue)", "var(--chart-teal)", "var(--mint)", "var(--mint)"] },
  { label: "Sex", shades: ["var(--chart-blue)", "var(--mint)"] },
  { label: "Payer", shades: ["var(--chart-blue)", "var(--chart-teal)", "var(--mint)"] },
];


export function ScrollRiskHistogram() {
  return <div className="landing-histogram" role="img" aria-label="Illustrative risk distribution">
    {HISTOGRAM_BARS.map((height, index) => (
      <span className="landing-chart-column" key={index} style={{
        height: height + "%", background: index >= 8 ? "var(--chart-red)" : "var(--chart-teal)",
      }} />
    ))}
  </div>;
}

export function ScrollDriverBars() {
  return <div className="landing-driver-bars">
    {SHAP_ILLUSTRATIVE.map(row => (
      <div key={row.label}>
        <div className="landing-driver-label"><span>{row.label}</span><span>{row.dir}</span></div>
        <div className="landing-driver-track"><span className="landing-chart-bar" style={{ width: row.pct, background: row.color }} /></div>
      </div>
    ))}
  </div>;
}

export function ScrollFairnessBars() {
  return <div className="landing-fairness-bars">
    {FAIRNESS_GROUPS.map(group => (
      <div key={group.label}>
        <span>{group.label}</span>
        <div>{group.shades.map((color, index) => <i className="landing-chart-bar" key={index} style={{ background: color }} />)}</div>
      </div>
    ))}
  </div>;
}
