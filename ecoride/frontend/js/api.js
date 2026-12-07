const API_BASE = window.ECORIDE_API_BASE || "http://localhost:8080/api";
let memoryToken = null;
let memoryUser = null;

export function setSession(token, user) {
  memoryToken = token;
  memoryUser = user;
  window.name = JSON.stringify({ token, user });
}

export function getSession() {
  if (!memoryToken && window.name) {
    try {
      const parsed = JSON.parse(window.name);
      memoryToken = parsed.token;
      memoryUser = parsed.user;
    } catch (_) {}
  }
  return { token: memoryToken, user: memoryUser };
}

export function clearSession() {
  memoryToken = null;
  memoryUser = null;
  window.name = "";
}

export async function apiFetch(path, options = {}) {
  const { token } = getSession();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data;
}
