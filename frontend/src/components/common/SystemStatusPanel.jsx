import SystemStatus from "./SystemStatus";

const INTEGRITY_LABELS = {
  ok: "Verified",
  no_audit: "No audit record yet",
  modified_outside_storage: "File modified outside storage",
  audit_chain_broken: "Audit log altered",
  missing: "RDF file missing",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function SystemStatusPanel({ semantic }) {
  const integrity = semantic?.integrity;

  return (
    <div className="panel architecture-panel">

      <div className="panel-header">

        <div>
          <h2>System Status</h2>
          <p>RiskGuard components</p>
        </div>

      </div>

      <div className="system-list">

        <SystemStatus
          name="FastAPI"
          status="Operational"
        />

        <SystemStatus
          name="SQLite"
          status="Operational"
        />

        <SystemStatus
          name="RDF / OWL"
          status={
            semantic?.success
              ? "Operational"
              : "Unavailable"
          }
        />

        <SystemStatus
          name="RDF Integrity"
          status={
            integrity === "ok"
              ? "Operational"
              : "Unavailable"
          }
        />

        <SystemStatus
          name="Multi-Agent System"
          status="Operational"
        />

        <SystemStatus
          name="SPARQL"
          status="Operational"
        />

      </div>

      {semantic?.success && (
        <div
          className="storage-evidence"
          style={{ marginTop: "1rem", fontSize: "0.85rem", opacity: 0.85 }}
        >
          <div>
            <strong>Integrity:</strong>{" "}
            {INTEGRITY_LABELS[integrity] ?? integrity ?? "Unknown"}
          </div>
          <div>
            <strong>Last saved:</strong> {formatDate(semantic.last_saved_at)}
          </div>
          <div>
            <strong>Triples:</strong> {semantic.triples}
          </div>
          <div title={semantic.sha256}>
            <strong>SHA-256:</strong>{" "}
            <code>{semantic.sha256?.slice(0, 16)}…</code>
          </div>
        </div>
      )}

    </div>
  );
}
