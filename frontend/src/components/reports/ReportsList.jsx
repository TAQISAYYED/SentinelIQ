import StatusBadge from "../common/StatusBadge";
import "./ReportsList.css";

function formatDate(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleString("en-IN", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ReportsList({ items, selectedId, onSelect }) {
  if (!items.length) {
    return <p className="reports-list__empty">No report history yet. Trigger a prediction with warning or critical probability.</p>;
  }

  return (
    <ul className="reports-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className={`reports-list__item ${selectedId === item.id ? "reports-list__item--active" : ""}`}
            onClick={() => onSelect(item)}
          >
            <div>
              <h3>{item.machineId}</h3>
              <p>{formatDate(item.timestamp)}</p>
            </div>
            <div className="reports-list__meta">
              <span>{item.probabilityText}</span>
              <StatusBadge value={item.status} />
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
