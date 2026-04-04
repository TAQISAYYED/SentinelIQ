import StatusBadge from "../common/StatusBadge";
import "./AlertsTable.css";

function formatDate(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AlertsTable({ alerts, onResolve }) {
  if (!alerts.length) {
    return <p className="alerts-empty">No active alerts found. The refinery line is stable.</p>;
  }

  return (
    <div className="alerts-table-wrap">
      <table className="alerts-table">
        <thead>
          <tr>
            <th>Machine ID</th>
            <th>Severity</th>
            <th>Message</th>
            <th>Timestamp</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {alerts.map((alert) => (
            <tr key={alert.id}>
              <td>{alert.machineId}</td>
              <td>
                <StatusBadge value={alert.severity} />
              </td>
              <td>{alert.message}</td>
              <td>{formatDate(alert.timestamp)}</td>
              <td>
                <button type="button" className="resolve-btn" onClick={() => onResolve(alert.id)}>
                  Resolve
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
