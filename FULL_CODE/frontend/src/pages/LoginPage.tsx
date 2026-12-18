import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Bell,
  HeartPulse,
  Smartphone,
  UserCheck,
  Watch,
} from "lucide-react";
import { roleHomePath, useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/VisualWidgets";
import { prefersReducedMotion } from "../components/reactbits/MotionPrimitives";
import { LandingAnatomyHero } from "../components/LandingAnatomyHero";
import "../styles/landing-atlas.css";
import { LandingIntelligence } from "../components/LandingIntelligence";

export const LoginPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const pathwayRef = useRef<HTMLDivElement>(null);

  const [scrolled, setScrolled] = useState(false);
  const reduced = prefersReducedMotion();
  const canObserve = typeof IntersectionObserver !== "undefined";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const { scrollYProgress } = useScroll({
    target: pathwayRef,
    offset: ["start end", "center center"],
  });
  const smoothPathway = useSpring(scrollYProgress, { stiffness: 120, damping: 24, restDelta: 0.001 });
  const pathwayScale = useTransform(smoothPathway, [0, 1], reduced ? [1, 1] : [0.95, 1]);
  const pathwayY = useTransform(smoothPathway, [0, 1], reduced ? [0, 0] : [24, 0]);

  const handleEnterDashboard = () => {
    if (user) {
      navigate(roleHomePath(user.role));
      return;
    }
    navigate("/signin");
  };

  const reveal = (delay = 0) =>
    reduced || !canObserve
      ? {}
      : {
          initial: { opacity: 0, y: 28, scale: 0.94 },
          whileInView: { opacity: 1, y: 0, scale: 1 },
          viewport: { once: true, amount: 0.14 },
          transition: { type: "spring" as const, stiffness: 220, damping: 22, delay },
        };

  return (
    <div id="top" className="landing landing-atlas">
      <header className={`atlas-nav ${scrolled ? "is-scrolled" : ""}`}>
        <div>
          <a href="#top" className="atlas-brand"><BrandLogo size={31} /><span>Lumera</span></a>
          <nav aria-label="Landing navigation">
            <a href="#intelligence">Intelligence</a>
            <a href="#platform">Platform</a>
            <a href="#connected-care">Connected care</a>
          </nav>
          <button type="button" className="atlas-workspace" onClick={handleEnterDashboard}>Workspace <ArrowRight size={15} /></button>
        </div>
      </header>
      <LandingAnatomyHero onEnter={handleEnterDashboard} />

      <LandingIntelligence />

      {/* SCREEN 5: PLATFORM PATHWAY */}
      <section id="platform" style={{ padding: "88px 28px", position: "relative", zIndex: 2 }}>
        <div className="botanical-container">
          <motion.div {...reveal(0)} style={{ textAlign: "center", marginBottom: 36 }}>
            <div className="mono" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.12em", color: "var(--ink-muted)", marginBottom: 10 }}>
              PLATFORM
            </div>
            <h2 className="font-display" style={{ margin: "0 0 12px", fontSize: "clamp(36px, 4.4vw, 54px)", fontWeight: 600, lineHeight: 1.04 }}>
              From discharge record to follow-up.
            </h2>
            <p style={{ margin: "0 auto", fontSize: 14.5, color: "var(--ink-secondary)", maxWidth: 540, lineHeight: 1.6 }}>
              Care teams can review the evidence, plan outreach within weekly capacity, and decide what happens next.
            </p>
          </motion.div>

          <div ref={pathwayRef}>
            <motion.div className="glass-panel" style={{ padding: 24, scale: pathwayScale, y: pathwayY }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
                <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: "var(--ink-muted)", letterSpacing: "0.08em" }}>
                  DISCHARGE-TO-30-DAY CARE PATHWAY
                </span>
                <span className="badge badge-neutral mono" style={{ fontSize: 10 }}>CLINICAL WORKFLOW</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
                {[
                  { tag: "DAY 0", title: "Hospital Discharge", desc: "Labs, diagnoses & stay history captured" },
                  { tag: "SCORE", title: "Risk Estimate", desc: "Calibrated 30-day unplanned probability" },
                  { tag: "TOP 50", title: "Weekly Call List", desc: "Prioritized within team outreach capacity" },
                  { tag: "DAYS 1–30", title: "Clinician Outreach", desc: "Staff-approved follow-up & review" },
                ].map((step) => (
                  <div key={step.tag} className="glass-subtle" style={{ padding: 18, background: "var(--surface)" }}>
                    <div className="mono" style={{ fontSize: 10.5, fontWeight: 600, color: "var(--moss)", marginBottom: 6 }}>
                      {step.tag}
                    </div>
                    <div style={{ fontSize: 15.5, fontWeight: 600, color: "var(--soot)" }}>{step.title}</div>
                    <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.5 }}>{step.desc}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SCREEN 6: CONNECTED CARE (PLANNED) */}
      <section id="connected-care" style={{ padding: "80px 28px", position: "relative", zIndex: 2 }}>
        <div className="botanical-container">
          <div className="grid-2" style={{ gap: 40, alignItems: "center" }}>
            <motion.div {...reveal(0)}>
              <div className="chapter-tag" style={{ textTransform: "none", letterSpacing: "0.01em", fontFamily: "var(--font-sans)" }}>
                <span style={{ width: 6, height: 6, borderRadius: 99, background: "var(--moss)" }} />
                Planned integration — Coming in a future phase
              </div>
              <h2 className="font-display" style={{ margin: "0 0 14px", fontSize: "clamp(34px, 4.2vw, 50px)", fontWeight: 600, lineHeight: 1.04 }}>
                Connected care after discharge.
              </h2>
              <p style={{ margin: "0 0 24px", fontSize: 14.5, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
                Today, Lumera scores readmission risk strictly from verified hospital discharge records. In a future phase, we plan to support optional post-discharge smartwatch and mobile health signals as a separate monitoring module—never mixed into the discharge-time model without clinical validation.
              </p>

              <div className="grid-2" style={{ gap: 12 }}>
                {[
                  { icon: HeartPulse, title: "Heart rate monitoring", desc: "Resting and recovery trend signals" },
                  { icon: Activity, title: "Blood pressure readings", desc: "Where supported by patient devices" },
                  { icon: Watch, title: "Activity & movement trends", desc: "Early mobility changes after discharge" },
                  { icon: Bell, title: "Follow-up alerts", desc: "Clinician-reviewed coordination prompts" },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.title} className="glass-panel" style={{ padding: 14 }}>
                      <Icon size={16} style={{ color: "var(--moss)", marginBottom: 6 }} />
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{c.title}</div>
                      <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 2 }}>{c.desc}</div>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div className="glass-panel" {...reveal(0.1)} style={{ padding: 26 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Future Post-Discharge Architecture</span>
                <span className="badge badge-neutral mono" style={{ fontSize: 10 }}>NOT YET IMPLEMENTED</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 18 }}>
                <div className="glass-subtle" style={{ flex: 1, padding: 14, textAlign: "center" }}>
                  <Watch size={17} style={{ color: "var(--soot)", marginBottom: 4 }} />
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Wearable</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>Optional opt-in</div>
                </div>
                <div style={{ textAlign: "center", color: "var(--ink-muted)" }}>
                  <Smartphone size={15} />
                  <div className="mono" style={{ fontSize: 9.5, marginTop: 2 }}>MOBILE SYNC</div>
                </div>
                <div className="glass-subtle" style={{ flex: 1, padding: 14, textAlign: "center" }}>
                  <UserCheck size={17} style={{ color: "var(--moss)", marginBottom: 4 }} />
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Care Team</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>Human review</div>
                </div>
              </div>

              <div className="glass-subtle" style={{ padding: 14, fontSize: 12.5, color: "var(--ink-secondary)", lineHeight: 1.55 }}>
                <strong>Important scope boundary:</strong> Hardware integration is <strong>not active</strong> in this release. No simulated wearable streams or live device connections are shown, and the current 30-day risk model uses hospital discharge data only.
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SCREEN 7: FINAL CTA & FOOTER */}
      <section style={{ padding: "48px 28px 64px", position: "relative", zIndex: 2 }}>
        <div className="botanical-container" style={{ maxWidth: 960 }}>
          <motion.div className="glass-accent" {...reveal(0)} style={{ padding: "56px 32px", textAlign: "center" }}>
            <h2 className="font-display" style={{ margin: "0 0 16px", fontSize: "clamp(36px, 4.8vw, 58px)", fontWeight: 600, lineHeight: 1.02 }}>
              Turn discharge insight into
              <br />
              <span style={{ fontStyle: "italic", color: "var(--moss)" }}>thoughtful follow-up.</span>
            </h2>
            <p style={{ margin: "0 auto 28px", fontSize: 14.5, color: "var(--ink-secondary)", maxWidth: 520, lineHeight: 1.6 }}>
              Explore real encounter predictions, weekly top-50 call prioritization, subgroup fairness audits, and frozen model transparency inside the dashboard.
            </p>
            <button type="button" className="btn btn-primary" style={{ padding: "13px 28px", fontSize: 14.5 }} onClick={handleEnterDashboard}>
              Enter Lumera <ArrowRight size={15} />
            </button>
          </motion.div>
        </div>
      </section>

      <footer style={{ borderTop: "1px solid var(--hairline)", padding: "24px 28px", fontSize: 12, color: "var(--ink-muted)", position: "relative", zIndex: 2 }}>
        <div className="botanical-container" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <BrandLogo size={22} />
            <span className="mono" style={{ fontWeight: 600, letterSpacing: "0.18em", color: "var(--soot)" }}>LUMERA</span>
          </div>
          <div style={{ maxWidth: 540, textAlign: "right" }}>
            Lumera is a clinician-assisting decision-support prototype. It does not diagnose patients or make autonomous medical decisions; every prediction requires staff review.
          </div>
        </div>
      </footer>
    </div>
  );
};
