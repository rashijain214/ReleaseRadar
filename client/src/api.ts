import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 20000
});
api.interceptors.request.use((request) => {
  const token = localStorage.getItem("releaseradar_token");
  if (token) request.headers.Authorization = `Bearer ${token}`;
  return request;
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error || error.message || "The request could not be completed.";
  }
  return "The request could not be completed.";
}
