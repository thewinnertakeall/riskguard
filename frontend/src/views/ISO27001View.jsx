import { useEffect, useMemo, useState } from "react";

import StatCard from "../components/common/StatCard";
import { getSemanticUsers, getUserProfile } from "../api";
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

function getRecommendedISOCodes(risk, profileInterests = [], allControls = []) {
  if (!risk) return [];
  const codes = new Set([
    ...(RISK_ISO_MAP[risk.code] || []),
    ...(CATEGORY_ISO_MAP[risk.category] || ["A.5.1", "A.5.24"])
  ]);

  // 1. Ampliar dinámicamente según los intereses del Perfil Activo (Semantic User Profile)
  profileInterests.forEach((interest) => {
    (CATEGORY_ISO_MAP[interest] || []).forEach((c) => codes.add(c));
  });

  // 2. Ampliar dinámicamente según severidad/nivel del riesgo
  const level = (risk.risk_level || "").toLowerCase();
  if (level === "critical" || level === "high") {
    ["A.5.7", "A.5.25", "A.5.36", "A.8.9", "A.8.15", "A.8.24"].forEach((c) =>
      codes.add(c)
    );
  }

  // 3. Reglas semánticas por descripción/palabras clave del riesgo
  const text = `${risk.name || ""} ${risk.description || ""}`.toLowerCase();
  if (
    text.includes("credencial") ||
    text.includes("mfa") ||
    text.includes("acceso") ||
    text.includes("privilegiad") ||
    text.includes("cibern") ||
    text.includes("ataque")
  ) {
    ["A.8.2", "A.8.5", "A.5.15", "A.5.27", "A.5.28"].forEach((c) => codes.add(c));
  }
  if (
    text.includes("sismo") ||
    text.includes("inundaci") ||
    text.includes("deslizamiento") ||
    text.includes("instalacion") ||
    text.includes("físic")
  ) {
    ["A.7.1", "A.7.2", "A.5.24", "A.5.31"].forEach((c) => codes.add(c));
  }
  if (
    text.includes("datos") ||
    text.includes("respaldo") ||
    text.includes("cifra") ||
    text.includes("información")
  ) {
    ["A.8.24", "A.5.28", "A.5.31", "A.5.35"].forEach((c) => codes.add(c));
  }

  // Filtrar solo códigos existentes en el catálogo cargado
  if (allControls.length > 0) {
    const valid = new Set(allControls.map((c) => c.code));
    return Array.from(codes).filter((c) => valid.has(c));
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
  const [quickModal, setQuickModal] = useState(null);
  const [linksExpanded, setLinksExpanded] = useState(false);
  const [linkFilter, setLinkFilter] = useState("ALL");
  const [quickForm, setQuickForm] = useState({ title: "", description: "", severity: "High", probability: 4, impact: 4, category: "Technological" });
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  const handleQuickSubmit = async (e) => {
    e.preventDefault();
    if (!quickModal) return;
    setQuickSubmitting(true);
    try {
      const isRisk = quickModal.type === "risk";
      const endpoint = isRisk ? "/api/risks" : "/api/incidents";
      const payload = isRisk
        ? {
            code: `RISK-ISO-${Date.now().toString().slice(-3)}`,
            name: quickForm.title,
            description: `[Origen ISO ${quickModal.controlCode}] ${quickForm.description}`,
            category: quickForm.category,
            probability: Number(quickForm.probability),
            impact: Number(quickForm.impact),
            status: "Active"
          }
        : {
            code: `INC-ISO-${Date.now().toString().slice(-3)}`,
            title: quickForm.title,
            description: `[Brecha ISO ${quickModal.controlCode}] ${quickForm.description}`,
            incident_date: new Date().toISOString().slice(0, 10),
            incident_type: "Security Breach",
            severity: quickForm.severity,
            status: "Open"
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("No se pudo guardar el registro");
      alert(isRisk ? "✅ Riesgo creado desde ISO 27001" : "✅ Incidente reportado desde ISO 27001");
      setQuickModal(null);
      window.location.reload();
    } catch (err) {
      alert("❌ " + err.message);
    } finally {
      setQuickSubmitting(false);
    }
  };

  const [selectedISOCode, setSelectedISOCode] = useState("");
  const [treatmentStatus, setTreatmentStatus] = useState("Planned");
  const [notes, setNotes] = useState("");
  const [editingISOCode, setEditingISOCode] = useState(null);
  const [autoLinking, setAutoLinking] = useState(false);
  const [profileUsers, setProfileUsers] = useState([]);
  const [selectedUserCode, setSelectedUserCode] = useState("");
  const [activeProfile, setActiveProfile] = useState(null);

  useEffect(() => {
    let active = true;
    getSemanticUsers()
      .then((res) => {
        if (!active) return;
        const list = res?.users ?? [];
        setProfileUsers(list);
        if (list.length > 0) setSelectedUserCode(list[0].userCode);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedUserCode) return;
    let active = true;
    getUserProfile(selectedUserCode)
      .then((p) => { if (active) setActiveProfile(p); })
      .catch(() => {});
    return () => { active = false; };
  }, [selectedUserCode]);

  const isReadOnlyProfile = useMemo(() => {
    const role = (activeProfile?.role || "").toLowerCase();
    return role.includes("viewer") || role.includes("lector") || role.includes("guest");
  }, [activeProfile]);

  const profileInterests = useMemo(() => {
    return (activeProfile?.interests || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [activeProfile]);

  const profileSignature = activeProfile
    ? ` [${activeProfile.name} · ${activeProfile.role || "SST"}]`
    : "";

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
    () => new Set(getRecommendedISOCodes(selectedRisk, profileInterests, isoControls)),
    [selectedRisk, profileInterests, isoControls]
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
      notes: `${notes.trim() || "Asociado desde gestión ISO 27001"}${profileSignature}`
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
      notes: `Asignado por recomendación inteligente para ${selectedRisk.code}${profileSignature}`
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
          notes: `Mapeo automático por Agente Inteligente (${selectedRisk.category || "General"})${profileSignature}`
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
      notes: `${notes.trim() || "Asociado desde gestión ISO 27001"}${profileSignature}`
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
              {[...risks]
                .sort((a, b) => {
                  const matchA = profileInterests.includes(a.category) ? 1 : 0;
                  const matchB = profileInterests.includes(b.category) ? 1 : 0;
                  return matchB - matchA;
                })
                .map((risk) => {
                  const isProfileMatch = profileInterests.includes(risk.category);
                  return (
                    <option key={risk.code} value={risk.code}>
                      {isProfileMatch ? "★ " : ""}{risk.code} — {risk.name}
                    </option>
                  );
                })}
            </select>

            {selectedRisk && pendingRecommended.length > 0 && (
              <button
                type="button"
                className="primary-button"
                disabled={autoLinking || riskISOSaving || isReadOnlyProfile}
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

      {/* Barra de Contexto por Perfil Semántico */}
      <div
        className="panel"
        style={{
          marginBottom: "18px",
          padding: "12px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          borderLeft: "4px solid #2563eb"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "12px", fontWeight: 700, textTransform: "uppercase", color: "#60a5fa" }}>
            Perfil Activo:
          </span>
          <select
            value={selectedUserCode}
            onChange={(e) => setSelectedUserCode(e.target.value)}
            style={{
              padding: "6px 10px",
              borderRadius: "6px",
              border: "1px solid rgba(148,163,184,0.35)",
              fontWeight: 600
            }}
          >
            {profileUsers.map((u) => (
              <option key={u.userCode} value={u.userCode}>
                {u.userCode} · {u.name} ({u.role})
              </option>
            ))}
          </select>

          {activeProfile && (
            <span style={{ fontSize: "13px", opacity: 0.9 }}>
              Área: <strong>{activeProfile.areaName || "General"}</strong> · Intereses:{" "}
              <strong>{activeProfile.interests || "Todos"}</strong>
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              fontSize: "12px",
              padding: "4px 10px",
              borderRadius: "999px",
              fontWeight: 600,
              background: isReadOnlyProfile ? "rgba(239,68,68,0.15)" : "rgba(16,185,129,0.15)",
              color: isReadOnlyProfile ? "#ef4444" : "#10b981"
            }}
          >
            {isReadOnlyProfile ? "🔒 Solo lectura" : "✓ Permisos de Registro y Edición"}
          </span>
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
                        className={linkedInfo ? "selected-row" : ""}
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
                              disabled={isoSaving === control.code || isReadOnlyProfile}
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
                disabled={autoLinking || riskISOSaving || isReadOnlyProfile}
                onClick={handleAutoLinkRecommended}
                style={{ width: "100%" }}
              >
                {autoLinking
                  ? "Aplicando..."
                  : `Vincular ${pendingRecommended.length} controles recomendados`}
              </button>
            </div>
          )}

          <div className="linked-controls" style={{ marginTop: "1rem" }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem",
              padding: "0.65rem 0.85rem", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                <h3 style={{ margin: 0, fontSize: "0.95rem" }}>
                  Linked controls ({riskISOControls.length})
                </h3>
                <span style={{ fontSize: "0.75rem", color: "#15803d", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px", fontWeight: 600 }}>
                  {riskISOControls.filter(c => c.treatment_status === "Implemented").length} Implemented
                </span>
                <span style={{ fontSize: "0.75rem", color: "#1d4ed8", background: "#dbeafe", padding: "2px 8px", borderRadius: "999px", fontWeight: 600 }}>
                  {riskISOControls.filter(c => c.treatment_status === "In Progress").length} In Progress
                </span>
                <span style={{ fontSize: "0.75rem", color: "#b45309", background: "#fef3c7", padding: "2px 8px", borderRadius: "999px", fontWeight: 600 }}>
                  {riskISOControls.filter(c => !c.treatment_status || c.treatment_status === "Planned").length} Planned
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                {linksExpanded && (
                  <select
                    value={linkFilter}
                    onChange={(e) => setLinkFilter(e.target.value)}
                    style={{ padding: "0.3rem 0.5rem", fontSize: "0.8rem", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                  >
                    <option value="ALL">Todos ({riskISOControls.length})</option>
                    <option value="Planned">Planned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Implemented">Implemented</option>
                  </select>
                )}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setLinksExpanded(!linksExpanded)}
                  style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                >
                  {linksExpanded ? "▲ Ocultar lista" : "▼ Ver controles vinculados"}
                </button>
              </div>
            </div>

            {linksExpanded && (
              riskISOLoading ? (
                <div className="empty-state">Loading relationships...</div>
              ) : riskISOControls.length === 0 ? (
                <div className="empty-state">No ISO controls linked to this risk.</div>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
                  gap: "0.6rem",
                  maxHeight: "360px",
                  overflowY: "auto",
                  paddingRight: "4px"
                }}>
                  {riskISOControls
                    .filter((c) => linkFilter === "ALL" || (c.treatment_status || "Planned") === linkFilter)
                    .map((control) => {
                      const status = control.treatment_status || "Planned";
                      const badgeBg = status === "Implemented" ? "#dcfce7" : status === "In Progress" ? "#dbeafe" : "#fef3c7";
                      const badgeColor = status === "Implemented" ? "#166534" : status === "In Progress" ? "#1e40af" : "#92400e";
                      return (
                        <div
                          key={control.code}
                          style={{
                            border: "1px solid #e2e8f0",
                            borderRadius: "8px",
                            padding: "0.6rem 0.75rem",
                            background: "#ffffff",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            gap: "0.4rem"
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                              <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>{control.code}</strong>
                              <span style={{ fontSize: "0.7rem", padding: "1px 7px", borderRadius: "999px", background: badgeBg, color: badgeColor, fontWeight: 600 }}>
                                {status}
                              </span>
                            </div>
                            <div style={{ fontSize: "0.82rem", fontWeight: 500, color: "#334155", marginTop: "2px" }}>
                              {control.name}
                            </div>
                            {control.notes && (
                              <div
                                title={control.notes}
                                style={{
                                  fontSize: "0.74rem",
                                  color: "#64748b",
                                  marginTop: "3px",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis"
                                }}
                              >
                                {control.notes}
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.4rem", borderTop: "1px solid #f1f5f9", paddingTop: "0.35rem" }}>
                            <button
                              type="button"
                              className="secondary-button"
                              style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
                              disabled={riskISOSaving || isReadOnlyProfile}
                              onClick={() => handleEditLink(control)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="danger-button"
                              style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
                              disabled={riskISOSaving || isReadOnlyProfile}
                              onClick={() => handleRemoveLink(control.code)}
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )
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
                disabled={riskISOSaving || isReadOnlyProfile}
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
                disabled={riskISOSaving || isReadOnlyProfile}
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
                  disabled={riskISOSaving || isReadOnlyProfile}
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
          <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
            <div>
              <h2>Statement of Applicability (SoA — ISO/IEC 27001:2022)</h2>
              <p>
                {selectedRisk
                  ? `Aplicabilidad, implementación, efectividad y justificación (priorizando controles de ${selectedRisk.code})`
                  : "Aplicabilidad, implementación, efectividad y justificación de los controles ISO/IEC 27001:2022"}
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                const headers = ["Control", "Nombre", "Categoria", "Aplicable", "Implementacion", "Efectividad", "Evidencia", "Justificacion"];
                const rows = sortedSoAControls.map((c) => [
                  c.code,
                  `"${(c.name || "").replace(/"/g, '""')}"`,
                  c.category || "",
                  c.applicable !== false ? "Si" : "No",
                  c.implementation_status || "Not Implemented",
                  `${Number(c.effectiveness || 0)}%`,
                  c.evidence_required ? "Requerida" : "No requerida",
                  `"${(c.justification || (linkedMap.has(c.code) && selectedRisk ? `Mitigación requerida para ${selectedRisk.code}` : "Control aplicable al SGSI")).replace(/"/g, '""')}"`
                ]);
                const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `SoA_ISO27001_${selectedRisk ? selectedRisk.code : "General"}_${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              ⬇ Exportar SoA (CSV)
            </button>
            <button
              type="button"
              style={{ padding: "0.5rem 0.9rem", borderRadius: "8px", border: "1px solid #2563eb", background: "#eff6ff", color: "#1d4ed8", fontWeight: 600, cursor: "pointer" }}
              onClick={() => {
                setQuickForm({ title: "", description: "", severity: "High", probability: 4, impact: 4, category: "Technological" });
                setQuickModal({ type: "risk", controlCode: "ISO-27001" });
              }}
            >
              + Nuevo Riesgo desde ISO
            </button>
            <button
              type="button"
              style={{ padding: "0.5rem 0.9rem", borderRadius: "8px", border: "1px solid #dc2626", background: "#fef2f2", color: "#b91c1c", fontWeight: 600, cursor: "pointer" }}
              onClick={() => {
                setQuickForm({ title: "", description: "", severity: "High", probability: 4, impact: 4, category: "Technological" });
                setQuickModal({ type: "incident", controlCode: "ISO-27001" });
              }}
            >
              + Reportar Incidente ISO
            </button>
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
                        <th>Justificación (Cláusula 6.1.3 d)</th>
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
                            className={isLinked ? "selected-row" : ""}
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
                                  disabled={isoSaving === control.code || isReadOnlyProfile}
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
                                disabled={isoSaving === control.code || isReadOnlyProfile}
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
                                disabled={isoSaving === control.code || isReadOnlyProfile}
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
                                  disabled={isoSaving === control.code || isReadOnlyProfile}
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
                            <td style={{ minWidth: "220px" }}>
                              <input
                                key={`${control.code}-${selectedRisk?.code || "none"}-${isLinked ? "L" : isRecommended ? "R" : "G"}-${control.justification || ""}`}
                                type="text"
                                defaultValue={
                                  control.justification ||
                                  (control.applicable === false
                                    ? "Excluido por alcance organizacional"
                                    : isLinked && selectedRisk
                                    ? `Mitiga ${selectedRisk.code} (${selectedRisk.name})`
                                    : isRecommended && selectedRisk
                                    ? `Sugerido para ${selectedRisk.code} (${selectedRisk.name})`
                                    : "Aplica al SGSI organizacional")
                                }
                                placeholder="Justificación de aplicabilidad..."
                                disabled={isoSaving === control.code || isReadOnlyProfile}
                                onBlur={(e) => {
                                  const val = e.target.value.trim();
                                  if (val && val !== control.justification) {
                                    saveISOControl(control.code, { justification: val });
                                  }
                                }}
                                style={{
                                  width: "100%",
                                  padding: "0.35rem 0.5rem",
                                  fontSize: "0.8rem",
                                  borderRadius: "6px",
                                  border: "1px solid #cbd5e1"
                                }}
                              />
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
    
      {quickModal && (
        <div style={{
          position: "fixed", inset: 0, backgroundColor: "rgba(15, 23, 42, 0.65)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem"
        }}>
          <div style={{
            background: "#fff", borderRadius: "12px", padding: "1.5rem", width: "100%", maxWidth: "500px",
            boxShadow: "0 20px 25px -5px rgba(0,0,0,0.25)"
          }}>
            <h3 style={{ marginTop: 0 }}>
              {quickModal.type === "risk" ? "⚠ Crear Riesgo desde ISO 27001" : "◉ Reportar Incidente por Brecha ISO"}
            </h3>
            <form onSubmit={handleQuickSubmit} style={{ display: "grid", gap: "0.85rem" }}>
              <div>
                <label>{quickModal.type === "risk" ? "Nombre del Riesgo" : "Título del Incidente"}</label>
                <input type="text" required value={quickForm.title} onChange={(e) => setQuickForm({ ...quickForm, title: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
              </div>
              {quickModal.type === "risk" ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
                  <div>
                    <label>Categoría</label>
                    <select value={quickForm.category} onChange={(e) => setQuickForm({ ...quickForm, category: e.target.value })}>
                      <option value="Technological">Technological</option>
                      <option value="Organizational">Organizational</option>
                      <option value="Physical">Physical</option>
                    </select>
                  </div>
                  <div>
                    <label>Prob. (1-5)</label>
                    <input type="number" min="1" max="5" value={quickForm.probability} onChange={(e) => setQuickForm({ ...quickForm, probability: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
                  </div>
                  <div>
                    <label>Impacto (1-5)</label>
                    <input type="number" min="1" max="5" value={quickForm.impact} onChange={(e) => setQuickForm({ ...quickForm, impact: e.target.value })} style={{ width: "100%", padding: "0.45rem", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
                  </div>
                </div>
              ) : (
                <div>
                  <label>Severidad</label>
                  <select value={quickForm.severity} onChange={(e) => setQuickForm({ ...quickForm, severity: e.target.value })}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              )}
              <div>
                <label>Descripción / Hallazgo ISO</label>
                <textarea rows="3" required value={quickForm.description} onChange={(e) => setQuickForm({ ...quickForm, description: e.target.value })} style={{ width: "100%", padding: "0.5rem", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                <button type="button" onClick={() => setQuickModal(null)} style={{ padding: "0.5rem 1rem", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff" }}>Cancelar</button>
                <button type="submit" className="btn-primary" disabled={quickSubmitting}>{quickSubmitting ? "Guardando..." : "Guardar"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
      )}
    </section>
  );
}
