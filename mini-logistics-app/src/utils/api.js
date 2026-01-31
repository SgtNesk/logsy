// Centralised API configuration
// Priority: runtime config > build-time env > default
export const getAPIUrl = () => {
  // Runtime config from nginx-served config.js
  if (typeof window !== 'undefined' && window.__ENV?.VITE_API_URL) {
    return window.__ENV.VITE_API_URL;
  }
  // Build-time env (for dev mode)
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  // Default fallback
  return 'http://localhost:3000';
};

export const API_URL = getAPIUrl();

// Auth token helper
export const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` })
  };
};

// Fetch with auth
export const fetchWithAuth = async (endpoint, options = {}) => {
  const url = `${API_URL}${endpoint}`;
  const headers = {
    ...getAuthHeaders(),
    ...options.headers
  };
  
  const response = await fetch(url, { ...options, headers });
  
  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }
  
  return response;
};
