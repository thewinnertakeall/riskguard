"""
RF-07 - API de análisis e importación de datos públicos.

Responsabilidad:
    Exponer los resultados del servicio RF-07 y permitir la carga
    de archivos públicos (CSV, XLSX, JSON) a través del pipeline RF-06.
"""

import csv
import io
import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from scripts.rf06.load import load_records
from scripts.rf06.transform import (
    FIELD_MAPPING,
    INTEGER_FIELDS,
    TEXT_FIELDS,
    normalize_integer,
    normalize_text,
    validate_record,
)
from scripts.rf07.service import PublicRiskAnalysisService


router = APIRouter(
    prefix="/api/rf07",
    tags=["RF-07 - Public Risk Analysis"],
)

service = PublicRiskAnalysisService()
INTERNAL_FIELDS = set(FIELD_MAPPING.values())


def _normalize_row(raw_row: dict, filename: str) -> dict:
    """
    Acepta tanto encabezados crudos de Datos Abiertos (dpto, mpio, a_o_de_informe...)
    como encabezados internos normalizados (department, municipality, report_year...).
    """
    clean_keys = {
        str(k).strip().lower(): v
        for k, v in raw_row.items()
        if k is not None
    }

    transformed = {
        "source": f"Archivo importado ({filename})",
        "source_url": f"upload://{filename}",
    }

    # Mapear columnas crudas -> internas
    for src_col, dst_col in FIELD_MAPPING.items():
        if src_col in clean_keys:
            transformed[dst_col] = clean_keys[src_col]

    # Permitir columnas ya en formato interno
    for dst_col in INTERNAL_FIELDS:
        if dst_col in clean_keys and transformed.get(dst_col) in (None, ""):
            transformed[dst_col] = clean_keys[dst_col]

    for field in INTEGER_FIELDS:
        if field in transformed:
            transformed[field] = normalize_integer(transformed[field])

    for field in TEXT_FIELDS:
        if field in transformed:
            transformed[field] = normalize_text(transformed[field])

    validate_record(transformed)
    return transformed


def _parse_uploaded_file(filename: str, content: bytes) -> list[dict]:
    ext = Path(filename).suffix.lower()

    if ext == ".csv":
        text = content.decode("utf-8-sig", errors="replace")
        sample = text[:2048]
        delimiter = ";" if sample.count(";") > sample.count(",") else ","
        reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
        return list(reader)

    if ext == ".json":
        payload = json.loads(content.decode("utf-8-sig"))
        if isinstance(payload, dict) and "records" in payload:
            payload = payload["records"]
        if not isinstance(payload, list):
            raise ValueError("El archivo JSON debe contener una lista de registros.")
        return payload

    if ext in {".xlsx", ".xls"}:
        try:
            import openpyxl
        except ImportError as exc:
            raise ValueError(
                "Para importar Excel (.xlsx) instala openpyxl o sube el archivo en formato CSV."
            ) from exc

        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            return []
        headers = [str(h).strip() if h is not None else "" for h in rows[0]]
        return [
            dict(zip(headers, r))
            for r in rows[1:]
            if any(cell is not None for cell in r)
        ]

    raise ValueError("Formato no soportado. Usa .csv, .xlsx o .json.")


@router.get("/analysis")
def get_public_risk_analysis():
    """
    Devuelve el análisis completo de los datos públicos
    previamente cargados por RF-06.
    """
    return service.get_analysis()


@router.post("/import")
async def import_public_risk_file(file: UploadFile = File(...)):
    """
    Importa un archivo de datos públicos (CSV, XLSX o JSON),
    lo valida/normaliza con las reglas RF-06 y lo persiste en SQLite.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No se seleccionó ningún archivo.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="El archivo está vacío.")

    try:
        raw_records = _parse_uploaded_file(file.filename, raw_bytes)
        if not raw_records:
            raise ValueError("El archivo no contiene filas de datos válidas.")

        transformed = []
        skipped_invalid = 0
        for row in raw_records:
            try:
                transformed.append(_normalize_row(row, file.filename))
            except Exception:
                skipped_invalid += 1

        if not transformed:
            raise ValueError(
                "Ninguna fila cumplió la estructura esperada (columnas como dpto/department, mpio/municipality, a_o_de_informe/report_year)."
            )

        load_result = load_records(transformed)

        evidence_dir = Path("evidence/RF-06")
        evidence_dir.mkdir(parents=True, exist_ok=True)
        evidence_payload = {
            "rf": "RF-06-IMPORT",
            "filename": file.filename,
            "executed_at": datetime.now(timezone.utc).isoformat(),
            "raw_rows": len(raw_records),
            "valid_rows": len(transformed),
            "invalid_rows": skipped_invalid,
            "load": load_result,
        }
        (evidence_dir / "last_file_import.json").write_text(
            json.dumps(evidence_payload, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

        return {
            "status": "ok",
            "filename": file.filename,
            "raw_rows": len(raw_records),
            "valid_rows": len(transformed),
            "invalid_rows": skipped_invalid,
            "inserted": load_result["inserted"],
            "duplicates": load_result["duplicates"],
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Error procesando archivo ETL: {exc}",
        ) from exc


@router.get("/export.csv")
def export_public_risk_csv():
    """
    Exporta los datos públicos almacenados en SQLite (o una plantilla de ejemplo
    si aún no hay registros) en formato CSV compatible con Excel.
    """
    rows = service.repository.get_all()
    columns = [
        "department",
        "municipality",
        "arl_code",
        "report_year",
        "report_month",
        "economic_activity_code",
        "dependent_workers",
        "independent_workers",
        "reported_accidents",
        "reported_work_deaths",
        "disability_pension_accident",
        "disability_pension_occupational_disease",
        "permanent_partial_disability_accident",
        "permanent_partial_disability_occupational_disease",
        "source",
    ]

    output = io.StringIO()
    output.write("\ufeff")  # BOM UTF-8 para que Excel abra tildes correctamente
    writer = csv.writer(output, delimiter=";")
    writer.writerow(columns)

    if rows:
        for r in rows:
            writer.writerow([getattr(r, col, "") for col in columns])
    else:
        writer.writerow([
            "ANTIOQUIA", "GUARNE", "14-23", 2026, 11, "4321",
            1250, 180, 14, 0, 0, 0, 1, 0, "Plantilla Ejemplo RF-07"
        ])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="riesgos_laborales_rf07.csv"'
        },
    )
