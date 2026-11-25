import { useState } from "react";
import KnowledgeView from "./KnowledgeView";
import SystemStatusPanel from "../components/common/SystemStatusPanel";
import RecommendationPanel from "../components/common/RecommendationPanel";

const TABS = [
  { id: "summary", label: "Resumen" },
  { id: "profile", label: "Recomendación por perfil" },
  { id: "architecture", label: "Arquitectura" },
];

const FLOW = ["SQL", "RDF", "OWL", "SPARQL", "Reasoning", "Multi-Agent"];

export default function KnowledgeGraphView({
  semantic,
  syncLoading,
  handleSemanticSync,
}) {
  const [tab, setTab] = useState("summary");

  return (
    <>
      <div className="kg-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`kg-tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "summary" && (
      <>
        <KnowledgeView
          semantic={semantic}
          syncLoading={syncLoading}
          handleSemanticSync={handleSemanticSync}
        />
        <SystemStatusPanel semantic={semantic} />
      </>
      )}

      {tab === "profile" && <RecommendationPanel />}

      {tab === "architecture" && (
        <section className="architecture-dashboard-panel">
          <div className="architecture-dashboard-title">
            Arquitectura semántica inteligente
          </div>
          <div className="architecture-dashboard-flow">
            {FLOW.map((step, i) => (
              <span key={step}>
                {i > 0 && <b> → </b>}
                {step}
              </span>
            ))}
          </div>
          <p style={{ opacity: 0.8, marginTop: 12 }}>
            rg:User → role, worksInArea, responsibleFor, interestedInCategory,
            hasViewed · rg:Content ⊃ rg:Risk, rg:Control, rg:Incident
          </p>
        </section>
      )}
    </>
  );
}
