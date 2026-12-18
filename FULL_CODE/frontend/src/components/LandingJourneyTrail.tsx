import { useEffect, useRef } from "react";
import { PebbleFace } from "./LandingPebble";

export function LandingJourneyTrail() {
  const trail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = trail.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    let frame = 0;
    function update() {
      if (!element || !main) return;
      const bounds = main.getBoundingClientRect();
      const travel = Math.max(1, bounds.height - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -bounds.top / travel));
      element.style.setProperty("--journey-progress", progress.toFixed(4));
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div ref={trail} className="landing-journey-trail" aria-hidden="true">
      <div className="landing-journey-line"><PebbleFace color="lilac" /></div>
    </div>
  );
}
