// Centralised API configuration
// Stringa vuota = URL relativi → nginx fa il proxy verso auth_api:3000
export const getAPIUrl = () => {
  // Runtime config from nginx-served config.js
  if (typeof window !== 'undefined' && window.__ENV?.VITE_API_URL) {
    return window.__ENV.VITE_API_URL;
  }
  // Build-time env (per sviluppo locale senza Docker)
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  // Default: stringa vuota = URL relativi, nginx proxya verso auth_api
  return '';
};

export const API_URL = getAPIUrl();

// CSRF token storage (in-memory, refreshed on app load)
let csrfToken = null;

// Fetch CSRF token from backend
export const fetchCSRFToken = async () => {
  try {
    const response = await fetch(`${API_URL}/api/auth/csrf-token`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (response.ok) {
      const data = await response.json();
      csrfToken = data.csrfToken;
      return csrfToken;
    }
  } catch (error) {
    console.error('Failed to fetch CSRF token:', error);
  }
  return null;
};

// Get current CSRF token
export const getCSRFToken = () => csrfToken;

// Auth token helper
export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` })
  };
  
  // Add CSRF token to state-changing methods
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  
  return headers;
};

// Fetch with auth
export const fetchWithAuth = async (endpoint, options = {}) => {
  const url = `${API_URL}${endpoint}`;
  const headers = {
    ...getAuthHeaders(),
    ...options.headers
  };
  
  const response = await fetch(url, { ...options, headers, credentials: 'include' });
  
  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    // Dispatch a custom event so the UI can show a session-expired modal
    // instead of silently redirecting and losing unsaved work.
    window.dispatchEvent(new CustomEvent('session-expired'));
    throw new Error('Unauthorized');
  }
  
  // If CSRF token is invalid, refresh and retry once
  if (response.status === 403) {
    const errorData = await response.clone().json().catch(() => ({}));
    if (errorData.error === 'CSRF token validation failed') {
      await fetchCSRFToken();
      const retryHeaders = { ...getAuthHeaders(), ...options.headers };
      return fetch(url, { ...options, headers: retryHeaders, credentials: 'include' });
    }
  }
  
  return response;
};
