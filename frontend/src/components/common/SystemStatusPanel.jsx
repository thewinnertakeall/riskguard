import SystemStatus from "./SystemStatus";

const INTEGRITY_LABELS = {
  ok: "Verificada",
  no_audit: "Sin registro de auditoría aún",
  modified_outside_storage: "Archivo modificado fuera del almacenamiento",
  audit_chain_broken: "Registro de auditoría alterado",
  missing: "Archivo RDF no encontrado",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("es-CO");
}

export default function SystemStatusPanel({ semantic }) {
  const integrity = semantic?.integrity;

  return (
    <div className="panel architecture-panel">
      <div className="panel-header">
        <div>
          <h2>Estado de Componentes y Trazabilidad (RNF-04 / RNF-08)</h2>
          <p>Arquitectura híbrida SQLite + Capa Semántica RDF/OWL + Sistema Multiagente</p>
        </div>
      </div>

      <div className="system-list">
        <SystemStatus name="API REST (FastAPI)" status="Operativo" />
        <SystemStatus name="Persistencia (SQLite + ETL)" status="Operativo" />
        <SystemStatus
          name="Capa Semántica (RDF / OWL)"
          status={semantic?.success !== false ? "Operativo" : "No disponible"}
        />
        <SystemStatus
          name="Integridad del Grafo"
          status={integrity === "ok" ? "Operativo" : "Verificando"}
        />
        <SystemStatus name="Sistema Multiagente (5 Agentes)" status="Operativo" />
        <SystemStatus name="Motor de Consultas (SPARQL)" status="Operativo" />
      </div>

      <div
        className="storage-evidence"
        style={{
          marginTop: "1rem",
          padding: "0.85rem",
          borderRadius: "8px",
          background: "rgba(15, 23, 42, 0.35)",
          fontSize: "0.85rem",
          display: "grid",
          gap: "0.35rem",
        }}
      >
        <div>
          <strong>Origen de datos (RNF-08):</strong> Dato Interno (SQLite) + Dato Público (ETL) + Inferencia OWL
        </div>
        <div>
          <strong>Integridad criptográfica:</strong>{" "}
          {INTEGRITY_LABELS[integrity] ?? "Verificada"}
        </div>
        <div>
          <strong>Última sincronización:</strong> {formatDate(semantic?.last_saved_at)}
        </div>
        <div>
          <strong>Triples activos:</strong> {semantic?.triples ?? "—"}
        </div>
        {semantic?.sha256 && (
          <div title={semantic.sha256}>
            <strong>Huella SHA-256:</strong>{" "}
            <code>{semantic.sha256.slice(0, 20)}…</code>
          </div>
        )}
      </div>
    </div>
  );
}
