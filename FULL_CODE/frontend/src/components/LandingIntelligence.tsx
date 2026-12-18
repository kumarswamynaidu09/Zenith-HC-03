import { useLayoutEffect, useRef, useState } from "react";
import { BarChart3, ChartNoAxesCombined, Scale } from "lucide-react";
import { gsap } from "gsap";
import { ScrollDriverBars, ScrollFairnessBars, ScrollRiskHistogram } from "./ScrollVisuals";

const modules = [
  {
    id: "score", label: "Estimate risk", icon: BarChart3,
    heading: "Estimate 30-day readmission risk.",
    description: "A calibrated model uses hospital discharge records to estimate the chance of an unplanned readmission.",
    chartLabel: "Risk distribution", Chart: ScrollRiskHistogram,
  },
  {
    id: "explain", label: "Explain the score", icon: ChartNoAxesCombined,
    heading: "See which factors moved the estimate.",
    description: "A patient’s discharge history, labs and other recorded factors can raise or lower the estimate. These associations help staff review the score.",
    chartLabel: "Example risk drivers", Chart: ScrollDriverBars,
  },
  {
    id: "validate", label: "Check performance", icon: Scale,
    heading: "Compare model performance across groups.",
    description: "Evaluation compares performance across age, sex and payer groups so care teams can inspect gaps.",
    chartLabel: "Example subgroup metrics", Chart: ScrollFairnessBars,
  },
] as const;

export function LandingIntelligence() {
  const [selected, setSelected] = useState(0);
  const visual = useRef<HTMLDivElement>(null);
  const active = modules[selected];

  useLayoutEffect(() => {
    if (!visual.current || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const effect = gsap.fromTo(visual.current, { opacity: .25, y: 8 }, { opacity: 1, y: 0, duration: .28, ease: "power2.out" });
    return () => { effect.kill(); };
  }, [selected]);

  return (
    <section id="intelligence" className="landing-feature">
      <div className="botanical-container">
        <div className="landing-section-label">Intelligence</div>
        <h2>Explore post-discharge risk through calibrated clinical intelligence.</h2>
        <div className="feature-instrument">
          <div className="feature-controls" role="group" aria-label="Explore clinical intelligence">
            {modules.map(({ id, label, icon: Icon }, index) => (
              <button type="button" key={id} onClick={() => setSelected(index)} aria-pressed={index === selected} aria-controls="feature-content">
                <Icon size={17} aria-hidden="true" />{label}
              </button>
            ))}
          </div>
          <div className="feature-module" ref={visual} id="feature-content">
            <div>
              <h3>{active.heading}</h3>
              <p>{active.description}</p>
            </div>
            <div className="feature-chart">
              <div className="feature-chart-heading"><strong>{active.chartLabel}</strong><small>Illustrative</small></div>
              <active.Chart />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
