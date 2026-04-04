import "./StatusBadge.css";

function normalize(value = "") {
  return String(value).trim().toLowerCase();
}

export default function StatusBadge({ value }) {
  const normalized = normalize(value);
  const className =
    normalized === "healthy" || normalized === "low"
      ? "status-badge status-badge--healthy"
      : normalized === "warning" || normalized === "medium"
        ? "status-badge status-badge--warning"
        : normalized === "critical" || normalized === "high" || normalized === "failure"
          ? "status-badge status-badge--critical"
          : "status-badge";

  return <span className={className}>{value ?? "Unknown"}</span>;
}
