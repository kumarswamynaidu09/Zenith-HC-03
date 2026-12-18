import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";
import { PebbleFace, usePebbleBounce } from "./LandingPebble";
import { ScrollDriverBars, ScrollFairnessBars, ScrollRiskHistogram } from "./LandingCharts";

const modules = [
  {
    color: "oat", id: "score", label: "Estimate risk",
    heading: "Estimate 30-day readmission risk.",
    description: "A calibrated model uses hospital discharge records to estimate the chance of an unplanned readmission.",
    chartLabel: "Risk distribution", Chart: ScrollRiskHistogram,
  },
  {
    color: "peach", id: "explain", label: "Explain the score",
    heading: "See which factors moved the estimate.",
    description: "A patient’s discharge history, labs and other recorded factors can raise or lower the estimate. These associations help staff review the score.",
    chartLabel: "Example risk drivers", Chart: ScrollDriverBars,
  },
  {
    color: "sky", id: "validate", label: "Check performance",
    heading: "Compare model performance across groups.",
    description: "Evaluation compares performance across age, sex and payer groups so care teams can inspect gaps.",
    chartLabel: "Example subgroup metrics", Chart: ScrollFairnessBars,
  },
] as const;

export function LandingIntelligence({ selected, onSelect }: { selected: number; onSelect: (index: number) => void }) {
  const bounce = usePebbleBounce();
  const visual = useRef<HTMLDivElement>(null);
  const active = modules[selected];

  useLayoutEffect(() => {
    if (!visual.current || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const animation = gsap.context(() => {
      const bars = visual.current?.querySelectorAll(".landing-chart-bar");
      const columns = visual.current?.querySelectorAll(".landing-chart-column");
      if (bars?.length) gsap.from(bars, { scaleX: .12, duration: .4, stagger: .035, clearProps: "transform" });
      if (columns?.length) gsap.from(columns, { scaleY: .12, duration: .44, stagger: .027, clearProps: "transform" });
      gsap.from(".feature-chart-heading, .feature-module h3, .feature-module p", {
        opacity: .5, y: 9, duration: .36, stagger: .05, ease: "power3.out", clearProps: "transform,opacity",
      });
    }, visual);
    return () => animation.revert();
  }, [selected]);

  return (
    <section id="intelligence" className="landing-feature" data-journey="oat">
      <div className="pebble-wrap">
        <div className="landing-section-label">Intelligence</div>
        <h2>Explore post-discharge risk through calibrated clinical intelligence.</h2>
        <div className="feature-instrument">
          <div className="feature-controls" role="group" aria-label="Explore clinical intelligence">
            {modules.map(({ id, label, color }, index) => (
              <button type="button" key={id} onClick={event => { onSelect(index); bounce(event.currentTarget); }} aria-pressed={index === selected} aria-controls="feature-content">
                <PebbleFace color={color} />{label}
              </button>
            ))}
          </div>
          <div className={`feature-module feature-${active.color}`} ref={visual} id="feature-content">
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
