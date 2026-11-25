import StatCard from "../components/common/StatCard";
import RiskBadge from "../components/common/RiskBadge";
import AgentResults from "../components/agents/AgentResults";

export default function MultiAgentView({
  risks,
  selectedRisk,
  setSelectedRisk,
  analysis,
  handleAnalyze,
  analysisLoading
}) {
  const activeRisk = selectedRisk || (risks.length > 0 ? risks[0] : null);

  const onSelectRisk = (risk) => {
    if (!risk) return;
    setSelectedRisk(risk);
    handleAnalyze(risk);
  };

  return (
    <>
      <section className="stats-grid">
        <StatCard title="Risk Agent" value="READY" icon="◈" description="Risk analysis" />
        <StatCard title="Control Agent" value="READY" icon="◆" description="Control analysis" />
        <StatCard title="Incident Agent" value="READY" icon="●" description="Incident analysis" />
        <StatCard title="Coordinator" value="READY" icon="◎" description="Decision coordination" />
      </section>

      <div className="panel">
        <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h2>Multi-Agent Intelligence</h2>
            <p>Selecciona un riesgo de la tabla o del menú para ejecutar el CoordinatorAgent.</p>
          </div>

          {risks.length > 0 && (
            <select
              value={activeRisk?.code || ""}
              onChange={(e) => onSelectRisk(risks.find((r) => r.code === e.target.value))}
              disabled={analysisLoading}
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
              {risks.map((risk) => (
                <option key={risk.code} value={risk.code}>
                  {risk.code} — {risk.name} ({risk.risk_score}/25)
                </option>
              ))}
            </select>
          )}
        </div>

        {risks.length === 0 ? (
          <div className="empty-state">No risks available for analysis.</div>
        ) : (
          <>
            <div className="risk-table-wrapper">
              <table className="risk-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Risk</th>
                    <th>Score</th>
                    <th>Level</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {risks.map((risk) => (
                    <tr
                      key={risk.id || risk.code}
                      onClick={() => onSelectRisk(risk)}
                      className={activeRisk?.code === risk.code ? "selected-row" : ""}
                      style={{ cursor: "pointer" }}
                      title="Clic para seleccionar y analizar este riesgo"
                    >
                      <td><strong>{risk.code}</strong></td>
                      <td>{risk.name}</td>
                      <td>{risk.risk_score}</td>
                      <td><RiskBadge level={risk.risk_level} /></td>
                      <td>
                        <button
                          className="analyze-button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectRisk(risk);
                          }}
                          disabled={analysisLoading}
                        >
                          Analyze
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {activeRisk && (
              <div className="selected-risk">
                <div className="selected-risk-header">
                  <div>
                    <span className="risk-code">{activeRisk.code}</span>
                    <h3>{activeRisk.name}</h3>
                  </div>
                  <div className="score-display">
                    <span>Risk Score</span>
                    <strong>{activeRisk.risk_score}</strong>
                    <small>/ 25</small>
                  </div>
                </div>

                <button
                  className="primary-button full-width"
                  onClick={() => handleAnalyze(activeRisk)}
                  disabled={analysisLoading}
                >
                  {analysisLoading ? "Running agents..." : "Run CoordinatorAgent"}
                </button>

                {analysis && <AgentResults analysis={analysis} />}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
