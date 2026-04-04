import StatusBadge from "../common/StatusBadge";
import "./ReportSummaryCard.css";

export default function ReportSummaryCard({
  report,
  machineId,
  probabilityText,
  status,
  expanded,
  onToggle,
  onDownload,
  onEmail,
  sendingEmail = false,
}) {
  if (!report) {
    return (
      <div className="report-card report-card--empty">
        <p>Select a report from the left panel to view AI-generated maintenance details.</p>
      </div>
    );
  }

  return (
    <article className="report-card">
      <header className="report-card__head">
        <div>
          <h2>Machine {machineId}</h2>
          <p>{probabilityText}</p>
        </div>
        <StatusBadge value={status} />
      </header>

      <div className="report-card__actions">
        <button type="button" onClick={onToggle}>
          {expanded ? "Hide Report" : "View Report"}
        </button>
        <button type="button" onClick={onDownload}>
          Download Report
        </button>
        <button type="button" onClick={onEmail} disabled={sendingEmail}>
          {sendingEmail ? "Sending Email..." : "Email Report"}
        </button>
      </div>

      {expanded ? (
        <div className="report-card__content">
          <section>
            <h3>Root Cause</h3>
            <p>{report.rootCause}</p>
          </section>
          <section>
            <h3>Recommended Action</h3>
            <p>{report.recommendedAction}</p>
          </section>
          <section>
            <h3>Maintenance Schedule</h3>
            <p>{report.maintenanceSchedule}</p>
          </section>
          {report.temperatureAnalysis ? (
            <section>
              <h3>Temperature Analysis</h3>
              <p>{report.temperatureAnalysis}</p>
            </section>
          ) : null}
          {report.maintenanceTimePrediction ? (
            <section>
              <h3>Maintenance Time Prediction</h3>
              <p>{report.maintenanceTimePrediction}</p>
            </section>
          ) : null}
          {report.finalStatusSummary ? (
            <section>
              <h3>Final Status Summary</h3>
              <p>{report.finalStatusSummary}</p>
            </section>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
