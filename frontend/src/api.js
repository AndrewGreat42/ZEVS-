const BASE = "/api/v1";
const tokenEndpoints = new Set(["/auth/login", "/auth/refresh", "/auth/logout"]);

let accessToken;
let sessionVersion = 0;
let refreshInFlight;
let cookieQueue = Promise.resolve();

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

const messages = {
  400: "Проверьте введённые данные.",
  401: "Неверный логин или пароль. Войдите снова.",
  403: "Нет доступа к этой операции. Попробуйте обновить страницу.",
  404: "Запись не найдена.",
  409: "Данные изменились. Проверьте доступность и повторите операцию.",
  500: "Ошибка сервера. Попробуйте позже."
};
const translated = {
  "Room is unavailable for these dates": "Номер недоступен на выбранные даты.",
  "Email is already registered": "Пользователь с такой почтой уже зарегистрирован.",
  "Username already exists": "Такой логин уже используется.",
  "Booking status does not allow this action": "Операция недоступна для текущего статуса брони.",
  "Check-in is allowed only within booking dates": "Заселение возможно только в период бронирования.",
  "Room is inactive": "Номер закрыт для бронирования.",
  "Check-in cannot be in the past": "Дата заезда не может быть в прошлом.",
  "checkOut must be after checkIn": "Дата выезда должна быть позже даты заезда.",
  "Record already exists": "Запись с такими данными уже существует.",
  "Password must not exceed 72 UTF-8 bytes": "Пароль слишком длинный."
};

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(BASE + path, { credentials: "same-origin", cache: "no-store", ...options });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK", "Нет связи с сервером. Проверьте, запущен ли backend.");
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.code, translated[data.message] ||
      (data.code === "ROOM_NOT_AVAILABLE" ? "Номер недоступен на выбранные даты." :
        messages[response.status] || "Не удалось выполнить запрос."));
  }
  if (response.status === 204) return null;
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(0, "NETWORK", "Сервер вернул неверный формат ответа. Проверьте настройки API.");
  }
  return response.json();
}

async function send(path, { method = "GET", data, signal } = {}, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (method === "POST" && (tokenEndpoints.has(path) || path === "/auth/register")) {
    const csrf = await request("/auth/csrf", { signal });
    headers[csrf.headerName] = csrf.token;
  }
  let body;
  if (data !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }
  return request(path, { method, headers, body, signal });
}

function withRefreshCookieLock(action) {
  const locks = globalThis.navigator?.locks;
  if (locks) return locks.request("zevs-auth", action);
  const result = cookieQueue.then(action);
  cookieQueue = result.then(() => undefined, () => undefined);
  return result;
}

function refreshAccessToken() {
  refreshInFlight ??= api("/auth/refresh", { method: "POST" }).finally(() => {
    refreshInFlight = undefined;
  });
  return refreshInFlight;
}

export async function restoreSession() {
  if (!accessToken) await refreshAccessToken();
  return get("/auth/me");
}

export async function api(path, options) {
  if (tokenEndpoints.has(path)) {
    return withRefreshCookieLock(async () => {
      const response = await send(path, options);
      accessToken = response?.accessToken;
      if (path !== "/auth/refresh") sessionVersion += 1;
      return response;
    });
  }
  if (path === "/auth/register" || path === "/auth/csrf") return send(path, options);

  const token = accessToken;
  const version = sessionVersion;
  try {
    return await send(path, options, token);
  } catch (error) {
    if (error.status !== 401 || !token || !accessToken || version !== sessionVersion) throw error;
    options?.signal?.throwIfAborted();
    if (token === accessToken) {
      try {
        await refreshAccessToken();
      } catch (refreshError) {
        if (refreshError.status === 401 && version === sessionVersion) accessToken = undefined;
        throw refreshError;
      }
    }
    if (!accessToken || version !== sessionVersion) throw error;
    return send(path, options, accessToken);
  }
}

export const get = (path, signal) => api(path, { signal });
export const post = (path, data) => api(path, { method: "POST", data });
export const put = (path, data) => api(path, { method: "PUT", data });
export const remove = (path) => api(path, { method: "DELETE" });

export function query(path, params) {
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== "" && value != null));
  return search.size ? path + "?" + search : path;
}
