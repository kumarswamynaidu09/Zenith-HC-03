import { PebbleFace } from "../components/LandingPebble";
import { PatientPreview } from "../components/PatientPreview";
import { LiquidGauge } from "../components/reactbits/LiquidGauge";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ArrowRight, AlertTriangle, CalendarRange, ChartColumn, HeartPulse, PhoneCall, UsersRound } from "lucide-react";
import { apiRequest } from "../api/client";
import type { DashboardResponse, PatientListItem, WeekSummary } from "../api/types";
import { useAuth } from "../context/AuthContext";
import { CapacityRing, RiskSpectrumBar, WeeklyTrendChart } from "../components/VisualWidgets";
import { PatientIntelligenceDrawer } from "../components/PatientIntelligenceDrawer";
import { CountUp, SkeletonPanel, SpotlightCard } from "../components/reactbits/MotionPrimitives";

export const OverviewPage: React.FC<{ selectedWeek: string }> = ({ selectedWeek }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedEnc, setSelectedEnc] = useState<string | null>(null);
  const isOffline = Boolean(user?.offlineMode);

  const dashQ = useQuery({
    queryKey: ["dashboard", selectedWeek],
    queryFn: () => apiRequest<DashboardResponse>(`/api/v1/dashboard?week=${encodeURIComponent(selectedWeek)}`),
    enabled: !isOffline,
  });

  const weeksQ = useQuery({
    queryKey: ["weeks"],
    queryFn: () => apiRequest<{ weeks: WeekSummary[] }>("/api/v1/weeks"),
    enabled: !isOffline,
  });

  const topPtsQ = useQuery({
    queryKey: ["home-top6", selectedWeek],
    queryFn: () =>
      apiRequest<{ items: PatientListItem[] }>(
        `/api/v1/patients?week=${encodeURIComponent(selectedWeek)}&page=1&page_size=6&sort_desc=true`
      ),
    enabled: !isOffline,
  });

  if (isOffline) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="banner banner-warn" role="status">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Backend Offline — Read-Only Navigation Mode</strong>
            <div style={{ marginTop: 4 }}>
              The local FastAPI server (<code>127.0.0.1:8000</code>) is unreachable. Live encounters, predicted risk scores, and TreeSHAP explanations require the running backend.
            </div>
          </div>
        </div>
        <div className="grid-kpi">
          <SpotlightCard className="kpi-card">
            <div className="kpi-label">Backend Status</div>
            <div className="kpi-value" style={{ fontSize: 20, color: "var(--warn)" }}>Offline</div>
            <div className="kpi-sub">Expected at 127.0.0.1:8000</div>
          </SpotlightCard>
          <SpotlightCard className="kpi-card">
            <div className="kpi-label">Weekly Outreach Capacity</div>
            <div className="kpi-value">50</div>
            <div className="kpi-sub">2 ward nurses · 1 pharmacist</div>
          </SpotlightCard>
        </div>
      </div>
    );
  }

  if (dashQ.isLoading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="grid-kpi">
          <SkeletonPanel lines={2} />
          <SkeletonPanel lines={2} />
          <SkeletonPanel lines={2} />
          <SkeletonPanel lines={2} />
        </div>
        <SkeletonPanel lines={5} height={240} />
      </div>
    );
  }

  if (dashQ.isError || !dashQ.data) {
    return (
      <div className="banner banner-danger" role="alert">
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Unable to load overview.</strong>{" "}
          {(dashQ.error as Error)?.message || "Ensure the local FastAPI backend is running."}
        </div>
      </div>
    );
  }

  const d = dashQ.data;
  const activeWeekMeta = (weeksQ.data?.weeks || []).find((w) => w.week === d.selected_week);
  const avgRiskPct = activeWeekMeta ? activeWeekMeta.mean_calibrated_risk * 100 : 0;

  return (
    <div className="workspace-stack">
      <section className="outreach" aria-label="Weekly Outreach Allocation">
        <div>
          <div className="outreach-label"><PhoneCall size={15} /> Weekly Outreach Allocation</div>
          <h2>{d.selected_patient_count} {d.selected_patient_count === 1 ? "patient" : "patients"} selected for outreach</h2>
          <p>{d.weekly_patient_volume} unique patients this week · {d.weekly_outreach_capacity} outreach slots</p>
          <div className="outreach-actions">
            <button type="button" className="btn btn-primary" onClick={() => navigate("/call-list")}>
              Priority Call List <ArrowRight size={16} />
            </button>
            <button type="button" className="btn" onClick={() => navigate("/patients")}>All Patients</button>
          </div>
        </div>
        <div className="outreach-pebbles" aria-hidden="true">
          <PebbleFace color="mint" /><PebbleFace color="oat" /><PebbleFace color="peach" /><PebbleFace color="sky" />
        </div>
      </section>
      {/* Focused 4-Metric KPI Strip */}
      <section className="grid-kpi" aria-label="Overview key metrics">
        <SpotlightCard className="kpi-card">
          <div className="kpi-label"><UsersRound size={17} aria-hidden="true" />Total Encounters</div>
          <div className="kpi-value">
            <CountUp to={d.total_discharge_encounters} />
          </div>
          <div className="kpi-sub">{d.weekly_encounter_volume} this week</div>
        </SpotlightCard>

        <SpotlightCard className="kpi-card">
          <div className="kpi-label"><PhoneCall size={17} aria-hidden="true" />High-Priority Patients</div>
          <div className="kpi-value">
            <CountUp to={d.selected_patient_count} />
          </div>
          <div className="kpi-sub">{d.pending_escalations} safety escalations flagged</div>
        </SpotlightCard>

        <SpotlightCard className="kpi-card">
          <div className="kpi-label"><HeartPulse size={17} aria-hidden="true" />Average Predicted Risk</div>
          <div className="overview-risk">
            <div>
              <div className="kpi-value">{avgRiskPct.toFixed(1)}%</div>
              <div className="kpi-sub">Calibrated weekly mean</div>
            </div>
            <LiquidGauge value={avgRiskPct / 100} size={60} showValue={false} ambient tone="var(--warn)" />
          </div>
        </SpotlightCard>

        <SpotlightCard className="kpi-card">
          <div className="kpi-label"><CalendarRange size={17} aria-hidden="true" />Weekly Outreach Capacity</div>
          <div className="capacity-detail">
            <div>
              <div className="kpi-value"><CountUp to={d.weekly_outreach_capacity} /></div>
              <div className="kpi-sub">{d.remaining_capacity} open slots remaining</div>
            </div>
            <CapacityRing compact selected={d.selected_patient_count} capacity={d.weekly_outreach_capacity} />
          </div>
        </SpotlightCard>
      </section>

      <section className="overview-charts" aria-label="Overview analytics bento">
        <div className="panel weekly-volume">
          <h2 className="panel-title"><ChartColumn className="section-icon" size={18} aria-hidden="true" />Weekly Discharge Volume (26 Weeks)</h2>
          <p className="panel-sub">{d.selected_week} · {d.weekly_patient_volume} unique patients</p>
          <WeeklyTrendChart weeks={weeksQ.data?.weeks || []} selectedWeek={d.selected_week} />
          <div className="panel-sub">Highlighted bar marks the selected week. Hover any bar to inspect weekly volume and escalations.</div>
        </div>
        <div className="panel risk-mix">
          <h2 className="panel-title">Compact Risk Distribution</h2>
          <p className="panel-sub">{d.weekly_encounter_volume} discharges in {d.selected_week}</p>
          <RiskSpectrumBar bins={d.risk_distribution || []} />
        </div>
      </section>

      {/* Priority Call-List Preview */}
      <section className="panel" style={{ padding: "22px 0 8px" }}>
        <div style={{ padding: "0 24px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 className="panel-title">Priority Call-List Preview</h2>
            <div className="panel-sub">Highest-risk discharges in {d.selected_week}. Click any row to inspect TreeSHAP explanations.</div>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => navigate("/call-list")}>
            Open Full Call List <ArrowRight size={13} />
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="clinical">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Encounter</th>
                <th>Patient &amp; Department</th>
                <th>Primary Action</th>
                <th>30-Day Risk</th>
              </tr>
            </thead>
            <tbody>
              {(topPtsQ.data?.items || []).map((pt, idx) => (
                <tr key={pt.encounter_id} onClick={() => setSelectedEnc(pt.encounter_id)} style={{ cursor: "pointer" }}>
                  <td className="mono" style={{ fontWeight: 600 }}>#{idx + 1}</td>
                  <td className="mono" style={{ color: "var(--steel)", fontWeight: 600 }}>{pt.encounter_id}<PatientPreview encounterId={pt.encounter_id} patientId={pt.patient_id} age={pt.age} sex={pt.sex} diagnosis={pt.primary_dx_norm} department={pt.department} risk={pt.calibrated_risk_score} /></td>
                  <td>
                    <div>{pt.age} yrs, {pt.sex} · {pt.department}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>Dx {pt.primary_dx_norm}</div>
                  </td>
                  <td style={{ color: "var(--ink-secondary)" }}>{pt.primary_intervention}</td>
                  <td className="mono" style={{ fontWeight: 600, color: pt.calibrated_risk_score >= 0.25 ? "var(--danger)" : "var(--warn)" }}>
                    {(pt.calibrated_risk_score * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
        {d.data_distinction_notice} · Note: 12% and 25% risk bands are prototype operational categories, not clinically validated thresholds.
      </div>

      <PatientIntelligenceDrawer encounterId={selectedEnc} onClose={() => setSelectedEnc(null)} />
    </div>
  );
};
