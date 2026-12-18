import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Eye, X } from "lucide-react";
import { gsap } from "gsap";
import { AnatomyFocusViewer } from "./AnatomyFocusViewer";
import { apiRequest } from "../api/client";
import { diagnosisLabels } from "./diagnosisLabels";

type Props = {
  encounterId: string;
  patientId?: string;
  age?: number;
  sex?: string;
  diagnosis?: string;
  department?: string;
  risk: number;
};

export function PatientPreview({ encounterId, patientId, age, sex, diagnosis, department, risk }: Props) {
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const detail = useQuery({
    queryKey: ["patient-detail", encounterId],
    queryFn: () => apiRequest<any>(`/api/v1/patients/${encodeURIComponent(encounterId)}`),
    enabled: open,
    staleTime: 30_000,
  });

  useEffect(() => {
    const row = anchor.current?.closest("tr");
    if (!row) return;
    let timer: ReturnType<typeof setTimeout>;
    function enter(event: PointerEvent) {
      if (event.pointerType === "mouse") timer = setTimeout(() => setOpen(true), 360);
    }
    function leave() {
      clearTimeout(timer);
      if (!pinned) setOpen(false);
    }
    row.addEventListener("pointerenter", enter);
    row.addEventListener("pointerleave", leave);
    return () => {
      clearTimeout(timer);
      row.removeEventListener("pointerenter", enter);
      row.removeEventListener("pointerleave", leave);
    };
  }, [pinned]);

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(370, window.innerWidth - 24);
      const height = panel.current?.offsetHeight || Math.min(490, window.innerHeight - 24);
      setPosition({
        left: Math.max(12, Math.min(rect.right + 12, window.innerWidth - width - 12)),
        top: Math.max(12, Math.min(rect.top - 30, window.innerHeight - height - 12)),
      });
    }
    function close() { setOpen(false); setPinned(false); }
    function onKey(event: KeyboardEvent) { if (event.key === "Escape") close(); }
    function onOutside(event: PointerEvent) {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !anchor.current?.contains(event.target)) close();
    }
    place();
    const observer = new ResizeObserver(place);
    if (panel.current) observer.observe(panel.current);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !panel.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = gsap.timeline()
      .fromTo(panel.current, { opacity: 0, y: 8, scale: .97 }, { opacity: 1, y: 0, scale: 1, duration: .24, ease: "power3.out" })
      .fromTo(panel.current.querySelectorAll(".preview-demographics,.preview-diagnosis,.preview-footer"),
        { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: .22, stagger: .04, ease: "power2.out" }, 0.07);
    return () => { animation.kill(); };
  }, [open]);

  const obs = detail.data?.source_observations || {};
  const dx = detail.data?.cleaned_values?.primary_dx_norm || obs.primary_dx_code_raw || diagnosis;
  const description = obs.primary_dx_desc || obs.primary_dx_description || detail.data?.cleaned_values?.primary_dx_desc || (dx && diagnosisLabels[String(dx).toUpperCase()]);
  const name = obs.patient_name || detail.data?.patient_name;
  const displayAge = obs.age ?? age;
  const displaySex = obs.sex ?? sex;
  const patient = detail.data?.patient_id || patientId || encounterId;
  return (
    <>
      <button ref={anchor} type="button" className="patient-preview-trigger" aria-label={`Preview patient ${patientId || encounterId}`} aria-expanded={open} aria-controls={open ? id : undefined}
        onFocus={() => setOpen(true)} onBlur={() => { if (!pinned) setOpen(false); }}
        onClick={event => { event.stopPropagation(); setPinned(!pinned); setOpen(!pinned); }}>
        <Eye size={16} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={panel} id={id} className={`patient-preview ${pinned ? "is-pinned" : ""}`} role={pinned ? "dialog" : "status"} aria-label="Patient preview"
          style={position} onClick={event => event.stopPropagation()}>
          <div className="preview-heading">
            <div><small>Patient preview</small><h3>{name || patient}</h3>{!name && <small>Patient ID · name unavailable</small>}</div>
            {pinned && <button type="button" aria-label="Close patient preview" onClick={() => { setOpen(false); setPinned(false); }}><X size={16}/></button>}
          </div>
          <div className="preview-demographics">{displayAge != null ? `${displayAge} years` : "Age unavailable"}{displaySex ? ` · ${displaySex}` : ""} · {obs.department || department || "Department unavailable"}</div>
          <div className="preview-diagnosis"><small>Recorded diagnosis</small><strong>{description || dx || (detail.isFetching ? "Loading diagnosis…" : "Diagnosis unavailable")}</strong>{description && dx && <span>{dx}</span>}</div>
          {dx || department || obs.department ? <AnatomyFocusViewer dxCode={dx} department={obs.department || department} procedures={obs.procedures} riskScore={risk} previewOnly /> : <div className="preview-loading">{detail.isError ? "Patient details unavailable" : "Loading patient anatomy…"}</div>}
          <div className="preview-footer"><span>Clinical region is schematic</span><strong>{(risk * 100).toFixed(1)}% risk</strong></div>
        </div>, document.body)}
    </>
  );
}
