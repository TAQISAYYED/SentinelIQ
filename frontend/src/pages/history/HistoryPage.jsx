import { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import DataTable from "../../components/ui/Table";
import { sentinelService } from "../../services/sentinelService";
import { extractProbability, flattenError, formatPercent, normalizeStatus } from "../../utils/dataTransforms";
import usePageTitle from "../../hooks/usePageTitle";
import usePolling from "../../hooks/usePolling";
import "../../components/ui/Badge.css";
import "../../components/ui/Button.css";
import "../../components/ui/Card.css";
import "../../components/ui/Table.css";
import "./HistoryPage.css";

function toDateString(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateTime(value) {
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

function normalizeHistory(history) {
  return (history || []).map((item, index) => {
    const prediction = item?.prediction ?? item;
    return {
      id: item.id ?? index,
      timestamp: item.timestamp ?? item.created_at ?? prediction?.created_at ?? null,
      machineId: item.machine_id ?? prediction?.reading?.machine_id ?? item.reading?.machine_id ?? "Unknown",
      temperature: Number(item.temperature ?? prediction?.reading?.temperature ?? 0),
      pressure: Number(item.pressure ?? prediction?.reading?.pressure ?? 0),
      vibration: Number(item.vibration ?? prediction?.reading?.vibration ?? 0),
      probability: extractProbability(prediction),
      status: normalizeStatus(prediction),
    };
  });
}

export default function HistoryPage() {
  usePageTitle("History");

  const [history, setHistory] = useState([]);
  const [machines, setMachines] = useState([]);
  const [selectedMachine, setSelectedMachine] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setLoading(true);
    }

    try {
      setError("");
      const [historyRes, machinesRes] = await Promise.all([
        sentinelService.getHistory(),
        sentinelService.getMachines(),
      ]);
      setHistory(normalizeHistory(historyRes));
      setMachines(Array.isArray(machinesRes) ? machinesRes : []);
    } catch (requestError) {
      setError(flattenError(requestError));
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadHistory(true);
  }, [loadHistory]);

  usePolling(() => loadHistory(false), 40000, [loadHistory]);

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const machineMatch = selectedMachine === "ALL" || item.machineId === selectedMachine;
      const dateMatch = !selectedDate || toDateString(item.timestamp) === selectedDate;
      return machineMatch && dateMatch;
    });
  }, [history, selectedDate, selectedMachine]);

  const columns = useMemo(
    () => [
      { key: "timestamp", header: "Timestamp", render: (row) => formatDateTime(row.timestamp) },
      { key: "machine", header: "Machine", render: (row) => row.machineId },
      { key: "temperature", header: "Temperature", render: (row) => `${row.temperature.toFixed(1)} C` },
      { key: "pressure", header: "Pressure", render: (row) => row.pressure.toFixed(1) },
      { key: "vibration", header: "Vibration", render: (row) => row.vibration.toFixed(2) },
      { key: "probability", header: "Failure Probability", render: (row) => formatPercent(row.probability) },
      { key: "status", header: "Status", render: (row) => <Badge value={row.status} /> },
    ],
    [],
  );

  return (
    <section className="page-shell history-page">
      <div className="page-head">
        <div>
          <h1>Prediction History</h1>
          <p>Audit historical predictions and machine telemetry snapshots.</p>
        </div>

        <div className="history-page__filters">
          <label>
            <span>Machine</span>
            <select value={selectedMachine} onChange={(event) => setSelectedMachine(event.target.value)}>
              <option value="ALL">All Machines</option>
              {machines.map((machine) => (
                <option key={machine} value={machine}>
                  {machine}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Date</span>
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>

          <Button variant="ghost" onClick={() => loadHistory(true)}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <p className="inline-error">{error}</p> : null}

      <Card title="Prediction Timeline" subtitle="Filter by machine and date">
        {loading ? (
          <div className="history-page__loading">
            <div className="spinner-ring" />
            <p>Loading history...</p>
          </div>
        ) : (
          <DataTable columns={columns} rows={filteredHistory} emptyText="No prediction history for the selected filters." />
        )}
      </Card>
    </section>
  );
}
