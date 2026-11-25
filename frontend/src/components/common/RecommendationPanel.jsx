import { useEffect, useState } from "react";
import {
  getSemanticOverview,
  getSemanticUsers,
  getUserProfile,
  getRecommendations,
} from "../../api";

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

  useEffect(() => {
    let active = true;
    Promise.all([getSemanticOverview(), getSemanticUsers()])
      .then(([ov, us]) => {
        if (!active) return;
        const list = us?.users ?? [];
        setOverview(ov);
        setUsers(list);
        if (list.length > 0) setSelected(list[0].userCode);
      })
      .catch(() => active && setError("RDF user dataset unavailable"));
    return () => {
      active = false;
    };
  }, []);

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
  }, [selected]);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>RDF Data Storage</h2>
          <p>User profiles, content and SPARQL recommendation</p>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}

      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
        }}
      >
        <div style={block}>
          <h3>1. RDF datasets</h3>
          {overview?.datasets?.map((d) => (
            <div key={d.name} style={{ marginBottom: 6 }}>
              <strong>{d.name}:</strong> {d.triples} triples
              <br />
              <code>{d.file}</code>
            </div>
          ))}
          <div>
            {overview?.users ?? "—"} sample users · {overview?.risks ?? "—"} risks
          </div>
          <div style={{ fontSize: "0.8rem", opacity: 0.8 }}>
            Stored with RDFLib · Turtle (SHA-256 verificado)
          </div>
        </div>

        <div style={block}>
          <h3>2. RDF data model</h3>
          <div>
            <code>rg:User</code> → role, worksInArea, responsibleFor,
            interestedInCategory, hasViewed
          </div>
          <div style={{ marginTop: 6 }}>
            <code>rg:Content</code> ⊃ <code>rg:Risk</code>,{" "}
            <code>rg:Control</code>, <code>rg:Incident</code>
          </div>
        </div>

        <div style={block}>
          <h3>3. SPARQL queries</h3>
          {overview?.queries?.map((q) => (
            <details key={q.file}>
              <summary>
                <code>{q.file}</code>
              </summary>
              <pre style={{ overflowX: "auto", fontSize: "0.75rem" }}>
                {q.sparql}
              </pre>
            </details>
          ))}
        </div>
      </div>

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
