import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUpRight, Brain, HeartPulse, ScanLine } from "lucide-react";
import { gsap } from "gsap";
import { animate, spring } from "animejs";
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
  const selector = useRef<HTMLSpanElement>(null);
  const system = useRef<HTMLSpanElement>(null);
  const [region, setRegion] = useState<AnatomyRegionId>("cardiac");
  const [start, setStart] = useState(false);
  const [fallback, setFallback] = useState(false);
  const selectedIndex = Math.max(0, regions.findIndex(item => item.id === region));
  const selected = regions[selectedIndex];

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
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .fromTo(".anatomy-hero-reveal", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .48, stagger: .065 }, 0)
        .fromTo(".hero-atlas-shell", { y: 13, opacity: 0 }, { y: 0, opacity: 1, duration: .54 }, .06)
        .fromTo(".hero-atlas-viewport", { clipPath: "inset(7% 0% 7% 0% round 14px)" }, { clipPath: "inset(0% round 14px)", duration: .55, clearProps: "clipPath" }, .13);
    }, hero);
    return () => animation.revert();
  }, []);

  useEffect(() => {
    const thumb = selector.current;
    if (!thumb) return;
    const distance = `${selectedIndex * 100}%`;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      thumb.style.transform = `translateX(${distance})`;
      return;
    }
    const slide = animate(thumb, { x: distance, ease: spring({ mass: .65, stiffness: 310, damping: 24 }) });
    const readout = system.current && animate(system.current, {
      y: [5, 0], opacity: [0, 1], duration: 210, ease: "out(3)",
    });
    return () => { slide.cancel(); readout?.cancel(); };
  }, [selectedIndex]);

  const selectRegion = useCallback((value: AnatomyRegionId) => {
    if (regions.some(item => item.id === value)) setRegion(value);
  }, []);
  const showFallback = useCallback(() => setFallback(true), []);

  return (
    <section className="anatomy-hero" ref={hero} aria-labelledby="hero-title">
      <div className="anatomy-hero-content">
        <div className="hero-intro">
          <div className="hero-eyebrow anatomy-hero-reveal"><span /> READMISSION INTELLIGENCE</div>
          <h1 id="hero-title" className="anatomy-hero-reveal">Care after discharge,<br /><em>in focus.</em></h1>
          <p className="hero-summary anatomy-hero-reveal">Estimate 30-day readmission risk, see what drives it, and prioritize the patients who need follow-up.</p>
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
            <span><ScanLine size={18} aria-hidden="true" /> Anatomy explorer</span>
            <span className="hero-atlas-system" ref={system} aria-live="polite">{selected.system}</span>
          </div>
          <div className="hero-atlas-viewport">
            {fallback ? (
              <><p className="hero-atlas-fallback">3D is unavailable in this browser. Showing the anatomical map.</p><AnatomyFocusViewer dxCode={selected.dx} riskScore={0} previewOnly /></>
            ) : start ? (
              <AnatomyAtlasFrame primary={selected.id} onSelect={selectRegion} onFallback={showFallback} landing />
            ) : <div className="hero-atlas-loading">Preparing 3D anatomy…</div>}
          </div>
          <div className="hero-atlas-toolbar">
            <div className="hero-region-buttons" role="group" aria-label="Anatomical systems">
              <span ref={selector} className="hero-region-thumb" aria-hidden="true" />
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
