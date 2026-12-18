import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, Bell, ClipboardList, FileText, HeartPulse, PhoneCall, Watch } from "lucide-react";
import { roleHomePath, useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/VisualWidgets";
import { LandingPebbleHero } from "../components/LandingPebbleHero";
import { LandingIntelligence } from "../components/LandingIntelligence";
import "../styles/landing-pebbles.css";

const pathway = [
  { title: "Discharge", color: "lilac", icon: FileText, description: "Gather the recorded diagnoses, labs and stay history from the hospital discharge record." },
  { title: "Estimate", color: "peach", icon: Activity, description: "Estimate the chance of an unplanned readmission within 30 days and review the factors behind the score." },
  { title: "Prioritize", color: "mint", icon: ClipboardList, description: "Build a weekly call list within the care team’s outreach capacity." },
  { title: "Follow up", color: "sky", icon: PhoneCall, description: "Staff review the recommendations and decide when and how to follow up." },
] as const;

const planned = [
  { title: "Heart rate", detail: "Resting and recovery trends", icon: HeartPulse, color: "peach" },
  { title: "Blood pressure", detail: "Readings from supported devices", icon: Activity, color: "lilac" },
  { title: "Movement", detail: "Changes in activity after discharge", icon: Watch, color: "mint" },
  { title: "Follow-up alerts", detail: "Prompts for clinician review", icon: Bell, color: "sky" },
] as const;

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const active = pathway[step];

  function enterWorkspace() {
    navigate(user ? roleHomePath(user.role) : "/signin");
  }

  return (
    <div id="top" className="landing landing-pebbles">
      <header className="pebble-nav">
        <div className="pebble-wrap">
          <a href="#top" className="pebble-brand"><BrandLogo size={30} /><span>Lumera</span></a>
          <nav aria-label="Landing navigation">
            <a href="#intelligence">Intelligence</a>
            <a href="#platform">Platform</a>
            <a href="#connected-care">Connected care</a>
          </nav>
          <button type="button" className="pebble-button pebble-secondary" onClick={enterWorkspace}>Workspace <ArrowRight size={15} /></button>
        </div>
      </header>

      <main>
        <LandingPebbleHero onEnter={enterWorkspace} />
        <LandingIntelligence />

        <section id="platform" className="pebble-section pebble-pathway">
          <div className="pebble-wrap">
            <span className="landing-section-label">Care pathway</span>
            <h2>From discharge to follow-up.</h2>
            <div className="pathway-buttons" role="group" aria-label="Explore the care pathway">
              {pathway.map((item, index) => (
                <button type="button" key={item.title} aria-pressed={step === index} aria-controls="pathway-explanation"
                  className={`pathway-button tone-${item.color}`} onClick={() => setStep(index)}>
                  <span className="pebble-icon"><item.icon size={25} aria-hidden="true" /></span>{item.title}
                </button>
              ))}
            </div>
            <div id="pathway-explanation" className="pathway-explanation" aria-live="polite">
              <motion.div key={active.title} initial={reducedMotion ? false : { y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                transition={{ duration: reducedMotion ? 0 : .24 }}>
                <strong>{active.title}</strong>
                <p>{active.description}</p>
              </motion.div>
            </div>
          </div>
        </section>

        <section id="connected-care" className="pebble-section pebble-connected">
          <div className="pebble-wrap connected-layout">
            <div>
              <span className="landing-section-label">Planned integration</span>
              <h2>Connected care after discharge.</h2>
              <p>Today, Lumera estimates risk from hospital discharge records. Future integrations could give care teams a separate view of optional wearable and mobile health signals.</p>
            </div>
            <div className="connected-pebbles">
              {planned.map(item => (
                <article className={`connected-card tone-${item.color}`} key={item.title}>
                  <span className="pebble-icon"><item.icon size={22} aria-hidden="true" /></span>
                  <h3>{item.title}</h3>
                  <p>{item.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="pebble-section pebble-final">
          <div className="pebble-wrap">
            <div className="pebble-final-card">
              <h2>Explore the staff workspace.</h2>
              <p>Review encounter predictions, inspect what drives them, and see how Lumera prioritizes weekly calls.</p>
              <button type="button" className="pebble-button pebble-primary" onClick={enterWorkspace}>Enter Lumera <ArrowRight size={17} /></button>
            </div>
          </div>
        </section>
      </main>
      <footer className="pebble-footer">
        <div className="pebble-wrap">
          <a href="#top" className="pebble-brand"><BrandLogo size={25} /><span>Lumera</span></a>
          <p>Lumera is a clinical decision-support prototype. Staff review is required for every prediction.</p>
        </div>
      </footer>
    </div>
  );
}
