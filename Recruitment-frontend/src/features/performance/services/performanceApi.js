import axios from "axios";
import baseURL from "../../../utils/apiClient";
import { clearInternalSession } from "../../../redux/authSlice";

const http = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshPromise = null;

// Get authorization headers
const getAuthHeaders = () => {
  const token = localStorage.getItem("accessToken");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
};

// Refresh access token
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

// Shared request function with automatic token refresh
async function requestWithRefresh(config) {
  try {
    return await http.request({
      ...config,
      headers: {
        ...config.headers,
        ...getAuthHeaders(),
      },
    });
  } catch (error) {
    if (error.response?.status !== 401) {
      throw error;
    }

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const newAccessToken = await refreshPromise;

      // Retry the original request once
      return await http.request({
        ...config,
        headers: {
          ...config.headers,
          Authorization: `Bearer ${newAccessToken}`,
        },
      });
    } catch (refreshError) {
      clearInternalSession();
      throw refreshError;
    }
  }
}

export function getApiErrorMessage(
  error,
  fallback = "Something went wrong.",
) {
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
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/dashboard",
  });

  return data;
}

// Roles (derived from the existing employee role model)
export async function fetchKraRoles() {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/roles",
  });

  return Array.isArray(data) ? data : [];
}

// KRA Templates
export async function fetchKraTemplates(filters = {}) {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/templates",
    params: buildParams(filters),
  });

  return Array.isArray(data) ? data : [];
}

export async function fetchKraTemplateById(id) {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: `/performance/templates/${id}`,
  });

  return data;
}

export async function createKraTemplate(payload) {
  const { data } = await requestWithRefresh({
    method: "POST",
    url: "/performance/templates",
    data: payload,
  });

  return data;
}

export async function updateKraTemplate(id, payload) {
  const { data } = await requestWithRefresh({
    method: "PATCH",
    url: `/performance/templates/${id}`,
    data: payload,
  });

  return data;
}

export async function deleteKraTemplate(id) {
  const { data } = await requestWithRefresh({
    method: "DELETE",
    url: `/performance/templates/${id}`,
  });

  return data;
}

// Employees directory
export async function fetchAssignableEmployees(filters = {}) {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/employees",
    params: buildParams(filters),
  });

  return Array.isArray(data) ? data : [];
}

// KRA Assignments
export async function fetchKraAssignments(filters = {}) {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/assignments",
    params: buildParams(filters),
  });

  return Array.isArray(data) ? data : [];
}

export async function fetchMyKraAssignments() {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: "/performance/assignments/my",
  });

  return Array.isArray(data) ? data : [];
}

export async function fetchKraAssignmentById(id) {
  const { data } = await requestWithRefresh({
    method: "GET",
    url: `/performance/assignments/${id}`,
  });

  return data;
}

export async function createKraAssignments(payload) {
  const { data } = await requestWithRefresh({
    method: "POST",
    url: "/performance/assignments",
    data: payload,
  });

  return data;
}

export async function updateKraTaskProgress(
  assignmentId,
  taskId,
  payload,
) {
  const { data } = await requestWithRefresh({
    method: "PATCH",
    url: `/performance/assignments/${assignmentId}/tasks/${taskId}`,
    data: payload,
  });

  return data;
}

export async function updateKraAssignmentStatus(
  assignmentId,
  payload,
) {
  const { data } = await requestWithRefresh({
    method: "PATCH",
    url: `/performance/assignments/${assignmentId}/status`,
    data: payload,
  });

  return data;
}

export async function deleteKraAssignment(assignmentId) {
  const { data } = await requestWithRefresh({
    method: "DELETE",
    url: `/performance/assignments/${assignmentId}`,
  });

  return data;
}