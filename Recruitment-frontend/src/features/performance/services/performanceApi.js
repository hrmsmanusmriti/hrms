import axios from "axios";
import baseURL from "../../../utils/apiClient";
import { clearInternalSession } from "../../../redux/authSlice";

const http = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

async function refreshAccessToken() {
  const refreshToken = localStorage.getItem("refreshToken");
  if (!refreshToken) {
    throw new Error("Session expired. Please log in again.");
  }

  const { data } = await axios.post(`${baseURL}/auth/refresh`, {
    refreshToken,
  });

  if (!data?.accessToken || !data?.refreshToken) {
    throw new Error("Invalid token refresh response");
  }

  localStorage.setItem("accessToken", data.accessToken);
  localStorage.setItem("refreshToken", data.refreshToken);
  return data.accessToken;
}

http.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }
        const newAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return http(originalRequest);
      } catch (refreshError) {
        clearInternalSession();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error, fallback = "Something went wrong.") {
  const msg = error?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(", ");
  if (typeof msg === "string" && msg.trim()) return msg;
  if (typeof error?.message === "string" && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function buildParams(filters = {}) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

// Dashboard
export async function fetchPerformanceDashboard() {
  const { data } = await http.get("/performance/dashboard");
  return data;
}

// Roles (derived from the existing employee role model)
export async function fetchKraRoles() {
  const { data } = await http.get("/performance/roles");
  return Array.isArray(data) ? data : [];
}

// KRA Templates
export async function fetchKraTemplates(filters = {}) {
  const { data } = await http.get("/performance/templates", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchKraTemplateById(id) {
  const { data } = await http.get(`/performance/templates/${id}`);
  return data;
}

export async function createKraTemplate(payload) {
  const { data } = await http.post("/performance/templates", payload);
  return data;
}

export async function updateKraTemplate(id, payload) {
  const { data } = await http.patch(`/performance/templates/${id}`, payload);
  return data;
}

export async function deleteKraTemplate(id) {
  const { data } = await http.delete(`/performance/templates/${id}`);
  return data;
}

// Employees directory
export async function fetchAssignableEmployees(filters = {}) {
  const { data } = await http.get("/performance/employees", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

// KRA Assignments
export async function fetchKraAssignments(filters = {}) {
  const { data } = await http.get("/performance/assignments", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchMyKraAssignments() {
  const { data } = await http.get("/performance/assignments/my");
  return Array.isArray(data) ? data : [];
}

export async function fetchKraAssignmentById(id) {
  const { data } = await http.get(`/performance/assignments/${id}`);
  return data;
}

export async function createKraAssignments(payload) {
  const { data } = await http.post("/performance/assignments", payload);
  return data;
}

export async function updateKraTaskProgress(assignmentId, taskId, payload) {
  const { data } = await http.patch(
    `/performance/assignments/${assignmentId}/tasks/${taskId}`,
    payload,
  );
  return data;
}

export async function updateKraAssignmentStatus(assignmentId, payload) {
  const { data } = await http.patch(
    `/performance/assignments/${assignmentId}/status`,
    payload,
  );
  return data;
}

export async function deleteKraAssignment(assignmentId) {
  const { data } = await http.delete(`/performance/assignments/${assignmentId}`);
  return data;
}
