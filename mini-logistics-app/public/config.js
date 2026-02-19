// Runtime configuration - served by nginx (Docker locale)
// In produzione (Vercel) viene ignorato: usa import.meta.env.VITE_API_URL baked al build time
window.__ENV = {
  VITE_API_URL: ''
};
