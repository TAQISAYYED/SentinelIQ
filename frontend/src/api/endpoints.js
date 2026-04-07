import api from "./axios";

function toList(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
}

export const authApi = {
  login: async (payload) => {
    const { data } = await api.post("auth/login/", payload);
    return data;
  },
  register: async (payload) => {
    const { data } = await api.post("auth/register/", payload);
    return data;
  },
  me: async () => {
    const { data } = await api.get("auth/me/");
    return data;
  },
};

export const dashboardApi = {
  getKpi: async () => {
    const { data } = await api.get("kpi/");
    return data;
  },
  getTimeline: async (params = {}) => {
    const { data } = await api.get("timeline/", { params });
    return toList(data);
  },
};

export const predictionApi = {
  predict: async (payload) => {
    const { data } = await api.post("predict/", payload);
    return data;
  },
};

export const machinesApi = {
  getMachines: async () => {
    const { data } = await api.get("machines/");
    return toList(data);
  },
  addMachine: async (payload) => {
    const { data } = await api.post("machines/", payload);
    return data;
  },
};

export const alertsApi = {
  getAlerts: async () => {
    const { data } = await api.get("alerts/");
    return toList(data);
  },
};

export const reportsApi = {
  getHistory: async () => {
    const { data } = await api.get("history/");
    return toList(data);
  },
  getReport: async (id) => {
    const { data } = await api.get(`report/${id}/`);
    return data;
  },
  emailReport: async (id) => {
    const { data } = await api.post(`report/${id}/email/`);
    return data;
  },
  downloadReport: async (id) => {
    const response = await api.get(`report/${id}/download/`, { responseType: "blob" });
    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const fileName = match?.[1] || `sentineliq-report-${id}.pdf`;
    return { blob: response.data, fileName };
  },
};
