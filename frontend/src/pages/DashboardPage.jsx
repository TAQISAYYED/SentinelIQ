import { Activity, HeartPulse, Siren, Wrench } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ChartsPanel from "../components/dashboard/ChartsPanel";
import DataTable from "../components/ui/Table";
import usePageTitle from "../hooks/usePageTitle";
import usePolling from "../hooks/usePolling";
import { sentinelService } from "../services/sentinelService";
import { flattenError } from "../utils/dataTransforms";
import "../components/dashboard/ChartsPanel.css";
import "../components/ui/Badge.css";
import "../components/ui/Button.css";
import "../components/ui/Card.css";
import "../components/ui/Table.css";
import "./DashboardPage.css";

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isToday(value) {
  if (!value) {
    return false;
  }

  const date = new Date(value);
  const now = new Date();
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  );
}

function buildMachineRows(timeline, knownMachines) {
  const latestByMachine = new Map();

  (timeline || [])
    .filter((row) => row?.machine_id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .forEach((row) => {
      if (!latestByMachine.has(row.machine_id)) {
        latestByMachine.set(row.machine_id, row);
      }
    });

  const rows = Array.from(latestByMachine.entries()).map(([machineName, row]) => ({
    id: machineName,
    machineName,
    temperature: toNumber(row.temperature, null),
    pressure: toNumber(row.pressure, null),
    vibration: toNumber(row.vibration, null),
    status: String(row.status || "healthy").toLowerCase(),
  }));

  const existing = new Set(rows.map((row) => row.machineName));
  (knownMachines || []).forEach((machineName) => {
    if (!existing.has(machineName)) {
      rows.push({
        id: `${machineName}-empty`,
        machineName,
        temperature: null,
        pressure: null,
        vibration: null,
        status: "unknown",
      });
    }
  });

  return rows.sort((a, b) => a.machineName.localeCompare(b.machineName)).slice(0, 16);
}

export default function DashboardPage() {
  usePageTitle("Dashboard");

  const [kpi, setKpi] = useState({});
  const [timeline, setTimeline] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [machines, setMachines] = useState([]);
  const [selectedMachine, setSelectedMachine] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(
    async (showLoader = false) => {
      if (showLoader) {
        setLoading(true);
      }

      try {
        setError("");
        const timelineParams = selectedMachine !== "ALL" ? { machine_id: selectedMachine, days: 7 } : { days: 7 };

        const [kpiRes, timelineRes, alertsRes, machinesRes] = await Promise.all([
          sentinelService.getKpi(),
          sentinelService.getTimeline(timelineParams),
          sentinelService.getAlerts(),
          sentinelService.getMachines(),
        ]);

        setKpi(kpiRes || {});
        setTimeline(Array.isArray(timelineRes) ? timelineRes : []);
        setAlerts(Array.isArray(alertsRes) ? alertsRes : []);
        setMachines(Array.isArray(machinesRes) ? machinesRes : []);
        setLastUpdated(new Date());
      } catch (loadError) {
        setError(flattenError(loadError));
      } finally {
        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [selectedMachine],
  );

  useEffect(() => {
    loadDashboard(true);
  }, [loadDashboard]);

  usePolling(() => loadDashboard(false), 30000, [loadDashboard]);

  const computed = useMemo(() => {
    const machineRows = buildMachineRows(timeline, machines);
    const predictionsToday = (timeline || []).filter((row) => isToday(row.timestamp)).length;
    const systemHealth = toNumber(kpi.system_health_percent ?? kpi.system_health ?? 0);

    return {
      totalMachines: toNumber(kpi.total_machines ?? kpi.machines_monitored ?? machineRows.length),
      activeAlerts: toNumber(kpi.active_alerts ?? alerts.length),
      predictionsToday,
      systemHealth,
      machineRows,
    };
  }, [alerts.length, kpi, machines, timeline]);

  const tableColumns = useMemo(
    () => [
      { key: "machineName", header: "Machine Name", render: (row) => row.machineName },
      {
        key: "temperature",
        header: "Temperature",
        render: (row) => (row.temperature === null ? "--" : `${row.temperature.toFixed(1)} C`),
      },
      {
        key: "pressure",
        header: "Pressure",
        render: (row) => (row.pressure === null ? "--" : row.pressure.toFixed(1)),
      },
      {
        key: "vibration",
        header: "Vibration",
        render: (row) => (row.vibration === null ? "--" : row.vibration.toFixed(2)),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => <Badge value={row.status === "healthy" ? "active" : row.status} />,
      },
    ],
    [],
  );

  const statCards = [
    { label: "Total Machines", value: computed.totalMachines, tone: "primary", icon: Wrench },
    { label: "Active Alerts", value: computed.activeAlerts, tone: "danger", icon: Siren },
    { label: "Predictions Today", value: computed.predictionsToday, tone: "accent", icon: Activity },
    { label: "System Health", value: `${computed.systemHealth.toFixed(1)}%`, tone: "success", icon: HeartPulse },
  ];

  return (
    <section className="page-shell dashboard-page">
      <div className="page-head">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Monitor machine health, alerts, and prediction trends in one workspace.</p>
        </div>

        <div className="page-actions">
          <label className="dashboard-filter">
            <span>Machine</span>
            <select value={selectedMachine} onChange={(event) => setSelectedMachine(event.target.value)}>
              <option value="ALL">All Machines</option>
              {machines.map((machine) => (
                <option value={machine} key={machine}>
                  {machine}
                </option>
              ))}
            </select>
          </label>
          <Button type="button" variant="ghost" onClick={() => loadDashboard(true)}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <p className="inline-error">{error}</p> : null}
      {lastUpdated ? <p className="inline-info">Updated at {lastUpdated.toLocaleTimeString("en-IN")}</p> : null}

      {loading ? (
        <Card>
          <div className="dashboard-loading">
            <div className="spinner-ring" />
            <p>Loading dashboard metrics...</p>
          </div>
        </Card>
      ) : (
        <>
          <ChartsPanel timeline={timeline} />

          <section className="dashboard-stats-grid">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.label} className={`dashboard-stat-card dashboard-stat-card--${card.tone}`}>
                  <div className="dashboard-stat-card__head">
                    <div className="dashboard-stat-card__icon-wrap">
                      <Icon size={18} />
                    </div>
                    <span>{card.label}</span>
                  </div>
                  <h2>{card.value}</h2>
                </Card>
              );
            })}
          </section>

          <Card title="Machine Health Table" subtitle="Latest machine telemetry and status">
            <DataTable columns={tableColumns} rows={computed.machineRows} emptyText="No machine records available." />
          </Card>
        </>
      )}
    </section>
  );
}
