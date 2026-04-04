import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import usePageTitle from "../hooks/usePageTitle";
import Button from "../components/ui/Button";
import "../components/ui/Button.css";
import "./LandingPage.css";

const features = [
  {
    title: "Real-time Monitoring",
    text: "Track refinery telemetry continuously with machine-level visibility across temperature, pressure, and vibration.",
  },
  {
    title: "Failure Prediction",
    text: "Use ML-driven probability scoring to identify potential breakdowns before they impact production.",
  },
  {
    title: "Smart Alerts",
    text: "Surface actionable warnings with severity context so operators can prioritize the right interventions.",
  },
  {
    title: "AI Reports",
    text: "Generate clear narrative maintenance reports with root-cause analysis and recommended next steps.",
  },
];

const benefits = ["Reduce downtime", "Prevent failures", "Increase efficiency"];

const demoTelemetry = [
  { time: "08:00", temperature: 74, pressure: 196, vibration: 0.23, status: "healthy" },
  { time: "08:30", temperature: 78, pressure: 201, vibration: 0.26, status: "healthy" },
  { time: "09:00", temperature: 82, pressure: 208, vibration: 0.31, status: "healthy" },
  { time: "09:30", temperature: 89, pressure: 219, vibration: 0.45, status: "warning" },
  { time: "10:00", temperature: 93, pressure: 228, vibration: 0.53, status: "warning" },
  { time: "10:30", temperature: 101, pressure: 244, vibration: 0.66, status: "critical" },
  { time: "11:00", temperature: 106, pressure: 256, vibration: 0.74, status: "critical" },
];

const demoStatusColors = {
  healthy: "#2eae73",
  warning: "#e4ae2b",
  critical: "#e25f5f",
};

function DemoStatusDot({ cx, cy, payload }) {
  if (cx == null || cy == null || !payload) {
    return null;
  }

  const status = payload.status || "healthy";
  const radius = status === "critical" ? 5 : status === "warning" ? 4 : 3;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={radius}
      fill={demoStatusColors[status] || demoStatusColors.healthy}
      stroke="#ffffff"
      strokeWidth={1.2}
    />
  );
}

function DemoTooltip({ active, payload, metricLabel, unit }) {
  if (!active || !Array.isArray(payload) || !payload.length) {
    return null;
  }

  const point = payload[0]?.payload || {};
  const status = point.status || "healthy";
  const value = Number(payload[0]?.value ?? 0);

  return (
    <div className="landing-graph-tooltip">
      <p>
        {metricLabel}: {value.toFixed(2)} {unit}
      </p>
      <p>Time: {point.time}</p>
      <p>
        Status: <strong style={{ color: demoStatusColors[status] || demoStatusColors.healthy }}>{status.toUpperCase()}</strong>
      </p>
    </div>
  );
}

function LandingDemoChart({ title, subtitle, metricLabel, dataKey, yAxisLabel, strokeColor, unit }) {
  const warningPoints = demoTelemetry.filter((item) => item.status === "warning");
  const criticalPoints = demoTelemetry.filter((item) => item.status === "critical");

  return (
    <article className="landing-graph-card">
      <h3>{title}</h3>
      <p>{subtitle}</p>
      <div className="landing-graph-card__canvas">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={demoTelemetry} margin={{ top: 14, right: 10, left: 0, bottom: 6 }}>
            <CartesianGrid strokeDasharray="4 4" stroke="rgba(111, 117, 146, 0.22)" />
            <XAxis
              dataKey="time"
              tick={{ fill: "#6f7592", fontSize: 11 }}
              label={{ value: "Time", position: "insideBottom", offset: -6, fill: "#6f7592" }}
            />
            <YAxis
              tick={{ fill: "#6f7592", fontSize: 11 }}
              label={{ value: yAxisLabel, angle: -90, position: "insideLeft", fill: "#6f7592" }}
            />
            <Tooltip content={<DemoTooltip metricLabel={metricLabel} unit={unit} />} />
            <Line
              type="monotone"
              dataKey={dataKey}
              stroke={strokeColor}
              strokeWidth={3}
              dot={<DemoStatusDot />}
              activeDot={{ r: 7, stroke: "#ffffff", strokeWidth: 1.8 }}
            />
            {warningPoints.map((item) => (
              <ReferenceDot
                key={`${title}-w-${item.time}`}
                x={item.time}
                y={item[dataKey]}
                r={6}
                fill="#e4ae2b"
                stroke="#ffffff"
                strokeWidth={1.2}
              />
            ))}
            {criticalPoints.map((item, index) => (
              <ReferenceDot
                key={`${title}-c-${item.time}`}
                x={item.time}
                y={item[dataKey]}
                r={7}
                fill="#e25f5f"
                stroke="#ffffff"
                strokeWidth={1.4}
                label={
                  index === 0
                    ? {
                        value: "Critical",
                        fill: "#e25f5f",
                        fontSize: 10,
                        position: "top",
                      }
                    : undefined
                }
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

export default function LandingPage() {
  usePageTitle("Home");

  const navigate = useNavigate();
  const { user } = useAuth();

  const dashboardButtonLabel = useMemo(() => (user ? "View Dashboard" : "View Dashboard (Login Required)"), [user]);

  function goToDashboard() {
    if (user) {
      navigate("/dashboard");
      return;
    }
    navigate("/login");
  }

  return (
    <main className="landing-page">
      <section className="landing-hero" id="top">
        <div className="landing-hero__content">
          <p className="landing-kicker">Industrial AI Monitoring Platform</p>
          <h1>AI-Powered Predictive Maintenance for Refineries</h1>
          <p>
            SentinelIQ helps refinery teams monitor machine health, predict failures early, and execute maintenance with
            confidence using unified ML insights.
          </p>
          <div className="landing-hero__actions">
            <Button onClick={() => navigate("/login")}>Get Started</Button>
            <Button variant="ghost" onClick={goToDashboard}>
              {dashboardButtonLabel}
            </Button>
          </div>
        </div>
      </section>

      <section className="landing-section" id="features">
        <header>
          <h2>Core Features</h2>
          <p>Purpose-built capabilities for refinery reliability engineering.</p>
        </header>
        <div className="landing-features-grid">
          {features.map((item) => (
            <article key={item.title} className="landing-feature-card">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-graphs" id="demo-graphs">
        <header>
          <h2>Predictive Trend Demo</h2>
          <p>Sample telemetry showing progression from normal operation to warning and critical risk.</p>
        </header>
        <div className="landing-graphs__grid">
          <LandingDemoChart
            title="Temperature Demo Graph"
            subtitle="Normal, warning, and critical transitions over time"
            metricLabel="Temperature"
            dataKey="temperature"
            yAxisLabel="Temperature (C)"
            strokeColor="#2563eb"
            unit="C"
          />
          <LandingDemoChart
            title="Vibration Demo Graph"
            subtitle="Rising vibration trend with warning and critical markers"
            metricLabel="Vibration"
            dataKey="vibration"
            yAxisLabel="Vibration"
            strokeColor="#1d4ed8"
            unit="g"
          />
        </div>
      </section>

      <section className="landing-section landing-flow" id="workflow">
        <header>
          <h2>How It Works</h2>
        </header>
        <div className="landing-flow__chain" aria-label="SentinelIQ workflow">
          <span>Sensor Data</span>
          <span>ML Model</span>
          <span>Prediction</span>
          <span>Alert</span>
          <span>Report</span>
        </div>
      </section>

      <section className="landing-section" id="benefits">
        <header>
          <h2>Operational Benefits</h2>
        </header>
        <div className="landing-benefits">
          {benefits.map((benefit) => (
            <article key={benefit} className="landing-benefit-item">
              <strong>{benefit}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-cta" id="cta">
        <h2>Start Monitoring Your Machines Today</h2>
        <p>Deploy predictive maintenance workflows faster with SentinelIQ.</p>
        <Button onClick={() => navigate("/login")}>Login</Button>
      </section>
    </main>
  );
}
