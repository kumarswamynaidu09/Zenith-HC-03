import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Bell, HeartPulse, Watch } from "lucide-react";
import { roleHomePath, useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/VisualWidgets";
import { LandingPebbleHero } from "../components/LandingPebbleHero";
import { LandingIntelligence } from "../components/LandingIntelligence";
import { LandingMotion } from "../components/LandingMotion";
import { LandingJourneyTrail } from "../components/LandingJourneyTrail";
import { PebbleFace, usePebbleBounce } from "../components/LandingPebble";
import "../styles/landing-pebbles.css";

const pathway = [
  { title: "Discharge", color: "oat", description: "Gather the recorded diagnoses, labs and stay history from the hospital discharge record." },
  { title: "Estimate", color: "peach", description: "Estimate the chance of an unplanned readmission within 30 days and review the factors behind the score." },
  { title: "Prioritize", color: "mint", description: "Build a weekly call list within the care team’s outreach capacity." },
  { title: "Follow up", color: "sky", description: "Staff review the recommendations and decide when and how to follow up." },
] as const;

const planned = [
  { title: "Heart rate", detail: "Resting and recovery trends", icon: HeartPulse, color: "peach" },
  { title: "Blood pressure", detail: "Readings from supported devices", icon: Activity, color: "oat" },
  { title: "Movement", detail: "Changes in activity after discharge", icon: Watch, color: "mint" },
  { title: "Follow-up alerts", detail: "Prompts for clinician review", icon: Bell, color: "sky" },
] as const;

export function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [insight, setInsight] = useState(0);
  const bounce = usePebbleBounce();
  const active = pathway[step];

  function enterWorkspace() {
    navigate(user ? roleHomePath(user.role) : "/signin");
  }

  return (
    <div id="top" className="landing landing-pebbles">
      <LandingMotion />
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

      <main className="pebble-journey">
        <LandingJourneyTrail />
        <LandingPebbleHero onEnter={enterWorkspace} onSelect={index => {
          if (index < 2) setInsight(index);
          else setStep(2);
        }} />
        <LandingIntelligence selected={insight} onSelect={setInsight} />

        <section id="platform" className="pebble-section pebble-pathway" data-journey="mint">
          <div className="pebble-wrap">
            <span className="landing-section-label">Care pathway</span>
            <h2>From discharge to follow-up.</h2>
            <div className="pathway-buttons" role="group" aria-label="Explore the care pathway"
              style={{ "--pathway-progress": step / (pathway.length - 1) } as CSSProperties}>
              <span className="pathway-rail" aria-hidden="true"><i /><b className={'tone-' + active.color} /></span>
              {pathway.map((item, index) => (
                <button type="button" key={item.title} aria-pressed={step === index} aria-controls="pathway-explanation"
                  className={`pathway-button tone-${item.color}`} onClick={event => { setStep(index); bounce(event.currentTarget); }}>
                  <PebbleFace color={item.color} />{item.title}
                </button>
              ))}
            </div>
            <div id="pathway-explanation" className="pathway-explanation" aria-live="polite">
              <div className="pathway-readout" key={active.title}>
                <strong>{active.title}</strong>
                <p>{active.description}</p>
              </div>
            </div>
          </div>
        </section>

        <section id="connected-care" className="pebble-section pebble-connected" data-journey="sky">
          <div className="pebble-wrap connected-layout">
            <div>
              <div className="connected-guide"><PebbleFace color="sky" /><span className="landing-section-label">Planned integration</span></div>
              <h2>Connected care after discharge.</h2>
              <p>Today, Lumera estimates risk from hospital discharge records. Future integrations could give care teams a separate view of optional wearable and mobile health signals.</p>
            </div>
            <div className="connected-pebbles">
              <div className="connected-orbits" aria-hidden="true"><i /><i /><i /></div>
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

        <section className="pebble-section pebble-final" data-journey="peach">
          <div className="pebble-wrap">
            <div className="pebble-final-card">
              <div className="sendoff-orbit" aria-hidden="true"><i /><i /><i /></div>
              <div className="pebble-sendoff" aria-hidden="true">
                <PebbleFace color="oat" /><PebbleFace color="peach" /><PebbleFace color="mint" />
              </div>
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
