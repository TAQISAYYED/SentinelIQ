import { useState } from "react";
import "./SensorForm.css";

export default function SensorForm() {
  const [formData, setFormData] = useState({
    device_name: "",
    device_type: "pump",
    temperature: "",
    humidity: "",
    pressure: "",
    voltage: "",
    current: "",
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    setFormData({ ...formData, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://127.0.0.1:8000/api/sensor-readings/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        setResult(data);
      } else {
        setError(JSON.stringify(data));
      }
    } catch {
      setError("Cannot connect to backend. Is the server running?");
    } finally {
      setLoading(false);
    }
  };

  const riskClass = result?.risk_level ? `sensor-form__value--${String(result.risk_level).toLowerCase()}` : "";
  const anomalyClass = result?.anomaly ? "sensor-form__value--critical" : "sensor-form__value--healthy";

  return (
    <div className="sensor-form">
      <h2 className="sensor-form__title">Submit Sensor Reading</h2>
      <p className="sensor-form__subtitle">Enter pump or valve sensor data for analysis</p>

      <form onSubmit={handleSubmit} className="sensor-form__form">
        <div className="sensor-form__row">
          <div className="sensor-form__field">
            <label>Device Name</label>
            <input
              name="device_name"
              value={formData.device_name}
              onChange={handleChange}
              placeholder="e.g. Pump-01"
              required
            />
          </div>
          <div className="sensor-form__field">
            <label>Device Type</label>
            <select name="device_type" value={formData.device_type} onChange={handleChange}>
              <option value="pump">Pump</option>
              <option value="valve">Valve</option>
              <option value="motor">Motor</option>
              <option value="compressor">Compressor</option>
            </select>
          </div>
        </div>

        <div className="sensor-form__row">
          <div className="sensor-form__field">
            <label>Temperature (C)</label>
            <input
              name="temperature"
              type="number"
              step="0.01"
              value={formData.temperature}
              onChange={handleChange}
              placeholder="e.g. 75.5"
              required
            />
          </div>
          <div className="sensor-form__field">
            <label>Humidity (%)</label>
            <input
              name="humidity"
              type="number"
              step="0.01"
              value={formData.humidity}
              onChange={handleChange}
              placeholder="e.g. 60.0"
              required
            />
          </div>
        </div>

        <div className="sensor-form__row">
          <div className="sensor-form__field">
            <label>Pressure (bar)</label>
            <input
              name="pressure"
              type="number"
              step="0.01"
              value={formData.pressure}
              onChange={handleChange}
              placeholder="e.g. 4.2"
              required
            />
          </div>
          <div className="sensor-form__field">
            <label>Voltage (V)</label>
            <input
              name="voltage"
              type="number"
              step="0.01"
              value={formData.voltage}
              onChange={handleChange}
              placeholder="e.g. 220.0"
              required
            />
          </div>
        </div>

        <div className="sensor-form__row">
          <div className="sensor-form__field">
            <label>Current (A)</label>
            <input
              name="current"
              type="number"
              step="0.01"
              value={formData.current}
              onChange={handleChange}
              placeholder="e.g. 12.5"
              required
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="sensor-form__submit">
          {loading ? "Analyzing..." : "Submit and Analyze"}
        </button>
      </form>

      {error && <div className="sensor-form__error">{error}</div>}

      {result && (
        <div className="sensor-form__result">
          <h3>Analysis Result</h3>
          <div className="sensor-form__result-grid">
            <div className="sensor-form__result-card">
              <span className="sensor-form__label">Status</span>
              <span className={`sensor-form__value ${anomalyClass}`}>{result.anomaly ? "ANOMALY" : "NORMAL"}</span>
            </div>
            <div className="sensor-form__result-card">
              <span className="sensor-form__label">Risk Level</span>
              <span className={`sensor-form__value ${riskClass}`}>{result.risk_level || "N/A"}</span>
            </div>
            <div className="sensor-form__result-card">
              <span className="sensor-form__label">Confidence</span>
              <span className="sensor-form__value">
                {result.confidence ? `${(result.confidence * 100).toFixed(1)}%` : "N/A"}
              </span>
            </div>
          </div>
          {result.report && <pre className="sensor-form__report">{result.report}</pre>}
        </div>
      )}
    </div>
  );
}
