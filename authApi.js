import { fetchWithAuth, API_BASE } from "./fetchWithAuth.js";

// ── Unauthenticated endpoints (no token needed) ──────────────────────────────

export const register = async (name, email, password) => {
  const response = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = Array.isArray(err.message) ? err.message.join(", ") : err.message;
    throw new Error(msg || "Registration failed");
  }

  return response.json();
};

export const login = async (email, password) => {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = Array.isArray(err.message) ? err.message.join(", ") : err.message;
    throw new Error(msg || "Login failed");
  }

  return response.json();
};

// ── Authenticated endpoints ───────────────────────────────────────────────────

export const getProfile = async () => {
  const res = await fetchWithAuth("/auth/profile");
  return res.json();
};

export const updateProfile = async (data) => {
  const res = await fetchWithAuth("/auth/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return res.json();
};

