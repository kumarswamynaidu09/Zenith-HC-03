import { useEffect, useRef } from "react";
import { gsap } from "gsap";

const controls = "button:not(:disabled), a[href]";

export function LandingMotion() {
  const layer = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = layer.current?.closest<HTMLElement>(".landing-pebbles");
    const dot = cursor.current;
    const effects = layer.current;
    if (!root || !dot || !effects || typeof window.matchMedia !== "function") return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const moveX = gsap.quickTo(dot, "x", { duration: .18, ease: "power3.out" });
    const moveY = gsap.quickTo(dot, "y", { duration: .18, ease: "power3.out" });

    function move(event: PointerEvent) {
      if (!dot || !fine.matches || reduced.matches || event.pointerType !== "mouse") return;
      if (!(event.target instanceof Element) || !event.target.closest(controls)) {
        hide();
        return;
      }
      if (!dot.classList.contains("is-visible")) gsap.set(dot, { x: event.clientX, y: event.clientY });
      moveX(event.clientX);
      moveY(event.clientY);
      dot.classList.add("is-visible");
      dot.classList.add("is-over-control");
    }
    function hide() { dot?.classList.remove("is-visible", "is-over-control"); }
    function splash(event: MouseEvent | PointerEvent) {
      if (reduced.matches || !effects || !(event.target instanceof Element)) return;
      const control = event.target.closest(controls);
      if (!control) return;
      const position = control.getBoundingClientRect();
      const keyboard = event.type === "click";
      const stamp = document.createElement("span");
      stamp.className = "landing-press-stamp";
      stamp.style.left = `${keyboard ? position.left + position.width / 2 : event.clientX}px`;
      stamp.style.top = `${keyboard ? position.top + position.height / 2 : event.clientY}px`;
      stamp.append(document.createElement("i"), document.createElement("i"));
      effects.append(stamp);
      stamp.addEventListener("animationend", () => stamp.remove(), { once: true });
    }
    function press(event: PointerEvent) { if (event.button === 0) splash(event); }
    function keyClick(event: MouseEvent) { if (event.detail === 0) splash(event); }
    // Reveal each chapter on entry, leaving the content in normal document flow.
    const chapters = root.querySelectorAll("main section:not(.pebble-hero)");
    const reveals = gsap.context(() => {}, root);
    const observer = typeof IntersectionObserver === "undefined" ? null
      : new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer?.unobserve(entry.target);
          if (reduced.matches) continue;
          const title = entry.target.querySelector("h2");
          const details = entry.target.querySelectorAll(
            ".feature-controls .pebble-character, .pathway-button .pebble-character, .connected-guide .pebble-character",
          );
          const cards = entry.target.querySelectorAll(".connected-card, .pebble-sendoff .pebble-character");
          const trails = entry.target.querySelectorAll(".connected-orbits i, .sendoff-orbit i");
          reveals.add(() => {
            const reveal = gsap.timeline({ defaults: { ease: "power3.out" } });
            if (title) reveal.from(title, { y: 14, opacity: .65, duration: .45, clearProps: "transform,opacity" });
            if (details.length) reveal.from(details, {
              y: 13, rotation: -12, scale: .8, stagger: .07, duration: .62,
              ease: "back.out(1.6)", clearProps: "transform",
            }, 0);
            if (cards.length) reveal.from(cards, {
              y: 12, opacity: .6, stagger: .065, duration: .5,
              ease: "back.out(1.25)", clearProps: "transform,opacity",
            }, .1);
            if (trails.length) reveal.from(trails, {
              opacity: 0, scale: .72, stagger: .1, duration: .78, clearProps: "transform,opacity",
            }, 0);
          });
        }
      }, { threshold: .08 });
    chapters.forEach(chapter => observer?.observe(chapter));

    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", hide);
    root.addEventListener("pointerdown", press, { passive: true });
    root.addEventListener("click", keyClick);
    window.addEventListener("blur", hide);
    reduced.addEventListener("change", hide);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", hide);
      root.removeEventListener("pointerdown", press);
      root.removeEventListener("click", keyClick);
      window.removeEventListener("blur", hide);
      reduced.removeEventListener("change", hide);
      observer?.disconnect();
      reveals.revert();
      gsap.killTweensOf(dot);
    };
  }, []);

  return <div ref={layer} className="landing-motion-layer" aria-hidden="true"><div ref={cursor} className="landing-cursor-ring" /></div>;
}
