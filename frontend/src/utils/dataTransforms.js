export function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function extractProbability(source) {
  const raw =
    source?.failure_probability ??
    source?.probability ??
    source?.prediction_probability ??
    source?.ensemble_probability ??
    source?.prediction?.ensemble_probability ??
    source?.prediction?.probability ??
    (source?.failure ? 1 : 0);

  const value = toNumber(raw);
  return value > 1 ? value / 100 : value;
}

export function normalizeStatus(source) {
  const value = String(
    source?.status ??
      source?.severity ??
      source?.prediction_status ??
      source?.prediction?.status ??
      source ??
      "healthy",
  )
    .trim()
    .toLowerCase();

  if (["critical", "failure", "high"].includes(value)) {
    return "critical";
  }

  if (["warning", "medium"].includes(value)) {
    return "warning";
  }

  return "healthy";
}

export function formatPercent(probability) {
  const safe = toNumber(probability);
  return `${Math.max(0, Math.min(100, safe * 100)).toFixed(1)}%`;
}

export function flattenError(error) {
  if (!error) {
    return "Unexpected error.";
  }

  if (typeof error === "string") {
    return error;
  }

  const data = error?.response?.data;
  if (!data) {
    return error.message || "Unable to reach server.";
  }

  if (typeof data === "string") {
    return data;
  }

  const values = Object.values(data).flat();
  if (!values.length) {
    return "Request failed.";
  }

  return values.join(" ");
}
