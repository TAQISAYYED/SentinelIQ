import { useCallback, useEffect, useMemo, useState } from "react";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { sentinelService } from "../services/sentinelService";
import { extractProbability, flattenError, formatPercent, normalizeStatus } from "../utils/dataTransforms";
import usePageTitle from "../hooks/usePageTitle";
import usePolling from "../hooks/usePolling";
import "../components/ui/Card.css";
import "../components/ui/Button.css";
import "../components/ui/Badge.css";
import "./ReportsPage.css";

function resolveReportId(record) {
  return (
    record?.report_id ??
    record?.report?.id ??
    record?.prediction?.report_id ??
    record?.prediction?.report?.id ??
    null
  );
}

function normalizeHistory(history) {
  return (history || []).map((item, index) => {
    const prediction = item?.prediction ?? item;
    const probability = extractProbability(prediction);

    return {
      id: item.id ?? item.history_id ?? index,
      reportId: resolveReportId(item),
      machineId: item.machine_id ?? item.reading?.machine_id ?? prediction?.reading?.machine_id ?? "Unknown",
      timestamp: item.timestamp ?? item.created_at ?? prediction?.created_at ?? null,
      temperature: Number(item.temperature ?? item.reading?.temperature ?? prediction?.reading?.temperature ?? 0),
      pressure: Number(item.pressure ?? item.reading?.pressure ?? prediction?.reading?.pressure ?? 0),
      vibration: Number(item.vibration ?? item.reading?.vibration ?? prediction?.reading?.vibration ?? 0),
      flowRate: Number(item.flow_rate ?? item.reading?.flow_rate ?? prediction?.reading?.flow_rate ?? 0),
      humidity: Number(item.humidity ?? item.reading?.humidity ?? prediction?.reading?.humidity ?? 0),
      probability,
      probabilityText: formatPercent(probability),
      status: normalizeStatus(prediction),
      embeddedReport: item.report ?? prediction?.report ?? null,
    };
  });
}

function normalizeReport(report, fallbackItem) {
  if (!report && !fallbackItem?.embeddedReport) {
    return null;
  }

  const source = report || fallbackItem.embeddedReport || {};
  return {
    rootCause: source.root_cause ?? source.rootCause ?? "No root cause available.",
    recommendedAction: source.recommended_action ?? source.recommendedAction ?? "No recommendation available.",
    maintenanceSchedule: source.maintenance_schedule ?? source.maintenanceSchedule ?? "No schedule assigned.",
    temperatureAnalysis: source.temperature_analysis ?? source.temperatureAnalysis ?? "",
    failureExplanation: source.failure_explanation ?? source.failureExplanation ?? "",
    maintenanceTimePrediction:
      source.maintenance_time_prediction ??
      source.maintenanceTimePrediction ??
      "Maintenance window not estimated yet.",
    finalStatusSummary: source.final_status_summary ?? source.finalStatusSummary ?? "",
  };
}

function narrativeTemperature(selected, report) {
  if (report?.temperatureAnalysis) {
    return report.temperatureAnalysis;
  }

  const safe = 90;
  const current = Number(selected?.temperature ?? 0);
  const diff = current - safe;
  const relation = diff > 0 ? "exceeds" : "is below";
  return `The machine is currently operating at ${current.toFixed(1)}C, which ${relation} the safe threshold of ${safe}C by ${Math.abs(diff).toFixed(1)}C.`;
}

function narrativeCondition(selected, report) {
  return `Machine ${selected.machineId} currently reports a failure probability of ${selected.probabilityText} and is classified as ${selected.status.toUpperCase()}. ${narrativeTemperature(selected, report)} This operational snapshot indicates ${selected.status === "critical" ? "an immediate reliability threat" : selected.status === "warning" ? "an elevated mechanical stress pattern" : "a controlled and stable operating profile"} under present refinery conditions.`;
}

function reportHighlightClass(status) {
  if (status === "critical") {
    return "report-highlight report-highlight--danger";
  }
  if (status === "warning") {
    return "report-highlight report-highlight--warning";
  }
  return "report-highlight report-highlight--safe";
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

function buildDownloadText(selected, report) {
  return [
    "SentinelIQ Industrial Maintenance Report",
    "======================================",
    `Machine ID: ${selected.machineId}`,
    `Timestamp: ${formatDateTime(selected.timestamp)}`,
    `Status: ${selected.status}`,
    `Failure Probability: ${selected.probabilityText}`,
    "",
    narrativeCondition(selected, report),
    "",
    `Root Cause Analysis: ${report.rootCause}`,
    "",
    `Maintenance Time Prediction: ${report.maintenanceTimePrediction}`,
    "",
    `Maintenance Scheduling: ${report.maintenanceSchedule}`,
    "",
    `Recommended Action: ${report.recommendedAction}`,
    "",
    `Final Summary: ${report.finalStatusSummary || "Status reviewed."}`,
  ].join("\n");
}

export default function ReportsPage() {
  usePageTitle("Reports");

  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadHistory = useCallback(
    async (showLoader = false) => {
      if (showLoader) {
        setLoading(true);
      }

      try {
        setError("");
        const response = await sentinelService.getHistory();
        const normalized = normalizeHistory(response);
        setHistory(normalized);
        setLastUpdated(new Date());

        setSelected((prev) => {
          if (!normalized.length) {
            setReport(null);
            return null;
          }

          if (!prev) {
            return normalized[0];
          }

          return normalized.find((item) => item.id === prev.id) || normalized[0];
        });
      } catch (requestError) {
        setError(flattenError(requestError));
      } finally {
        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    loadHistory(true);
  }, [loadHistory]);

  usePolling(() => loadHistory(false), 35000, [loadHistory]);

  useEffect(() => {
    let active = true;

    async function loadSelectedReport() {
      if (!selected) {
        setReport(null);
        return;
      }

      setMessage("");
      if (!selected.reportId) {
        setReport(normalizeReport(null, selected));
        return;
      }

      setLoadingReport(true);
      try {
        const response = await sentinelService.getReport(selected.reportId);
        if (active) {
          setReport(normalizeReport(response, selected));
        }
      } catch (requestError) {
        if (active) {
          const fallback = normalizeReport(null, selected);
          setReport(fallback);
          if (!fallback) {
            setError(flattenError(requestError));
          }
        }
      } finally {
        if (active) {
          setLoadingReport(false);
        }
      }
    }

    loadSelectedReport();
    return () => {
      active = false;
    };
  }, [selected]);

  async function handleEmail() {
    if (!selected?.reportId) {
      setError("No report is available for this record.");
      return;
    }

    setSendingEmail(true);
    setError("");
    setMessage("");
    try {
      const response = await sentinelService.sendReportEmail(selected.reportId);
      setMessage(response?.message || `Report email sent for ${selected.machineId}.`);
      await loadHistory(false);
    } catch (requestError) {
      setError(flattenError(requestError));
    } finally {
      setSendingEmail(false);
    }
  }

  function handleDownload() {
    if (!selected || !report) {
      return;
    }

    const blob = new Blob([buildDownloadText(selected, report)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sentineliq-report-${selected.machineId}-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Report download started.");
  }

  function handlePrint() {
    window.print();
  }

  const selectedNarrative = useMemo(() => {
    if (!selected || !report) {
      return null;
    }

    return {
      condition: narrativeCondition(selected, report),
      rootCause: report.rootCause,
      explanation:
        report.failureExplanation ||
        "Risk appears tied to combined deviations in temperature, pressure, and vibration behavior.",
      maintenanceTime: report.maintenanceTimePrediction,
      schedule: report.maintenanceSchedule,
      recommendation: report.recommendedAction,
      summary: report.finalStatusSummary || `Current status remains ${selected.status.toUpperCase()}.`,
    };
  }, [selected, report]);

  return (
    <section className="page-shell reports-page">
      <div className="page-head no-print">
        <div>
          <h1>AI Maintenance Reports</h1>
          <p>Professional narrative maintenance intelligence for refinery asset reliability.</p>
        </div>

        <div className="page-actions">
          {lastUpdated ? <span className="reports-page__updated">Updated {lastUpdated.toLocaleTimeString("en-IN")}</span> : null}
          <Button variant="ghost" onClick={() => loadHistory(true)}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <p className="inline-error">{error}</p> : null}
      {message ? <p className="inline-info">{message}</p> : null}

      <div className="reports-layout">
        <Card title="Prediction History" subtitle="Select a machine event to inspect full report">
          {loading ? (
            <div className="reports-loading">
              <div className="spinner-ring" />
              <p>Loading report history...</p>
            </div>
          ) : history.length ? (
            <div className="reports-history">
              {history.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelected(item)}
                  className={`reports-history__item ${selected?.id === item.id ? "reports-history__item--active" : ""}`}
                >
                  <strong>{item.machineId}</strong>
                  <small>{formatDateTime(item.timestamp)}</small>
                  <span>{item.probabilityText}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="reports-empty">No report history yet. Run predictions to build maintenance records.</p>
          )}
        </Card>

        <Card
          className="reports-detail"
          title={selected ? `Maintenance Report - ${selected.machineId}` : "Maintenance Report"}
          subtitle={selected ? formatDateTime(selected.timestamp) : "Select an event from history"}
          actions={
            selected ? (
              <div className="no-print reports-detail__actions">
                <Button variant="ghost" size="sm" onClick={handleDownload} disabled={!report}>
                  Download Report
                </Button>
                <Button variant="ghost" size="sm" onClick={handlePrint} disabled={!report}>
                  Print
                </Button>
                <Button size="sm" onClick={handleEmail} disabled={!selected?.reportId || sendingEmail}>
                  {sendingEmail ? "Sending..." : "Email Report"}
                </Button>
              </div>
            ) : null
          }
        >
          {loadingReport ? (
            <div className="reports-loading">
              <div className="spinner-ring" />
              <p>Loading selected report...</p>
            </div>
          ) : !selectedNarrative ? (
            <p className="reports-empty">Select a report to view narrative maintenance analysis.</p>
          ) : (
            <article className="narrative-report">
              <header className="narrative-report__header">
                <div>
                  <h2>{selected.machineId}</h2>
                  <p>{formatDateTime(selected.timestamp)}</p>
                </div>
                <div className="narrative-report__meta">
                  <Badge value={selected.status} />
                  <strong>{selected.probabilityText}</strong>
                </div>
              </header>

              <p className="narrative-report__paragraph">{selectedNarrative.condition}</p>

              <section className={reportHighlightClass(selected.status)}>
                <h3>Root Cause Analysis</h3>
                <p>{selectedNarrative.rootCause}</p>
                <p>{selectedNarrative.explanation}</p>
              </section>

              <section className="narrative-block narrative-block--time">
                <h3>Estimated Safe Operating Time Remaining</h3>
                <p>{selectedNarrative.maintenanceTime}</p>
              </section>

              <section className="narrative-block">
                <h3>Maintenance Scheduling</h3>
                <p>{selectedNarrative.schedule}</p>
              </section>

              <section className="narrative-block">
                <h3>Recommended Action</h3>
                <p>{selectedNarrative.recommendation}</p>
              </section>

              <section className="narrative-block narrative-block--summary">
                <h3>Final Status Summary</h3>
                <p>{selectedNarrative.summary}</p>
              </section>
            </article>
          )}
        </Card>
      </div>
    </section>
  );
}
