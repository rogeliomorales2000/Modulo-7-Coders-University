const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3002";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

async function request<T>(
  method: HttpMethod,
  path: string,
  data?: unknown,
): Promise<T> {
  const token = localStorage.getItem("accessToken");
  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/v1${path}`, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (payload && (payload.message || payload.error)) ||
      `Erro ${res.status}: ${res.statusText}`;
    const err = new Error(
      Array.isArray(message) ? message.join(", ") : String(message),
    ) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = payload;
    throw err;
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, data?: unknown) => request<T>("POST", path, data),
  put: <T>(path: string, data?: unknown) => request<T>("PUT", path, data),
  del: <T>(path: string) => request<T>("DELETE", path),
};

export type AuthUser = {
  id: string;
  email: string;
  name?: string;
  confirmed: boolean;
};
export type AuthResponse = {
  ok: boolean;
  message?: string;
  accessToken?: string;
  user?: AuthUser;
};
