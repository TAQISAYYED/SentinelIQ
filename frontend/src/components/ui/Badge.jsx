import "./Badge.css";

function normalize(value = "") {
  return String(value).trim().toLowerCase();
}

export default function Badge({ value = "unknown", className = "" }) {
  const normalized = normalize(value);
  const tone =
    normalized === "healthy" || normalized === "low" || normalized === "active"
      ? "success"
      : normalized === "warning" || normalized === "medium"
        ? "warning"
        : normalized === "critical" || normalized === "high" || normalized === "failure"
          ? "danger"
          : "neutral";

  return <span className={`ui-badge ui-badge--${tone} ${className}`.trim()}>{value}</span>;
}
