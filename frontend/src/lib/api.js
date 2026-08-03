// Axios API client with JWT auth + auto-refresh interceptor.
import axios from "axios";
import { useAuthStore } from "./auth";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API_BASE = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const t = useAuthStore.getState().accessToken;
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      useAuthStore.getState().refreshToken
    ) {
      original._retry = true;
      try {
        refreshing =
          refreshing ||
          axios.post(`${API_BASE}/auth/refresh`, {
            refresh_token: useAuthStore.getState().refreshToken,
          });
        const { data } = await refreshing;
        refreshing = null;
        useAuthStore.getState().setAuth(data);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch (e) {
        refreshing = null;
        useAuthStore.getState().logout();
      }
    }
    return Promise.reject(error);
  },
);

// Convenience API wrappers
export const authApi = {
  login: (email, password) => api.post("/auth/login", { email, password }),
  register: (payload) => api.post("/auth/register", payload),
  logout: () => api.post("/auth/logout"),
  me: () => api.get("/auth/me"),
  forgot: (email) => api.post("/auth/forgot-password", { email }),
  reset: (reset_token, new_password) =>
    api.post("/auth/reset-password", { reset_token, new_password }),
};

export const casesApi = {
  list: (params) => api.get("/cases", { params }),
  get: (id) => api.get(`/cases/${id}`),
  create: (payload) => api.post("/cases", payload),
  update: (id, payload) => api.put(`/cases/${id}`, payload),
  remove: (id) => api.delete(`/cases/${id}`),
  timeline: (id) => api.get(`/cases/${id}/timeline`),
};

export const clientsApi = {
  list: () => api.get("/clients"),
  get: (id) => api.get(`/clients/${id}`),
  create: (payload) => api.post("/clients", payload),
  update: (id, payload) => api.put(`/clients/${id}`, payload),
  remove: (id) => api.delete(`/clients/${id}`),
};

export const documentsApi = {
  list: (caseId) => api.get(`/cases/${caseId}/documents`),
  upload: (caseId, file, onProgress) => {
    const fd = new FormData();
    fd.append("file", file);
    return api.post(`/cases/${caseId}/documents/upload`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: onProgress,
    });
  },
  remove: (caseId, docId) => api.delete(`/cases/${caseId}/documents/${docId}`),
  downloadUrl: (caseId, docId) =>
    `${API_BASE}/cases/${caseId}/documents/${docId}/download`,
};

export const ragApi = {
  query: (caseId, query, top_k = 5) =>
    api.post(`/cases/${caseId}/rag/query`, { query, top_k }),
  stats: (caseId) => api.get(`/cases/${caseId}/rag/stats`),
};

export const aiApi = {
  skills: () => api.get("/ai/skills"),
  run: (payload) => api.post("/ai/skills/run", payload),
  logs: () => api.get("/ai/logs"),
};

export const subsApi = {
  plans: () => api.get("/subscriptions/plans"),
  me: () => api.get("/subscriptions/me"),
  upgrade: (plan_key) => api.post("/subscriptions/upgrade", { plan_key }),
  downgrade: (plan_key) => api.post("/subscriptions/downgrade", { plan_key }),
  cancel: () => api.post("/subscriptions/cancel"),
  checkout: (plan_key, billing_cycle = "monthly") =>
    api.post("/subscriptions/checkout", { plan_key, billing_cycle }),
};

export const usageApi = {
  current: () => api.get("/usage/current"),
  history: () => api.get("/usage/history"),
  invoices: () => api.get("/billing/invoices"),
};

export const auditApi = {
  logs: (params) => api.get("/audit/logs", { params }),
};

export const adminApi = {
  analytics: () => api.get("/admin/analytics"),
};

export const transcriptsApi = {
  list: (case_id) => api.get("/transcripts", { params: { case_id } }),
  save: (payload) => api.post("/transcripts", payload),
  update: (id, payload) => api.put(`/transcripts/${id}`, payload),
  remove: (id) => api.delete(`/transcripts/${id}`),
  uploadAudio: (caseId, file, language) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("case_id", caseId);
    fd.append("language", language);
    return api.post("/transcripts/upload-audio", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

// legacy grammar (used from DictationPage for AI grammar polish)
export const grammarApi = {
  cleanup: (text, language = "en-IN") =>
    api.post("/grammar/cleanup", { text, language }),
};
