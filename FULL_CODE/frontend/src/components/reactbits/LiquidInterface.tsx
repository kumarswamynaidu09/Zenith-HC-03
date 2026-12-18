import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";

const interactive = ".btn, .nav-link, .segmented-btn, button.kpi-card, .journey-step, .theme-toggle, .role-card, .patient-preview-trigger";
const surface = ".kpi-card, .panel, .glass-panel, .outreach, .nurse-focus, .role-card";

export function LiquidInterface() {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const running = new Map<HTMLElement, gsap.core.Tween>();
    const ripples = new Set<HTMLElement>();

    function inWorkspace(element: Element) {
      return Boolean(element.closest(".app-shell, .staff-login, .modal-center, .patient-preview"));
    }

    function handlePointer(event: PointerEvent) {
      if (reduced.matches || !(event.target instanceof Element) || !inWorkspace(event.target)) return;
      const card = event.target.closest<HTMLElement>(surface);
      if (!card || card.classList.contains("anatomy-preview-only")) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--water-x", `${event.clientX - rect.left}px`);
      card.style.setProperty("--water-y", `${event.clientY - rect.top}px`);
    }

    function handlePress(event: PointerEvent) {
      if (reduced.matches || event.button !== 0 || !(event.target instanceof Element) || !inWorkspace(event.target)) return;
      const control = event.target.closest<HTMLElement>(interactive);
      if (!control || control.matches(":disabled,[aria-disabled=true]")) return;
      const parent = layer.current;
      if (!parent) return;
      running.get(control)?.kill();
      const tween = gsap.fromTo(control, { scaleX: .965, scaleY: 1.035 },
        { scaleX: 1, scaleY: 1, duration: .65, ease: "elastic.out(1,.43)", overwrite: "auto",
          onComplete: () => { running.delete(control); gsap.set(control, { clearProps: "scale" }); } });
      running.set(control, tween);

      const splash = document.createElement("span");
      splash.className = "liquid-touch-ripple";
      splash.style.left = `${event.clientX}px`;
      splash.style.top = `${event.clientY}px`;
      parent.append(splash);
      ripples.add(splash);
      gsap.fromTo(splash, { scale: .2, opacity: .65 }, {
        scale: 3.1, opacity: 0, duration: .6, ease: "power2.out",
        onComplete: () => { ripples.delete(splash); splash.remove(); },
      });
    }

    document.addEventListener("pointermove", handlePointer, { passive: true });
    document.addEventListener("pointerdown", handlePress, { passive: true });
    return () => {
      document.removeEventListener("pointermove", handlePointer);
      document.removeEventListener("pointerdown", handlePress);
      running.forEach((animation, control) => { animation.kill(); gsap.set(control, { clearProps: "scale" }); });
      ripples.forEach(ripple => { gsap.killTweensOf(ripple); ripple.remove(); });
    };
  }, []);

  return (
    <>
      <div className="liquid-atmosphere" aria-hidden="true">
        <div className="liquid-aurora" />
        <div className="liquid-currents"><i /><i /><i /></div>
      </div>
      {createPortal(<div className="liquid-gesture-layer" ref={layer} aria-hidden="true" />, document.body)}
    </>
  );
}
