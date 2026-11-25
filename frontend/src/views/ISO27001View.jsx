import { useEffect, useMemo, useState } from "react";

import StatCard from "../components/common/StatCard";
import RiskBadge from "../components/common/RiskBadge";

const RISK_ISO_MAP = {
  "RISK-001": ["A.8.20", "A.8.5", "A.8.16", "A.8.8", "A.5.24", "A.5.26"],
  "T-TEC-002": ["A.8.16", "A.8.9", "A.5.24", "A.5.26"],
  "T-TEC-003": ["A.8.24", "A.8.2", "A.8.15", "A.5.28"],
  "T-TEC-004": ["A.8.2", "A.8.5", "A.8.15", "A.8.16", "A.5.15"],
  "T-SOC-001": ["A.7.1", "A.7.2", "A.5.24", "A.5.26", "A.6.3"],
  "T-SOC-002": ["A.6.3", "A.5.1", "A.8.9", "A.5.27"],
  "T-SOC-003": ["A.7.1", "A.7.2", "A.5.15", "A.5.28", "A.8.15"],
  "T-NAT-001": ["A.7.1", "A.7.2", "A.5.24", "A.5.26", "A.5.31"],
  "T-NAT-002": ["A.7.1", "A.7.2", "A.5.24", "A.5.26", "A.5.31"],
  "T-NAT-003": ["A.7.1", "A.7.2", "A.5.24", "A.5.31"]
};

const CATEGORY_ISO_MAP = {
  Technological: ["A.8.5", "A.8.8", "A.8.15", "A.8.16", "A.8.20", "A.8.24"],
  Natural: ["A.7.1", "A.7.2", "A.5.24", "A.5.26", "A.5.31"],
  Social: ["A.6.3", "A.7.1", "A.7.2", "A.5.1", "A.5.24"]
};

function getRecommendedISOCodes(risk) {
  if (!risk) return [];
  const codes = new Set(
    RISK_ISO_MAP[risk.code] ||
      CATEGORY_ISO_MAP[risk.category] ||
      ["A.5.1", "A.5.24"]
  );
  const text = `${risk.name || ""} ${risk.description || ""}`.toLowerCase();
  if (
    text.includes("credencial") ||
    text.includes("mfa") ||
    text.includes("acceso") ||
    text.includes("privilegiad")
  ) {
    codes.add("A.8.2");
    codes.add("A.8.5");
    codes.add("A.5.15");
  }
  if (
    text.includes("sismo") ||
    text.includes("inundaci") ||
    text.includes("deslizamiento") ||
    text.includes("instalacion") ||
    text.includes("físic")
  ) {
    codes.add("A.7.1");
    codes.add("A.7.2");
    codes.add("A.5.24");
  }
  if (
    text.includes("datos") ||
    text.includes("respaldo") ||
    text.includes("cifra")
  ) {
    codes.add("A.8.24");
    codes.add("A.5.28");
  }
  return Array.from(codes);
}

export default function ISO27001View({
  risks,
  selectedRisk,
  setSelectedRisk,
  isoStatus,
  isoControls,
  isoCompliance,
  isoSoA,
  isoLoading,
  isoSaving,
  saveISOControl,
  riskISOControls,
  riskISOLoading,
  riskISOSaving,
  handleCreateRiskISOControl,
  handleDeleteRiskISOControl,
  handleUpdateRiskISOControl
}) {
  const [selectedISOCode, setSelectedISOCode] = useState("");
  const [treatmentStatus, setTreatmentStatus] = useState("Planned");
  const [notes, setNotes] = useState("");
  const [editingISOCode, setEditingISOCode] = useState(null);
  const [autoLinking, setAutoLinking] = useState(false);

  useEffect(() => {
    setEditingISOCode(null);
    setSelectedISOCode("");
    setTreatmentStatus("Planned");
    setNotes("");
  }, [selectedRisk?.code]);

  const linkedMap = useMemo(() => {
    const map = new Map();
    riskISOControls.forEach((ctrl) => map.set(ctrl.code, ctrl));
    return map;
  }, [riskISOControls]);

  const recommendedSet = useMemo(
    () => new Set(getRecommendedISOCodes(selectedRisk)),
    [selectedRisk]
  );

  const pendingRecommended = useMemo(
    () =>
      isoControls.filter(
        (ctrl) => recommendedSet.has(ctrl.code) && !linkedMap.has(ctrl.code)
      ),
    [isoControls, recommendedSet, linkedMap]
  );

  const availableControls = useMemo(
    () => isoControls.filter((control) => !linkedMap.has(control.code)),
    [isoControls, linkedMap]
  );

  const formControls = editingISOCode
    ? isoControls.filter((control) => control.code === editingISOCode)
    : availableControls;

  const sortedISOControls = useMemo(() => {
    if (!selectedRisk) return isoControls;
    return [...isoControls].sort((a, b) => {
      const rankA = linkedMap.has(a.code)
        ? 0
        : recommendedSet.has(a.code)
        ? 1
        : 2;
      const rankB = linkedMap.has(b.code)
        ? 0
        : recommendedSet.has(b.code)
        ? 1
        : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.code.localeCompare(b.code);
    });
  }, [isoControls, selectedRisk, linkedMap, recommendedSet]);

  const sortedSoAControls = useMemo(() => {
    const allSoA = Array.isArray(isoSoA?.controls) ? isoSoA.controls : [];
    if (!selectedRisk) return allSoA;
    return [...allSoA].sort((a, b) => {
      const rankA = linkedMap.has(a.code)
        ? 0
        : recommendedSet.has(a.code)
        ? 1
        : 2;
      const rankB = linkedMap.has(b.code)
        ? 0
        : recommendedSet.has(b.code)
        ? 1
        : 2;
      if (rankA !== rankB) return rankA - rankB;
      return a.code.localeCompare(b.code);
    });
  }, [isoSoA, selectedRisk, linkedMap, recommendedSet]);

  const displayedMetrics = useMemo(() => {
    if (!selectedRisk) {
      return {
        total: isoCompliance?.total_controls ?? isoControls.length,
        implemented: isoCompliance?.implemented ?? 0,
        partial: isoCompliance?.partial ?? 0,
        compliance: isoCompliance?.compliance_percentage ?? 0,
        scopeLabel: "Controles gestionados"
      };
    }

    const relevantControls =
      linkedMap.size > 0
        ? isoControls.filter((c) => linkedMap.has(c.code))
        : isoControls.filter((c) => recommendedSet.has(c.code));

    const total = relevantControls.length;
    const implemented = relevantControls.filter(
      (c) => c.implementation_status === "Implemented"
    ).length;
    const partial = relevantControls.filter(
      (c) => c.implementation_status === "Partial"
    ).length;
    const compliance = total
      ? Number((((implemented + partial * 0.5) / total) * 100).toFixed(2))
      : 0;

    return {
      total,
      implemented,
      partial,
      compliance,
      scopeLabel:
        linkedMap.size > 0
          ? `Vinculados a ${selectedRisk.code}`
          : `Sugeridos para ${selectedRisk.code}`
    };
  }, [selectedRisk, isoCompliance, isoControls, linkedMap, recommendedSet]);

  async function handleLink() {
    if (!selectedRisk?.code || !selectedISOCode) return;
    await handleCreateRiskISOControl({
      iso_control_code: selectedISOCode,
      treatment_status: treatmentStatus,
      notes: notes.trim() || null
    });
    setSelectedISOCode("");
    setTreatmentStatus("Planned");
    setNotes("");
  }

  async function handleQuickLinkSingle(control) {
    if (!selectedRisk?.code) return;
    await handleCreateRiskISOControl({
      iso_control_code: control.code,
      treatment_status:
        control.implementation_status === "Implemented"
          ? "Implemented"
          : "Planned",
      notes: `Asignado por recomendación inteligente para ${selectedRisk.code}`
    });
  }

  async function handleAutoLinkRecommended() {
    if (!selectedRisk?.code || pendingRecommended.length === 0) return;
    try {
      setAutoLinking(true);
      for (const control of pendingRecommended) {
        await handleCreateRiskISOControl({
          iso_control_code: control.code,
          treatment_status:
            control.implementation_status === "Implemented"
              ? "Implemented"
              : "Planned",
          notes: `Mapeo automático por Agente Inteligente (${
            selectedRisk.category || "General"
          })`
        });
      }
    } finally {
      setAutoLinking(false);
    }
  }

  function handleStartEdit(control) {
    setEditingISOCode(control.code);
    setSelectedISOCode(control.code);
    setTreatmentStatus(control.treatment_status || "Planned");
    setNotes(control.notes || "");
  }

  function handleCancelEdit() {
    setEditingISOCode(null);
    setSelectedISOCode("");
    setTreatmentStatus("Planned");
    setNotes("");
  }

  async function handleSaveEdit() {
    if (!editingISOCode || !selectedRisk?.code) return;
    await handleUpdateRiskISOControl(editingISOCode, {
      treatment_status: treatmentStatus,
      notes: notes.trim() || null
    });
    handleCancelEdit();
  }

  return (
    <section className="content-section">
      <div className="panel" style={{ marginBottom: "20px" }}>
        <div
          className="panel-header"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: 0
          }}
        >
          <div>
            <h2>Análisis Inteligente ISO/IEC 27001</h2>
            <p>
              {selectedRisk
                ? `Priorizando controles vinculados y recomendados para ${selectedRisk.code} — ${selectedRisk.name}`
                : "Selecciona un riesgo para que el agente identifique y priorice sus controles ISO/IEC 27001"}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap"
            }}
          >
            <select
              value={selectedRisk?.code || ""}
              onChange={(event) => {
                const risk = risks.find(
                  (item) => item.code === event.target.value
                );
                setSelectedRisk(risk || null);
              }}
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                background: "rgba(15, 23, 42, 0.9)",
                color: "#f8fafc",
                border: "1px solid rgba(59, 130, 246, 0.45)",
                minWidth: "260px",
                cursor: "pointer"
              }}
            >
              <option value="">Todos los riesgos (Catálogo global)</option>
              {risks.map((risk) => (
                <option key={risk.code} value={risk.code}>
                  {risk.code} — {risk.name}
                </option>
              ))}
            </select>

            {selectedRisk && pendingRecommended.length > 0 && (
              <button
                type="button"
                className="primary-button"
                disabled={autoLinking || riskISOSaving}
                onClick={handleAutoLinkRecommended}
              >
                {autoLinking
                  ? "Vinculando controles..."
                  : `◈ Aplicar ${pendingRecommended.length} controles sugeridos`}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          title="ISO Controls"
          value={displayedMetrics.total}
          icon="✓"
          description={displayedMetrics.scopeLabel}
        />

        <StatCard
          title="Implemented"
          value={displayedMetrics.implemented}
          icon="●"
          description="Controles implementados"
          variant="success"
        />

        <StatCard
          title="Partial"
          value={displayedMetrics.partial}
          icon="◐"
          description="Implementación parcial"
          variant="warning"
        />

        <StatCard
          title="Compliance"
          value={`${displayedMetrics.compliance}%`}
          icon="%"
          description={
            selectedRisk
              ? `Cumplimiento en ${selectedRisk.code}`
              : "Cumplimiento estimado"
          }
        />
      </div>

      <div className="content-grid">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>ISO/IEC 27001:2022</h2>
              <p>
                {selectedRisk
                  ? `Controles priorizados para ${selectedRisk.code} (${
                      selectedRisk.category || "General"
                    }) sobre catálogo de ${isoControls.length} controles`
                  : "Gestión de controles de seguridad de la información"}
              </p>
            </div>

            <span className="connection-status online">
              <span className="status-circle"></span>
              {isoStatus?.standard || "ISO 27001"}
            </span>
          </div>

          {isoLoading ? (
            <div className="empty-state">Cargando controles ISO...</div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Control</th>
                    <th>Nombre</th>
                    <th>Categoría</th>
                    <th>Estado</th>
                    <th>Efectividad</th>
                    <th>Acción</th>
                  </tr>
                </thead>

                <tbody>
                  {sortedISOControls.map((control) => {
                    const linkedInfo = linkedMap.get(control.code);
                    const isRecommended =
                      Boolean(selectedRisk) &&
                      !linkedInfo &&
                      recommendedSet.has(control.code);

                    return (
                      <tr
                        key={control.code}
                        className={
                          linkedInfo || isRecommended ? "selected-row" : ""
                        }
                      >
                        <td>
                          <strong>{control.code}</strong>
                          {linkedInfo && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "#34d399",
                                marginTop: "3px"
                              }}
                            >
                              ✓ Vinculado ({linkedInfo.treatment_status || "Planned"})
                            </div>
                          )}
                          {isRecommended && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "#60a5fa",
                                marginTop: "3px"
                              }}
                            >
                              ◈ Sugerido Agente
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="risk-name">{control.name}</div>
                          {control.description && (
                            <div className="risk-description">
                              {control.description}
                            </div>
                          )}
                        </td>

                        <td>{control.category || "—"}</td>

                        <td>
                          <span className="status-dot">
                            {control.implementation_status ||
                              "Not Implemented"}
                          </span>
                        </td>

                        <td>{Number(control.effectiveness || 0)}%</td>

                        <td>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "6px"
                            }}
                          >
                            <select
                              value={
                                control.implementation_status ||
                                "Not Implemented"
                              }
                              disabled={isoSaving === control.code}
                              onChange={(event) =>
                                saveISOControl(control.code, {
                                  implementation_status: event.target.value,
                                  effectiveness: control.effectiveness || 0
                                })
                              }
                            >
                              <option value="Not Implemented">
                                Not Implemented
                              </option>
                              <option value="Partial">Partial</option>
                              <option value="Implemented">Implemented</option>
                            </select>

                            {isRecommended && (
                              <button
                                type="button"
                                className="secondary-button"
                                disabled={riskISOSaving || autoLinking}
                                onClick={() => handleQuickLinkSingle(control)}
                                style={{
                                  fontSize: "11px",
                                  padding: "4px 8px"
                                }}
                              >
                                + Vincular a {selectedRisk.code}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Risk ↔ ISO Controls</h2>
              <p>Relación entre riesgos y controles ISO 27001</p>
            </div>
          </div>

          <div className="form-group">
            <label>Risk</label>
            <select
              value={selectedRisk?.code || ""}
              onChange={(event) => {
                const risk = risks.find(
                  (item) => item.code === event.target.value
                );
                setSelectedRisk(risk || null);
              }}
            >
              <option value="">Seleccionar riesgo</option>
              {risks.map((risk) => (
                <option key={risk.code} value={risk.code}>
                  {risk.code} — {risk.name}
                </option>
              ))}
            </select>
          </div>

          {selectedRisk && (
            <div className="selected-risk">
              <div>
                <strong>{selectedRisk.code}</strong>
                <div className="risk-description">{selectedRisk.name}</div>
              </div>
              <RiskBadge level={selectedRisk.risk_level} />
            </div>
          )}

          {selectedRisk && pendingRecommended.length > 0 && (
            <div
              style={{
                padding: "10px 12px",
                marginBottom: "14px",
                borderRadius: "8px",
                background: "rgba(37, 99, 235, 0.14)",
                border: "1px solid rgba(59, 130, 246, 0.4)"
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#93c5fd",
                  marginBottom: "6px"
                }}
              >
                ◈ Sugerencia del Agente ({selectedRisk.category || "General"}):
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#cbd5e1",
                  marginBottom: "8px"
                }}
              >
                {pendingRecommended.map((c) => c.code).join(", ")}
              </div>
              <button
                type="button"
                className="primary-button"
                disabled={autoLinking || riskISOSaving}
                onClick={handleAutoLinkRecommended}
                style={{ width: "100%" }}
              >
                {autoLinking
                  ? "Aplicando..."
                  : `Vincular ${pendingRecommended.length} controles recomendados`}
              </button>
            </div>
          )}

          <div className="linked-controls">
            <h3>Linked controls</h3>

            {riskISOLoading ? (
              <div className="empty-state">Loading relationships...</div>
            ) : riskISOControls.length === 0 ? (
              <div className="empty-state">
                No ISO controls linked to this risk.
              </div>
            ) : (
              riskISOControls.map((control) => (
                <div className="linked-control" key={control.code}>
                  <div>
                    <strong>{control.code}</strong>
                    <div className="risk-description">{control.name}</div>
                    <small>
                      Treatment: {control.treatment_status || "Planned"}
                    </small>
                    {control.notes && (
                      <div className="risk-description">{control.notes}</div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={riskISOSaving}
                      onClick={() => handleStartEdit(control)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={riskISOSaving}
                      onClick={() => handleDeleteRiskISOControl(control.code)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="link-control-form">
            <h3>
              {editingISOCode
                ? `Edit ${editingISOCode}`
                : "Associate ISO control"}
            </h3>

            <div className="form-group">
              <label>ISO Control</label>
              <select
                value={selectedISOCode}
                onChange={(event) => setSelectedISOCode(event.target.value)}
                disabled={
                  riskISOSaving ||
                  !selectedRisk ||
                  Boolean(editingISOCode) ||
                  availableControls.length === 0
                }
              >
                <option value="">Seleccionar control</option>
                {formControls.map((control) => (
                  <option key={control.code} value={control.code}>
                    {control.code} — {control.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Treatment status</label>
              <select
                value={treatmentStatus}
                onChange={(event) => setTreatmentStatus(event.target.value)}
                disabled={riskISOSaving}
              >
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="Implemented">Implemented</option>
                <option value="Accepted">Accepted</option>
              </select>
            </div>

            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Justificación o evidencia del tratamiento..."
                rows="3"
                disabled={riskISOSaving}
              />
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className="primary-button"
                disabled={riskISOSaving || !selectedRisk || !selectedISOCode}
                onClick={editingISOCode ? handleSaveEdit : handleLink}
              >
                {riskISOSaving
                  ? "Saving..."
                  : editingISOCode
                  ? "Save Changes"
                  : "Associate ISO Control"}
              </button>

              {editingISOCode && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={riskISOSaving}
                  onClick={handleCancelEdit}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {isoSoA && (
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Statement of Applicability</h2>
              <p>
                {selectedRisk
                  ? `Aplicabilidad, implementación y efectividad (priorizando controles de ${selectedRisk.code})`
                  : "Aplicabilidad, implementación y efectividad de los controles ISO/IEC 27001:2022"}
              </p>
            </div>
          </div>

          {(() => {
            const applicableControls = sortedSoAControls.filter(
              (control) => control.applicable !== false
            );

            const implementedControls = applicableControls.filter(
              (control) => control.implementation_status === "Implemented"
            );

            const partialControls = applicableControls.filter(
              (control) => control.implementation_status === "Partial"
            );

            const pendingControls = applicableControls.filter(
              (control) =>
                !control.implementation_status ||
                control.implementation_status === "Not Implemented"
            );

            const averageEffectiveness = applicableControls.length
              ? Math.round(
                  applicableControls.reduce(
                    (sum, control) =>
                      sum + Number(control.effectiveness || 0),
                    0
                  ) / applicableControls.length
                )
              : 0;

            return (
              <>
                <div className="stats-grid">
                  <StatCard
                    title="Controles aplicables"
                    value={applicableControls.length}
                  />
                  <StatCard
                    title="Implementados"
                    value={implementedControls.length}
                  />
                  <StatCard
                    title="Parciales"
                    value={partialControls.length}
                  />
                  <StatCard
                    title="Pendientes"
                    value={pendingControls.length}
                  />
                  <StatCard
                    title="Efectividad promedio"
                    value={`${averageEffectiveness}%`}
                  />
                </div>

                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Control</th>
                        <th>Nombre</th>
                        <th>Categoría</th>
                        <th>Aplicable</th>
                        <th>Implementación</th>
                        <th>Efectividad</th>
                        <th>Evidencia</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortedSoAControls.map((control) => {
                        const isLinked = linkedMap.has(control.code);
                        const isRecommended =
                          Boolean(selectedRisk) &&
                          !isLinked &&
                          recommendedSet.has(control.code);

                        return (
                          <tr
                            key={control.code}
                            className={
                              isLinked || isRecommended ? "selected-row" : ""
                            }
                          >
                            <td>
                              <strong>{control.code}</strong>
                              {isLinked && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#34d399"
                                  }}
                                >
                                  ✓ Vinculado
                                </div>
                              )}
                              {isRecommended && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#60a5fa"
                                  }}
                                >
                                  ◈ Sugerido
                                </div>
                              )}
                            </td>

                            <td>
                              <div>
                                <strong>{control.name}</strong>
                                {control.description && (
                                  <div className="muted-text">
                                    {control.description}
                                  </div>
                                )}
                              </div>
                            </td>

                            <td>{control.category || "—"}</td>

                            <td>
                              <label className="checkbox-inline">
                                <input
                                  type="checkbox"
                                  checked={control.applicable !== false}
                                  disabled={isoSaving === control.code}
                                  onChange={(event) =>
                                    saveISOControl(control.code, {
                                      applicable: event.target.checked
                                    })
                                  }
                                />
                                {control.applicable !== false ? "Sí" : "No"}
                              </label>
                            </td>

                            <td>
                              <select
                                value={
                                  control.implementation_status ||
                                  "Not Implemented"
                                }
                                disabled={isoSaving === control.code}
                                onChange={(event) =>
                                  saveISOControl(control.code, {
                                    implementation_status: event.target.value
                                  })
                                }
                              >
                                <option value="Not Implemented">
                                  Not Implemented
                                </option>
                                <option value="Partial">Partial</option>
                                <option value="Implemented">Implemented</option>
                              </select>
                            </td>

                            <td>
                              <select
                                value={Number(control.effectiveness || 0)}
                                disabled={isoSaving === control.code}
                                onChange={(event) =>
                                  saveISOControl(control.code, {
                                    effectiveness: Number(event.target.value)
                                  })
                                }
                              >
                                <option value="0">0%</option>
                                <option value="25">25%</option>
                                <option value="50">50%</option>
                                <option value="75">75%</option>
                                <option value="100">100%</option>
                              </select>
                            </td>

                            <td>
                              <label className="checkbox-inline">
                                <input
                                  type="checkbox"
                                  checked={
                                    control.evidence_required !== false
                                  }
                                  disabled={isoSaving === control.code}
                                  onChange={(event) =>
                                    saveISOControl(control.code, {
                                      evidence_required: event.target.checked
                                    })
                                  }
                                />
                                {control.evidence_required !== false
                                  ? "Requerida"
                                  : "No requerida"}
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}
