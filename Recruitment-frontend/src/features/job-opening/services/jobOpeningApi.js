
import apiClient from "../../../utils/apiClient";

// Remove empty filters before sending API requests
const buildParams = (filters = {}) => {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) =>
        value !== undefined &&
        value !== null &&
        value !== ""
    )
  );
};

// ===============================
// JOB OPENING APIs
// ===============================

// Get all job openings
export const fetchJobOpenings = async (filters = {}) => {
  const params = buildParams(filters);

  const { data } = await apiClient.get("/jobs", {
    params,
  });

  return Array.isArray(data) ? data : [];
};

// Create a job opening
export const createJobOpening = async (payload) => {
  const { data } = await apiClient.post("/jobs", payload);

  return data;
};

// Update job opening status
export const updateJobOpeningStatus = async (id, body) => {
  const { data } = await apiClient.patch(
    `/jobs/${id}/status`,
    body
  );

  return data;
};

// ===============================
// REQUISITION APIs
// ===============================

// Get all requisitions
export const fetchRequisitions = async (filters = {}) => {
  const params = buildParams(filters);

  const { data } = await apiClient.get("/requisitions", {
    params,
  });

  return Array.isArray(data) ? data : [];
};

// Create a requisition
export const createRequisition = async (payload) => {
  const { data } = await apiClient.post(
    "/requisitions",
    payload
  );

  return data;
};

// Approve or decline a requisition
export const reviewRequisition = async (id, body) => {
  const { data } = await apiClient.patch(
    `/requisitions/${id}/review`,
    body
  );

  return data;
};
