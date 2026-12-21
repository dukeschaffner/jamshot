/**
 * Base URL (including /api) that Better Auth is served from.
 * Local dev serves auth from the Hono server on AUTH_PORT (default 5002).
 */
export function getAuthApiBaseUrl() {
  if (process.env.NODE_ENV === 'dev') {
    return `http://localhost:${process.env.AUTH_PORT || 5002}/api`;
  }
  return process.env.API_URL;
}
