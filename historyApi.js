import { fetchWithAuth } from "./fetchWithAuth.js";

export const getHistory = async () => {
  const res = await fetchWithAuth("/history");
  return res.json();
};

export const deleteHistoryEntry = async (id) => {
  const res = await fetchWithAuth(`/history/${id}`, { method: "DELETE" });
  return res.json();
};

export const clearHistory = async () => {
  const res = await fetchWithAuth("/history", { method: "DELETE" });
  return res.json();
};

