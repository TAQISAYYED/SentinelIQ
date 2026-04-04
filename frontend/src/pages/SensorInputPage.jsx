import { useEffect, useMemo, useState } from "react";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import InputField from "../components/ui/InputField";
import { sentinelService } from "../services/sentinelService";
import {
  extractProbability,
  flattenError,
  formatPercent,
  normalizeStatus,
  toNumber,
} from "../utils/dataTransforms";
import usePageTitle from "../hooks/usePageTitle";
import "../components/ui/Card.css";
import "../components/ui/Button.css";
import "../components/ui/Badge.css";
import "../components/ui/InputField.css";
import "./SensorInputPage.css";

const defaultMachines = ["PUMP_1", "PUMP_2", "COMP_1", "COMP_2", "VALVE_1", "VALVE_2"];

const initialValues = {
  machine_id: "PUMP_1",
  temperature: "",
  pressure: "",
  vibration: "",
  flow_rate: "",
  humidity: "",
};

function validate(values) {
  const errors = {};
  Object.entries(values).forEach(([key, value]) => {
    if (value === "" || value === null || value === undefined) {
      errors[key] = "Required";
      return;
    }

    if (key !== "machine_id") {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        errors[key] = "Must be numeric";
      } else if (numeric < 0) {
        errors[key] = "Cannot be negative";
      }
    }
  });

  return errors;
}

function normalizeResult(payload) {
  const prediction = payload?.prediction?.prediction ?? payload?.prediction ?? payload;
  const probability = extractProbability(prediction);
  const status = normalizeStatus(prediction);

  return {
    status,
    probabilityText: formatPercent(probability),
    probability,
    message:
      status === "critical"
        ? "Critical risk detected. Immediate action is recommended."
        : status === "warning"
          ? "Elevated risk identified. Schedule maintenance soon."
          : "Machine appears stable under current conditions.",
    machineEncodingNote: payload?.machine_encoding_note || "",
    riskLayer: payload?.risk_layer || null,
  };
}

export default function SensorInputPage() {
  usePageTitle("Predictions");

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [serverMessage, setServerMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [machines, setMachines] = useState(defaultMachines);
  const [loadingMachines, setLoadingMachines] = useState(true);
  const [showAddMachine, setShowAddMachine] = useState(false);
  const [newMachineId, setNewMachineId] = useState("");
  const [addingMachine, setAddingMachine] = useState(false);

  const subtitle = useMemo(
    () => "Feed live telemetry into ML models and assess failure probability in real time.",
    [],
  );

  useEffect(() => {
    let mounted = true;

    async function loadMachines() {
      setLoadingMachines(true);
      try {
        const response = await sentinelService.getMachines();
        const fetched = (response || []).filter(Boolean);
        const merged = [...new Set([...defaultMachines, ...fetched])].sort();

        if (mounted) {
          setMachines(merged);
          setValues((prev) =>
            !merged.includes(prev.machine_id) && merged.length ? { ...prev, machine_id: merged[0] } : prev,
          );
        }
      } catch {
        if (mounted) {
          setMachines(defaultMachines);
        }
      } finally {
        if (mounted) {
          setLoadingMachines(false);
        }
      }
    }

    loadMachines();
    return () => {
      mounted = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  }

  async function handleAddMachine() {
    const normalized = newMachineId.trim().toUpperCase();
    setServerMessage("");
    setInfoMessage("");

    if (!normalized) {
      setServerMessage("Machine name is required.");
      return;
    }

    if (normalized.length < 2) {
      setServerMessage("Machine name must be at least 2 characters.");
      return;
    }

    setAddingMachine(true);
    try {
      await sentinelService.addMachine({ machine_id: normalized });
      setMachines((prev) => [...new Set([...prev, normalized])].sort());
      setValues((prev) => ({ ...prev, machine_id: normalized }));
      setNewMachineId("");
      setShowAddMachine(false);
      setInfoMessage(`Machine ${normalized} added successfully.`);
    } catch (requestError) {
      setServerMessage(flattenError(requestError));
    } finally {
      setAddingMachine(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerMessage("");
    setInfoMessage("");
    setResult(null);

    const validation = validate(values);
    if (Object.keys(validation).length) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        machine_id: values.machine_id,
        temperature: toNumber(values.temperature),
        pressure: toNumber(values.pressure),
        vibration: toNumber(values.vibration),
        flow_rate: toNumber(values.flow_rate),
        humidity: toNumber(values.humidity),
      };

      const response = await sentinelService.runPrediction(payload);
      const normalized = normalizeResult(response);
      setResult(normalized);
      if (normalized.machineEncodingNote) {
        setInfoMessage(normalized.machineEncodingNote);
      }
    } catch (requestError) {
      setServerMessage(flattenError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="page-shell predictions-page">
      <div className="page-head">
        <div>
          <h1>Failure Prediction Console</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      {serverMessage ? <p className="inline-error">{serverMessage}</p> : null}
      {infoMessage ? <p className="inline-info">{infoMessage}</p> : null}

      <div className="predictions-layout">
        <Card title="Sensor Input" subtitle="Submit latest machine telemetry">
          <form className="predictions-form" onSubmit={handleSubmit}>
            <div className="predictions-form__machine-row">
              <InputField
                as="select"
                name="machine_id"
                label="Machine ID"
                value={values.machine_id}
                onChange={handleChange}
                disabled={loadingMachines}
              >
                {machines.map((machine) => (
                  <option key={machine} value={machine}>
                    {machine}
                  </option>
                ))}
              </InputField>

              <Button type="button" variant="ghost" onClick={() => setShowAddMachine((prev) => !prev)}>
                + Add Machine
              </Button>
            </div>

            {showAddMachine ? (
              <div className="predictions-form__add-machine">
                <InputField
                  label="New Machine Name"
                  value={newMachineId}
                  onChange={(event) => setNewMachineId(event.target.value)}
                  placeholder="e.g. PUMP_9"
                />
                <Button type="button" variant="success" onClick={handleAddMachine} disabled={addingMachine}>
                  {addingMachine ? "Saving..." : "Save Machine"}
                </Button>
              </div>
            ) : null}

            <div className="predictions-form__grid">
              <InputField
                label="Temperature"
                name="temperature"
                type="number"
                step="0.01"
                value={values.temperature}
                onChange={handleChange}
                error={errors.temperature}
              />
              <InputField
                label="Pressure"
                name="pressure"
                type="number"
                step="0.01"
                value={values.pressure}
                onChange={handleChange}
                error={errors.pressure}
              />
              <InputField
                label="Vibration"
                name="vibration"
                type="number"
                step="0.01"
                value={values.vibration}
                onChange={handleChange}
                error={errors.vibration}
              />
              <InputField
                label="Flow Rate"
                name="flow_rate"
                type="number"
                step="0.01"
                value={values.flow_rate}
                onChange={handleChange}
                error={errors.flow_rate}
              />
              <InputField
                label="Humidity"
                name="humidity"
                type="number"
                step="0.01"
                value={values.humidity}
                onChange={handleChange}
                error={errors.humidity}
              />
            </div>

            <Button type="submit" disabled={submitting}>
              {submitting ? "Predicting..." : "Run Prediction"}
            </Button>
          </form>
        </Card>

        <Card title="Prediction Result" subtitle="Model output and operating status">
          {!result ? (
            <p className="predictions-result__placeholder">
              Run prediction to evaluate machine health and failure risk.
            </p>
          ) : (
            <div className={`predictions-result predictions-result--${result.status}`}>
              <div className="predictions-result__head">
                <Badge value={result.status} />
                <strong>{result.probabilityText}</strong>
              </div>
              <p>{result.message}</p>
              {result.riskLayer ? (
                <div className="predictions-result__meta">
                  <span>Model Probability: {(Number(result.riskLayer.base_probability || 0) * 100).toFixed(1)}%</span>
                  <span>Risk Adjustment: +{(Number(result.riskLayer.risk_adjustment || 0) * 100).toFixed(1)}%</span>
                </div>
              ) : null}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
