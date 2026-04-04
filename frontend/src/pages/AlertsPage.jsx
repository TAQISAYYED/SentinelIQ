import { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import DataTable from "../components/ui/Table";
import { sentinelService } from "../services/sentinelService";
import { flattenError } from "../utils/dataTransforms";
import usePageTitle from "../hooks/usePageTitle";
import usePolling from "../hooks/usePolling";
import "../components/ui/Badge.css";
import "../components/ui/Button.css";
import "../components/ui/Card.css";
import "../components/ui/Table.css";
import "./AlertsPage.css";

function formatDate(value) {
  if (!value) {
    return "--";
  }

  return new Date(value).toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeAlerts(items) {
  return (items || []).map((item, idx) => ({
    id: item.id ?? `${idx}-${item.machine_id || "machine"}`,
    machineId:
      item.machine_id ?? item.machine ?? item.prediction?.reading?.machine_id ?? item.reading?.machine_id ?? "Unknown",
    severity: String(item.severity ?? item.status ?? "medium").toLowerCase(),
    message: item.message ?? item.description ?? "No alert message provided.",
    timestamp: item.timestamp ?? item.created_at,
  }));
}

export default function AlertsPage() {
  usePageTitle("Alerts");

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAlerts = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setLoading(true);
    }

    try {
      setError("");
      const response = await sentinelService.getAlerts();
      setAlerts(normalizeAlerts(response));
      setLastUpdated(new Date());
    } catch (requestError) {
      setError(flattenError(requestError));
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadAlerts(true);
  }, [loadAlerts]);

  usePolling(() => loadAlerts(false), 30000, [loadAlerts]);

  function resolveAlert(id) {
    setAlerts((prev) => prev.filter((item) => item.id !== id));
    setMessage("Alert marked as resolved in current UI session.");
  }

  const columns = useMemo(
    () => [
      { key: "machine", header: "Machine ID", render: (row) => row.machineId },
      { key: "severity", header: "Severity", render: (row) => <Badge value={row.severity} /> },
      { key: "message", header: "Message", render: (row) => row.message },
      { key: "timestamp", header: "Timestamp", render: (row) => formatDate(row.timestamp) },
      {
        key: "action",
        header: "Action",
        render: (row) => (
          <Button variant="ghost" size="sm" type="button" onClick={() => resolveAlert(row.id)}>
            Resolve
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <section className="page-shell alerts-page">
      <div className="page-head">
        <div>
          <h1>Active Alerts</h1>
          <p>Track machine incidents and prioritize refinery maintenance response.</p>
        </div>

        <div className="page-actions">
          {lastUpdated ? <span className="alerts-page__updated">Updated {lastUpdated.toLocaleTimeString("en-IN")}</span> : null}
          <Button variant="ghost" onClick={() => loadAlerts(true)}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <p className="inline-error">{error}</p> : null}
      {message ? <p className="inline-info">{message}</p> : null}

      <Card title="Alert Feed" subtitle="Severity-coded machine anomaly stream">
        {loading ? (
          <div className="alerts-page__loading">
            <div className="spinner-ring" />
            <p>Loading alert feed...</p>
          </div>
        ) : (
          <DataTable columns={columns} rows={alerts} emptyText="No active alerts found." />
        )}
      </Card>
    </section>
  );
}
