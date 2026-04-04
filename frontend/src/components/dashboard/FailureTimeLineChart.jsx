import { useState, useEffect } from "react";
import { Line } from "react-chartjs-2";
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from "chart.js";
import api from "../../api/axios";
import "./FailureTimeLineChart.css";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const MACHINES = ["PUMP_1", "PUMP_2", "COMP_1", "COMP_2", "VALVE_1", "VALVE_2"];

export default function FailureTimelineChart() {
  const [machine, setMachine] = useState("PUMP_1");
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    api
      .get(`/timeline/?machine_id=${machine}&days=7`)
      .then((response) => {
        if (active) {
          setData(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch(() => {
        if (active) {
          setData([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [machine]);

  const labels = data.map((d) =>
    new Date(d.timestamp).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
  );
  const tempData = data.map((d) => d.temperature);
  const pressData = data.map((d) => d.pressure / 3);
  const vibData = data.map((d) => d.vibration * 100);
  const failurePoints = data.map((d) => (d.failure ? d.temperature : null));

  const chartData = {
    labels,
    datasets: [
      {
        label: "Temperature (C)",
        data: tempData,
        borderColor: "#0f6fbf",
        backgroundColor: "transparent",
        tension: 0.4,
        pointRadius: 3,
        borderWidth: 2,
      },
      {
        label: "Pressure /3 (PSI)",
        data: pressData,
        borderColor: "#c58a1c",
        backgroundColor: "transparent",
        tension: 0.4,
        pointRadius: 3,
        borderWidth: 2,
      },
      {
        label: "Vibration x100",
        data: vibData,
        borderColor: "#2a9d68",
        backgroundColor: "transparent",
        tension: 0.4,
        pointRadius: 3,
        borderWidth: 2,
      },
      {
        label: "Failure Point",
        data: failurePoints,
        borderColor: "transparent",
        backgroundColor: "#cb4e34",
        pointRadius: 8,
        pointStyle: "circle",
        type: "scatter",
        showLine: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: "#5f768a",
          font: { family: "Manrope", size: 12 },
        },
      },
      title: {
        display: true,
        text: `Failure Timeline - ${machine} (Last 7 Days)`,
        color: "#0a5ea4",
        font: { size: 14, weight: "bold", family: "Sora" },
      },
    },
    scales: {
      x: { ticks: { color: "#5f768a", maxTicksLimit: 8, font: { size: 10 } }, grid: { color: "rgba(34,73,105,0.08)" } },
      y: { ticks: { color: "#5f768a", font: { size: 10 } }, grid: { color: "rgba(34,73,105,0.08)" } },
    },
  };

  return (
    <div className="legacy-timeline-chart">
      <div className="legacy-timeline-chart__head">
        <h2>Failure Timeline Chart</h2>
        <select value={machine} onChange={(event) => setMachine(event.target.value)}>
          {MACHINES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <div className="legacy-timeline-chart__canvas">
        {loading ? (
          <div className="legacy-timeline-chart__state">Loading chart data...</div>
        ) : data.length === 0 ? (
          <div className="legacy-timeline-chart__state">
            No data for {machine} in the last 7 days. Submit some sensor readings first.
          </div>
        ) : (
          <Line data={chartData} options={options} />
        )}
      </div>
    </div>
  );
}
