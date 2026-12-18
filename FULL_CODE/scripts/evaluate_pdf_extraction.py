"""Measure PDF extraction accuracy against an independent ground-truth synthetic dataset.

Evaluates exact-match field accuracy, precision, recall, required-field coverage, numeric
accuracy, ICD-10 diagnosis code accuracy, incorrectly accepted values (false positives),
non-fabrication on missing fields, patient ID accuracy, and multi-patient batch grouping
separately across document layouts and clinical categories.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from h3_readmission.icd10 import ICD10Normalizer
from h3_readmission.onboarding import MANDATORY_BULK_FIELDS
from h3_readmission.pdf_ingestion import parse_pdf_batch_to_drafts, parse_pdf_documents_to_draft

IGNORE_TRUTH_KEYS = {"must_be_missing", "expected_profile"}


def _values_match(field: str, expected: Any, actual: Any) -> bool:
    if actual is None:
        return False
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        tol = 0.15 if field in ("hba1c_pct", "creatinine_mg_dl") else 0.05
        return abs(float(expected) - float(actual)) <= tol
    return str(expected).strip().upper() == str(actual).strip().upper()


def evaluate_pdf_suite(base_dir: Path | None = None) -> dict[str, Any]:
    root = base_dir or (Path(__file__).resolve().parents[1] / "demo_pdfs")
    manifest = json.loads((root / "ground_truth_manifest.json").read_text(encoding="utf-8"))
    eval_dir = root / "eval"
    norm = ICD10Normalizer()

    per_case: list[dict[str, Any]] = []
    by_layout: dict[str, dict[str, int]] = {}
    by_category: dict[str, dict[str, int]] = {}

    total_expected = 0
    total_extracted_truth_scope = 0
    total_correct = 0
    total_incorrectly_accepted = 0
    total_mandatory_expected = 0
    total_mandatory_extracted = 0
    total_numeric_expected = 0
    total_numeric_correct = 0
    total_dx_expected = 0
    total_dx_correct = 0
    total_must_missing_checked = 0
    total_must_missing_respected = 0
    total_patient_id_correct = 0
    total_profile_correct = 0

    all_batch_files: list[tuple[str, bytes, str]] = []

    for entry in manifest["eval_cases"]:
        cid = entry["id"]
        layout = entry["layout"]
        cat = entry["category"]
        truth: dict[str, Any] = entry["truth"]
        file_tuples: list[tuple[str, bytes, str]] = []
        for fn in entry["files"]:
            raw = (eval_dir / fn).read_bytes()
            file_tuples.append((fn, raw, "auto"))
            all_batch_files.append((fn, raw, "auto"))

        draft = parse_pdf_documents_to_draft(file_tuples, normalizer=norm)
        ext = draft["extracted_fields"]
        profile = draft.get("adaptive_profile", {}).get("primary_profile")

        case_expected = 0
        case_correct = 0
        case_incorrect: list[dict[str, Any]] = []
        case_missed: list[str] = []

        for k, exp_v in truth.items():
            if k in IGNORE_TRUTH_KEYS:
                continue
            total_expected += 1
            case_expected += 1
            is_num = isinstance(exp_v, (int, float))
            is_dx = k in ("primary_dx_code", "secondary_dx_codes")
            if k in MANDATORY_BULK_FIELDS:
                total_mandatory_expected += 1
                if k in ext and _values_match(k, exp_v, ext.get(k)):
                    total_mandatory_extracted += 1
            if is_num:
                total_numeric_expected += 1
            if is_dx:
                total_dx_expected += 1

            if k in ext and ext[k] is not None:
                total_extracted_truth_scope += 1
                if _values_match(k, exp_v, ext[k]):
                    total_correct += 1
                    case_correct += 1
                    if is_num:
                        total_numeric_correct += 1
                    if is_dx:
                        total_dx_correct += 1
                else:
                    total_incorrectly_accepted += 1
                    case_incorrect.append({"field": k, "expected": exp_v, "actual": ext[k]})
            else:
                case_missed.append(k)

        must_missing = truth.get("must_be_missing", [])
        for mm in must_missing:
            total_must_missing_checked += 1
            if mm not in ext or ext.get(mm) is None:
                total_must_missing_respected += 1
            else:
                total_incorrectly_accepted += 1
                case_incorrect.append({"field": mm, "expected": "MISSING", "actual": ext.get(mm)})

        if _values_match("patient_id", truth.get("patient_id"), ext.get("patient_id")):
            total_patient_id_correct += 1
        if profile == truth.get("expected_profile"):
            total_profile_correct += 1

        for bucket_map, bkey in ((by_layout, layout), (by_category, cat)):
            b = bucket_map.setdefault(bkey, {"cases": 0, "expected": 0, "correct": 0, "incorrect": 0})
            b["cases"] += 1
            b["expected"] += case_expected
            b["correct"] += case_correct
            b["incorrect"] += len(case_incorrect)

        per_case.append(
            {
                "id": cid,
                "layout": layout,
                "category": cat,
                "expected_fields": case_expected,
                "exact_matches": case_correct,
                "exact_match_accuracy": round(case_correct / max(1, case_expected), 4),
                "missed_fields": case_missed,
                "incorrect_fields": case_incorrect,
                "detected_profile": profile,
                "expected_profile": truth.get("expected_profile"),
            }
        )

    # Multi-patient 1-to-N batch grouping verification across all eval PDFs mixed together
    batch_res = parse_pdf_batch_to_drafts(all_batch_files, normalizer=norm)
    expected_patient_count = len(manifest["eval_cases"])
    actual_patient_count = batch_res["summary"]["patients_identified"]
    batch_failed_docs = len(batch_res["failed_documents"])

    report = {
        "evaluation_scope": "Independent synthetic held-out multi-layout PDF evaluation suite",
        "num_cases": len(manifest["eval_cases"]),
        "num_pdf_files": len(all_batch_files),
        "metrics": {
            "exact_match_field_accuracy": round(total_correct / max(1, total_expected), 4),
            "extraction_precision": round(total_correct / max(1, total_extracted_truth_scope), 4),
            "extraction_recall": round(total_correct / max(1, total_expected), 4),
            "required_field_coverage": round(total_mandatory_extracted / max(1, total_mandatory_expected), 4),
            "numeric_extraction_accuracy": round(total_numeric_correct / max(1, total_numeric_expected), 4),
            "diagnosis_code_accuracy": round(total_dx_correct / max(1, total_dx_expected), 4),
            "incorrectly_accepted_values": total_incorrectly_accepted,
            "missing_value_non_fabrication_rate": round(total_must_missing_respected / max(1, total_must_missing_checked), 4),
            "patient_identification_accuracy": round(total_patient_id_correct / max(1, len(manifest["eval_cases"])), 4),
            "adaptive_profile_accuracy": round(total_profile_correct / max(1, len(manifest["eval_cases"])), 4),
            "batch_grouping_expected_patients": expected_patient_count,
            "batch_grouping_identified_patients": actual_patient_count,
            "batch_processing_success_rate": round(
                (len(all_batch_files) - batch_failed_docs) / max(1, len(all_batch_files)), 4
            ),
        },
        "by_layout": {
            k: {**v, "exact_match_accuracy": round(v["correct"] / max(1, v["expected"]), 4)}
            for k, v in by_layout.items()
        },
        "by_category": {
            k: {**v, "exact_match_accuracy": round(v["correct"] / max(1, v["expected"]), 4)}
            for k, v in by_category.items()
        },
        "cases": per_case,
    }
    return report


if __name__ == "__main__":
    rep = evaluate_pdf_suite()
    out_path = Path(__file__).resolve().parents[1] / "reports" / "pdf_extraction_benchmark.json"
    out_path.write_text(json.dumps(rep, indent=2), encoding="utf-8")
    print(json.dumps(rep["metrics"], indent=2))
    print("\nBy Layout:", json.dumps(rep["by_layout"], indent=2))
    print("\nMismatches:")
    for c in rep["cases"]:
        if c["missed_fields"] or c["incorrect_fields"]:
            print(c["id"], "missed:", c["missed_fields"], "incorrect:", c["incorrect_fields"])
