import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import SystemStatusPanel from "../components/common/SystemStatusPanel";
import RecommendationPanel from "../components/common/RecommendationPanel";

const TABS = [
  { id: "graph", label: "Grafo Visual (RDF/OWL)" },
  { id: "profile", label: "Recomendación por perfil" },
];

const FLOW = ["SQL", "RDF", "OWL", "SPARQL", "Reasoning", "Multi-Agent"];

const TYPE_COLORS = {
  CriticalRisk: "#ef4444",
  HighRisk: "#f97316",
  MediumRisk: "#eab308",
  LowRisk: "#38bdf8",
  Risk: "#f43f5e",
  PreventiveControl: "#10b981",
  DetectiveControl: "#14b8a6",
  CorrectiveControl: "#06b6d4",
  Control: "#22c55e",
  RootCause: "#d97706",
  ImmediateCause: "#f59e0b",
  ContributingFactor: "#fbbf24",
  Cause: "#f59e0b",
  Incident: "#a855f7",
  Process: "#3b82f6",
  Area: "#6366f1",
  Location: "#64748b",
};

const PRESET_QUERIES = [
  {
    id: "c1",
    category: "1. Priorización y Severidad (Analista SST / Gerencia)",
    title: "C1 · Inventario de Riesgos (Ordenados por Score)",
    sparql: `SELECT ?code ?name ?score ?level
WHERE {
  ?risk a rg:Risk ;
        rg:code ?code ;
        rg:name ?name ;
        rg:riskScore ?score ;
        rg:riskLevel ?level .
}
ORDER BY DESC(?score)`,
  },
  {
    id: "c2",
    category: "1. Priorización y Severidad (Analista SST / Gerencia)",
    title: "C2 · Riesgos Críticos (Clase Inferida OWL)",
    sparql: `SELECT ?code ?name ?score ?level
WHERE {
  ?risk a rg:Risk ;
        rg:code ?code ;
        rg:name ?name ;
        rg:riskScore ?score ;
        rg:riskLevel ?level .
  FILTER(?level = "Critical")
}
ORDER BY DESC(?score)`,
  },
  {
    id: "c3",
    category: "2. Trazabilidad y Procesos (Supervisores)",
    title: "C3 · Relaciones Completas (Causa, Control e Incidente)",
    sparql: `SELECT ?code ?riskName ?causeName ?controlName ?incidentTitle
WHERE {
  ?risk a rg:Risk ;
        rg:code ?code ;
        rg:name ?riskName .
  OPTIONAL { ?risk rg:hasCause ?cause . ?cause rg:name ?causeName . }
  OPTIONAL { ?risk rg:hasControl ?control . ?control rg:name ?controlName . }
  OPTIONAL { ?risk rg:hasIncident ?incident . ?incident rg:title ?incidentTitle . }
}
ORDER BY ?code`,
  },
  {
    id: "c5",
    category: "2. Trazabilidad y Procesos (Supervisores)",
    title: "C5 · Riesgos Asociados por Proceso / Área",
    sparql: `SELECT ?code ?name ?level ?category
WHERE {
  ?risk a rg:Risk ;
        rg:code ?code ;
        rg:name ?name ;
        rg:riskLevel ?level .
  OPTIONAL { ?risk rg:category ?category . }
}
ORDER BY ?category DESC(?level)`,
  },
  {
    id: "c4",
    category: "3. Auditoría y Brechas de Control (Auditores)",
    title: "C4 · Riesgos Sin Control Asociado (Brechas)",
    sparql: `SELECT ?code ?name ?score ?level
WHERE {
  ?risk a rg:Risk ;
        rg:code ?code ;
        rg:name ?name ;
        rg:riskScore ?score ;
        rg:riskLevel ?level .
  FILTER NOT EXISTS { ?risk rg:hasControl ?control }
}
ORDER BY DESC(?score)`,
  },
  {
    id: "c6",
    category: "3. Auditoría y Brechas de Control (Auditores)",
    title: "C6 · Causas Transversales (Frecuencia en Riesgos)",
    sparql: `SELECT ?causeName (COUNT(DISTINCT ?risk) AS ?totalRiesgos)
WHERE {
  ?risk a rg:Risk ;
        rg:hasCause ?cause .
  ?cause rg:name ?causeName .
}
GROUP BY ?causeName
ORDER BY DESC(?totalRiesgos)`,
  },
  {
    id: "c7",
    category: "3. Auditoría y Brechas de Control (Auditores)",
    title: "C7 · Controles en Riesgos Críticos e ISO 27001",
    sparql: `SELECT ?riskCode ?riskName ?controlCode ?controlName ?effectiveness
WHERE {
  ?risk a rg:Risk ;
        rg:code ?riskCode ;
        rg:name ?riskName ;
        rg:hasControl ?control .
  ?control rg:code ?controlCode ;
           rg:name ?controlName ;
           rg:effectiveness ?effectiveness .
}
ORDER BY ASC(?effectiveness)`,
  },
];

function classifyFilterGroup(type = "") {
  if (type.includes("Risk")) return "risk";
  if (type.includes("Control")) return "control";
  if (type.includes("Cause")) return "cause";
  if (type.includes("Incident")) return "incident";
  return "context";
}

function getNodeColor(node) {
  if (node.type === "Risk" || node.group === "Risk") {
    const lvl = (node.riskLevel || node.level || "").toLowerCase();
    if (lvl === "critical") return TYPE_COLORS.CriticalRisk;
    if (lvl === "high") return TYPE_COLORS.HighRisk;
    if (lvl === "medium") return TYPE_COLORS.MediumRisk;
    if (lvl === "low") return TYPE_COLORS.LowRisk;
  }
  return TYPE_COLORS[node.type] || TYPE_COLORS[node.group] || "#38bdf8";
}

export default function KnowledgeGraphView({
  semanticData,
  loading,
  error,
  onRefresh,
}) {
  const [tab, setTab] = useState("graph");
  const [graphData, setGraphData] = useState({
    nodes: [],
    edges: [],
    triples_count: 0,
  });
  const [graphLoading, setGraphLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Controles interactivos del Grafo Visual
  const [typeFilter, setTypeFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingNode, setDraggingNode] = useState(null);
  const [customPositions, setCustomPositions] = useState({});
  const svgRef = useRef(null);

  // Estado del motor SPARQL (RF-10)
  const [sparqlText, setSparqlText] = useState(PRESET_QUERIES[0].sparql);
  const [sparqlResults, setSparqlResults] = useState([]);
  const [sparqlCols, setSparqlCols] = useState([]);
  const [sparqlError, setSparqlError] = useState("");
  const [runningSparql, setRunningSparql] = useState(false);
  const [showRawSparql, setShowRawSparql] = useState(false);

  const loadGraphData = useCallback(async () => {
    setGraphLoading(true);
    try {
      const res = await fetch("/api/semantic/graph");
      if (res.ok) {
        const data = await res.json();
        const rawNodes = data.nodes || [];
        const rawEdges = data.edges || data.links || [];
        const normNodes = rawNodes.map((n) => ({
          ...n,
          id: String(n.id),
          label: n.label || n.name || n.title || n.code || String(n.id),
          type: n.type || n.group || n.category || "Entity",
        }));
        const normEdges = rawEdges.map((e) => ({
          ...e,
          source: String(typeof e.source === "object" ? e.source.id : e.source),
          target: String(typeof e.target === "object" ? e.target.id : e.target),
          label: e.label || e.predicate || e.relation || "",
        }));
        setGraphData({
          nodes: normNodes,
          edges: normEdges,
          triples_count:
            data.triples_count ??
            data.triples ??
            semanticData?.triples ??
            semanticData?.triples ??
            0,
        });
      }
    } catch {
      // Fallback silencioso
    } finally {
      setGraphLoading(false);
    }
  }, [semanticData?.triples, semanticData?.triples]);

  const runSparqlQuery = useCallback(
    async (queryOverride) => {
      const q = (queryOverride ?? sparqlText).trim();
      if (queryOverride) setSparqlText(queryOverride);
      if (!q) return;

      setRunningSparql(true);
      setSparqlError("");
      try {
        const prefixed = q.toUpperCase().includes("PREFIX ")
          ? q
          : `PREFIX rg: <http://riskguard.org/ontology#>\n${q}`;

        const res = await fetch("/api/semantic/sparql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: prefixed }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.detail || "Error ejecutando consulta SPARQL");
        }
        const rows = data.results || data.rows || [];
        setSparqlResults(rows);
        setSparqlCols(
          data.variables || (rows.length > 0 ? Object.keys(rows[0]) : [])
        );
      } catch (err) {
        setSparqlError(err.message || "Error en consulta semántica");
        setSparqlResults([]);
      } finally {
        setRunningSparql(false);
      }
    },
    [sparqlText]
  );

  useEffect(() => {
    loadGraphData();
    runSparqlQuery(PRESET_QUERIES[0].sparql);
  }, [loadGraphData]);

  const handleSyncRDF = async () => {
    setSyncing(true);
    try {
      await fetch("/api/semantic/sync", { method: "POST" });
      await loadGraphData();
      if (onRefresh) await onRefresh();
    } finally {
      setSyncing(false);
    }
  };

  // Filtrado de nodos y aristas del grafo
  const filteredNodes = useMemo(() => {
    return (graphData.nodes || []).filter((n) => {
      const grp = classifyFilterGroup(n.type || n.group || "");
      if (typeFilter !== "all" && grp !== typeFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${n.id} ${n.label || ""} ${n.code || ""} ${n.name || ""} ${n.type || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [graphData.nodes, typeFilter, searchTerm]);

  const filteredNodeIds = useMemo(
    () => new Set(filteredNodes.map((n) => n.id)),
    [filteredNodes]
  );

  const filteredEdges = useMemo(() => {
    return (graphData.edges || []).filter(
      (e) => filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target)
    );
  }, [graphData.edges, filteredNodeIds]);

  // Posicionamiento radial por capas semánticas (Riesgos al centro, Causas/Controles/Incidentes alrededor)
  const nodePositions = useMemo(() => {
    const pos = {};
    const cx = 460;
    const cy = 270;
    const groups = {
      risk: [],
      control: [],
      cause: [],
      incident: [],
      context: [],
    };
    filteredNodes.forEach((n) => {
      groups[classifyFilterGroup(n.type || n.group || "")].push(n);
    });

    const placeRing = (list, radius, startAngle = 0) => {
      if (!list.length) return;
      list.forEach((node, idx) => {
        if (customPositions[node.id]) {
          pos[node.id] = customPositions[node.id];
          return;
        }
        const angle = startAngle + (2 * Math.PI * idx) / list.length;
        pos[node.id] = {
          x: cx + radius * Math.cos(angle),
          y: cy + radius * Math.sin(angle),
        };
      });
    };

    placeRing(groups.risk, groups.risk.length === 1 ? 0 : 115, -Math.PI / 2);
    placeRing(groups.control, 215, 0);
    placeRing(groups.cause, 225, Math.PI / 6);
    placeRing(groups.incident, 235, Math.PI / 3);
    placeRing(groups.context, 250, Math.PI / 2);

    return pos;
  }, [filteredNodes, customPositions]);

  const selectedNode = useMemo(
    () => (graphData.nodes || []).find((n) => n.id === selectedNodeId) || null,
    [graphData.nodes, selectedNodeId]
  );

  const selectedNodeEdges = useMemo(() => {
    if (!selectedNode) return [];
    return (graphData.edges || []).filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );
  }, [graphData.edges, selectedNode]);

  const handleSvgMouseMove = (e) => {
    if (!draggingNode || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left - pan.x) / zoom;
    const y = (e.clientY - rect.top - pan.y) / zoom;
    setCustomPositions((prev) => ({
      ...prev,
      [draggingNode]: { x, y },
    }));
  };

  if (loading && !semanticData && !graphData.nodes.length) {
    return (
      <div className="panel">
        <p>Cargando conocimiento semántico RDF/OWL...</p>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {error && (
        <div
          className="panel"
          style={{
            borderColor: "rgba(239, 68, 68, 0.5)",
            background: "rgba(127, 29, 29, 0.25)",
          }}
        >
          <strong>Aviso de sincronización:</strong> {error}
        </div>
      )}

      {/* BARRA DE PESTAÑAS */}
      <div
        className="tabs"
        style={{
          display: "flex",
          gap: "0.65rem",
          flexWrap: "wrap",
          marginBottom: "0.25rem",
        }}
      >
        {TABS.map((t) => {
          const isActive = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                padding: "0.6rem 1.15rem",
                borderRadius: "10px",
                fontWeight: 600,
                fontSize: "0.9rem",
                cursor: "pointer",
                transition: "all 0.2s ease",
                border: isActive
                  ? "1px solid #2563eb"
                  : "1px solid #cbd5e1",
                background: isActive
                  ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                  : "#f1f5f9",
                color: isActive ? "#ffffff" : "#1e293b",
                boxShadow: isActive
                  ? "0 4px 12px rgba(37, 99, 235, 0.28)"
                  : "0 1px 2px rgba(15, 23, 42, 0.06)",
              }}
            >
              {t.id === "graph" ? "◈ " : "◎ "}
              {t.label}
            </button>
          );
        })}
      </div>

      {/* PESTAÑA 1: GRAFO VISUAL INTERACTIVO (RDF / OWL) */}
      {tab === "graph" && (
        <div className="panel">
          <div
            className="panel-header"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
            }}
          >
            <div>
              <h2>Interactive RDF / OWL Knowledge Graph</h2>
              <p>
                {filteredNodes.length} nodos · {filteredEdges.length} relaciones
                semánticas · {graphData.triples_count || semanticData?.triples || 0}{" "}
                triples RDF
              </p>
            </div>

            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              >
                − Zoom
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
              >
                + Zoom
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setCustomPositions({});
                }}
              >
                ⟲ Centrar
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={handleSyncRDF}
                disabled={syncing}
              >
                {syncing ? "Sincronizando..." : "⇄ Sync SQL → RDF"}
              </button>
            </div>
          </div>

          {/* FILTROS POR TIPO DE ENTIDAD Y BUSCADOR */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.6rem",
              marginBottom: "0.75rem",
            }}
          >
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              {[
                { id: "all", label: "Todos" },
                { id: "risk", label: "Risks (Riesgos)" },
                { id: "control", label: "Controls (Controles)" },
                { id: "cause", label: "Causes (Causas)" },
                { id: "incident", label: "Incidents (Incidentes)" },
                { id: "context", label: "Process / Area / Location" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={typeFilter === f.id ? "primary-button" : "secondary-button"}
                  style={{ fontSize: "0.8rem", padding: "0.35rem 0.65rem" }}
                  onClick={() => setTypeFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Buscar nodo (ej. RISK-001, ISO-A.8.5, Electrical...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                minWidth: "250px",
                padding: "0.42rem 0.7rem",
                borderRadius: "8px",
                border: "1px solid rgba(148, 163, 184, 0.3)",
              }}
            />
          </div>

          {/* LEYENDA DE CLASES ONTOLÓGICAS */}
          <div
            style={{
              display: "flex",
              gap: "0.9rem",
              flexWrap: "wrap",
              fontSize: "0.78rem",
              marginBottom: "0.75rem",
              opacity: 0.9,
            }}
          >
            {[
              { label: "CriticalRisk", color: TYPE_COLORS.CriticalRisk },
              { label: "HighRisk", color: TYPE_COLORS.HighRisk },
              { label: "Medium/LowRisk", color: TYPE_COLORS.MediumRisk },
              { label: "Control (OWL)", color: TYPE_COLORS.Control },
              { label: "Cause (OWL)", color: TYPE_COLORS.Cause },
              { label: "Incident", color: TYPE_COLORS.Incident },
              { label: "Process / Area", color: TYPE_COLORS.Process },
            ].map((item) => (
              <span
                key={item.label}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              >
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "999px",
                    background: item.color,
                    display: "inline-block",
                  }}
                />
                {item.label}
              </span>
            ))}
          </div>

          {/* LIENZO INTERACTIVO SVG + INSPECTOR DE TRIPLES */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 2.3fr) minmax(260px, 1fr)",
              gap: "0.9rem",
            }}
          >
            <div
              style={{
                borderRadius: "12px",
                border: "1px solid rgba(148, 163, 184, 0.25)",
                background: "radial-gradient(circle at center, #0f172a 0%, #020617 100%)",
                overflow: "hidden",
                position: "relative",
                minHeight: "500px",
              }}
            >
              {graphLoading ? (
                <p style={{ padding: "1.5rem" }}>Construyendo grafo RDF/OWL...</p>
              ) : (
                <svg
                  ref={svgRef}
                  viewBox="0 0 920 540"
                  style={{ width: "100%", height: "520px", cursor: draggingNode ? "grabbing" : "grab" }}
                  onMouseMove={handleSvgMouseMove}
                  onMouseUp={() => setDraggingNode(null)}
                  onMouseLeave={() => setDraggingNode(null)}
                >
                  <defs>
                    <marker
                      id="arrow"
                      viewBox="0 0 10 10"
                      refX="24"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
                    </marker>
                  </defs>

                  <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                    {/* ARISTAS SEMÁNTICAS */}
                    {filteredEdges.map((edge, idx) => {
                      const s = nodePositions[edge.source];
                      const t = nodePositions[edge.target];
                      if (!s || !t) return null;
                      const mx = (s.x + t.x) / 2;
                      const my = (s.y + t.y) / 2;
                      const isHighlighted =
                        selectedNodeId &&
                        (edge.source === selectedNodeId || edge.target === selectedNodeId);
                      return (
                        <g key={`${edge.source}-${edge.target}-${idx}`}>
                          <line
                            x1={s.x}
                            y1={s.y}
                            x2={t.x}
                            y2={t.y}
                            stroke={isHighlighted ? "#38bdf8" : "rgba(148, 163, 184, 0.35)"}
                            strokeWidth={isHighlighted ? 2.2 : 1.2}
                            markerEnd="url(#arrow)"
                          />
                          <text
                            x={mx}
                            y={my - 4}
                            fill="#94a3b8"
                            fontSize="9.5"
                            textAnchor="middle"
                          >
                            {edge.label || edge.predicate || ""}
                          </text>
                        </g>
                      );
                    })}

                    {/* NODOS DEL GRAFO */}
                    {filteredNodes.map((node) => {
                      const p = nodePositions[node.id];
                      if (!p) return null;
                      const color = getNodeColor(node);
                      const isSelected = node.id === selectedNodeId;
                      const radius =
                        classifyFilterGroup(node.type || node.group || "") === "risk"
                          ? 20
                          : 15;
                      const shortLabel =
                        node.code ||
                        (node.label && node.label.length > 22
                          ? node.label.slice(0, 22) + "…"
                          : node.label) ||
                        node.id;

                      return (
                        <g
                          key={node.id}
                          transform={`translate(${p.x}, ${p.y})`}
                          style={{ cursor: "pointer" }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setDraggingNode(node.id);
                            setSelectedNodeId(node.id);
                          }}
                        >
                          <circle
                            r={isSelected ? radius + 5 : radius}
                            fill={color}
                            fillOpacity={0.92}
                            stroke={isSelected ? "#ffffff" : "rgba(15, 23, 42, 0.9)"}
                            strokeWidth={isSelected ? 3 : 2}
                          />
                          <text
                            y={radius + 13}
                            fill="#e2e8f0"
                            fontSize="10.5"
                            fontWeight={isSelected ? "700" : "500"}
                            textAnchor="middle"
                          >
                            {shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              )}
            </div>

            {/* INSPECTOR DE TRIPLES DEL NODO SELECCIONADO */}
            <div
              style={{
                borderRadius: "12px",
                border: "1px solid #cbd5e1",
                padding: "1rem",
                background: "#f8fafc",
                color: "#0f172a",
                boxShadow: "0 1px 3px rgba(15, 23, 42, 0.08)",
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  marginBottom: "0.6rem",
                  fontSize: "0.98rem",
                  fontWeight: 700,
                  color: "#0f172a",
                  borderBottom: "1px solid #e2e8f0",
                  paddingBottom: "0.45rem",
                }}
              >
                Inspector Semántico RDF
              </h3>
              {selectedNode ? (
                <>
                  <p
                    style={{
                      fontWeight: 700,
                      fontSize: "0.95rem",
                      color: "#1e293b",
                      marginBottom: "0.35rem",
                    }}
                  >
                    {selectedNode.label || selectedNode.name || selectedNode.id}
                  </p>
                  <p
                    style={{
                      fontSize: "0.82rem",
                      color: "#475569",
                      marginBottom: "0.8rem",
                    }}
                  >
                    Clase OWL:{" "}
                    <strong style={{ color: "#0f172a" }}>
                      {selectedNode.type || selectedNode.group}
                    </strong>
                  </p>
                  <div style={{ fontSize: "0.84rem", color: "#1e293b" }}>
                    <strong style={{ color: "#0f172a" }}>
                      Relaciones ({selectedNodeEdges.length}):
                    </strong>
                    {selectedNodeEdges.length > 0 ? (
                      <ul style={{ paddingLeft: "1.1rem", marginTop: "0.45rem" }}>
                        {selectedNodeEdges.map((e, i) => {
                          const otherId = e.source === selectedNode.id ? e.target : e.source;
                          const otherNode = (graphData?.nodes || []).find((n) => n.id === otherId);
                          const friendlyPred = {
                            hasControl: "Control asociado",
                            mitigates: "Mitiga riesgo",
                            hasCause: "Causa identificada",
                            hasIncident: "Incidente registrado",
                            belongsToProcess: "Proceso",
                            belongsToArea: "Área",
                            locatedIn: "Ubicación",
                            belongsToLocation: "Ubicación",
                          }[e.predicate] || e.label || e.predicate;
                          const friendlyTarget =
                            otherNode?.label ||
                            otherNode?.name ||
                            otherId.replace(/^[a-z]+\//i, "");

                          return (
                            <li
                              key={i}
                              style={{
                                marginBottom: "0.45rem",
                                lineHeight: 1.4,
                                color: "#334155",
                              }}
                            >
                              <span style={{ fontWeight: 600, color: "#475569" }}>
                                {friendlyPred}:
                              </span>{" "}
                              <button
                                type="button"
                                onClick={() => otherNode && setSelectedNodeId(otherNode.id)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: "#1d4ed8",
                                  fontWeight: 700,
                                  cursor: otherNode ? "pointer" : "default",
                                  textAlign: "left",
                                  textDecoration: otherNode ? "underline" : "none",
                                }}
                              >
                                {friendlyTarget}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p style={{ fontSize: "0.82rem", color: "#64748b" }}>
                        Sin relaciones enlazadas (ej. riesgo sin control).
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p style={{ fontSize: "0.84rem", opacity: 0.75 }}>
                  Haz clic o arrastra cualquier nodo del grafo para inspeccionar sus
                  triples RDF y relaciones ontológicas.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: RECOMENDACIÓN POR PERFIL */}
      {tab === "profile" && <RecommendationPanel />}

          </div>
  );
}
