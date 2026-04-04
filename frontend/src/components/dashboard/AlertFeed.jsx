import "./AlertFeed.css";

const severityIcon = { low: "L", medium: "M", high: "H", critical: "C" };

export default function AlertFeed({ alerts, onRefresh }) {
  return (
    <div className="legacy-alert-feed">
      <div className="legacy-alert-feed__head">
        <h2>Active Alerts</h2>
        <button onClick={onRefresh} className="legacy-alert-feed__refresh" type="button">
          Refresh
        </button>
      </div>
      {alerts.length === 0 ? (
        <div className="legacy-alert-feed__empty">No active alerts - all machines nominal</div>
      ) : (
        <div className="legacy-alert-feed__list">
          {alerts.map((alert) => {
            const severity = alert.severity || "medium";
            const machine = alert.prediction?.reading?.machine_id || "Unknown";
            const ts = new Date(alert.created_at).toLocaleString("en-IN");
            const icon = severityIcon[severity] || "M";
            return (
              <div key={alert.id} className={`legacy-alert-feed__item legacy-alert-feed__item--${severity}`}>
                <div className="legacy-alert-feed__item-body">
                  <div className={`legacy-alert-feed__item-title legacy-alert-feed__item-title--${severity}`}>
                    {machine} - {alert.severity?.toUpperCase()}
                  </div>
                  <div className="legacy-alert-feed__item-message">{alert.message}</div>
                  <div className="legacy-alert-feed__item-time">{ts}</div>
                </div>
                <div className="legacy-alert-feed__item-icon">{icon}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
