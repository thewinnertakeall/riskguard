import { useState, useEffect, useCallback } from "react";
import StatCard from "../components/common/StatCard";
import AgentResults from "../components/agents/AgentResults";

const EMPTY_FORM = {
  code: "",
  name: "",
  description: "",
  control_class: "Preventive",
  control_type: "PreventiveControl",
  hierarchy_level: "Engineering",
  hierarchy_rank: 3,
  effectiveness: 80,
  status: "Active",
  owner: "",
  implementation_date: "",
  risk_id: ""
};

const HIERARCHY_OPTIONS = [
  { rank: 5, label: "Elimination" },
  { rank: 4, label: "Substitution" },
  { rank: 3, label: "Engineering" },
  { rank: 2, label: "Administrative" },
  { rank: 1, label: "PPE" }
];

export default function ControlsView({
  risks = [],
  selectedRisk,
  analysis,
  handleAnalyze,
  analysisLoading
}) {
  const [controls, setControls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Modal Crear / Editar
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Modal Asociar Control -> Riesgo (hasControl / mitigates)
  const [linkModalControl, setLinkModalControl] = useState(null);
  const [linkRiskId, setLinkRiskId] = useState("");

  // Selector local de riesgo para ejecutar ControlAnalysisAgent
  const [targetRiskCode, setTargetRiskCode] = useState(selectedRisk?.code || "");

  useEffect(() => {
    if (selectedRisk?.code) {
      setTargetRiskCode(selectedRisk.code);
    } else if (risks.length > 0 && !targetRiskCode) {
      setTargetRiskCode(risks[0].code);
    }
  }, [selectedRisk, risks]);

  const fetchControls = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/controls");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setControls(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(`No se pudieron cargar los controles: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchControls();
  }, [fetchControls]);

  const syncSemanticGraph = async () => {
    setSyncing(true);
    try {
      await fetch("/api/semantic/sync", { method: "POST" });
    } catch (_) {
      // No bloquea la UI si el endpoint de sync no responde
    } finally {
      setSyncing(false);
    }
  };

  const openCreateModal = () => {
    const nextNum = String(controls.length + 1).padStart(3, "0");
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `CTRL-${nextNum}`,
      risk_id: risks[0]?.id ? String(risks[0].id) : ""
    });
    setShowModal(true);
  };

  const openEditModal = (ctrl) => {
    setEditingId(ctrl.id);
    setForm({
      code: ctrl.code || "",
      name: ctrl.name || "",
      description: ctrl.description || "",
      control_class: ctrl.control_class || "Preventive",
      control_type: ctrl.control_type || `${ctrl.control_class || "Preventive"}Control`,
      hierarchy_level: ctrl.hierarchy_level || "Engineering",
      hierarchy_rank: ctrl.hierarchy_rank ?? 3,
      effectiveness: ctrl.effectiveness ?? 80,
      status: ctrl.status || "Active",
      owner: ctrl.owner || "",
      implementation_date: ctrl.implementation_date || "",
      risk_id: ""
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setFeedback("");

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      control_class: form.control_class || null,
      control_type: `${form.control_class}Control`,
      hierarchy_level: form.hierarchy_level || null,
      hierarchy_rank: Number(form.hierarchy_rank) || null,
      effectiveness: form.effectiveness !== "" ? Number(form.effectiveness) : null,
      status: form.status || "Active",
      owner: form.owner.trim() || null,
      implementation_date: form.implementation_date || null
    };

    try {
      const url = editingId ? `/api/controls/${editingId}` : "/api/controls";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Error HTTP ${res.status}`);
      }

      const savedControl = await res.json();

      // Si se seleccionó un riesgo al crear, asociar relación hasControl / mitigates
      if (!editingId && form.risk_id && savedControl?.id) {
        await fetch(`/api/risks/${form.risk_id}/controls/${savedControl.id}`, {
          method: "POST"
        });
      }

      await syncSemanticGraph();
      await fetchControls();
      setShowModal(false);
      setFeedback(
        editingId
          ? `Control ${savedControl.code} actualizado y sincronizado con RDF.`
          : `Control ${savedControl.code} registrado y sincronizado con RDF.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ctrl) => {
    if (!window.confirm(`¿Eliminar el control ${ctrl.code} (${ctrl.name})?`)) return;
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/controls/${ctrl.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`No se pudo eliminar (HTTP ${res.status})`);
      await syncSemanticGraph();
      await fetchControls();
      setFeedback(`Control ${ctrl.code} eliminado.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLinkRisk = async (e) => {
    e.preventDefault();
    if (!linkModalControl || !linkRiskId) return;
    setError("");
    try {
      const res = await fetch(
        `/api/risks/${linkRiskId}/controls/${linkModalControl.id}`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error(`Error al asociar riesgo (HTTP ${res.status})`);
      await syncSemanticGraph();
      setLinkModalControl(null);
      setFeedback(`Control ${linkModalControl.code} asociado al riesgo seleccionado.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const runAgentAnalysis = () => {
    const riskObj =
      risks.find((r) => r.code === targetRiskCode) ||
      selectedRisk ||
      (targetRiskCode ? { code: targetRiskCode } : null);
    if (riskObj && handleAnalyze) {
      handleAnalyze(riskObj);
    }
  };

  const avgGlobalEffectiveness =
    controls.length > 0
      ? (
          controls.reduce((acc, c) => acc + (Number(c.effectiveness) || 0), 0) /
          controls.length
        ).toFixed(1)
      : null;

  const controlAnalysis = analysis?.control_analysis || {};
  const displayedEffectiveness =
    controlAnalysis.average_effectiveness != null
      ? `${controlAnalysis.average_effectiveness}%`
      : avgGlobalEffectiveness != null
      ? `${avgGlobalEffectiveness}%`
      : "—";

  return (
    <>
      <section className="stats-grid">
        <StatCard
          title="Risks"
          value={risks.length}
          icon="◈"
          description="Registered occupational risks"
        />
        <StatCard
          title="Controls"
          value={controls.length}
          icon="◆"
          description="Available control records"
        />
        <StatCard
          title="Effectiveness"
          value={displayedEffectiveness}
          icon="✓"
          description={
            controlAnalysis.average_effectiveness != null
              ? "Latest agent analysis"
              : "Catalog average"
          }
        />
        <StatCard
          title="Control Gap"
          value={
            controlAnalysis.control_gap === true
              ? "YES"
              : controlAnalysis.control_gap === false
              ? "NO"
              : "—"
          }
          icon="!"
          variant={controlAnalysis.control_gap ? "critical" : ""}
          description={
            controlAnalysis.recommendation_level
              ? `Level: ${controlAnalysis.recommendation_level}`
              : "Multi-agent assessment"
          }
        />
      </section>

      {error && (
        <div
          className="panel"
          style={{ borderLeft: "4px solid #ef4444", marginBottom: "1rem" }}
        >
          <strong>Error:</strong> {error}
        </div>
      )}

      {feedback && (
        <div
          className="panel"
          style={{ borderLeft: "4px solid #22c55e", marginBottom: "1rem" }}
        >
          {feedback}
        </div>
      )}

      {/* Panel 1: Inventario y CRUD de Controles (RF-04) */}
      <div className="panel" style={{ marginBottom: "1.5rem" }}>
        <div
          className="panel-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem"
          }}
        >
          <div>
            <h2>Control Management (RF-04)</h2>
            <p>
              Preventive, detective, and corrective controls mapped to the OWL ontology.
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="secondary-button"
              onClick={fetchControls}
              disabled={loading}
            >
              {loading ? "Loading..." : "↻ Refresh"}
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={async () => {
                await syncSemanticGraph();
                setFeedback("Grafo RDF/OWL sincronizado desde SQLite.");
              }}
              disabled={syncing}
            >
              {syncing ? "Syncing RDF..." : "⇄ Sync RDF"}
            </button>

            <button
              type="button"
              className="primary-button"
              onClick={openCreateModal}
            >
              + New Control
            </button>
          </div>
        </div>

        {controls.length > 0 ? (
          <div className="risk-table-wrapper">
            <table className="risk-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Control</th>
                  <th>OWL Class</th>
                  <th>Hierarchy</th>
                  <th>Effectiveness</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {controls.map((control) => (
                  <tr key={control.id}>
                    <td>
                      <strong>{control.code}</strong>
                    </td>
                    <td>
                      <div>{control.name}</div>
                      {control.description && (
                        <small style={{ opacity: 0.75 }}>{control.description}</small>
                      )}
                    </td>
                    <td>
                      {control.control_class
                        ? `${control.control_class}Control`
                        : control.control_type || "—"}
                    </td>
                    <td>
                      {control.hierarchy_level || "—"}
                      {control.hierarchy_rank ? ` (Lvl ${control.hierarchy_rank})` : ""}
                    </td>
                    <td>
                      {control.effectiveness != null
                        ? `${control.effectiveness}%`
                        : "—"}
                    </td>
                    <td>{control.owner || "—"}</td>
                    <td>{control.status || "Active"}</td>
                    <td>
                      <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => {
                            setLinkModalControl(control);
                            setLinkRiskId(risks[0]?.id ? String(risks[0].id) : "");
                          }}
                          title="Relacionar control con un riesgo (hasControl)"
                        >
                          Link Risk
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => openEditModal(control)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          style={{ color: "#f87171" }}
                          onClick={() => handleDelete(control)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="control-analysis">
            <p>
              No hay controles registrados aún. Haz clic en{" "}
              <strong>+ New Control</strong> para registrar el primero y sincronizarlo con
              el grafo RDF.
            </p>
          </div>
        )}
      </div>

      {/* Panel 2: Control Intelligence (ControlAnalysisAgent) */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2>Control Intelligence (Multi-Agent)</h2>
            <p>
              Select a risk and run <code>ControlAnalysisAgent</code> to evaluate
              average effectiveness and control gaps.
            </p>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "0.75rem",
            alignItems: "center",
            flexWrap: "wrap",
            marginBottom: "1rem"
          }}
        >
          <select
            value={targetRiskCode}
            onChange={(e) => setTargetRiskCode(e.target.value)}
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: "6px",
              minWidth: "260px"
            }}
          >
            <option value="">-- Select a Risk --</option>
            {risks.map((r) => (
              <option key={r.id || r.code} value={r.code}>
                {r.code} — {r.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="primary-button"
            onClick={runAgentAnalysis}
            disabled={analysisLoading || !targetRiskCode}
          >
            {analysisLoading
              ? "Analyzing..."
              : `Run Control Analysis (${targetRiskCode || "Select Risk"})`}
          </button>
        </div>

        {controlAnalysis.control_status && <AgentResults analysis={analysis} />}
      </div>

      {/* Modal Crear / Editar Control */}
      {showModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "1rem"
          }}
        >
          <div
            className="panel"
            style={{ width: "100%", maxWidth: "560px", maxHeight: "90vh", overflowY: "auto" }}
          >
            <div className="panel-header">
              <h3>{editingId ? `Edit Control (${form.code})` : "Register New Control"}</h3>
            </div>

            <form onSubmit={handleSave} style={{ display: "grid", gap: "0.85rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "0.75rem" }}>
                <label>
                  Code *
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="CTRL-001"
                    style={{ width: "100%", padding: "0.5rem" }}
                  />
                </label>

                <label>
                  Name *
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="LOTO Electrical Isolation Procedure"
                    style={{ width: "100%", padding: "0.5rem" }}
                  />
                </label>
              </div>

              <label>
                Description
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  style={{ width: "100%", padding: "0.5rem" }}
                />
              </label>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label>
                  Control Class (OWL)
                  <select
                    value={form.control_class}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        control_class: e.target.value,
                        control_type: `${e.target.value}Control`
                      })
                    }
                    style={{ width: "100%", padding: "0.5rem" }}
                  >
                    <option value="Preventive">PreventiveControl</option>
                    <option value="Detective">DetectiveControl</option>
                    <option value="Corrective">CorrectiveControl</option>
                  </select>
                </label>

                <label>
                  Hierarchy Level
                  <select
                    value={form.hierarchy_rank}
                    onChange={(e) => {
                      const rank = Number(e.target.value);
                      const found = HIERARCHY_OPTIONS.find((h) => h.rank === rank);
                      setForm({
                        ...form,
                        hierarchy_rank: rank,
                        hierarchy_level: found ? found.label : form.hierarchy_level
                      });
                    }}
                    style={{ width: "100%", padding: "0.5rem" }}
                  >
                    {HIERARCHY_OPTIONS.map((h) => (
                      <option key={h.rank} value={h.rank}>
                        Lvl {h.rank} — {h.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem" }}>
                <label>
                  Effectiveness (0-100%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={form.effectiveness}
                    onChange={(e) => setForm({ ...form, effectiveness: e.target.value })}
                    style={{ width: "100%", padding: "0.5rem" }}
                  />
                </label>

                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    style={{ width: "100%", padding: "0.5rem" }}
                  >
                    <option value="Active">Active</option>
                    <option value="Planned">Planned</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>

                <label>
                  Implementation Date
                  <input
                    type="date"
                    value={form.implementation_date}
                    onChange={(e) =>
                      setForm({ ...form, implementation_date: e.target.value })
                    }
                    style={{ width: "100%", padding: "0.5rem" }}
                  />
                </label>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                <label>
                  Responsible / Owner
                  <input
                    type="text"
                    value={form.owner}
                    onChange={(e) => setForm({ ...form, owner: e.target.value })}
                    placeholder="SST Coordinator"
                    style={{ width: "100%", padding: "0.5rem" }}
                  />
                </label>

                {!editingId && (
                  <label>
                    Mitigates Risk (hasControl)
                    <select
                      value={form.risk_id}
                      onChange={(e) => setForm({ ...form, risk_id: e.target.value })}
                      style={{ width: "100%", padding: "0.5rem" }}
                    >
                      <option value="">-- Optional --</option>
                      {risks.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} — {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "0.5rem"
                }}
              >
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowModal(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Update Control" : "Save Control"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Asociar Control -> Riesgo */}
      {linkModalControl && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "1rem"
          }}
        >
          <div className="panel" style={{ width: "100%", maxWidth: "440px" }}>
            <div className="panel-header">
              <h3>Link {linkModalControl.code} to Risk</h3>
              <p>
                Creates semantic triple <code>Risk → rg:hasControl → {linkModalControl.code}</code>
              </p>
            </div>

            <form onSubmit={handleLinkRisk} style={{ display: "grid", gap: "0.85rem" }}>
              <label>
                Target Risk
                <select
                  value={linkRiskId}
                  onChange={(e) => setLinkRiskId(e.target.value)}
                  required
                  style={{ width: "100%", padding: "0.5rem" }}
                >
                  <option value="">-- Select Risk --</option>
                  {risks.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setLinkModalControl(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Link Control
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
