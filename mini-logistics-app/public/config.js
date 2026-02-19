// Runtime configuration - served by nginx
// Empty string = relative URLs → nginx proxies /api/ to auth_api:3000
window.__ENV = {
  VITE_API_URL: ''
};
