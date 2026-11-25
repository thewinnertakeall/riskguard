import { useEffect, useState } from "react";
import {
  getSemanticOverview,
  getSemanticUsers,
  getUserProfile,
  getRecommendations,
} from "../../api";
import UserAdminBar from "./UserAdminBar";

const block = {
  border: "1px solid rgba(128,128,128,0.3)",
  borderRadius: 8,
  padding: "12px 14px",
};
const cell = {
  padding: "6px 10px",
  textAlign: "left",
  borderBottom: "1px solid rgba(128,128,128,0.25)",
};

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
        setSelected((prev) => (list.some((u) => u.userCode === prev) ? prev : (list[0]?.userCode ?? "")));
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

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Perfil y recomendación</h2>
          <p>Recomendación de riesgos por perfil de usuario (SPARQL sobre RDF)</p>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}

      <UserAdminBar users={users} selected={selected} onChanged={handleChanged} />

      <h3 style={{ marginTop: 18 }}>Recommendation by user profile</h3>

      <label>
        User:{" "}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {users.map((u) => (
            <option key={u.userCode} value={u.userCode}>
              {u.userCode} · {u.name} ({u.role})
            </option>
          ))}
        </select>
      </label>

      {profile && (
        <p style={{ fontSize: "0.9rem" }}>
          <strong>{profile.name}</strong> · {profile.role ?? "—"} · Area:{" "}
          {profile.areaName ?? "—"} · Process: {profile.processName ?? "—"} ·
          Interests: {profile.interests || "—"}
        </p>
      )}

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={cell}>Code</th>
              <th style={cell}>Risk</th>
              <th style={cell}>Category</th>
              <th style={cell}>Level</th>
              <th style={cell}>Score</th>
              <th style={cell}>Match</th>
              <th style={cell}>Why</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.riskCode}>
                <td style={cell}>{r.riskCode}</td>
                <td style={cell}>{r.riskName}</td>
                <td style={cell}>{r.category}</td>
                <td style={cell}>{r.riskLevel}</td>
                <td style={cell}>{r.riskScore}</td>
                <td style={cell}>{r.matchScore}</td>
                <td style={cell}>{r.reasons}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td style={cell} colSpan={7}>
                  No recommendations for this profile.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p style={{ fontSize: "0.8rem", opacity: 0.8 }}>
        Source: RDF datasets queried with SPARQL (content + user profiles).
      </p>
    </div>
  );
}
