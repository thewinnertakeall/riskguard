import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BASE_DIR / "data/riskguard.db"

INCIDENT_TO_ISO_MAP = {
    "Security Breach": ["A.5.15", "A.5.24", "A.5.25", "A.5.26", "A.8.15", "A.8.16"],
    "Electrical Failure": ["A.7.1", "A.7.2", "A.8.9"],
    "Accident": ["A.5.27", "A.5.28", "A.6.3"],
}


def get_iso_crosswalk():
    if not DB_PATH.exists():
        return {"success": False, "error": f"Base de datos no encontrada en {DB_PATH}"}

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        cur = conn.cursor()

        incidents = cur.execute(
            "SELECT code, title, incident_type, severity, status FROM incidents"
        ).fetchall()

        tables = {
            r[0]
            for r in cur.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()
        }

        iso_status = {}
        if "iso_controls" in tables:
            for row in cur.execute(
                "SELECT code, name, implementation_status, effectiveness FROM iso_controls"
            ).fetchall():
                iso_status[row["code"]] = dict(row)

        crosswalk = []
        for inc in incidents:
            inc_dict = dict(inc)
            inc_type = inc_dict.get("incident_type") or ""
            mapped_codes = INCIDENT_TO_ISO_MAP.get(inc_type, [])

            controls = []
            for code in mapped_codes:
                ctrl = iso_status.get(
                    code,
                    {
                        "code": code,
                        "name": None,
                        "implementation_status": "unknown",
                        "effectiveness": None,
                    },
                )
                controls.append(ctrl)

            crosswalk.append(
                {
                    "incident": inc_dict,
                    "mapped_controls": controls,
                    "summary": {
                        "total_mapped": len(controls),
                        "implemented": sum(
                            1
                            for c in controls
                            if (c.get("implementation_status") or "").lower()
                            in {"implemented", "implementado"}
                        ),
                    },
                }
            )

        return {"success": True, "crosswalk": crosswalk}
    finally:
        conn.close()
