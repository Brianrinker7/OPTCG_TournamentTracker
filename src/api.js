// Backend client for the token-protected tracker routes (backend gameplay/routes.js, PLAN_tournament_tracker.md §2c).
// VITE_API_BASE overrides the production API for local testing against a throwaway database.

export const API_BASE = import.meta.env.VITE_API_BASE || 'https://optcg-settracking-backend.onrender.com';

// The token comes from the phone (typed once in Setup) or, when the site is password-protected on the host,
// from the build (repo secret ME_API_TOKEN -> VITE_ME_TOKEN, see deploy.yml). A typed token wins.
const TOKEN_KEY = 'merry.token';
export const BUILT_IN_TOKEN = import.meta.env.VITE_ME_TOKEN || '';
export const getToken = () => localStorage.getItem(TOKEN_KEY) || BUILT_IN_TOKEN;
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

// status 0 = never reached the server (offline, timeout, DNS).
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// The backend sleeps on Render's free tier, so a cold start can take most of a minute.
export async function api(method, path, body, { timeout = 60000, token = getToken() } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${API_BASE}/api/me${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server');
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    // empty or non-JSON body
  }
  if (!res.ok) throw new ApiError(res.status, (data && data.message) || res.statusText || `HTTP ${res.status}`);
  return data;
}
