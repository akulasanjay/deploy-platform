import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
});

export interface App {
  id: number;
  name: string;
  repo_url: string;
  runtime: string;
  created_at: string;
}

export interface Deployment {
  id: number;
  app_id: number;
  environment: string;
  version: string;
  status: string;
  is_rollback: boolean;
  rolled_back_from: number | null;
  rollback_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
}

export const getApps = () => api.get<App[]>("/api/apps");
export const getApp = (id: number) => api.get<App>(`/api/apps/${id}`);
export const createApp = (data: { name: string; repo_url: string; runtime: string }) =>
  api.post<App>("/api/apps", data);
export const deploy = (appId: number, data: { environment: string; version: string }) =>
  api.post<Deployment>(`/api/apps/${appId}/deploy`, data);
export const promote = (appId: number, data: { from_environment: string; version: string }) =>
  api.post<Deployment>(`/api/apps/${appId}/promote`, data);
export const approve = (appId: number, data: { approved_by: string; approved: boolean }) =>
  api.post<Deployment>(`/api/apps/${appId}/approve`, data);
export const rollback = (appId: number, data: { environment: string; reason?: string }) =>
  api.post<Deployment>(`/api/apps/${appId}/rollback`, data);
export const getDeployments = (appId: number) =>
  api.get<Deployment[]>(`/api/apps/${appId}/deployments`);
