import "./HistroyTable.css";

export default function HistoryTable({ history }) {
  return (
    <div className="legacy-history-table">
      <h2>Prediction History</h2>
      {history.length === 0 ? (
        <div className="legacy-history-table__empty">No predictions yet. Submit sensor readings to see history.</div>
      ) : (
        <table>
          <thead>
            <tr>
              {["Timestamp", "Machine", "Temp C", "Pressure", "Vibration", "Flow Rate", "Humidity", "Status", "Probability"].map((head) => (
                <th key={head}>{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map((row, index) => {
              const pred = row.prediction;
              const status = pred?.status || "healthy";
              const statusClass = status === "critical" || status === "failure" ? "critical" : status;
              return (
                <tr key={row.id} className={index % 2 === 0 ? "" : "legacy-history-table__row-alt"}>
                  <td className="legacy-history-table__time">{new Date(row.timestamp).toLocaleString("en-IN")}</td>
                  <td className="legacy-history-table__machine">{row.machine_id}</td>
                  <td>{row.temperature}</td>
                  <td>{row.pressure}</td>
                  <td>{row.vibration}</td>
                  <td>{row.flow_rate}</td>
                  <td>{row.humidity}</td>
                  <td>
                    <span className={`legacy-history-table__status legacy-history-table__status--${statusClass}`}>
                      {status.toUpperCase()}
                    </span>
                  </td>
                  <td className={`legacy-history-table__probability legacy-history-table__probability--${statusClass}`}>
                    {pred ? `${(pred.ensemble_probability * 100).toFixed(1)}%` : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
