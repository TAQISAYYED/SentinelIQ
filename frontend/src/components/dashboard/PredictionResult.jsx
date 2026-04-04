import "./PredictionResult.css";

export default function PredictionResult({ data }) {
  if (!data) {
    return null;
  }

  const { prediction, report, alert, sensor_statuses } = data;
  const pred = prediction?.prediction || prediction;
  const status = pred?.status || "healthy";
  const statusClass = status === "critical" || status === "failure" ? "critical" : status;
  const prob = pred?.ensemble_probability || 0;

  return (
    <div className="legacy-prediction-result">
      <div className={`legacy-prediction-result__summary legacy-prediction-result__summary--${statusClass}`}>
        <h3>
          {statusClass === "critical"
            ? "Failure Predicted"
            : statusClass === "warning"
              ? "Warning Detected"
              : "Machine Healthy"}
        </h3>

        <div className="legacy-prediction-result__bar-wrap">
          <div className="legacy-prediction-result__bar-head">
            <span>Failure Probability</span>
            <span className="legacy-prediction-result__prob-value">{(prob * 100).toFixed(1)}%</span>
          </div>
          <progress className={`legacy-prediction-result__progress legacy-prediction-result__progress--${statusClass}`} value={prob * 100} max="100" />
          <div className="legacy-prediction-result__meta-line">
            <span>RF: {(pred?.rf_probability * 100 || 0).toFixed(1)}%</span>
            <span>XGB: {(pred?.xgb_probability * 100 || 0).toFixed(1)}%</span>
          </div>
        </div>

        <div className="legacy-prediction-result__sensor-grid">
          {sensor_statuses &&
            Object.entries(sensor_statuses).map(([k, v]) => (
              <div key={k} className="legacy-prediction-result__sensor-row">
                <span>{k.replace("_", " ")}</span>
                <span className="legacy-prediction-result__sensor-value">{String(v).toUpperCase()}</span>
              </div>
            ))}
        </div>
      </div>

      <div className="legacy-prediction-result__report">
        <h3>AI Maintenance Report</h3>
        {report ? (
          <>
            <div className="legacy-prediction-result__section">
              <div className="legacy-prediction-result__label">Root Cause</div>
              <div className="legacy-prediction-result__text">{report.root_cause}</div>
            </div>
            <div className="legacy-prediction-result__section">
              <div className="legacy-prediction-result__label">Recommended Action</div>
              <pre className="legacy-prediction-result__pre">{report.recommended_action}</pre>
            </div>
            {alert && (
              <div className="legacy-prediction-result__alert">
                Alert raised - Severity: <strong>{alert.severity?.toUpperCase()}</strong> | Email sent to user and admin
              </div>
            )}
          </>
        ) : (
          <div className="legacy-prediction-result__empty">
            No failure detected - machine is operating within normal parameters.
          </div>
        )}
      </div>
    </div>
  );
}
