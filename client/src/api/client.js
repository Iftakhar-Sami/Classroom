/* Thin fetch wrapper: adds the JWT, sends JSON or FormData, and turns
   error responses into thrown Errors with the server's message. */
const BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const TOKEN_KEY = "iict.token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)),
};

const listeners = new Set();
export const onUnauthorized = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

/* Free hosting sleeps when idle and the API says "starting up" (503) while
   it prepares the database. Instead of failing, requests wait and try
   again for up to two minutes, and a small notice tells the user why. */
const wakingListeners = new Set();
export const onWaking = (fn) => { wakingListeners.add(fn); return () => wakingListeners.delete(fn); };
let waitingCount = 0;
const setWaiting = (d) => { waitingCount = Math.max(0, waitingCount + d); wakingListeners.forEach((fn) => fn(waitingCount > 0)); };
const RETRY_STATUS = new Set([502, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function request(method, path, body) {
  let waiting = false;
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        return await requestOnce(method, path, body);
      } catch (err) {
        // A network error on a GET, or the server answering "starting up":
        // nothing was changed, so it is safe to try again.
        const retry = (err.status === 0 && method === "GET") || RETRY_STATUS.has(err.status);
        if (!retry || attempt >= 40) throw err;
        if (!waiting) { waiting = true; setWaiting(1); }
        await sleep(3000);
      }
    }
  } finally {
    if (waiting) setWaiting(-1);
  }
}

async function requestOnce(method, path, body) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the API is running.");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) listeners.forEach((fn) => fn());
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  }
  return data;
}

export const http = {
  get: (p) => request("GET", p),
  post: (p, b) => request("POST", p, b),
  put: (p, b) => request("PUT", p, b),
  patch: (p, b) => request("PATCH", p, b),
  del: (p, b) => request("DELETE", p, b),
};

/* Builds multipart form data, skipping empty values. */
export function form(fields) {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    fd.append(k, v instanceof Date ? v.toISOString() : v);
  });
  return fd;
}

/* Downloads a protected file with the token and saves it under its name. */
export async function downloadFile(path, filename) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
  if (!res.ok) throw new ApiError(res.status, "Couldn't download the file.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = filename || "download"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
