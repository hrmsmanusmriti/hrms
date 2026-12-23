import axios from "axios";
import { clearInternalSession } from "../redux/authSlice";

const baseURL = "http://localhost:3000";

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

async function getValidRefreshPromise() {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function request(method, url, { data, config = {}, retried = false } = {}) {
  const token = localStorage.getItem("accessToken");
  const headers = {
    "Content-Type": "application/json",
    ...(config.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    return await axios.request({
      ...config,
      baseURL,
      method,
      url,
      data,
      headers,
    });
  } catch (error) {
    if (error?.response?.status === 401 && !retried) {
      try {
        await getValidRefreshPromise();
      } catch (refreshError) {
        clearInternalSession();
        throw refreshError;
      }
      return await request(method, url, { data, config, retried: true });
    }
    throw error;
  }
}

const http = {
  get: (url, config) => request("GET", url, { config }),
  post: (url, data, config) => request("POST", url, { data, config }),
  patch: (url, data, config) => request("PATCH", url, { data, config }),
  put: (url, data, config) => request("PUT", url, { data, config }),
  delete: (url, config) => request("DELETE", url, { config }),
};

export function getApiErrorMessage(error, fallback = "Something went wrong.") {
  const msg = error?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(", ");
  if (typeof msg === "string" && msg.trim()) return msg;
  if (typeof error?.message === "string" && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export function buildParams(filters = {}) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

export { http };
export default baseURL;
