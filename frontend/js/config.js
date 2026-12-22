/**
 * Frontend API configuration (single source of truth).
 *
 * Local development: uses localhost backend.
 * Production: uses the deployed Render backend URL.
 *
 * After deploying the backend on Render, replace PRODUCTION_API_BASE below
 * with your real Render URL (keep the /api suffix).
 */
(function (global) {
  "use strict";

  var hostname = window.location.hostname;
  var isLocalhost = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "";

  // TODO: Replace with your actual Render backend URL (no trailing slash before /api).
  var PRODUCTION_API_BASE = "https://YOUR-RENDER-SERVICE.onrender.com/api";

  var apiBaseUrl = isLocalhost ? "http://localhost:5000/api" : PRODUCTION_API_BASE;
  var apiOrigin = apiBaseUrl.replace(/\/api\/?$/, "");

  global.TECHHUB_CONFIG = {
    API_BASE_URL: apiBaseUrl,
    API_ORIGIN: apiOrigin,
    IS_LOCALHOST: isLocalhost
  };
})(window);
