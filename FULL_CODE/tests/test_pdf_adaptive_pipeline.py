"""Comprehensive tests for adaptive PDF extraction, categorization, batch processing, and security."""

from __future__ import annotations

import hashlib
import os
from pathlib import Path

from fastapi.testclient import TestClient
from test_lumera_core_backend import _build_minimal_pdf, _login

from h3_readmission.api.app import create_app
from h3_readmission.pdf_categorizer import detect_adaptive_profile
from h3_readmission.pdf_ingestion import parse_pdf_documents_to_draft


def test_adaptive_profile_never_infers_disease_from_isolated_lab() -> None:
    """HbA1c or creatinine alone must never classify a patient as diabetic or renal."""
    fields = {
        "department": "General Medicine",
        "primary_dx_code": "A97.0",
        "primary_dx_desc": "Dengue fever",
        "hba1c_pct": 6.8,
        "creatinine_mg_dl": 1.6,
    }
    profile = detect_adaptive_profile(fields)
    assert profile["primary_profile"] == "general_medical"
    assert profile["is_multi_condition"] is False
    assert all(d["domain"] not in {"diabetic_endocrine", "renal"} for d in profile["active_domains"])


def test_diverse_layouts_units_non_fabrication_and_ambiguity() -> None:
    demo_dir = Path(__file__).resolve().parents[1] / "demo_pdfs" / "demo"
    cardiac_bytes = (demo_dir / "01_cardiac_discharge_summary.pdf").read_bytes()
    diab_sum = (demo_dir / "02a_diabetic_summary_rx.pdf").read_bytes()
    diab_lab = (demo_dir / "02b_diabetic_lab_sheet.pdf").read_bytes()
    ortho_bytes = (demo_dir / "03_orthopedic_surgery_multipage.pdf").read_bytes()

    # 1. Cardiac 2-column table + inline history + numbered meds
    d_card = parse_pdf_documents_to_draft([("cardiac.pdf", cardiac_bytes, "auto")])
    assert d_card["adaptive_profile"]["primary_profile"] == "cardiac"
    assert d_card["adaptive_profile"]["is_multi_condition"] is True
    ef = d_card["extracted_fields"]
    assert ef["department"] == "Cardiology"
    assert ef["primary_dx_code"] == "I50.0"
    assert ef["creatinine_mg_dl"] == 1.7  # 150.3 umol/L / 88.4 -> 1.70
    assert ef["n_discharge_medications"] == 8
    assert ef["followup_scheduled"] == "Y"

    # 2. Split Diabetic bundle (narrative summary + prescription table + IFCC lab sheet)
    d_diab = parse_pdf_documents_to_draft([
        ("summary.pdf", diab_sum, "auto"),
        ("labs.pdf", diab_lab, "auto"),
    ])
    assert d_diab["adaptive_profile"]["primary_profile"] == "diabetic_endocrine"
    ef_d = d_diab["extracted_fields"]
    assert ef_d["hba1c_pct"] == 9.29  # 78 mmol/mol IFCC -> NGSP %
    assert ef_d["hb_g_dl"] == 10.2    # 102 g/L -> g/dL
    assert ef_d["wbc_10e9_l"] == 11.2 # 11200 /uL -> 10^9/L
    assert ef_d["n_discharge_medications"] == 6
    assert d_diab["field_provenance"]["hba1c_pct"]["filename"] == "labs.pdf"

    # 3. Orthopedic surgical narrative multipage PDF
    d_ortho = parse_pdf_documents_to_draft([("ortho.pdf", ortho_bytes, "auto")])
    assert d_ortho["adaptive_profile"]["primary_profile"] == "orthopedic_surgical"
    surg_sec = next(s for s in d_ortho["categorized_sections"] if s["section_id"] == "surgical_and_procedural")
    assert surg_sec["has_evidence"] is True
    assert surg_sec["operation_date"] == "2025-11-12"
    assert len(surg_sec["postoperative_observations"]) >= 1

    # 4. Incomplete PDF must not invent zero defaults
    incomplete_pdf = _build_minimal_pdf([
        [
            "Patient ID: UHID-PARTIAL-01",
            "Encounter ID: IPD-PARTIAL-01",
            "Age: 51",
            "Sex: F",
            "Admit Date: 2025-12-01",
            "Discharge Date: 2025-12-04",
            "Department: General Medicine",
            "Primary Diagnosis: A97.0 - Dengue fever",
            "Discharge Disposition: Home",
        ]
    ])
    d_inc = parse_pdf_documents_to_draft([("partial.pdf", incomplete_pdf, "auto")])
    for unstated in ("hb_g_dl", "creatinine_mg_dl", "payer_type", "n_discharge_medications", "prior_admissions_6m"):
        assert unstated not in d_inc["extracted_fields"]

    # 5. Multi-patient PDF ambiguity detection
    mixed_pdf = _build_minimal_pdf([
        ["Patient ID: UHID-MIX-01", "Encounter ID: IPD-MIX-01", "Age: 62", "Sex: M"],
        ["Patient ID: UHID-MIX-02", "Encounter ID: IPD-MIX-02", "Age: 45", "Sex: F"],
    ])
    d_mix = parse_pdf_documents_to_draft([("mixed_ward.pdf", mixed_pdf, "auto")])
    assert d_mix["requires_identity_resolution"] is True
    assert d_mix["validation"]["valid_for_confirmation"] is False
    assert len(d_mix["ambiguous_identities"]) >= 4


def test_batch_pdf_api_isolation_preview_purge_and_ml_scoring(tmp_path: Path) -> None:
    db_file = tmp_path / "pdf_batch_api.db"
    demo_dir = Path(__file__).resolve().parents[1] / "demo_pdfs" / "demo"
    cardiac_bytes = (demo_dir / "01_cardiac_discharge_summary.pdf").read_bytes()
    diab_sum = (demo_dir / "02a_diabetic_summary_rx.pdf").read_bytes()
    diab_lab = (demo_dir / "02b_diabetic_lab_sheet.pdf").read_bytes()

    sub_csv = Path(__file__).resolve().parents[2] / "submission" / "H3_predictions.csv"
    sub_sha_before = hashlib.sha256(sub_csv.read_bytes()).hexdigest()

    app = create_app(db_path=db_file)
    with TestClient(app) as client:
        reg_hdr = _login(client, "registrar1", os.environ["H3_STAFF_PASSWORD_REGISTRAR1"])
        nurse_hdr = _login(client, "nurse1", os.environ["H3_STAFF_PASSWORD_NURSE1"])

        # Batch upload containing: 1 patient cardiac (1 file) + 1 patient diabetic (2 files) + 1 corrupt file
        batch_resp = client.post(
            "/api/v1/onboarding/pdf/extract-batch",
            headers=reg_hdr,
            files=[
                ("files", ("01_cardiac.pdf", cardiac_bytes, "application/pdf")),
                ("files", ("02a_diab_sum.pdf", diab_sum, "application/pdf")),
                ("files", ("02b_diab_lab.pdf", diab_lab, "application/pdf")),
                ("files", ("corrupt.pdf", b"INVALID_BYTES", "application/pdf")),
            ],
        )
        assert batch_resp.status_code == 200, batch_resp.text
        bdata = batch_resp.json()
        assert bdata["summary"]["files_received"] == 4
        assert bdata["summary"]["documents_parsed"] == 3
        assert bdata["summary"]["invalid_or_unreadable_documents"] == 1
        assert bdata["summary"]["patients_identified"] == 2
        assert bdata["summary"]["records_ready_for_prediction"] == 2
        assert len(bdata["failed_documents"]) == 1

        # Verify inline PDF preview works while pending & export JSON/CSV work
        first_draft = bdata["drafts"][0]
        did = first_draft["draft_id"]
        doc_id = first_draft["documents"][0]["document_id"]
        prev_resp = client.get(
            f"/api/v1/onboarding/pdf/drafts/{did}/documents/{doc_id}/content",
            headers=nurse_hdr,
        )
        assert prev_resp.status_code == 200
        assert prev_resp.headers["content-type"].startswith("application/pdf")
        assert prev_resp.headers["x-content-type-options"] == "nosniff"

        exp_json = client.get(f"/api/v1/onboarding/pdf/drafts/{did}/export.json", headers=reg_hdr)
        exp_csv = client.get(f"/api/v1/onboarding/pdf/drafts/{did}/export.csv", headers=reg_hdr)
        assert exp_json.status_code == 200
        assert exp_csv.status_code == 200
        assert "primary_dx_code" in exp_csv.text

        # Confirm batch with one manual edit -> verifies ML inference + manual correction audit + temp blob purge
        confirm_items = []
        for idx, dr in enumerate(bdata["drafts"]):
            fdict = dict(dr["extracted_fields"])
            if idx == 0:
                fdict["n_discharge_medications"] = int(fdict["n_discharge_medications"]) + 1  # manual correction
            confirm_items.append({
                "draft_id": dr["draft_id"],
                "confirm": True,
                "fields": fdict,
                "resolved_conflicts": {},
                "enroll_for_recovery": True,
                "note": "Batch verified in integration test",
            })

        conf_batch = client.post(
            "/api/v1/onboarding/pdf/confirm-batch",
            headers=reg_hdr,
            json={"items": confirm_items},
        )
        assert conf_batch.status_code == 200, conf_batch.text
        cb = conf_batch.json()
        assert cb["confirmed_count"] == 2
        assert cb["failed_count"] == 0
        assert any(len(s.get("manual_corrections", [])) >= 1 for s in cb["succeeded"])
        for s in cb["succeeded"]:
            pat = s["patients"][0]
            assert 0.0 < float(pat["calibrated_risk_score"]) < 1.0
            assert pat["model_version"] == "h3_prod_v1.1.0"

        # Temporary uploaded PDF binary purged after confirmation
        purged_resp = client.get(
            f"/api/v1/onboarding/pdf/drafts/{did}/documents/{doc_id}/content",
            headers=reg_hdr,
        )
        assert purged_resp.status_code == 404

    # Official frozen submission remains untouched
    assert hashlib.sha256(sub_csv.read_bytes()).hexdigest() == sub_sha_before


def test_multi_patient_pdf_split_target_date_and_call_list_auto_update(tmp_path: Path) -> None:
    db_file = tmp_path / "pdf_multi_split.db"
    demo_dir = Path(__file__).resolve().parents[1] / "demo_pdfs" / "demo"
    multi_bytes = (demo_dir / "04_multi_patient_discharge_batch.pdf").read_bytes()

    app = create_app(db_path=db_file)
    with TestClient(app) as client:
        reg_hdr = _login(client, "registrar1", os.environ["H3_STAFF_PASSWORD_REGISTRAR1"])
        nurse_hdr = _login(client, "nurse1", os.environ["H3_STAFF_PASSWORD_NURSE1"])

        # 1. Single-file endpoint detects multi-patient ambiguity and supports explicit /split
        single_ext = client.post(
            "/api/v1/onboarding/pdf/extract",
            headers=reg_hdr,
            files=[("files", ("04_multi_patient_discharge_batch.pdf", multi_bytes, "application/pdf"))],
        )
        assert single_ext.status_code == 200, single_ext.text
        init_draft = single_ext.json()
        assert init_draft["requires_identity_resolution"] is True
        split_resp = client.post(
            f"/api/v1/onboarding/pdf/drafts/{init_draft['draft_id']}/split",
            headers=reg_hdr,
        )
        assert split_resp.status_code == 200, split_resp.text
        assert len(split_resp.json()["drafts"]) == 6

        # 2. Batch endpoint automatically separates cleanly into 6 independent ready drafts
        ext_resp = client.post(
            "/api/v1/onboarding/pdf/extract-batch",
            headers=reg_hdr,
            files=[("files", ("04_multi_patient_discharge_batch.pdf", multi_bytes, "application/pdf"))],
        )
        assert ext_resp.status_code == 200, ext_resp.text
        bdata = ext_resp.json()
        assert bdata["summary"]["patients_identified"] == 6
        assert bdata["summary"]["records_ready_for_prediction"] == 6
        assert all(d["validation"]["valid_for_confirmation"] for d in bdata["drafts"])

        # Confirm all 6 into selected target discharge date 2025-12-22
        items = [
            {
                "draft_id": d["draft_id"],
                "confirm": True,
                "fields": dict(d["extracted_fields"]),
                "resolved_conflicts": {},
                "target_discharge_date": "2025-12-22",
                "note": "Split & assign to target week call list",
            }
            for d in bdata["drafts"]
        ]
        conf_resp = client.post(
            "/api/v1/onboarding/pdf/confirm-batch",
            headers=reg_hdr,
            json={"items": items},
        )
        assert conf_resp.status_code == 200, conf_resp.text
        cdata = conf_resp.json()
        assert cdata["confirmed_count"] == 6
        assert cdata["failed_count"] == 0

        # Operational Call List for 2025-12-22 is automatically generated and contains all 6 records
        wls = client.get("/api/v1/worklists?week=2025-12-22", headers=nurse_hdr).json()["items"]
        assert len(wls) >= 1
        wl_detail = client.get(f"/api/v1/worklists/{wls[0]['worklist_id']}", headers=nurse_hdr).json()
        selected_encs = {r["primary_encounter_id"] for r in wl_detail["selected"]}
        for idx in range(1, 7):
            assert f"IPD-MULTI-0{idx}" in selected_encs

        # Recording a completed 30-day outcome (0 or 1) automatically retrains shadow model
        out_resp = client.post(
            "/api/v1/outcomes/IPD-MULTI-01",
            headers=nurse_hdr,
            json={
                "arrival_status": "completed_home",
                "reporting_status": "manual_checkin",
                "symptom_trajectory": "improving",
                "surgical_complication_flag": False,
                "observed_readmitted_30d": 0,
                "clinical_notes": "30-day period completed safely with zero readmission.",
            },
        )
        assert out_resp.status_code == 200, out_resp.text
        odata = out_resp.json()
        assert odata["observed_readmitted_30d"] == 0
        assert odata.get("shadow_retraining", {}).get("status") == "completed"

