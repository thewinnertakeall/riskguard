import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const box = { border: "1px solid #3a4256", borderRadius: 8, padding: 16, marginBottom: 16 };

function Table({ data }) {
  if (!data) return null;
  return (
    <div style={{ overflowX: "auto" }}>
      <p>{data.count} filas</p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{data.vars.map(v => <th key={v} style={{ textAlign: "left" }}>{v}</th>)}</tr></thead>
        <tbody>{data.rows.map((r, i) => (
          <tr key={i}>{data.vars.map(v => <td key={v}>{String(r[v] ?? "")}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default function SparqlExplorerView() {
  const [queries, setQueries] = useState([]);
  const [sel, setSel] = useState("q1");
  const [param, setParam] = useState("");
  const [custom, setCustom] = useState("SELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 10");
  const [result, setResult] = useState(null);
  const [rep, setRep] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API}/semantic/sparql/queries`).then(r => r.json()).then(setQueries).catch(e => setError(String(e)));
    fetch(`${API}/semantic/reasoning/report`).then(r => r.json()).then(setRep).catch(() => {});
  }, []);

  const current = queries.find(q => q.id === sel);

  async function run(body) {
    setError(""); setResult(null);
    const r = await fetch(`${API}/semantic/sparql/run`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok) setError(j.detail || "Error"); else setResult(j);
  }

  return (
    <div>
      <h2>SPARQL Explorer (RF-10)</h2>
      <div style={box}>
        <select value={sel} onChange={e => setSel(e.target.value)}>
          {queries.map(q => <option key={q.id} value={q.id}>{q.id.toUpperCase()} — {q.title}</option>)}
        </select>{" "}
        {current?.params.includes("process") && (
          <input placeholder="proceso (contiene...)" value={param} onChange={e => setParam(e.target.value)} />
        )}{" "}
        <button onClick={() => run({ query_id: sel, params: { process: param } })}>Ejecutar</button>
        {current && <pre style={{ whiteSpace: "pre-wrap" }}>{current.query}</pre>}
      </div>
      <div style={box}>
        <textarea rows={4} style={{ width: "100%" }} value={custom} onChange={e => setCustom(e.target.value)} />
        <button onClick={() => run({ query: custom })}>Ejecutar consulta libre (solo lectura)</button>
      </div>
      {error && <p style={{ color: "tomato" }}>{error}</p>}
      <Table data={result} />
      {rep && (
        <div style={box}>
          <h3>Razonamiento OWL</h3>
          <p>{rep.inferred_triples} triples inferidos</p>
          {Object.entries(rep.classes).map(([c, codes]) => <p key={c}><b>{c}</b>: {codes.join(", ") || "—"}</p>)}
          <p><b>Inconsistencias (nivel guardado vs inferido):</b>{" "}
            {rep.mismatches.length ? rep.mismatches.map(m => `${m.code}: ${m.stored_level} → ${m.inferred_level}`).join("; ") : "ninguna"}</p>
        </div>
      )}
    </div>
  );
}
