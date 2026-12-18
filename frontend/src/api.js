import { demo } from "./lib";

// The offline presentation is a separate build. Network errors never switch the live CRM to sample data.
export async function api(path, body, method = "POST") {
  if (demo) return (await import("./demo")).offline(path, body, method);
  const options = { credentials: "same-origin", cache: "no-store" };
  if (body !== undefined) {
    const csrf = await api("/auth/csrf");
    const form = body instanceof URLSearchParams;
    options.method = method;
    options.headers = {
      [csrf.headerName]: csrf.token,
      "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json",
    };
    options.body = form ? body : JSON.stringify(body);
  }
  const response = await fetch("/api/v1" + path, options).catch(() => {
    throw new Error("Нет связи с сервером. Проверьте подключение и обновите данные.");
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const fallback = {
      400: "Проверьте поля формы",
      401: "Проверьте логин и пароль или войдите снова",
      403: "Нет доступа к операции. Проверьте роль или войдите снова.",
      404: "Запись не найдена",
      409: "Данные изменились. Обновите список.",
    };
    const error = new Error(payload.message || fallback[response.status] || "Сервер недоступен");
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return;
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Вместо данных сервер вернул страницу. Проверьте подключение API.");
  }
  return response.json();
}
