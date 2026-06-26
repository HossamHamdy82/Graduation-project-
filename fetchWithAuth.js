/**
 * Centralized fetch wrapper that:
 * 1. Automatically attaches the Authorization header from localStorage
 * 2. Auto-triggers logout callback on any 401 Unauthorized response
 * 3. Throws meaningful errors with the server's error message
 */

const API_BASE = "http://localhost:3000";

let _logoutCallback = null;

/**
 * Register the logout function from AuthContext so fetchWithAuth can
 * trigger it automatically when the token expires.
 */
export function registerLogout(fn) {
  _logoutCallback = fn;
}

/**
 * Decode JWT payload without verifying signature (client-side only).
 * Returns null if the token is invalid or expired.
 */
export function decodeToken(token) {
  if (!token) return null;
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
}

/**
 * Returns true if the JWT token is expired (or missing/invalid).
 */
export function isTokenExpired(token) {
  const payload = decodeToken(token);
  if (!payload || !payload.exp) return true;
  // exp is in seconds, Date.now() in milliseconds
  return payload.exp * 1000 < Date.now();
}

/**
 * Makes an authenticated fetch request.
 * - Attaches Bearer token from localStorage
 * - On 401 → triggers logout automatically
 * - On non-ok response → throws with server's error message
 */
export async function fetchWithAuth(path, options = {}) {
  const token = localStorage.getItem("token");

  // Check token expiry before even making the request
  if (token && isTokenExpired(token)) {
    if (_logoutCallback) _logoutCallback();
    throw new Error("Session expired. Please log in again.");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (response.status === 401) {
    if (_logoutCallback) _logoutCallback();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const err = await response.json();
      message = Array.isArray(err.message)
        ? err.message.join(", ")
        : err.message || message;
    } catch {
      // ignore JSON parse errors
    }
    throw new Error(message);
  }

  return response;
}

export { API_BASE };
