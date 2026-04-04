import { useMemo } from "react";
import { CartesianGrid, Label, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Card from "../ui/Card";
import "./ChartsPanel.css";

const STATUS_COLORS = {
  healthy: "#2eae73",
  warning: "#e4ae2b",
  critical: "#e25f5f",
  unknown: "#6f7592",
};

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeStatus(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "healthy" || normalized === "warning" || normalized === "critical") {
    return normalized;
  }
  return "unknown";
}

function formatTime(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatTimestamp(value) {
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

function buildSeries(timeline) {
  const points = (timeline || [])
    .filter((item) => item?.timestamp)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .slice(-90);

  const previousStatusByMachine = new Map();
  return points.map((point) => {
    const machineId = point.machine_id || "Unknown";
    const status = normalizeStatus(point.status);
    const previousStatus = previousStatusByMachine.get(machineId) || "healthy";
    const warningTransition = status === "warning" && previousStatus === "healthy";
    const criticalTransition = status === "critical" && previousStatus !== "critical";

    previousStatusByMachine.set(machineId, status);
    return {
      id: `${machineId}-${point.timestamp}`,
      machineId,
      status,
      warningTransition,
      criticalTransition,
      timestamp: point.timestamp,
      timeLabel: formatTime(point.timestamp),
      temperature: toNumber(point.temperature),
      pressure: toNumber(point.pressure),
      vibration: toNumber(point.vibration),
    };
  });
}

function EmptyState() {
  return <p className="dashboard-chart__empty">No live data yet. Submit predictions to visualize trends.</p>;
}

function StatusDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload) {
    return null;
  }

  const status = normalizeStatus(payload.status);
  const radius = status === "critical" ? 5 : status === "warning" ? 4 : 2.8;
  return <circle cx={cx} cy={cy} r={radius} fill={STATUS_COLORS[status]} stroke="#ffffff" strokeWidth={1.4} />;
}

function SensorTooltip({ active, payload, metricLabel, unit }) {
  if (!active || !Array.isArray(payload) || !payload.length) {
    return null;
  }

  const point = payload[0]?.payload || {};
  const status = normalizeStatus(point.status);
  const color = STATUS_COLORS[status];
  const value = toNumber(payload[0]?.value, 0);

  return (
    <div className="dashboard-chart-tooltip">
      <p>{metricLabel}: {value.toFixed(2)} {unit}</p>
      <p>Timestamp: {formatTimestamp(point.timestamp)}</p>
      <p>Machine: {point.machineId}</p>
      <p>
        Status: <strong style={{ color }}>{status.toUpperCase()}</strong>
      </p>
    </div>
  );
}

function SensorTrendCard({ title, subtitle, yAxisLabel, unit, metricKey, strokeColor, points }) {
  if (!points.length) {
    return (
      <Card className="dashboard-chart-card dashboard-chart-card--wide" title={title} subtitle={subtitle}>
        <EmptyState />
      </Card>
    );
  }

  const warningMarkers = points.filter((point) => point.warningTransition);
  const criticalMarkers = points.filter((point) => point.criticalTransition);

  return (
    <Card className="dashboard-chart-card dashboard-chart-card--wide" title={title} subtitle={subtitle}>
      <ResponsiveContainer width="100%" height={360}>
        <LineChart data={points} margin={{ top: 12, right: 18, left: 8, bottom: 24 }}>
          <CartesianGrid stroke="rgba(111, 117, 146, 0.2)" strokeDasharray="4 4" />
          <XAxis dataKey="timeLabel" tick={{ fill: "#6f7592", fontSize: 11 }} minTickGap={18}>
            <Label value="Time" offset={-10} position="insideBottom" fill="#6f7592" />
          </XAxis>
          <YAxis tick={{ fill: "#6f7592", fontSize: 11 }}>
            <Label value={yAxisLabel} angle={-90} position="insideLeft" fill="#6f7592" />
          </YAxis>
          <Tooltip content={<SensorTooltip metricLabel={title} unit={unit} />} />
          <Line
            type="monotone"
            dataKey={metricKey}
            name={title}
            stroke={strokeColor}
            strokeWidth={3}
            dot={<StatusDot />}
            activeDot={{ r: 7, stroke: "#ffffff", strokeWidth: 2 }}
          />

          {warningMarkers.map((point) => (
            <ReferenceDot
              key={`warning-${metricKey}-${point.id}`}
              x={point.timeLabel}
              y={point[metricKey]}
              r={6}
              fill={STATUS_COLORS.warning}
              stroke="#ffffff"
              strokeWidth={1.4}
            />
          ))}

          {criticalMarkers.map((point, index) => (
            <ReferenceDot
              key={`critical-${metricKey}-${point.id}`}
              x={point.timeLabel}
              y={point[metricKey]}
              r={7}
              fill={STATUS_COLORS.critical}
              stroke="#ffffff"
              strokeWidth={1.6}
              label={
                index < 4
                  ? {
                      value: "Critical",
                      fill: STATUS_COLORS.critical,
                      fontSize: 10,
                      position: "top",
                    }
                  : undefined
              }
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </Card>
  );
}

export default function ChartsPanel({ timeline }) {
  const points = useMemo(() => buildSeries(timeline), [timeline]);

  return (
    <section className="dashboard-chart-section">
      <div className="dashboard-chart-section__intro">
        <h2>Sensor Trend Analysis</h2>
        <p>Blue/green marks normal behavior, yellow marks warning, and red highlights critical transition points.</p>
      </div>

      <section className="dashboard-chart-grid">
        <SensorTrendCard
          title="Temperature Trend"
          subtitle="Thermal pattern over time with anomaly transition markers"
          metricKey="temperature"
          yAxisLabel="Temperature (C)"
          unit="C"
          strokeColor="#3182ce"
          points={points}
        />
        <SensorTrendCard
          title="Pressure Trend"
          subtitle="Pressure behavior with warning and critical stage indicators"
          metricKey="pressure"
          yAxisLabel="Pressure"
          unit="PSI"
          strokeColor="#3b82f6"
          points={points}
        />
        <SensorTrendCard
          title="Vibration Trend"
          subtitle="Vibration progression and exact critical spike timestamps"
          metricKey="vibration"
          yAxisLabel="Vibration"
          unit="g"
          strokeColor="#2563eb"
          points={points}
        />
      </section>
    </section>
  );
}
