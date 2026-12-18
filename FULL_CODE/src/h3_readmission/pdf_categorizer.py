"""Disease-aware clinical document categorization and adaptive patient profile builder.

Strictly separates dynamic clinical presentation from the fixed 29-column CatBoost input
schema. All sections and clinical focus profiles are grounded exclusively in explicitly
extracted diagnoses, departments, and procedures—never inferred from isolated lab values
or populated with fabricated defaults.
"""

from __future__ import annotations

import re
from typing import Any

SECTION_DEFINITIONS: list[tuple[str, str]] = [
    ("patient_identification", "Patient Identification"),
    ("admission_and_discharge", "Admission & Discharge"),
    ("diagnoses", "Diagnoses & Comorbidities"),
    ("medical_history", "Medical History"),
    ("surgical_and_procedural", "Surgical & Procedural Information"),
    ("laboratory_investigations", "Laboratory Investigations"),
    ("medication_information", "Medication Information"),
    ("discharge_and_followup", "Discharge & Follow-Up"),
]

_PROFILE_CATALOG: dict[str, dict[str, Any]] = {
    "cardiac": {
        "label": "Cardiac Focus",
        "accent": "danger",
        "highlight_sections": ["diagnoses", "medication_information", "laboratory_investigations", "discharge_and_followup"],
        "description": "Organized around documented cardiovascular diagnoses and discharge regimen.",
    },
    "diabetic_endocrine": {
        "label": "Diabetic / Metabolic Focus",
        "accent": "warn",
        "highlight_sections": ["diagnoses", "laboratory_investigations", "medication_information", "discharge_and_followup"],
        "description": "Prioritizes documented diabetes history, glycemic labs when recorded, and medication regimen.",
    },
    "orthopedic_surgical": {
        "label": "Orthopedic & Surgical Focus",
        "accent": "teal",
        "highlight_sections": ["surgical_and_procedural", "discharge_and_followup", "diagnoses", "medication_information"],
        "description": "Centers documented operative procedures, postoperative notes, and mobility instructions.",
    },
    "general_surgical": {
        "label": "Surgical Procedure Focus",
        "accent": "teal",
        "highlight_sections": ["surgical_and_procedural", "diagnoses", "discharge_and_followup", "laboratory_investigations"],
        "description": "Highlights operative records, wound/postoperative observations, and discharge instructions.",
    },
    "respiratory": {
        "label": "Respiratory Focus",
        "accent": "warn",
        "highlight_sections": ["diagnoses", "medication_information", "discharge_and_followup", "laboratory_investigations"],
        "description": "Highlights pulmonary diagnoses, documented therapies, and respiratory follow-up.",
    },
    "renal": {
        "label": "Renal / Nephrology Focus",
        "accent": "warn",
        "highlight_sections": ["diagnoses", "laboratory_investigations", "medication_information", "discharge_and_followup"],
        "description": "Centers documented kidney diagnoses alongside recorded renal panel results.",
    },
    "obstetric": {
        "label": "Obstetric & Maternal Focus",
        "accent": "teal",
        "highlight_sections": ["diagnoses", "surgical_and_procedural", "laboratory_investigations", "discharge_and_followup"],
        "description": "Highlights obstetric delivery/operative notes, maternal labs, and postnatal follow-up.",
    },
    "general_medical": {
        "label": "General Medicine Focus",
        "accent": "neutral",
        "highlight_sections": ["diagnoses", "admission_and_discharge", "laboratory_investigations", "medication_information"],
        "description": "Standard clinical layout organized from documented inpatient diagnoses and labs.",
    },
}


def _collect_documented_dx_codes(extracted_fields: dict[str, Any]) -> list[str]:
    codes: list[str] = []
    prim = str(extracted_fields.get("primary_dx_code") or "").strip().upper()
    if prim:
        codes.append(prim)
    sec = str(extracted_fields.get("secondary_dx_codes") or "").strip().upper()
    for tok in re.split(r"[,;\s]+", sec):
        if tok and tok not in codes:
            codes.append(tok)
    return codes


def detect_adaptive_profile(
    extracted_fields: dict[str, Any],
    clinical_details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Detect clinical focus strictly from explicit diagnoses, department, and procedures."""
    details = clinical_details or {}
    codes = _collect_documented_dx_codes(extracted_fields)
    dept = str(extracted_fields.get("department") or "").strip().lower()
    dx_desc = str(extracted_fields.get("primary_dx_desc") or "").strip().lower()
    sec_desc = " ".join(str(x).lower() for x in details.get("secondary_dx_descriptions", []))
    proc_text = str(extracted_fields.get("procedures") or details.get("procedure_details") or "").strip().lower()
    chronic_text = " ".join(str(x).lower() for x in details.get("chronic_conditions", []))
    dx_narrative = f"{dx_desc} {sec_desc} {chronic_text}"

    matched_domains: list[tuple[str, str]] = []

    # Score primary vs secondary match so the patient's chief admission condition drives primary_profile
    prim_code = str(extracted_fields.get("primary_dx_code") or "").strip().upper()

    def _has_prefix(prefixes: tuple[str, ...]) -> tuple[bool, bool]:
        in_prim = prim_code.startswith(prefixes)
        in_any = any(c.startswith(prefixes) for c in codes)
        return in_prim, in_any

    raw_matches: list[tuple[int, str, str]] = []  # (priority_rank: 0=primary/dept/proc, 1=comorbidity, domain, basis)

    # Cardiac (only explicit cardiac codes/dept/terms; never inferred from labs)
    cp, ca = _has_prefix(("I0", "I10", "I11", "I12", "I13", "I20", "I21", "I22", "I24", "I25", "I4", "I50", "I51"))
    if ca or "cardiology" in dept or re.search(r"\b(heart failure|chf|adhf|ccf|stemi|nstemi|acs|coronary|cabg|angioplasty|echocardiography)\b", f"{dx_narrative} {proc_text}"):
        rank = 0 if (cp or "cardiology" in dept or "angioplasty" in proc_text or "cabg" in proc_text or "heart failure" in dx_desc) else 1
        raw_matches.append((rank, "cardiac", "Explicit cardiovascular diagnosis or cardiology encounter"))

    # Diabetic / Endocrine (only explicit diabetes diagnosis or chronic history; NEVER from HbA1c value alone)
    dp, da = _has_prefix(("E10", "E11", "E12", "E13", "E14", "O24"))
    if da or re.search(r"\b(diabetes|diabetic|t2dm|t1dm|dka|hyperosmolar|diabetic foot)\b", dx_narrative):
        rank = 0 if (dp or re.search(r"\b(diabetes|diabetic|dka)\b", dx_desc)) else 1
        raw_matches.append((rank, "diabetic_endocrine", "Explicit diabetes diagnosis or documented diabetic comorbidity"))

    # Orthopedic surgical
    op, oa = _has_prefix(("S42", "S52", "S62", "S72", "S82", "S92", "M16", "M17", "M80", "T84"))
    if oa or "orthop" in dept or re.search(r"\b(orif|arthroplasty|tkr|thr|hemiarthroplasty|intramedullary|fracture|internal fixation)\b", f"{dx_narrative} {proc_text}"):
        rank = 0 if (op or "orthop" in dept or re.search(r"\b(orif|arthroplasty|tkr|thr|hemiarthroplasty|fixation|fracture)\b", f"{dx_desc} {proc_text}")) else 1
        raw_matches.append((rank, "orthopedic_surgical", "Explicit orthopedic diagnosis, department, or fixation/arthroplasty procedure"))

    # General surgical
    elif "surgery" in dept or re.search(r"\b(cholecystectomy|appendectomy|laparotomy|hernioplasty|herniorrhaphy|debridement|mastectomy|colectomy|thyroidectomy|resection|incision and drainage)\b", proc_text) or details.get("operation_date") or details.get("postoperative_observations"):
        raw_matches.append((0, "general_surgical", "Documented surgical department, operative procedure, or post-op record"))

    # Respiratory
    rp, ra = _has_prefix(("J0", "J1", "J2", "J3", "J4", "J6", "J8", "J9", "A15", "A16"))
    if ra or "pulmonary" in dept or re.search(r"\b(copd|aecopd|pneumonia|asthma|pleural effusion|tuberculosis|respiratory failure)\b", dx_narrative):
        rank = 0 if (rp or "pulmonary" in dept) else 1
        raw_matches.append((rank, "respiratory", "Explicit pulmonary diagnosis or respiratory care department"))

    # Renal (only explicit renal diagnosis/dept; NEVER inferred from serum creatinine alone)
    np_, na = _has_prefix(("N0", "N17", "N18", "N19", "N20", "Z49", "Z99.2"))
    if na or "nephrology" in dept or re.search(r"\b(chronic kidney|ckd|aki|acute kidney|renal failure|esrd|hemodialysis|haemodialysis)\b", dx_narrative):
        rank = 0 if (np_ or "nephrology" in dept) else 1
        raw_matches.append((rank, "renal", "Explicit renal diagnosis or nephrology care encounter"))

    # Obstetric
    obp, oba = _has_prefix(("O",))
    if oba or "obstetric" in dept or "gynaec" in dept:
        rank = 0 if (obp or "obstetric" in dept or "gynaec" in dept) else 1
        raw_matches.append((rank, "obstetric", "Explicit obstetric diagnosis or O&G encounter"))

    raw_matches.sort(key=lambda t: t[0])
    matched_domains = [(dom, basis) for _, dom, basis in raw_matches]

    if not matched_domains:
        matched_domains.append(("general_medical", "Default profile from documented general inpatient context"))

    domain_keys = [d[0] for d in matched_domains]
    is_multi = len(domain_keys) >= 2
    primary_key = domain_keys[0]
    primary_meta = _PROFILE_CATALOG[primary_key]

    # Build adaptive section display ordering (keeping all 8 canonical sections inspectable)
    prioritized: list[str] = ["patient_identification", "diagnoses"]
    for dom in domain_keys:
        for sec in _PROFILE_CATALOG[dom]["highlight_sections"]:
            if sec not in prioritized:
                prioritized.append(sec)
    for sec_id, _ in SECTION_DEFINITIONS:
        if sec_id not in prioritized:
            prioritized.append(sec_id)

    return {
        "primary_profile": primary_key,
        "profile_label": (
            f"Multi-Condition ({' + '.join(_PROFILE_CATALOG[k]['label'].replace(' Focus', '') for k in domain_keys[:3])})"
            if is_multi
            else primary_meta["label"]
        ),
        "is_multi_condition": is_multi,
        "active_domains": [
            {
                "domain": dom,
                "label": _PROFILE_CATALOG[dom]["label"],
                "evidence_basis": reason,
            }
            for dom, reason in matched_domains
        ],
        "description": (
            "Multiple clinical conditions documented across diagnoses/procedures; displaying all relevant sections without omission."
            if is_multi
            else primary_meta["description"]
        ),
        "section_order": prioritized,
        "inference_guardrail": "Profiles are derived strictly from explicitly documented diagnoses, departments, and procedures—never inferred from lab values alone.",
    }


def _provenance_badge(
    field: str,
    extracted_fields: dict[str, Any],
    field_provenance: dict[str, Any],
    conflict_fields: set[str],
    field_statuses: dict[str, str],
) -> tuple[str, dict[str, Any] | None]:
    if field in conflict_fields:
        return "CONFLICT", field_provenance.get(field)
    if field not in extracted_fields or extracted_fields.get(field) is None:
        return "MISSING", None
    prov = field_provenance.get(field)
    status = field_statuses.get(field, "EXTRACTED")
    return status, prov


def build_categorized_document_view(
    *,
    extracted_fields: dict[str, Any],
    field_provenance: dict[str, Any],
    conflicts: list[dict[str, Any]],
    field_statuses: dict[str, str] | None = None,
    clinical_details: dict[str, Any] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Organize extracted fields and factual clinical evidence into 8 disease-aware sections."""
    statuses = field_statuses or {}
    details = clinical_details or {}
    conflict_fields = {str(c.get("field")) for c in conflicts}
    profile = detect_adaptive_profile(extracted_fields, clinical_details=details)

    def _entry(field: str, label: str, extra_unit: str | None = None) -> dict[str, Any]:
        st, prov = _provenance_badge(field, extracted_fields, field_provenance, conflict_fields, statuses)
        val = extracted_fields.get(field)
        return {
            "field": field,
            "label": label,
            "value": val,
            "unit": (prov or {}).get("unit") or extra_unit,
            "status": st,
            "source_filename": (prov or {}).get("filename"),
            "page_number": (prov or {}).get("page_number"),
            "snippet": (prov or {}).get("snippet"),
            "raw_value": (prov or {}).get("raw_value"),
            "raw_unit": (prov or {}).get("raw_unit"),
        }

    # Section builders (every item grounded strictly in extracted values)
    sections_by_id: dict[str, dict[str, Any]] = {}

    sections_by_id["patient_identification"] = {
        "section_id": "patient_identification",
        "title": "Patient Identification",
        "has_evidence": any(k in extracted_fields for k in ("patient_id", "encounter_id", "age", "sex", "payer_type")),
        "fields": [
            _entry("patient_id", "Patient ID / UHID"),
            _entry("encounter_id", "Encounter / IPD ID"),
            _entry("age", "Age", "years"),
            _entry("sex", "Sex"),
            _entry("payer_type", "Payer / Scheme"),
        ],
        "notes": [n for n in details.get("identity_notes", []) if n],
    }

    sections_by_id["admission_and_discharge"] = {
        "section_id": "admission_and_discharge",
        "title": "Admission & Discharge",
        "has_evidence": any(
            k in extracted_fields
            for k in ("admit_date", "discharge_date", "admission_type", "department", "length_of_stay_days", "discharge_disposition")
        ),
        "fields": [
            _entry("admit_date", "Admission Date"),
            _entry("discharge_date", "Discharge Date"),
            _entry("admission_type", "Admission Type"),
            _entry("department", "Department / Unit"),
            _entry("length_of_stay_days", "Length of Stay", "days"),
            _entry("discharge_disposition", "Discharge Disposition"),
        ],
        "notes": [],
    }

    sections_by_id["diagnoses"] = {
        "section_id": "diagnoses",
        "title": "Diagnoses & Comorbidities",
        "has_evidence": any(k in extracted_fields for k in ("primary_dx_code", "primary_dx_desc", "secondary_dx_codes")),
        "fields": [
            _entry("primary_dx_code", "Primary ICD-10 Code"),
            _entry("primary_dx_desc", "Primary Diagnosis Description"),
            _entry("secondary_dx_codes", "Secondary Diagnoses / Comorbidities"),
            _entry("n_secondary_dx", "Secondary Diagnosis Count"),
        ],
        "notes": [
            f"Documented secondary diagnosis detail: {d}"
            for d in details.get("secondary_dx_descriptions", [])[:8]
        ],
    }

    chronic_conditions = list(details.get("chronic_conditions", []))
    sections_by_id["medical_history"] = {
        "section_id": "medical_history",
        "title": "Medical History",
        "has_evidence": (
            any(k in extracted_fields for k in ("prior_admissions_6m", "prior_admissions_12m", "prior_ed_visits_12m", "days_since_last_discharge"))
            or len(chronic_conditions) > 0
        ),
        "fields": [
            _entry("prior_admissions_6m", "Prior Admissions (6m)"),
            _entry("prior_admissions_12m", "Prior Admissions (12m)"),
            _entry("prior_ed_visits_12m", "Prior ED Visits (12m)"),
            _entry("days_since_last_discharge", "Days Since Last Discharge", "days"),
        ],
        "chronic_conditions": chronic_conditions,
        "notes": [],
    }

    op_date = details.get("operation_date")
    postop_obs = list(details.get("postoperative_observations", []))
    complications = list(details.get("documented_complications", []))
    has_surg = bool(extracted_fields.get("procedures") or op_date or postop_obs or complications)
    sections_by_id["surgical_and_procedural"] = {
        "section_id": "surgical_and_procedural",
        "title": "Surgical & Procedural Information",
        "has_evidence": has_surg,
        "fields": [_entry("procedures", "Recorded Procedures / Operations")] if has_surg else [],
        "operation_date": op_date,
        "postoperative_observations": postop_obs,
        "documented_complications": complications,
        "notes": [] if has_surg else ["No surgical procedure or operative report documented in uploaded PDFs."],
    }

    lab_items = list(details.get("lab_observations", []))
    lab_fields = [
        _entry(col, lbl, unit)
        for col, lbl, unit in (
            ("hb_g_dl", "Hemoglobin", "g/dL"),
            ("creatinine_mg_dl", "Serum Creatinine", "mg/dL"),
            ("sodium_mmol_l", "Serum Sodium", "mmol/L"),
            ("potassium_mmol_l", "Serum Potassium", "mmol/L"),
            ("albumin_g_dl", "Serum Albumin", "g/dL"),
            ("hba1c_pct", "HbA1c", "%"),
            ("wbc_10e9_l", "Total WBC", "10^9/L"),
        )
    ]
    sections_by_id["laboratory_investigations"] = {
        "section_id": "laboratory_investigations",
        "title": "Laboratory Investigations",
        "has_evidence": any(f["value"] is not None for f in lab_fields) or len(lab_items) > 0,
        "fields": lab_fields,
        "observations": lab_items,
        "notes": [],
    }

    meds_list = list(details.get("medications_extracted", []))
    sections_by_id["medication_information"] = {
        "section_id": "medication_information",
        "title": "Medication Information",
        "has_evidence": ("n_discharge_medications" in extracted_fields) or len(meds_list) > 0,
        "fields": [_entry("n_discharge_medications", "Discharge Medication Count", "count")],
        "medications": meds_list,
        "notes": [],
    }

    fup_notes = list(details.get("followup_instructions", []))
    disch_notes = list(details.get("discharge_instructions", []))
    sections_by_id["discharge_and_followup"] = {
        "section_id": "discharge_and_followup",
        "title": "Discharge & Follow-Up",
        "has_evidence": ("followup_scheduled" in extracted_fields) or len(fup_notes) > 0 or len(disch_notes) > 0,
        "fields": [_entry("followup_scheduled", "Follow-Up Scheduled")],
        "followup_instructions": fup_notes,
        "discharge_instructions": disch_notes,
        "notes": [],
    }

    ordered_sections = [sections_by_id[sid] for sid in profile["section_order"] if sid in sections_by_id]
    return ordered_sections, profile
