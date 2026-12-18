import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUpRight, Brain, HeartPulse, ScanLine } from "lucide-react";
import { gsap } from "gsap";
import { AnatomyAtlasFrame } from "./AnatomyAtlasFrame";
import { AnatomyFocusViewer, type AnatomyRegionId } from "./AnatomyFocusViewer";

const regions = [
  { id: "cardiac", label: "Heart", system: "Cardiovascular", dx: "I50.0", icon: HeartPulse },
  { id: "pulmonary", label: "Lungs", system: "Respiratory", dx: "J44.9", icon: Activity },
  { id: "neuro", label: "Brain", system: "Neurological", dx: "I63", icon: Brain },
] as const;

export function LandingAnatomyHero({ onEnter }: { onEnter: () => void }) {
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [region, setRegion] = useState<AnatomyRegionId>("cardiac");
  const [start, setStart] = useState(false);
  const [fallback, setFallback] = useState(false);
  const selected = regions.find(item => item.id === region) ?? regions[0];

  useEffect(() => {
    if (!stage.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        // The atlas creates its own context. Probe first so a disabled or
        // unsupported renderer goes straight to the public anatomy map.
        try {
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("webgl2");
          setFallback(!context);
          context?.getExtension("WEBGL_lose_context")?.loseContext();
        } catch {
          setFallback(true);
        }
        setStart(true);
        observer.disconnect();
      }
    }, { rootMargin: "180px" });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hero.current || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const animation = gsap.context(() => {
      gsap.fromTo(".anatomy-hero-reveal", { y: 19, opacity: 0 }, {
        y: 0, opacity: 1, duration: .9, ease: "power3.out", stagger: .095,
      });
      gsap.fromTo(".hero-atlas-shell", { y: 14, opacity: 0 }, {
        y: 0, opacity: 1, duration: 1.1, delay: .12, ease: "power3.out",
      });
    }, hero);
    return () => animation.revert();
  }, []);

  const selectRegion = useCallback((value: AnatomyRegionId) => {
    if (regions.some(item => item.id === value)) setRegion(value);
  }, []);
  const showFallback = useCallback(() => setFallback(true), []);

  return (
    <section className="anatomy-hero" ref={hero} aria-labelledby="hero-title">
      <div className="hero-current" aria-hidden="true" />
      <div className="anatomy-hero-content">
        <div className="hero-intro">
          <div className="hero-eyebrow anatomy-hero-reveal"><span /> Clinical intelligence for post-discharge care</div>
          <h1 id="hero-title" className="anatomy-hero-reveal">See the risk.<br /><em>Guide the recovery.</em></h1>
          <p className="hero-summary anatomy-hero-reveal">Lumera estimates 30-day readmission risk, explains what drives each score, and helps care teams prioritize follow-up.</p>
          <div className="hero-actions anatomy-hero-reveal">
            <button type="button" className="hero-primary" onClick={onEnter}>Enter workspace <ArrowUpRight size={17} /></button>
            <a href="#intelligence">How it works <ArrowDown size={15} /></a>
          </div>
          <dl className="hero-facts anatomy-hero-reveal">
            <div><dt>Risk window</dt><dd>30 days</dd></div>
            <div><dt>Discharge signals</dt><dd>95</dd></div>
            <div><dt>Weekly outreach capacity</dt><dd>50</dd></div>
          </dl>
        </div>

        <div className="hero-atlas-shell" ref={stage}>
          <div className="hero-atlas-bar">
            <span><ScanLine size={16} aria-hidden="true" /> Interactive anatomy</span>
            <span className="hero-atlas-system">{selected.system}</span>
          </div>
          <div className="hero-atlas-viewport">
            {fallback ? (
              <><p className="hero-atlas-fallback">3D is unavailable in this browser. Showing the anatomical map.</p><AnatomyFocusViewer dxCode={selected.dx} riskScore={0} previewOnly /></>
            ) : start ? (
              <AnatomyAtlasFrame primary={selected.id} onSelect={selectRegion} onFallback={showFallback} landing />
            ) : <div className="hero-atlas-loading">Preparing 3D anatomy…</div>}
            <div className="hero-atlas-scan" aria-hidden="true" />
            <div className="hero-atlas-corner" aria-hidden="true" />
          </div>
          <div className="hero-atlas-toolbar">
            <span>Explore a system</span>
            <div className="hero-region-buttons" role="group" aria-label="Anatomical systems">
              {regions.map(item => (
                <button key={item.id} type="button" onClick={() => setRegion(item.id)} aria-pressed={selected.id === item.id}>
                  <item.icon size={15} aria-hidden="true" /> {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
