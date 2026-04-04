import "./KpiCards.css";

const cardsConfig = [
  { key: "totalMachines", label: "Total Machines" },
  { key: "activeAlerts", label: "Active Alerts" },
  { key: "failuresDetected", label: "Failures Detected" },
  { key: "systemHealth", label: "System Health", suffix: "%" },
];

export default function KpiCards({ stats }) {
  return (
    <section className="kpi-grid" aria-label="Key performance indicators">
      {cardsConfig.map((card) => {
        const rawValue = stats?.[card.key];
        const value =
          rawValue === null || rawValue === undefined
            ? "--"
            : `${rawValue}${card.suffix ? card.suffix : ""}`;

        return (
          <article className="kpi-card" key={card.key}>
            <h2>{card.label}</h2>
            <p>{value}</p>
          </article>
        );
      })}
    </section>
  );
}
