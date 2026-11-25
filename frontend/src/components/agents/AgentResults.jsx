import AgentCard from "./AgentCard";

export default function AgentResults({ analysis }) {
  const riskAnalysis = analysis?.risk_analysis || analysis?.target_risk || {};
  const risk = riskAnalysis.risk || riskAnalysis || {};

  const controlWrapper = analysis?.control_analysis || analysis?.control_assessment || {};
  const controlAnalysis = controlWrapper.analysis || controlWrapper || {};

  const incidentWrapper = analysis?.incident_analysis || analysis?.incident_assessment || {};
  const incidentAnalysis = incidentWrapper.analysis || incidentWrapper || {};

  const recWrapper = analysis?.recommendation || analysis?.coordinated_decision || {};
  const recommendation = recWrapper.recommendation || recWrapper || {};

  const summaryText =
    recommendation.summary ||
    (recommendation.priority
      ? `Prioridad: ${recommendation.priority}. ${recommendation.control_gap ? "Brecha de controles detectada." : ""}`
      : null);

  const recommendationsList = recommendation.recommendations || recommendation.action_plan || [];
  const justificationList = recommendation.justification || controlAnalysis.gap_reasons || [];

  return (
    <div className="agent-results">
      <div className="agent-title">
        <span className="agent-pulse"></span>
        Multi-Agent Analysis
      </div>

      <div className="agent-grid">
        <AgentCard
          name="Risk Analysis Agent"
          value={risk.level || risk.risk_level || riskAnalysis.level || "Analyzed"}
        />
        <AgentCard
          name="Control Analysis Agent"
          value={
            controlAnalysis.control_status ||
            (controlAnalysis.control_gap || controlAnalysis.control_gap_detected ? "Gap Detected" : "Controls OK")
          }
        />
        <AgentCard
          name="Incident Analysis Agent"
          value={
            incidentAnalysis.incident_status ||
            (incidentAnalysis.incident_gap || incidentAnalysis.incident_gap_detected ? "Incidents Open" : "No incidents")
          }
        />
        <AgentCard
          name="Recommendation Agent"
          value={recommendation.priority || "Generated"}
        />
      </div>

      {(summaryText || recommendationsList.length > 0) && (
        <div className="recommendation-box" style={{ marginTop: "16px", padding: "14px 16px", borderRadius: "10px", background: "rgba(59, 130, 246, 0.12)", border: "1px solid rgba(59, 130, 246, 0.4)" }}>
          <strong>Plan de Acción Recomendado</strong>
          {summaryText && <p>{summaryText}</p>}
          {Array.isArray(recommendationsList) && recommendationsList.length > 0 && (
            <ul>
              {recommendationsList.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          )}
          {Array.isArray(justificationList) && justificationList.length > 0 && (
            <div style={{ marginTop: "8px", fontSize: "0.9em", opacity: 0.85 }}>
              <strong>Justificación:</strong> {justificationList.join(" · ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
