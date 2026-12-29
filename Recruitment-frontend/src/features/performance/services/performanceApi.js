import { http, getApiErrorMessage, buildParams } from "../../../utils/apiClient";

export { getApiErrorMessage };

// Metadata & Dashboard
export async function fetchRatingScales() {
  const { data } = await http.get("/performance/rating-scales");
  return Array.isArray(data) ? data : [];
}

export async function fetchDepartmentsAndDesignations() {
  const { data } = await http.get("/performance/departments-and-designations");
  return data;
}

export async function fetchPerformanceDashboard() {
  const { data } = await http.get("/performance/dashboard");
  return data;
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

// KRA Items Library
export async function fetchKraItems(filters = {}) {
  const { data } = await http.get("/performance/kra-items", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchKraItemById(id) {
  const { data } = await http.get(`/performance/kra-items/${id}`);
  return data;
}

export async function createKraItem(payload) {
  const { data } = await http.post("/performance/kra-items", payload);
  return data;
}

export async function updateKraItem(id, payload) {
  const { data } = await http.patch(`/performance/kra-items/${id}`, payload);
  return data;
}

export async function deleteKraItem(id) {
  const { data } = await http.delete(`/performance/kra-items/${id}`);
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

export async function updateKraAssignment(assignmentId, payload) {
  const { data } = await http.patch(
    `/performance/assignments/${assignmentId}`,
    payload,
  );
  return data;
}

export async function updateKraTaskProgress(assignmentId, taskId, payload) {
  const { data } = await http.patch(
    `/performance/assignments/${assignmentId}/tasks/${taskId}`,
    payload,
  );
  return data;
}

export async function updateKraAssignmentTargets(assignmentId, payload) {
  const { data } = await http.patch(
    `/performance/assignments/${assignmentId}/targets`,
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

// Appraisal Templates
export async function fetchAppraisalTemplates() {
  const { data } = await http.get("/performance/appraisal-templates");
  return Array.isArray(data) ? data : [];
}

export async function createAppraisalTemplate(payload) {
  const { data } = await http.post("/performance/appraisal-templates", payload);
  return data;
}

export async function updateAppraisalTemplate(id, payload) {
  const { data } = await http.patch(
    `/performance/appraisal-templates/${id}`,
    payload,
  );
  return data;
}

export async function deleteAppraisalTemplate(id) {
  const { data } = await http.delete(`/performance/appraisal-templates/${id}`);
  return data;
}


















// Appraisal Cycles
export async function fetchAppraisalCycles(filters = {}) {
  const { data } = await http.get("/performance/cycles", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchAppraisalCycleById(id) {
  const { data } = await http.get(`/performance/cycles/${id}`);
  return data;
}

export async function createAppraisalCycle(payload) {
  const { data } = await http.post("/performance/cycles", payload);
  return data;
}

export async function updateAppraisalCycle(id, payload) {
  const { data } = await http.patch(`/performance/cycles/${id}`, payload);
  return data;
}

export async function launchAppraisalCycle(id, payload = {}) {
  const { data } = await http.post(`/performance/cycles/${id}/launch`, payload);
  return data;
}

export async function closeAppraisalCycle(id) {
  const { data } = await http.patch(`/performance/cycles/${id}/close`);
  return data;
}

// Employee Appraisals
export async function fetchEmployeeAppraisals(filters = {}) {
  const { data } = await http.get("/performance/appraisals", {
    params: buildParams(filters),
  });
  return Array.isArray(data) ? data : [];
}

export async function fetchMyAppraisals() {
  const { data } = await http.get("/performance/appraisals/my");
  return Array.isArray(data) ? data : [];
}

export async function fetchAppraisalById(id) {
  const { data } = await http.get(`/performance/appraisals/${id}`);
  return data;
}

export async function submitSelfReview(id, payload) {
  const { data } = await http.patch(
    `/performance/appraisals/${id}/self-review`,
    payload,
  );
  return data;
}

export async function submitManagerReview(id, payload) {
  const { data } = await http.patch(
    `/performance/appraisals/${id}/manager-review`,
    payload,
  );
  return data;
}

export async function hrApproveAppraisal(id, payload) {
  const { data } = await http.patch(
    `/performance/appraisals/${id}/hr-approve`,
    payload,
  );
  return data;
}

export async function assignAppraisalReviewer(id, reviewerId) {
  const { data } = await http.patch(`/performance/appraisals/${id}/reviewer`, {
    reviewerId,
  });
  return data;
}

export async function acknowledgeAppraisal(id) {
  const { data } = await http.patch(
    `/performance/appraisals/${id}/acknowledge`,
  );
  return data;
}
