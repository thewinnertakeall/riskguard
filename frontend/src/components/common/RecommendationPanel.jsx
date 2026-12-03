import { useEffect, useState } from "react";
import {
  getSemanticOverview,
  getSemanticUsers,
  getUserProfile,
  getRecommendations,
} from "../../api";
import UserAdminBar from "./UserAdminBar";

const LEVEL_BADGE = {
  Critical: { bg: "#fef2f2", color: "#dc2626", border: "#fecaca" },
  High: { bg: "#fff7ed", color: "#ea580c", border: "#fed7aa" },
  Medium: { bg: "#fefce8", color: "#ca8a04", border: "#fef08a" },
  Low: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
};

const CATEGORY_BADGE = {
  Technological: { bg: "#eff6ff", color: "#1d4ed8" },
  Natural: { bg: "#ecfdf5", color: "#047857" },
  Social: { bg: "#f5f3ff", color: "#6d28d9" },
};

function getInitials(name = "") {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join("") || "U"
  );
}

export default function RecommendationPanel() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState("");
  const [profile, setProfile] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getSemanticOverview(), getSemanticUsers()])
      .then(([ov, us]) => {
        if (!active) return;
        const list = us?.users ?? [];
        setOverview(ov);
        setUsers(list);
        setSelected((prev) =>
          list.some((u) => u.userCode === prev) ? prev : list[0]?.userCode ?? ""
        );
      })
      .catch(() => active && setError("RDF user dataset unavailable"));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    Promise.all([getUserProfile(selected), getRecommendations(selected, 5)])
      .then(([p, r]) => {
        if (!active) return;
        setProfile(p);
        setItems(r?.recommendations ?? []);
        setError(null);
      })
      .catch(() => active && setError("Could not load recommendations"));
    return () => {
      active = false;
    };
  }, [selected, reloadKey]);

  const handleChanged = (code) => {
    if (code) setSelected(code);
    setReloadKey((k) => k + 1);
  };

  const interestList = (profile?.interests || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="panel">
      <div
        className="panel-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div>
          <h2>Perfil y Recomendación Semántica</h2>
          <p>
            Recomendación personalizada de riesgos mediante SPARQL sobre{" "}
            <code>riskguard.ttl</code> y <code>riskguard_users.ttl</code>
          </p>
        </div>

        <UserAdminBar users={users} selected={selected} onChanged={handleChanged} />
      </div>

      {error && (
        <p role="alert" style={{ color: "#dc2626", marginBottom: "1rem" }}>
          {error}
        </p>
      )}

      <div
        style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          padding: "1.1rem 1.25rem",
          marginBottom: "1.5rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
            paddingBottom: "0.9rem",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <span
            style={{
              fontSize: "0.82rem",
              fontWeight: 600,
              color: "#475569",
              textTransform: "uppercase",
            }}
          >
            Perfil Activo en Sesión
          </span>

          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            style={{
              padding: "0.5rem 0.85rem",
              borderRadius: 8,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              fontWeight: 600,
              color: "#0f172a",
              minWidth: 270,
            }}
          >
            {users.map((u) => (
              <option key={u.userCode} value={u.userCode}>
                {u.userCode} · {u.name} ({u.role})
              </option>
            ))}
          </select>
        </div>

        {profile && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "1rem",
              marginTop: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.9rem" }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "1rem",
                }}
              >
                {getInitials(profile.name)}
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "1.05rem", color: "#0f172a" }}>{profile.name}</strong>
                  <span
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      padding: "0.18rem 0.6rem",
                      borderRadius: 999,
                      background: "#e0e7ff",
                      color: "#3730a3",
                    }}
                  >
                    {profile.role ?? "—"}
                  </span>
                </div>

                <div style={{ fontSize: "0.86rem", color: "#475569", marginTop: 4 }}>
                  <span>
                    <strong>Área:</strong> {profile.areaName ?? "—"}
                  </span>
                  <span style={{ margin: "0 8px", color: "#cbd5e1" }}>•</span>
                  <span>
                    <strong>Proceso:</strong> {profile.processName ?? "—"}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.8rem", color: "#64748b", marginRight: 4 }}>
                Intereses:
              </span>
              {interestList.length > 0 ? (
                interestList.map((interest) => {
                  const style = CATEGORY_BADGE[interest] || { bg: "#e2e8f0", color: "#334155" };
                  return (
                    <span
                      key={interest}
                      style={{
                        padding: "0.25rem 0.65rem",
                        borderRadius: 999,
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        background: style.bg,
                        color: style.color,
                      }}
                    >
                      {interest}
                    </span>
                  );
                })
              ) : (
                <span style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Ninguno</span>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "0.75rem",
        }}
      >
        <h3 style={{ margin: 0 }}>Riesgos Recomendados ({items.length})</h3>
        {overview && (
          <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
            {overview.risks} riesgos indexados · {overview.users} perfiles activos
          </span>
        )}
      </div>

      <div className="risk-table-wrapper">
        <table className="risk-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Riesgo</th>
              <th>Categoría</th>
              <th>Nivel</th>
              <th>Puntuación</th>
              <th>Afinidad</th>
              <th>Justificación Semántica (SPARQL / OWL)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => {
              const lvl = LEVEL_BADGE[r.riskLevel] || {
                bg: "#f1f5f9",
                color: "#334155",
                border: "#e2e8f0",
              };
              const cat = CATEGORY_BADGE[r.category] || { bg: "#f1f5f9", color: "#334155" };
              const reasonsList = String(r.reasons || "")
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean);

              return (
                <tr key={r.riskCode}>
                  <td>
                    <strong style={{ color: "#1e293b" }}>{r.riskCode}</strong>
                  </td>
                  <td style={{ fontWeight: 500 }}>{r.riskName}</td>
                  <td>
                    <span
                      style={{
                        padding: "0.22rem 0.6rem",
                        borderRadius: 6,
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        background: cat.bg,
                        color: cat.color,
                      }}
                    >
                      {r.category}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{
                        padding: "0.22rem 0.65rem",
                        borderRadius: 999,
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        background: lvl.bg,
                        color: lvl.color,
                        border: `1px solid ${lvl.border}`,
                      }}
                    >
                      {r.riskLevel}
                    </span>
                  </td>
                  <td>
                    <strong>{r.riskScore}</strong>
                    <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>/25</span>
                  </td>
                  <td>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        minWidth: 28,
                        height: 24,
                        padding: "0 8px",
                        borderRadius: 999,
                        background: "#eff6ff",
                        color: "#1d4ed8",
                        fontWeight: 700,
                        fontSize: "0.82rem",
                      }}
                    >
                      +{r.matchScore}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {reasonsList.map((reason, idx) => (
                        <span
                          key={idx}
                          style={{
                            padding: "0.18rem 0.55rem",
                            borderRadius: 6,
                            fontSize: "0.76rem",
                            background: "#f1f5f9",
                            color: "#334155",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: "1.5rem", color: "#64748b" }}>
                  No hay recomendaciones registradas para este perfil.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.9rem" }}>
        Fuente: Grafos RDF consultados mediante SPARQL (<code>riskguard.ttl</code> + <code>riskguard_users.ttl</code>) e inferencia OWL.
      </p>
    </div>
  );
}
