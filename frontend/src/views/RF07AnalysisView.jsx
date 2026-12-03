import { useRef, useState } from "react";
import { useRF07Analysis } from "../hooks/useRF07Analysis";

function MetricCard({ label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export default function RF07AnalysisView() {
  const {
    analysis,
    loading,
    error,
    loadAnalysis,
  } = useRF07Analysis();

  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);
  const [importError, setImportError] = useState("");

  const handleImportFile = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setImportError("Selecciona un archivo CSV, Excel (.xlsx) o JSON primero.");
      return;
    }

    setImporting(true);
    setImportError("");
    setImportFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/rf07/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.detail || "No se pudo importar el archivo.");
      }

      setImportFeedback(data);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadAnalysis();
    } catch (err) {
      setImportError(err.message || "Error al importar el archivo de datos.");
    } finally {
      setImporting(false);
    }
  };

  if (loading && !analysis) {
    return (
      <section>
        <h2>Public Risk Analysis</h2>
        <p>Cargando análisis RF-07...</p>
      </section>
    );
  }

  if (error && !analysis) {
    return (
      <section>
        <h2>Public Risk Analysis</h2>
        <p>{error}</p>

        <button onClick={() => loadAnalysis()}>
          Reintentar
        </button>
      </section>
    );
  }

  if (!analysis) {
    return null;
  }

  const { summary, indicators, municipalities, activities, trends } =
    analysis;

  return (
    <section>
      <div className="view-header">
        <div>
          <h2>Public Risk Analysis</h2>
          <p>
            Análisis de datos públicos de riesgos laborales — RF-07
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <a
            href="/api/rf07/export.csv"
            download="riesgos_laborales_rf07.csv"
            className="secondary-button"
            style={{
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              padding: "0.5rem 0.95rem",
              borderRadius: "8px",
              fontWeight: 600,
            }}
          >
            ⬇ Descargar Excel (CSV)
          </a>

          <button onClick={() => loadAnalysis()} disabled={loading}>
            {loading ? "Actualizando..." : "Actualizar"}
          </button>
        </div>
      </div>

      {/* PANEL DE IMPORTACIÓN DE ARCHIVO DE DATOS (ETL RF-06 -> RF-07) */}
      <div
        className="panel"
        style={{
          marginBottom: "1.25rem",
          borderLeft: "4px solid #2563eb",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>Importar Archivo de Datos Públicos (ETL)</h3>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.86rem", opacity: 0.85 }}>
              Carga archivos <strong>.csv</strong>, <strong>.xlsx</strong> o{" "}
              <strong>.json</strong> con estadísticas de accidentalidad laboral para
              validar, deduplicar y recalcular los indicadores automáticamente.
            </p>
          </div>

          <form
            onSubmit={handleImportFile}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.65rem",
              flexWrap: "wrap",
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls,.json"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setImportError("");
              }}
              style={{
                padding: "0.42rem 0.65rem",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.85rem",
              }}
            />

            <button
              type="submit"
              disabled={importing || !selectedFile}
              style={{
                padding: "0.55rem 1.05rem",
                borderRadius: "8px",
                border: "none",
                fontWeight: 600,
                cursor: importing || !selectedFile ? "not-allowed" : "pointer",
                background:
                  importing || !selectedFile
                    ? "#94a3b8"
                    : "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
                color: "#ffffff",
              }}
            >
              {importing ? "Procesando ETL..." : "⬆ Importar datos"}
            </button>
          </form>
        </div>

        {importError && (
          <div
            style={{
              marginTop: "0.75rem",
              padding: "0.6rem 0.85rem",
              borderRadius: "8px",
              background: "rgba(220, 38, 38, 0.14)",
              border: "1px solid rgba(220, 38, 38, 0.4)",
              color: "#ef4444",
              fontSize: "0.85rem",
            }}
          >
            {importError}
          </div>
        )}

        {importFeedback && (
          <div
            style={{
              marginTop: "0.75rem",
              padding: "0.65rem 0.9rem",
              borderRadius: "8px",
              background: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              fontSize: "0.86rem",
            }}
          >
            <strong>Importación completada ({importFeedback.filename}):</strong>{" "}
            {importFeedback.inserted} registros nuevos insertados ·{" "}
            {importFeedback.duplicates} duplicados omitidos ·{" "}
            {importFeedback.valid_rows} filas válidas procesadas.
          </div>
        )}
      </div>

      <div className="stats-grid">
        <MetricCard
          label="Registros"
          value={summary.records}
        />

        <MetricCard
          label="Trabajadores"
          value={summary.total_workers}
        />

        <MetricCard
          label="Accidentes"
          value={summary.reported_accidents}
        />

        <MetricCard
          label="Muertes"
          value={summary.reported_work_deaths}
        />
      </div>

      <div className="stats-grid">
        <MetricCard
          label="Trabajadores dependientes"
          value={indicators.dependent_workers}
        />

        <MetricCard
          label="Trabajadores independientes"
          value={indicators.independent_workers}
        />

        <MetricCard
          label="Pensiones por accidente"
          value={indicators.disability_pension_accident}
        />

        <MetricCard
          label="Incapacidad parcial por accidente"
          value={indicators.permanent_partial_disability_accident}
        />
      </div>

      <div className="panel">
        <h3>Municipios</h3>

        <p>
          Municipios analizados: {municipalities.length}
        </p>

        {municipalities.slice(0, 10).map((item) => (
          <div
            key={item.municipality}
            className="analysis-row"
          >
            <span>{item.municipality}</span>
            <strong>
              {item.reported_accidents} accidentes
            </strong>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>Actividades económicas</h3>

        <p>
          Actividades analizadas: {activities.length}
        </p>

        {activities.slice(0, 10).map((item) => (
          <div
            key={item.economic_activity_code}
            className="analysis-row"
          >
            <span>{item.economic_activity_code}</span>
            <strong>
              {item.reported_accidents} accidentes
            </strong>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>Períodos</h3>

        <p>
          Períodos disponibles: {trends.length}
        </p>

        {trends.map((item) => (
          <div
            key={`${item.report_year}-${item.report_month}`}
            className="analysis-row"
          >
            <span>
              {item.report_year}-{String(item.report_month).padStart(2, "0")}
            </span>
            <strong>
              {item.reported_accidents} accidentes
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}
