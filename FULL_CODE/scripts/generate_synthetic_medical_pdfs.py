"""Generate diverse, multi-layout synthetic medical PDFs and ground-truth evaluation sets.

Uses ReportLab (BSD license). Creates genuinely different document structures (multi-column
discharge summaries, tabular laboratory sheets, narrative orthopedic operative notes,
bulleted prescriptions, multi-page multi-condition charts, and incomplete records) with
synthetic hospital data grounded in the official HC-03 schema.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

SYNTHETIC_BANNER = "SYNTHETIC MEDICAL RECORD (HACKATHON TEST FIXTURE — ZERO REAL PHI)"


def _styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "banner": ParagraphStyle("banner", parent=base["Normal"], fontSize=8, textColor=colors.HexColor("#7F1D1D"), alignment=1),
        "title": ParagraphStyle("title", parent=base["Heading1"], fontSize=15, textColor=colors.HexColor("#18324A"), spaceAfter=4),
        "sub": ParagraphStyle("sub", parent=base["Normal"], fontSize=9.5, textColor=colors.HexColor("#526575"), spaceAfter=10),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], fontSize=11, textColor=colors.HexColor("#287C78"), spaceBefore=8, spaceAfter=4),
        "body": ParagraphStyle("body", parent=base["Normal"], fontSize=9.5, leading=13, textColor=colors.HexColor("#1E293B")),
    }


def _table_style(header_bg: str = "#18324A") -> TableStyle:
    return TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(header_bg)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ])


def _render_cardiology_2col_pdf(path: Path, case: dict[str, Any]) -> None:
    st = _styles()
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=14 * mm, bottomMargin=14 * mm)
    story = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 3),
        Paragraph("CHANDRAPURI DISTRICT HOSPITAL — CARDIAC DISCHARGE SUMMARY", st["title"]),
        Paragraph(f"Department of {case['department']} · Inpatient Clinical Record", st["sub"]),
        Table(
            [
                ["Patient ID", case["patient_id"], "Encounter ID", case["encounter_id"]],
                ["Age / Sex", f"{case['age']} Yrs / {'Male' if case['sex'] == 'M' else 'Female'}", "Payer Scheme", case["payer_type"]],
                ["Date of Admission", case["admit_date_display"], "Date of Discharge", case["discharge_date_display"]],
                ["Entry Mode", case["admission_type"], "Discharge Status", case["discharge_disposition"]],
            ],
            colWidths=[34 * mm, 55 * mm, 34 * mm, 55 * mm],
            style=TableStyle([
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#94A3B8")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EFF6FF")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#EFF6FF")),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]),
        ),
        Paragraph("Diagnoses & Hospital Course", st["h2"]),
        Paragraph(f"<b>Primary Diagnosis:</b> {case['primary_dx_text']}", st["body"]),
        Paragraph(f"<b>Secondary Diagnoses:</b> {case['secondary_dx_text']}", st["body"]),
        Paragraph(f"<b>Inpatient Procedures:</b> {case['procedures']}", st["body"]),
        Paragraph("Medical History", st["h2"]),
        Paragraph(
            f"Prior Admissions (6m): {case['prior_admissions_6m']} | "
            f"Prior Admissions (12m): {case['prior_admissions_12m']} | "
            f"Prior ED Visits (12m): {case['prior_ed_visits_12m']} | "
            f"Days Since Last Discharge: {case['days_since_last_discharge']}",
            st["body"],
        ),
        Paragraph("Key Laboratory Panel at Discharge", st["h2"]),
        Table(
            [["Investigation", "Observed Value", "Units", "Measurement Date"]] + case["lab_rows"],
            colWidths=[58 * mm, 36 * mm, 34 * mm, 50 * mm],
            style=_table_style("#287C78"),
        ),
        Paragraph("Discharge Medications", st["h2"]),
    ]
    for i, med in enumerate(case["meds"], start=1):
        story.append(Paragraph(f"{i}. {med}", st["body"]))
    story.extend([
        Spacer(1, 6),
        Paragraph(f"Follow-up Appointment: {case['followup_text']}", st["body"]),
        Paragraph(f"Discharge Instructions: {case['instructions']}", st["body"]),
    ])
    doc.build(story)


def _render_split_summary_and_lab_pdfs(summary_path: Path, lab_path: Path, case: dict[str, Any]) -> None:
    st = _styles()
    # PDF 1: Clinical & Prescription Record
    doc1 = SimpleDocTemplate(str(summary_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=15 * mm)
    s1 = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 4),
        Paragraph("ADMISSION & DISCHARGE NOTE", st["title"]),
        Paragraph(f"UHID: {case['patient_id']}    IPD No: {case['encounter_id']}    Service: {case['department']}", st["body"]),
        Paragraph(
            f"A {case['age']}-year-old {'male' if case['sex'] == 'M' else 'female'} covered under {case['payer_type']} "
            f"was admitted on {case['admit_date_display']} ({case['admission_type']} admission) and "
            f"discharged home on {case['discharge_date_display']}.",
            st["body"],
        ),
        Spacer(1, 4),
        Paragraph(f"Principal Diagnosis: {case['primary_dx_text']}", st["body"]),
        Paragraph("Secondary Diagnoses / Comorbidities:", st["h2"]),
    ]
    for sd in case["secondary_dx_list"]:
        s1.append(Paragraph(f"- {sd}", st["body"]))
    if case.get("procedures"):
        s1.append(Paragraph(f"Procedures Performed: {case['procedures']}", st["body"]))
    s1.extend([
        Paragraph(
            f"Admissions in Past 6 Months: {case['prior_admissions_6m']}\n"
            f"Admissions in Past 12 Months: {case['prior_admissions_12m']}\n"
            f"ED Visits in Past 12 Months: {case['prior_ed_visits_12m']}\n"
            f"Discharge Disposition: {case['discharge_disposition']}",
            st["body"],
        ),
        Paragraph("Prescribed Medications", st["h2"]),
        Table(
            [["Medication", "Dose & Schedule", "Route"]] + case["med_table"],
            colWidths=[70 * mm, 70 * mm, 34 * mm],
            style=_table_style("#1E3A5F"),
        ),
        Spacer(1, 5),
        Paragraph(f"Follow-up Status: {case['followup_text']}", st["body"]),
    ])
    doc1.build(s1)

    # PDF 2: Separate Pathology / Lab Sheet with mixed SI/conventional units
    doc2 = SimpleDocTemplate(str(lab_path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=15 * mm)
    s2 = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 4),
        Paragraph("CENTRAL BIOCHEMISTRY & HAEMATOLOGY LAB REPORT", st["title"]),
        Paragraph(f"Patient ID: {case['patient_id']} | Encounter ID: {case['encounter_id']} | Sample Date: {case['discharge_date_display']}", st["sub"]),
        Table(
            [["Test Name", "Result", "Unit", "Reference Interval", "Date"]] + case["lab_rows_full"],
            colWidths=[54 * mm, 26 * mm, 28 * mm, 38 * mm, 28 * mm],
            style=_table_style("#0F766E"),
        ),
    ]
    doc2.build(s2)


def _render_narrative_surgical_pdf(path: Path, case: dict[str, Any]) -> None:
    st = _styles()
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm)
    story = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 4),
        Paragraph("OPERATIVE & POST-OPERATIVE DISCHARGE REPORT", st["title"]),
        Paragraph(f"Unit: {case['department']} | MRN: {case['patient_id']} | Case ID: {case['encounter_id']}", st["sub"]),
        Paragraph(
            f"Patient Details: Age {case['age']} years | Gender: {'Male' if case['sex'] == 'M' else 'Female'} | Scheme: {case['payer_type']}",
            st["body"],
        ),
        Paragraph(
            f"DOA: {case['admit_date_display']} | DOD: {case['discharge_date_display']} | Admission Category: {case['admission_type']}",
            st["body"],
        ),
        Spacer(1, 6),
        Paragraph("Clinical Summary & Surgery Record", st["h2"]),
        Paragraph(f"Final Diagnosis: {case['primary_dx_text']}", st["body"]),
        Paragraph(f"Associated Conditions: {case['secondary_dx_text']}", st["body"]),
        Paragraph(f"Operation Date: {case['operation_date_display']}", st["body"]),
        Paragraph(f"Operation Performed: {case['procedures']}", st["body"]),
        Paragraph("Post-Operative Observations", st["h2"]),
        Paragraph(case["postop_note"], st["body"]),
        PageBreak(),
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Paragraph("Continuity, Investigations & Medications (Page 2)", st["h2"]),
        Paragraph(
            f"Prior Admissions (6m): {case['prior_admissions_6m']} | "
            f"Prior Admissions (12m): {case['prior_admissions_12m']} | "
            f"Prior ED Visits (12m): {case['prior_ed_visits_12m']}",
            st["body"],
        ),
        Paragraph(f"Discharge Disposition: {case['discharge_disposition']}", st["body"]),
        Paragraph("Peri-operative Lab Results:", st["h2"]),
    ]
    for lab_line in case["inline_labs"]:
        story.append(Paragraph(lab_line, st["body"]))
    story.append(Paragraph("Discharge Medications", st["h2"]))
    for m in case["meds"]:
        story.append(Paragraph(f"* {m}", st["body"]))
    story.extend([
        Spacer(1, 5),
        Paragraph(f"Follow-up Plan: {case['followup_text']}", st["body"]),
        Paragraph(f"Mobility & Care Instructions: {case['instructions']}", st["body"]),
    ])
    doc.build(story)


def _render_unstructured_letter_pdf(path: Path, case: dict[str, Any]) -> None:
    """Truly unseen free-prose narrative clinical letter layout (no tables, no bold key-value lists)."""
    st = _styles()
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm)
    story = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 6),
        Paragraph("PHYSICIAN DISCHARGE LETTER — GENERAL MEDICINE", st["title"]),
        Paragraph(f"Medical Record No: {case['patient_id']}   Visit ID: {case['encounter_id']}", st["body"]),
        Spacer(1, 6),
        Paragraph(case["prose"], st["body"]),
        Spacer(1, 6),
        Paragraph(f"Primary Diagnosis: {case['primary_dx_text']}", st["body"]),
        Paragraph(f"Secondary Diagnoses: {case['secondary_dx_text']}", st["body"]),
        Paragraph(f"Active Meds Listed: {case['n_discharge_medications']}", st["body"]),
        Spacer(1, 6),
        Paragraph(case["labs_prose"], st["body"]),
    ]
    doc.build(story)


def _render_incomplete_pdf(path: Path, case: dict[str, Any]) -> None:
    st = _styles()
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm)
    story = [
        Paragraph(SYNTHETIC_BANNER, st["banner"]),
        Spacer(1, 4),
        Paragraph("PRELIMINARY TRANSFER SUMMARY (PARTIAL DOCUMENTATION)", st["title"]),
        Paragraph(f"Patient ID: {case['patient_id']} | Encounter ID: {case['encounter_id']}", st["sub"]),
        Paragraph(f"Age: {case['age']} | Sex: {case['sex']} | Ward: {case['department']}", st["body"]),
        Paragraph(f"Admitted On: {case['admit_date_display']} | Discharged On: {case['discharge_date_display']}", st["body"]),
        Paragraph(f"Primary Diagnosis: {case['primary_dx_text']}", st["body"]),
        Paragraph(f"Discharge Disposition: {case['discharge_disposition']}", st["body"]),
        Paragraph("Note: Outside laboratory report and outpatient follow-up booking pending at transfer.", st["body"]),
    ]
    doc.build(story)


def build_demo_and_eval_suites(base_dir: Path) -> dict[str, Any]:
    """Create both demo PDFs and an independent unseen ground-truth evaluation suite."""
    demo_dir = base_dir / "demo"
    eval_dir = base_dir / "eval"
    demo_dir.mkdir(parents=True, exist_ok=True)
    eval_dir.mkdir(parents=True, exist_ok=True)

    # ---- Demo Cases (6 rich clinical categories) ----
    demo_cardiac = {
        "patient_id": "UHID-SYNTH-CARD-01",
        "encounter_id": "IPD-SYNTH-CARD-01",
        "admit_date_display": "14 Nov 2025",
        "discharge_date_display": "20 Nov 2025",
        "age": 72,
        "sex": "M",
        "payer_type": "PM-JAY (Ayushman Bharat)",
        "admission_type": "Emergency",
        "department": "Cardiology",
        "primary_dx_text": "I50.0 - Congestive heart failure with pulmonary congestion",
        "secondary_dx_text": "E11.9, I10, N18.3",
        "procedures": "IV loop diuretics; transthoracic echocardiography",
        "prior_admissions_6m": 2,
        "prior_admissions_12m": 3,
        "prior_ed_visits_12m": 2,
        "days_since_last_discharge": 28,
        "discharge_disposition": "Home",
        "lab_rows": [
            ["Hemoglobin (Hb)", "9.6", "g/dL", "2025-11-19"],
            ["Serum Creatinine", "150.3", "umol/L", "2025-11-19"],
            ["Serum Sodium", "132", "mmol/L", "2025-11-19"],
            ["Serum Potassium", "4.8", "mEq/L", "2025-11-19"],
            ["Serum Albumin", "3.0", "g/dL", "2025-11-19"],
            ["Total WBC", "8.9", "10^9/L", "2025-11-19"],
        ],
        "meds": [
            "Tab. Furosemide 40 mg BD",
            "Tab. Ramipril 5 mg OD",
            "Tab. Carvedilol 6.25 mg BD",
            "Tab. Spironolactone 25 mg OD",
            "Tab. Metformin 500 mg BD",
            "Tab. Atorvastatin 20 mg HS",
            "Tab. Aspirin 75 mg OD",
            "Tab. Pantoprazole 40 mg OD",
        ],
        "followup_text": "Booked at Cardiology OPD on 27 Nov 2025",
        "instructions": "Daily morning weight log, fluid restriction 1.5 L/day, return if worsening dyspnoea or pedal oedema.",
    }
    _render_cardiology_2col_pdf(demo_dir / "01_cardiac_discharge_summary.pdf", demo_cardiac)

    demo_diab = {
        "patient_id": "UHID-SYNTH-DIAB-02",
        "encounter_id": "IPD-SYNTH-DIAB-02",
        "admit_date_display": "18/11/2025",
        "discharge_date_display": "24/11/2025",
        "age": 59,
        "sex": "F",
        "payer_type": "CGHS/ESIS",
        "admission_type": "Emergency",
        "department": "General Medicine",
        "primary_dx_text": "Uncontrolled type 2 diabetes mellitus with diabetic foot ulcer",
        "secondary_dx_list": ["I10 Essential hypertension", "N18.4 Chronic kidney disease stage 4"],
        "procedures": "Ulcer dressing and glycemic titration",
        "prior_admissions_6m": 1,
        "prior_admissions_12m": 2,
        "prior_ed_visits_12m": 1,
        "discharge_disposition": "Home with self-care advice",
        "med_table": [
            ["Inj. Insulin Glargine", "18 units SC HS", "SC"],
            ["Tab. Linagliptin", "5 mg OD", "Oral"],
            ["Tab. Amlodipine", "5 mg OD", "Oral"],
            ["Tab. Telmisartan", "40 mg OD", "Oral"],
            ["Tab. Atorvastatin", "10 mg HS", "Oral"],
            ["Tab. Clindamycin", "300 mg TDS x5d", "Oral"],
        ],
        "followup_text": "Scheduled in Endocrinology clinic 2025-12-01",
        "lab_rows_full": [
            ["HbA1c (IFCC)", "78", "mmol/mol", "<42", "23/11/2025"],
            ["Haemoglobin", "102", "g/L", "120-155", "23/11/2025"],
            ["Serum Creatinine", "2.1", "mg/dL", "0.6-1.2", "23/11/2025"],
            ["Serum Sodium", "137", "mmol/L", "135-145", "23/11/2025"],
            ["Serum Potassium", "4.5", "mmol/L", "3.5-5.0", "23/11/2025"],
            ["Total WBC", "11200", "/uL", "4000-11000", "23/11/2025"],
        ],
    }
    _render_split_summary_and_lab_pdfs(
        demo_dir / "02a_diabetic_summary_rx.pdf",
        demo_dir / "02b_diabetic_lab_sheet.pdf",
        demo_diab,
    )

    demo_ortho = {
        "patient_id": "UHID-SYNTH-ORTHO-03",
        "encounter_id": "IPD-SYNTH-ORTHO-03",
        "admit_date_display": "10 November 2025",
        "discharge_date_display": "19 November 2025",
        "operation_date_display": "12 November 2025",
        "age": 74,
        "sex": "F",
        "payer_type": "Self-pay",
        "admission_type": "Emergency",
        "department": "Orthopaedics",
        "primary_dx_text": "S72.0 - Fracture of neck of femur (right)",
        "secondary_dx_text": "I10",
        "procedures": "Cemented bipolar hemiarthroplasty right hip",
        "postop_note": "Surgical incision clean and dry on Day 7; mobilizing with walker partial weight-bearing under physiotherapy supervision. No surgical site infection.",
        "prior_admissions_6m": 0,
        "prior_admissions_12m": 0,
        "prior_ed_visits_12m": 0,
        "discharge_disposition": "Home health",
        "inline_labs": [
            "Hemoglobin: 9.8 g/dL",
            "Serum Creatinine: 0.92 mg/dL",
            "Serum Albumin: 33 g/L",
            "WBC: 8.1 x10^9/L",
        ],
        "meds": [
            "Tab. Enoxaparin prophylaxis 40 mg SC OD x10d",
            "Tab. Paracetamol 650 mg TDS PRN",
            "Tab. Calcium + Vitamin D3 OD",
            "Tab. Amlodipine 5 mg OD",
            "Tab. Pantoprazole 40 mg OD",
        ],
        "followup_text": "Orthopaedics suture removal clinic booked on 28 Nov 2025",
        "instructions": "Continue walker-assisted partial weight bearing; avoid hip flexion >90 deg; report wound redness or fever.",
    }
    _render_narrative_surgical_pdf(demo_dir / "03_orthopedic_surgery_multipage.pdf", demo_ortho)

    # ---- Independent Held-Out Evaluation Suite (8 diverse unseen cases, 11 PDFs) ----
    eval_specs: list[dict[str, Any]] = [
        {
            "id": "EVAL_CARD_01",
            "layout": "2col_cardiac",
            "category": "Cardiology",
            "files": ["eval_01_cardiac.pdf"],
            "case": {
                **demo_cardiac,
                "patient_id": "UHID-EVAL-101",
                "encounter_id": "IPD-EVAL-101",
                "admit_date_display": "01 Dec 2025",
                "discharge_date_display": "07 Dec 2025",
                "age": 66,
                "sex": "M",
                "payer_type": "Private insurance",
                "primary_dx_text": "I21.4 - Non-ST elevation myocardial infarction",
                "secondary_dx_text": "E11.9, I10",
                "procedures": "Coronary angiography and PCI to LAD",
                "prior_admissions_6m": 1,
                "prior_admissions_12m": 1,
                "prior_ed_visits_12m": 2,
                "days_since_last_discharge": 95,
                "lab_rows": [
                    ["Hemoglobin (Hb)", "11.8", "g/dL", "2025-12-06"],
                    ["Serum Creatinine", "1.25", "mg/dL", "2025-12-06"],
                    ["Serum Sodium", "138", "mmol/L", "2025-12-06"],
                    ["Serum Potassium", "4.2", "mmol/L", "2025-12-06"],
                    ["HbA1c", "7.1", "%", "2025-12-06"],
                    ["Total WBC", "8.4", "10^9/L", "2025-12-06"],
                ],
                "followup_text": "Booked Cardiology OPD 15 Dec 2025",
            },
            "truth": {
                "patient_id": "UHID-EVAL-101",
                "encounter_id": "IPD-EVAL-101",
                "admit_date": "2025-12-01",
                "discharge_date": "2025-12-07",
                "age": 66,
                "sex": "M",
                "payer_type": "Private insurance",
                "admission_type": "Emergency",
                "department": "Cardiology",
                "primary_dx_code": "I21.4",
                "secondary_dx_codes": "E11.9,I10",
                "n_secondary_dx": 2,
                "length_of_stay_days": 6,
                "prior_admissions_6m": 1,
                "prior_admissions_12m": 1,
                "prior_ed_visits_12m": 2,
                "days_since_last_discharge": 95.0,
                "discharge_disposition": "Home",
                "n_discharge_medications": 8,
                "followup_scheduled": "Y",
                "hb_g_dl": 11.8,
                "creatinine_mg_dl": 1.25,
                "sodium_mmol_l": 138.0,
                "potassium_mmol_l": 4.2,
                "hba1c_pct": 7.1,
                "wbc_10e9_l": 8.4,
                "expected_profile": "cardiac",
            },
        },
        {
            "id": "EVAL_DIAB_BUNDLE_02",
            "layout": "split_summary_plus_lab_table",
            "category": "Multi-Condition (Diabetic + Renal)",
            "files": ["eval_02a_summary.pdf", "eval_02b_labs.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-102",
                "encounter_id": "IPD-EVAL-102",
                "admit_date_display": "04/12/2025",
                "discharge_date_display": "09/12/2025",
                "age": 63,
                "sex": "M",
                "payer_type": "Employer/Corporate",
                "admission_type": "Emergency",
                "department": "Nephrology",
                "primary_dx_text": "N18.4 - Chronic kidney disease stage 4",
                "secondary_dx_list": ["E11.9 Type 2 diabetes mellitus", "I10 Essential hypertension"],
                "procedures": "AV fistula assessment and fluid optimization",
                "prior_admissions_6m": 2,
                "prior_admissions_12m": 4,
                "prior_ed_visits_12m": 3,
                "discharge_disposition": "Home",
                "med_table": [
                    ["Tab. Torsemide", "20 mg OD", "Oral"],
                    ["Inj. Human Insulin", "12-12-8 U SC", "SC"],
                    ["Tab. Amlodipine", "10 mg OD", "Oral"],
                    ["Tab. Sodium Bicarbonate", "500 mg TDS", "Oral"],
                    ["Tab. Atorvastatin", "20 mg HS", "Oral"],
                ],
                "followup_text": "Not scheduled",
                "lab_rows_full": [
                    ["HbA1c (IFCC)", "68", "mmol/mol", "<42", "08/12/2025"],
                    ["Haemoglobin", "94", "g/L", "130-170", "08/12/2025"],
                    ["Serum Creatinine", "221.0", "umol/L", "60-110", "08/12/2025"],
                    ["Serum Sodium", "133", "mmol/L", "135-145", "08/12/2025"],
                    ["Serum Potassium", "5.2", "mEq/L", "3.5-5.0", "08/12/2025"],
                    ["Albumin", "29", "g/L", "35-50", "08/12/2025"],
                    ["Total WBC", "7600", "/uL", "4000-11000", "08/12/2025"],
                ],
            },
            "truth": {
                "patient_id": "UHID-EVAL-102",
                "encounter_id": "IPD-EVAL-102",
                "admit_date": "2025-12-04",
                "discharge_date": "2025-12-09",
                "age": 63,
                "sex": "M",
                "payer_type": "Employer/Corporate",
                "admission_type": "Emergency",
                "department": "Nephrology",
                "primary_dx_code": "N18.4",
                "secondary_dx_codes": "E11.9,I10",
                "n_secondary_dx": 2,
                "length_of_stay_days": 5,
                "prior_admissions_6m": 2,
                "prior_admissions_12m": 4,
                "prior_ed_visits_12m": 3,
                "discharge_disposition": "Home",
                "n_discharge_medications": 5,
                "followup_scheduled": "N",
                "hb_g_dl": 9.4,
                "creatinine_mg_dl": 2.5,
                "sodium_mmol_l": 133.0,
                "potassium_mmol_l": 5.2,
                "albumin_g_dl": 2.9,
                "hba1c_pct": 8.37,
                "wbc_10e9_l": 7.6,
                "expected_profile": "renal",
            },
        },
        {
            "id": "EVAL_DIAB_PRIMARY_07",
            "layout": "split_summary_plus_lab_table",
            "category": "Diabetic / Metabolic",
            "files": ["eval_07a_diab_summary.pdf", "eval_07b_diab_labs.pdf"],
            "case": {
                **demo_diab,
                "patient_id": "UHID-EVAL-107",
                "encounter_id": "IPD-EVAL-107",
                "admit_date_display": "11/12/2025",
                "discharge_date_display": "16/12/2025",
                "age": 55,
                "sex": "F",
                "payer_type": "CGHS/ESIS",
                "admission_type": "Emergency",
                "department": "General Medicine",
                "primary_dx_text": "Uncontrolled type 2 diabetes mellitus",
                "secondary_dx_list": ["I10 Essential hypertension"],
                "followup_text": "Scheduled in Endocrinology clinic 23/12/2025",
            },
            "truth": {
                "patient_id": "UHID-EVAL-107",
                "encounter_id": "IPD-EVAL-107",
                "admit_date": "2025-12-11",
                "discharge_date": "2025-12-16",
                "age": 55,
                "sex": "F",
                "payer_type": "CGHS/ESIS",
                "admission_type": "Emergency",
                "department": "General Medicine",
                "primary_dx_code": "E11.9",
                "secondary_dx_codes": "I10",
                "n_secondary_dx": 1,
                "length_of_stay_days": 5,
                "prior_admissions_6m": 1,
                "prior_admissions_12m": 2,
                "prior_ed_visits_12m": 1,
                "discharge_disposition": "Home with self-care advice",
                "n_discharge_medications": 6,
                "followup_scheduled": "Y",
                "hb_g_dl": 10.2,
                "creatinine_mg_dl": 2.1,
                "sodium_mmol_l": 137.0,
                "potassium_mmol_l": 4.5,
                "hba1c_pct": 9.29,
                "wbc_10e9_l": 11.2,
                "expected_profile": "diabetic_endocrine",
            },
        },
        {
            "id": "EVAL_ORTHO_03",
            "layout": "narrative_multipage_surgical",
            "category": "Orthopedic Surgery",
            "files": ["eval_03_ortho.pdf"],
            "case": {
                **demo_ortho,
                "patient_id": "UHID-EVAL-103",
                "encounter_id": "IPD-EVAL-103",
                "admit_date_display": "02 Dec 2025",
                "discharge_date_display": "10 Dec 2025",
                "operation_date_display": "04 Dec 2025",
                "age": 78,
                "sex": "F",
                "payer_type": "PM-JAY (Ayushman Bharat)",
                "primary_dx_text": "Intertrochanteric fracture left femur",
                "secondary_dx_text": "E11.9",
                "procedures": "Proximal femoral nail antirotation (PFNA) fixation",
                "inline_labs": [
                    "Haemoglobin: 10.1 g/dL",
                    "Serum Creatinine: 1.08 mg/dL",
                    "Serum Sodium: 136 mmol/L",
                    "WBC: 9.2 10^9/L",
                ],
                "followup_text": "No follow-up appointment scheduled",
            },
            "truth": {
                "patient_id": "UHID-EVAL-103",
                "encounter_id": "IPD-EVAL-103",
                "admit_date": "2025-12-02",
                "discharge_date": "2025-12-10",
                "age": 78,
                "sex": "F",
                "payer_type": "PM-JAY (Ayushman Bharat)",
                "admission_type": "Emergency",
                "department": "Orthopaedics",
                "primary_dx_code": "S72.1",
                "secondary_dx_codes": "E11.9",
                "n_secondary_dx": 1,
                "length_of_stay_days": 8,
                "prior_admissions_6m": 0,
                "prior_admissions_12m": 0,
                "prior_ed_visits_12m": 0,
                "discharge_disposition": "Home health",
                "n_discharge_medications": 5,
                "followup_scheduled": "N",
                "hb_g_dl": 10.1,
                "creatinine_mg_dl": 1.08,
                "sodium_mmol_l": 136.0,
                "wbc_10e9_l": 9.2,
                "expected_profile": "orthopedic_surgical",
            },
        },
        {
            "id": "EVAL_SURG_04",
            "layout": "narrative_multipage_surgical",
            "category": "General Surgery",
            "files": ["eval_04_gensurg.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-104",
                "encounter_id": "IPD-EVAL-104",
                "admit_date_display": "2025-12-03",
                "discharge_date_display": "2025-12-07",
                "operation_date_display": "2025-12-04",
                "age": 48,
                "sex": "F",
                "payer_type": "Self-pay",
                "admission_type": "Elective",
                "department": "General Surgery",
                "primary_dx_text": "K80.2 - Calculus of gallbladder without cholecystitis",
                "secondary_dx_text": "None",
                "procedures": "Laparoscopic cholecystectomy",
                "postop_note": "Port sites healing well; tolerating soft oral diet; no postoperative complications.",
                "prior_admissions_6m": 0,
                "prior_admissions_12m": 0,
                "prior_ed_visits_12m": 0,
                "discharge_disposition": "Home with self-care advice",
                "inline_labs": [
                    "Hemoglobin: 12.4 g/dL",
                    "Serum Creatinine: 0.78 mg/dL",
                    "WBC: 7.3 10^9/L",
                ],
                "meds": [
                    "Tab. Cefuroxime 500 mg BD x5d",
                    "Tab. Paracetamol 500 mg TDS PRN",
                    "Cap. Omeprazole 20 mg OD",
                ],
                "followup_text": "Scheduled surgical clinic 14 Dec 2025",
                "instructions": "Keep port sites dry for 48 hours; avoid lifting >5 kg for 3 weeks.",
            },
            "truth": {
                "patient_id": "UHID-EVAL-104",
                "encounter_id": "IPD-EVAL-104",
                "admit_date": "2025-12-03",
                "discharge_date": "2025-12-07",
                "age": 48,
                "sex": "F",
                "payer_type": "Self-pay",
                "admission_type": "Elective",
                "department": "General Surgery",
                "primary_dx_code": "K80.2",
                "length_of_stay_days": 4,
                "prior_admissions_6m": 0,
                "prior_admissions_12m": 0,
                "prior_ed_visits_12m": 0,
                "discharge_disposition": "Home with self-care advice",
                "n_discharge_medications": 3,
                "followup_scheduled": "Y",
                "hb_g_dl": 12.4,
                "creatinine_mg_dl": 0.78,
                "wbc_10e9_l": 7.3,
                "expected_profile": "general_surgical",
            },
        },
        {
            "id": "EVAL_RESP_05",
            "layout": "2col_cardiac",
            "category": "Respiratory",
            "files": ["eval_05_resp.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-105",
                "encounter_id": "IPD-EVAL-105",
                "admit_date_display": "05/12/2025",
                "discharge_date_display": "11/12/2025",
                "age": 69,
                "sex": "M",
                "payer_type": "PM-JAY (Ayushman Bharat)",
                "admission_type": "Emergency",
                "department": "Pulmonary Medicine",
                "primary_dx_text": "Chronic obstructive pulmonary disease with acute exacerbation",
                "secondary_dx_text": "I10",
                "procedures": "Nebulized bronchodilators; non-invasive ventilation (NIV)",
                "prior_admissions_6m": 2,
                "prior_admissions_12m": 3,
                "prior_ed_visits_12m": 4,
                "days_since_last_discharge": 35,
                "discharge_disposition": "Home",
                "lab_rows": [
                    ["Haemoglobin", "13.1", "g/dL", "2025-12-10"],
                    ["Creatinine", "1.1", "mg/dL", "2025-12-10"],
                    ["Sodium", "135", "mmol/L", "2025-12-10"],
                    ["Potassium", "4.0", "mmol/L", "2025-12-10"],
                    ["Total WBC", "12.8", "10^9/L", "2025-12-10"],
                ],
                "meds": [
                    "MDI Formoterol/Budesonide 2 puffs BD",
                    "MDI Tiotropium 18 mcg OD",
                    "Tab. Prednisolone 30 mg OD tapering",
                    "Tab. Azithromycin 500 mg OD x3d",
                    "Tab. Amlodipine 5 mg OD",
                ],
                "followup_text": "Pulmonary OPD booked 18/12/2025",
                "instructions": "Spacer technique reinforced; smoking cessation counselling provided.",
            },
            "truth": {
                "patient_id": "UHID-EVAL-105",
                "encounter_id": "IPD-EVAL-105",
                "admit_date": "2025-12-05",
                "discharge_date": "2025-12-11",
                "age": 69,
                "sex": "M",
                "payer_type": "PM-JAY (Ayushman Bharat)",
                "admission_type": "Emergency",
                "department": "Pulmonary Medicine",
                "primary_dx_code": "J44.1",
                "secondary_dx_codes": "I10",
                "n_secondary_dx": 1,
                "length_of_stay_days": 6,
                "prior_admissions_6m": 2,
                "prior_admissions_12m": 3,
                "prior_ed_visits_12m": 4,
                "days_since_last_discharge": 35.0,
                "discharge_disposition": "Home",
                "n_discharge_medications": 5,
                "followup_scheduled": "Y",
                "hb_g_dl": 13.1,
                "creatinine_mg_dl": 1.1,
                "sodium_mmol_l": 135.0,
                "potassium_mmol_l": 4.0,
                "wbc_10e9_l": 12.8,
                "expected_profile": "respiratory",
            },
        },
        {
            "id": "EVAL_INCOMPLETE_06",
            "layout": "incomplete_partial",
            "category": "Incomplete Documentation",
            "files": ["eval_06_incomplete.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-106",
                "encounter_id": "IPD-EVAL-106",
                "admit_date_display": "2025-12-08",
                "discharge_date_display": "2025-12-11",
                "age": 41,
                "sex": "M",
                "department": "General Medicine",
                "primary_dx_text": "A97.0 - Dengue fever",
                "discharge_disposition": "LAMA / DAMA (left against medical advice)",
            },
            "truth": {
                "patient_id": "UHID-EVAL-106",
                "encounter_id": "IPD-EVAL-106",
                "admit_date": "2025-12-08",
                "discharge_date": "2025-12-11",
                "age": 41,
                "sex": "M",
                "department": "General Medicine",
                "primary_dx_code": "A97.0",
                "length_of_stay_days": 3,
                "discharge_disposition": "LAMA / DAMA (left against medical advice)",
                "must_be_missing": ["hb_g_dl", "creatinine_mg_dl", "hba1c_pct", "prior_admissions_6m", "n_discharge_medications", "followup_scheduled"],
                "expected_profile": "general_medical",
            },
        },
        {
            "id": "EVAL_UNSEEN_LETTER_08",
            "layout": "free_prose_letter",
            "category": "Unseen Narrative Letter",
            "files": ["eval_08_unseen_letter.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-108",
                "encounter_id": "IPD-EVAL-108",
                "prose": (
                    "Dear Colleague, This 67-year-old gentleman covered under Private insurance was admitted under "
                    "General Medicine on Nov 14, 2025 (Emergency admission) and discharged home on 21.11.2025. "
                    "Prior Admissions (6m): 1 | Prior Admissions (12m): 2. Follow-up appointment scheduled at Medicine OPD."
                ),
                "primary_dx_text": "CHF",
                "secondary_dx_text": "DM, HTN, CKD 3",
                "n_discharge_medications": 7,
                "labs_prose": "Hemoglobin: 99 g/L\nCreatinine: 158 umol/L\nTotal WBC: 11000 cells/cumm",
            },
            "truth": {
                "patient_id": "UHID-EVAL-108",
                "encounter_id": "IPD-EVAL-108",
                "admit_date": "2025-11-14",
                "discharge_date": "2025-11-21",
                "age": 67,
                "sex": "M",
                "payer_type": "Private insurance",
                "admission_type": "Emergency",
                "department": "General Medicine",
                "primary_dx_code": "I50.0",
                "secondary_dx_codes": "E11,I10,N18.3",
                "n_secondary_dx": 3,
                "length_of_stay_days": 7,
                "prior_admissions_6m": 1,
                "prior_admissions_12m": 2,
                "discharge_disposition": "Home",
                "n_discharge_medications": 7,
                "followup_scheduled": "Y",
                "hb_g_dl": 9.9,
                "creatinine_mg_dl": 1.79,
                "wbc_10e9_l": 11.0,
                "expected_profile": "cardiac",
            },
        },
        {
            "id": "EVAL_UNSEEN_AMBIG_UNIT_09",
            "layout": "incomplete_partial",
            "category": "Oncology (Day Care)",
            "files": ["eval_09_oncology_partial.pdf"],
            "case": {
                "patient_id": "UHID-EVAL-109",
                "encounter_id": "IPD-EVAL-109",
                "admit_date_display": "12/12/2025",
                "discharge_date_display": "13/12/2025",
                "age": 52,
                "sex": "F",
                "department": "Oncology (Day Care)",
                "primary_dx_text": "Z51.1 - Antineoplastic chemotherapy cycle",
                "discharge_disposition": "Home",
            },
            "truth": {
                "patient_id": "UHID-EVAL-109",
                "encounter_id": "IPD-EVAL-109",
                "admit_date": "2025-12-12",
                "discharge_date": "2025-12-13",
                "age": 52,
                "sex": "F",
                "department": "Oncology (Day Care)",
                "primary_dx_code": "Z51.1",
                "length_of_stay_days": 1,
                "discharge_disposition": "Home",
                "must_be_missing": ["hb_g_dl", "creatinine_mg_dl", "hba1c_pct", "n_discharge_medications"],
                "expected_profile": "general_medical",
            },
        },
    ]

    for spec in eval_specs:
        layout = spec["layout"]
        case = spec["case"]
        files = spec["files"]
        if layout == "2col_cardiac":
            _render_cardiology_2col_pdf(eval_dir / files[0], case)
        elif layout == "split_summary_plus_lab_table":
            _render_split_summary_and_lab_pdfs(eval_dir / files[0], eval_dir / files[1], case)
        elif layout == "narrative_multipage_surgical":
            _render_narrative_surgical_pdf(eval_dir / files[0], case)
        elif layout == "free_prose_letter":
            _render_unstructured_letter_pdf(eval_dir / files[0], case)
        elif layout == "incomplete_partial":
            _render_incomplete_pdf(eval_dir / files[0], case)

    manifest = {
        "demo_files": sorted(str(p.name) for p in demo_dir.glob("*.pdf")),
        "eval_cases": [
            {
                "id": s["id"],
                "layout": s["layout"],
                "category": s["category"],
                "files": s["files"],
                "truth": s["truth"],
            }
            for s in eval_specs
        ],
    }
    (base_dir / "ground_truth_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    out_root = Path(__file__).resolve().parents[1] / "demo_pdfs"
    res = build_demo_and_eval_suites(out_root)
    print(f"Generated {len(res['demo_files'])} demo PDFs and {len(res['eval_cases'])} eval cases under {out_root}")
