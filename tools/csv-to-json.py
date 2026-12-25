"""Convert companies.csv into data/companies.json and verify record count.

Usage:
    python tools/csv-to-json.py
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_CSV = ROOT / "data" / "companies.csv"
FALLBACK_CSV = ROOT / "companies.csv"
OUT_JSON = ROOT / "data" / "companies.json"

REQUIRED_COLUMNS = [
    "company_number",
    "name",
    "old_name",
    "state",
    "incorporated",
    "status",
    "paid_up_capital_inr",
]


def main() -> None:
    csv_path = SRC_CSV if SRC_CSV.exists() else FALLBACK_CSV
    if not csv_path.exists():
        raise FileNotFoundError(f"Could not find companies.csv at {SRC_CSV} or {FALLBACK_CSV}")

    rows = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames is None:
            raise ValueError("CSV file is empty or missing headers.")
        missing = [col for col in REQUIRED_COLUMNS if col not in reader.fieldnames]
        if missing:
            raise ValueError(f"Missing required columns: {missing}")

        for row in reader:
            rows.append(
                {
                    "company_number": row["company_number"].strip(),
                    "name": row["name"].strip(),
                    "old_name": row["old_name"].strip(),
                    "state": row["state"].strip(),
                    "incorporated": row["incorporated"].strip(),
                    "status": row["status"].strip(),
                    "paid_up_capital_inr": int(row["paid_up_capital_inr"].strip()),
                }
            )

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with OUT_JSON.open("w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)

    print(f"Converted {len(rows)} records from {csv_path.name} -> {OUT_JSON.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
