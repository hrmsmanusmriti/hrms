
import { http, buildParams } from "../../../utils/apiClient";

// ===============================
// JOB OPENING APIs
// ===============================

export const fetchJobOpenings = async (filters = {}) => {
  const params = buildParams(filters);
  const { data } = await http.get("/jobs", { params });
  return Array.isArray(data) ? data : [];
};

export const createJobOpening = async (payload) => {
  const { data } = await http.post("/jobs", payload);
  return data;
};

export const updateJobOpeningStatus = async (id, body) => {
  const { data } = await http.patch(`/jobs/${id}/status`, body);
  return data;
};

// ===============================
// REQUISITION APIs
// ===============================

export const fetchRequisitionLookups = async () => {
  const { data } = await http.get("/requisitions/lookups");
  return data;
};

export const fetchRequisitions = async (filters = {}) => {
  const params = buildParams(filters);
  const { data } = await http.get("/requisitions", { params });
  return Array.isArray(data) ? data : [];
};

export const createRequisition = async (payload) => {
  const { data } = await http.post("/requisitions", payload);
  return data;
};

export const hrReviewRequisition = async (id, body) => {
  const { data } = await http.patch(`/requisitions/${id}/hr-review`, body);
  return data;
};

export const adminDecisionRequisition = async (id, body) => {
  const { data } = await http.patch(`/requisitions/${id}/admin-decision`, body);
  return data;
};
