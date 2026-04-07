import {
  alertsApi,
  dashboardApi,
  machinesApi,
  predictionApi,
  reportsApi,
} from "../api/endpoints";

export const sentinelService = {
  getKpi: dashboardApi.getKpi,
  getTimeline: dashboardApi.getTimeline,
  getAlerts: alertsApi.getAlerts,
  getMachines: machinesApi.getMachines,
  addMachine: machinesApi.addMachine,
  runPrediction: predictionApi.predict,
  getHistory: reportsApi.getHistory,
  getReport: reportsApi.getReport,
  sendReportEmail: reportsApi.emailReport,
  downloadReportPdf: reportsApi.downloadReport,
};
