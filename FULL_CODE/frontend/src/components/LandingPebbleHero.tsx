import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowRight, Heart, Sparkle } from "lucide-react";
import { animate, spring } from "animejs";
import { gsap } from "gsap";

const pebbles = [
  { id: "estimate", name: "Estimate", color: "lilac", copy: "Estimate 30-day readmission risk from the discharge record." },
  { id: "explain", name: "Explain", color: "peach", copy: "See which recorded factors raised or lowered the estimate." },
  { id: "follow-up", name: "Follow up", color: "mint", copy: "Help care teams decide who to review and call first." },
] as const;

function reducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function LandingPebbleHero({ onEnter }: { onEnter: () => void }) {
  const hero = useRef<HTMLElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const animation = useRef<ReturnType<typeof animate> | null>(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!hero.current || reducedMotion()) return;
    const entrance = gsap.context(() => {
      gsap.fromTo(".pebble-enter", { y: 15, opacity: 0 }, {
        y: 0, opacity: 1, duration: .55, stagger: .065, ease: "power3.out",
      });
    }, hero);
    return () => entrance.revert();
  }, []);
  useEffect(() => {
    if (!readout.current || reducedMotion()) return;
    const transition = gsap.fromTo(readout.current, { y: 5, opacity: .5 }, {
      y: 0, opacity: 1, duration: .24, ease: "power2.out",
    });
    return () => { transition.kill(); };
  }, [selected]);
  useEffect(() => () => { animation.current?.cancel(); }, []);

  function look(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || reducedMotion()) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--gaze-x", `${((event.clientX - bounds.left) / bounds.width - .5) * 8}px`);
    event.currentTarget.style.setProperty("--gaze-y", `${((event.clientY - bounds.top) / bounds.height - .5) * 5}px`);
  }

  return (
    <section className="pebble-hero" ref={hero} aria-labelledby="hero-title">
      <div className="pebble-hero-content">
        <div className="pebble-intro">
          <div className="pebble-eyebrow pebble-enter"><Heart size={14} aria-hidden="true" /> Care after discharge</div>
          <h1 className="pebble-enter" id="hero-title">Help every patient <em>take the next step.</em></h1>
          <p className="pebble-summary pebble-enter">Lumera helps hospital teams understand 30-day readmission risk and prioritize who needs a follow-up.</p>
          <div className="pebble-actions pebble-enter">
            <button type="button" className="pebble-button pebble-primary" onClick={onEnter}>Enter workspace <ArrowRight size={17} /></button>
            <a className="pebble-button pebble-secondary" href="#intelligence">How it works <ArrowDown size={15} /></a>
          </div>
          <dl className="pebble-facts pebble-enter">
            <div><dt>Risk window</dt><dd>30 days</dd></div>
            <div><dt>Discharge signals</dt><dd>95</dd></div>
            <div><dt>Weekly outreach slots</dt><dd>50</dd></div>
          </dl>
        </div>
        <div className="pebble-garden pebble-enter" onPointerMove={look} onPointerLeave={event => {
          event.currentTarget.style.removeProperty("--gaze-x");
          event.currentTarget.style.removeProperty("--gaze-y");
        }}>
          <div className="pebble-garden-header"><Sparkle size={17} aria-hidden="true" /> Explore how Lumera helps</div>
          <div className="pebble-scene" role="group" aria-label="Explore Lumera capabilities">
            <span className="pebble-doodle doodle-star" aria-hidden="true">✦</span>
            <span className="pebble-doodle doodle-plus" aria-hidden="true">✦</span>
            <span className="pebble-doodle doodle-dot" aria-hidden="true" />
            {pebbles.map((item, index) => (
              <button key={item.id} className={`garden-pebble pebble-${item.color}`} type="button"
                aria-pressed={index === selected} aria-controls="pebble-readout" onClick={event => {
                  setSelected(index);
                  const body = event.currentTarget.querySelector<HTMLElement>(".pebble-body");
                  if (!body || reducedMotion()) return;
                  animation.current?.cancel();
                  animation.current = animate(body, {
                    scaleX: [1.11, 1], scaleY: [.87, 1], y: [7, 0],
                    ease: spring({ mass: .7, stiffness: 260, damping: 15 }),
                  });
                }}>
                <span className="pebble-body" aria-hidden="true">
                  <span className="pebble-face">
                    <i className="pebble-eye" /><i className="pebble-eye" />
                    <i className="pebble-smile" />
                  </span>
                </span>
                <span className="pebble-name">{item.name}</span>
              </button>
            ))}
          </div>
          <div className="pebble-readout" ref={readout} id="pebble-readout" aria-live="polite">
            <span className={`pebble-readout-dot tone-${pebbles[selected].color}`} aria-hidden="true" />
            <p>{pebbles[selected].copy}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
