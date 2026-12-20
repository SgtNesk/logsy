// Stringa vuota = URL relativi → nginx fa il proxy verso auth_api:3000
const API_URL = import.meta.env.VITE_API_URL ?? '';

export { API_URL };

export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` })
  };
};

// Fetch CSRF token (cached per-session, refreshed when expired)
let _csrfPromise = null;
export const getCsrf = async () => {
  if (!_csrfPromise) {
    _csrfPromise = fetch(`${API_URL}/api/auth/csrf-token`, {
      credentials: 'include',
      headers: { ...(localStorage.getItem('token') && { Authorization: `Bearer ${localStorage.getItem('token')}` }) }
    })
      .then(r => r.json())
      .then(d => d.csrfToken)
      .catch(() => { _csrfPromise = null; return ''; });
  }
  return _csrfPromise;
};
// Force a fresh CSRF token (e.g. after a 403)
export const refreshCsrf = () => { _csrfPromise = null; return getCsrf(); };

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const fetchAPI = async (endpoint, options = {}) => {
  const url = `${API_URL}${endpoint}`;
  const method = (options.method || 'GET').toUpperCase();

  const headers = {
    ...getAuthHeaders(),
    ...options.headers
  };

  if (options.body instanceof FormData) delete headers['Content-Type'];

  // Auto-attach CSRF for mutating requests
  if (MUTATING.has(method) && !headers['X-CSRF-Token']) {
    headers['X-CSRF-Token'] = await getCsrf();
  }

  const response = await fetch(url, { ...options, headers, credentials: 'include' });

  // 403 may mean CSRF expired → refresh and retry once
  if (response.status === 403 && MUTATING.has(method) &&
    (await response.clone().json().catch(() => ({}))).error === 'CSRF token validation failed') {
    const newCsrf = await refreshCsrf();
    headers['X-CSRF-Token'] = newCsrf;
    const retry = await fetch(url, { ...options, headers, credentials: 'include' });
    if (retry.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return retry;
  }

  if (response.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/login';
  }

  return response;
};
