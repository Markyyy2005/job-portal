const BASE = '/api';

async function request(
  path,
  {
    method = 'GET',
    body,
    token,
    isForm = false,
  } = {}
) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!isForm && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: isForm
      ? body
      : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });

  const contentType = res.headers.get('content-type') || '';

  const data = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : null;

  if (!res.ok) {
    throw new Error(
      data?.error || `Request failed (${res.status})`
    );
  }

  return data;
}

export const api = {
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: {
        email: String(email || '').trim().toLowerCase(),
        password: String(password || ''),
      },
    }),

  loginWithGoogle: (credential) =>
    request('/auth/google', { method: 'POST', body: { credential } }),

  loginWithFacebook: (accessToken) =>
    request('/auth/facebook', { method: 'POST', body: { accessToken } }),

    forgotPassword: ({ email }) =>
    request('/auth/forgot-password', {
      method: 'POST',
      body: { email: String(email || '').trim().toLowerCase() },
    }),

  verifyResetCode: ({ email, code }) =>
    request('/auth/verify-reset-code', {
      method: 'POST',
      body: {
        email: String(email || '').trim().toLowerCase(),
        code: String(code || '').trim(),
      },
    }),

  resetPassword: ({ email, code, newPassword }) =>
    request('/auth/reset-password', {
      method: 'POST',
      body: {
        email: String(email || '').trim().toLowerCase(),
        code: String(code || '').trim(),
        newPassword: String(newPassword || ''),
      },
    }),

  downloadResume: async (token, resumeId, fallbackName = 'resume') => {
    const res = await fetch(`${BASE}/resumes/${resumeId}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error || `Download failed (${res.status})`);
    }
    const disposition = res.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match ? match[1] : fallbackName;

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: payload,
    }),

  me: (token) =>
    request('/auth/me', {
      token,
    }),

  uploadAvatar: (token, formData) =>
    request('/users/me/avatar', {
      method: 'POST',
      body: formData,
      token,
      isForm: true,
    }),

  deleteAvatar: (token) =>
    request('/users/me/avatar', {
      method: 'DELETE',
      token,
    }),

  changePassword: (token, { currentPassword, newPassword, confirmPassword }) =>
    request('/users/me/password', {
      method: 'PUT',
      body: { currentPassword, newPassword, confirmPassword },
      token,
    }),

  getPreferences: (token) =>
    request('/users/me/preferences', {
      token,
    }),

  updatePreferences: (token, payload) =>
    request('/users/me/preferences', {
      method: 'PUT',
      body: payload,
      token,
    }),

  getMyDetails: (token) =>
    request('/users/me/profile', {
      token,
    }),

  updateMyDetails: (token, payload) =>
    request('/users/me/profile', {
      method: 'PUT',
      body: payload,
      token,
    }),

  listJobs: (token) =>
    request('/jobs', {
      token,
    }),

  getJob: (token, id) =>
    request(`/jobs/${id}`, {
      token,
    }),

  createJob: (token, payload) =>
    request('/jobs', {
      method: 'POST',
      body: payload,
      token,
    }),

  updateJob: (token, id, payload) =>
    request(`/jobs/${id}`, {
      method: 'PUT',
      body: payload,
      token,
    }),

  duplicateJob: (token, id) =>
    request(`/jobs/${id}/duplicate`, {
      method: 'POST',
      token,
    }),

  deleteJob: (token, id) =>
    request(`/jobs/${id}`, {
      method: 'DELETE',
      token,
    }),

  myProfile: (token) =>
    request('/applicants/me', {
      token,
    }),

  updateMyProfile: (token, payload) =>
    request('/applicants/me', {
      method: 'PUT',
      body: payload,
      token,
    }),

  getApplicant: (token, id) =>
    request(`/applicants/${id}`, {
      token,
    }),

  uploadResume: (token, formData) =>
    request('/resumes', {
      method: 'POST',
      body: formData,
      token,
      isForm: true,
    }),

  myResumes: (token) =>
    request('/resumes/mine', {
      token,
    }),

  replaceResume: (token, resumeId, formData) =>
    request(`/resumes/${resumeId}`, {
      method: 'PUT',
      body: formData,
      token,
      isForm: true,
    }),

  deleteResume: (token, resumeId) =>
    request(`/resumes/${resumeId}`, {
      method: 'DELETE',
      token,
    }),

  apply: (token, payload) =>
    request('/applications', {
      method: 'POST',
      body: payload,
      token,
    }),

  myApplications: (token) =>
    request('/applications/mine', {
      token,
    }),

  withdrawApplication: (token, id) =>
    request(`/applications/${id}`, {
      method: 'DELETE',
      token,
    }),

  savedJobs: (token) =>
    request('/saved-jobs', {
      token,
    }),

  saveJob: (token, jobId) =>
    request(`/saved-jobs/${jobId}`, {
      method: 'POST',
      token,
    }),

  unsaveJob: (token, jobId) =>
    request(`/saved-jobs/${jobId}`, {
      method: 'DELETE',
      token,
    }),

  pipeline: (token, jobId) =>
    request(
      `/applications/pipeline${
        jobId ? `?job_posting_id=${jobId}` : ''
      }`,
      {
        token,
      }
    ),

  setStatus: (token, id, status) =>
    request(`/applications/${id}/status`, {
      method: 'PATCH',
      body: { status },
      token,
    }),

  scheduleInterview: (token, id, payload) =>
    request(`/applications/${id}/interview`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  submitEvaluation: (token, id, payload) =>
    request(`/applications/${id}/evaluation`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  interviews: (token) =>
    request('/applications/interviews', {
      token,
    }),

  dashboardSummary: (token) =>
    request('/dashboard/summary', {
      token,
    }),

  exportPipeline: async (token, jobId) => {
    const res = await fetch(`${BASE}/applications/export${jobId ? `?job_posting_id=${jobId}` : ''}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error || `Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jobportal-pipeline-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};